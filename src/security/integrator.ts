/**
 * DependencyGraphIntegrator
 *
 * Links dependency nodes to code symbols via import and reference edges,
 * resolves transitive dependencies from lock files, and cleans up orphaned nodes.
 *
 * Integration flow:
 * 1. integrate() — Scan file nodes for import statements resolving to dependencies,
 *    create `imports` and `references` edges.
 * 2. resolveTransitives(maxDepth) — Parse lock files to discover transitive dependency
 *    relationships, create `depends_on` edges between Dependency_Nodes.
 * 3. cleanup() — Remove orphaned Dependency_Nodes no longer declared in any manifest.
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import type { GraphDatabase } from '../db/database';
import type { Edge } from '../types';
import type { IntegrationResult, TransitiveResult, CleanupResult } from './types';
import { logWarn, logDebug } from '../errors';

// ── Lock File Parsers ─────────────────────────────────────────────────────────

/**
 * Transitive dependency relationship: parent depends on child.
 */
interface TransitiveDep {
  parent: string;
  child: string;
}

/**
 * Parse package-lock.json (v2/v3) to extract transitive dependency relationships.
 * Returns pairs of (parent, child) where parent depends on child.
 */
function parseNpmLockTransitives(lockPath: string): TransitiveDep[] {
  const deps: TransitiveDep[] = [];
  try {
    const content = fs.readFileSync(lockPath, 'utf8');
    const lockData = JSON.parse(content);

    if (typeof lockData !== 'object' || lockData === null) return deps;

    const packages = lockData.packages;
    if (typeof packages !== 'object' || packages === null) {
      // Try lockfileVersion 1 format
      return parseNpmLockV1Transitives(lockData);
    }

    // lockfileVersion 2/3: packages field with nested node_modules paths
    for (const [key, value] of Object.entries(packages as Record<string, unknown>)) {
      if (key === '') continue; // skip root
      if (typeof value !== 'object' || value === null) continue;
      const pkg = value as Record<string, unknown>;

      // Extract the package name from the key
      const parentName = key.replace(/^.*node_modules\//, '');
      if (!parentName) continue;

      // Extract this package's dependencies
      const allDeps: Record<string, unknown> = {};
      for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
        const fieldDeps = pkg[field];
        if (typeof fieldDeps === 'object' && fieldDeps !== null) {
          Object.assign(allDeps, fieldDeps);
        }
      }

      for (const childName of Object.keys(allDeps)) {
        deps.push({ parent: parentName, child: childName });
      }
    }
  } catch {
    // Lock file parse failure — return empty
  }
  return deps;
}

/**
 * Parse lockfileVersion 1 format (nested dependencies object).
 */
function parseNpmLockV1Transitives(lockData: Record<string, unknown>): TransitiveDep[] {
  const deps: TransitiveDep[] = [];
  const topDeps = lockData.dependencies;
  if (typeof topDeps !== 'object' || topDeps === null) return deps;

  function recurse(parentDeps: Record<string, unknown>): void {
    for (const [name, value] of Object.entries(parentDeps)) {
      if (typeof value !== 'object' || value === null) continue;
      const pkg = value as Record<string, unknown>;

      // Check for requires (direct dependencies of this package)
      const requires = pkg.requires;
      if (typeof requires === 'object' && requires !== null) {
        for (const childName of Object.keys(requires as Record<string, unknown>)) {
          deps.push({ parent: name, child: childName });
        }
      }

      // Recurse into nested dependencies
      const nested = pkg.dependencies;
      if (typeof nested === 'object' && nested !== null) {
        recurse(nested as Record<string, unknown>);
      }
    }
  }

  recurse(topDeps as Record<string, unknown>);
  return deps;
}

/**
 * Parse Cargo.lock to extract transitive dependency relationships.
 * Cargo.lock [[package]] blocks have a `dependencies` field listing direct deps.
 */
function parseCargoLockTransitives(lockPath: string): TransitiveDep[] {
  const deps: TransitiveDep[] = [];
  try {
    const content = fs.readFileSync(lockPath, 'utf8');
    const lines = content.split('\n');

    let currentName: string | null = null;
    let inDeps = false;

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed === '[[package]]') {
        currentName = null;
        inDeps = false;
        continue;
      }

      if (currentName === null) {
        const nameMatch = trimmed.match(/^name\s*=\s*"([^"]+)"$/);
        if (nameMatch) {
          currentName = nameMatch[1];
          continue;
        }
      }

      if (currentName !== null && trimmed === 'dependencies = [') {
        inDeps = true;
        continue;
      }

      if (inDeps) {
        if (trimmed === ']') {
          inDeps = false;
          continue;
        }
        // Lines like: "serde_derive 1.0.193 (registry+...)",
        // or simply: "serde_derive",
        const depMatch = trimmed.match(/^\s*"([^"\s]+)/);
        if (depMatch && currentName) {
          deps.push({ parent: currentName, child: depMatch[1] });
        }
      }
    }
  } catch {
    // Lock file parse failure — return empty
  }
  return deps;
}

/**
 * Parse go.sum to extract module dependency relationships.
 * go.sum doesn't directly encode dependency trees, so we parse go.mod
 * for the require directives. For transitive resolution, we'd need
 * `go mod graph` output, but for the MVP we mark Go deps as incomplete
 * if no explicit dependency tree is available.
 *
 * Returns empty — Go transitive resolution requires `go mod graph` which
 * is not available at index time. Nodes will be marked incomplete.
 */
function parseGoTransitives(_lockPath: string): TransitiveDep[] {
  // Go modules don't have a lock file that encodes the dependency tree.
  // go.sum only provides checksums. Full transitive resolution requires
  // running `go mod graph` which is out of scope for static analysis.
  return [];
}

/**
 * Parse pip's requirements files for transitive dependencies.
 * pip doesn't have a standard lock file with dependency trees.
 * Returns empty — nodes will be marked incomplete.
 */
function parsePipTransitives(_lockPath: string): TransitiveDep[] {
  return [];
}

// ── Lock File Discovery ───────────────────────────────────────────────────────

interface LockFileInfo {
  ecosystem: string;
  lockPath: string;
  parser: (lockPath: string) => TransitiveDep[];
}

/**
 * Discover lock files in the project root for each ecosystem.
 */
function discoverLockFiles(projectRoot: string): LockFileInfo[] {
  const lockFiles: LockFileInfo[] = [];

  const candidates: Array<{ ecosystem: string; filename: string; parser: (p: string) => TransitiveDep[] }> = [
    { ecosystem: 'npm', filename: 'package-lock.json', parser: parseNpmLockTransitives },
    { ecosystem: 'npm', filename: 'yarn.lock', parser: parseNpmLockTransitives },
    { ecosystem: 'cargo', filename: 'Cargo.lock', parser: parseCargoLockTransitives },
    { ecosystem: 'go', filename: 'go.sum', parser: parseGoTransitives },
    { ecosystem: 'python', filename: 'requirements.txt', parser: parsePipTransitives },
  ];

  for (const candidate of candidates) {
    const lockPath = path.join(projectRoot, candidate.filename);
    if (fs.existsSync(lockPath)) {
      lockFiles.push({
        ecosystem: candidate.ecosystem,
        lockPath,
        parser: candidate.parser,
      });
    }
  }

  return lockFiles;
}

// ── DependencyGraphIntegrator Class ───────────────────────────────────────────

/**
 * The names an import brings into a file, as the code uses them: `org.a.B` → `B`. A Scala selector
 * import (`org.a.{B => C, D, _}`) brings C and D; a wildcard brings nothing a name can match.
 */
export function jvmImportLocalNames(name: string): string[] {
  const brace = name.indexOf('{');
  if (brace < 0) {
    const simple = name.split('.').pop() ?? '';
    return simple && simple !== '*' && simple !== '_' ? [simple] : [];
  }
  const selectors = name.slice(brace + 1, name.lastIndexOf('}')).split(',');
  const names: string[] = [];
  for (const selector of selectors) {
    const parts = selector.split('=>').map(p => p.trim());
    const local = parts.length === 2 ? parts[1] : parts[0];
    if (local && local !== '_') names.push(local);
  }
  return names;
}

/**
 * The packages of the classes in a jar listing (`unzip -Z1` output): `org/apache/catalina/startup/Tomcat.class`
 * is in `org.apache.catalina.startup`. Resources and META-INF are not code, so they are skipped.
 */
/** A dependency's jar and the classes it lists. */
interface JarInfo {
  jar: string;
  classes: Set<string>;
}

/** The classes of a jar, or null when it cannot be read. */
function jarClassesOf(jar: string): Set<string> | null {
  try {
    const listing = execFileSync('unzip', ['-Z1', jar], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const classes = jarClassesFromListing(listing.split('\n'));
    return classes.size > 0 ? classes : null;
  } catch {
    return null;
  }
}

const SAFE_COORDINATE = /^[A-Za-z0-9_.-]+$/;
const SAFE_VERSION = /^[A-Za-z0-9_.+-]+$/;

/** The Maven Central URL of an artifact's jar, or null when a coordinate is not a plain name. */
export function mavenCentralJarUrl(groupId: string, artifactId: string, version: string): string | null {
  if (!SAFE_COORDINATE.test(groupId) || !SAFE_COORDINATE.test(artifactId) || !SAFE_VERSION.test(version)) return null;
  return `https://repo1.maven.org/maven2/${groupId.split('.').join('/')}/${artifactId}/${version}/${artifactId}-${version}.jar`;
}

/**
 * Downloads an artifact's jar from Maven Central into ~/.kirograph/jars (Maven's layout), once. A 404
 * (a pom-only artifact) is remembered, so it is not asked again. Set KIROGRAPH_NO_JAR_FETCH to disable it.
 */
export function downloadMavenJar(groupId: string, artifactId: string, version: string): string | null {
  if (process.env.KIROGRAPH_NO_JAR_FETCH) return null;
  const url = mavenCentralJarUrl(groupId, artifactId, version);
  if (!url) return null;
  const dir = path.join(os.homedir(), '.kirograph', 'jars', ...groupId.split('.'), artifactId, version);
  const file = path.join(dir, `${artifactId}-${version}.jar`);
  if (fs.existsSync(file)) return file;
  if (fs.existsSync(file + '.absent')) return null;
  const part = file + '.part';
  try {
    fs.mkdirSync(dir, { recursive: true });
    execFileSync('curl', ['-fsSL', '--max-time', '60', '-o', part, url], { stdio: 'ignore' });
    fs.renameSync(part, file);
    return file;
  } catch (err: any) {
    fs.rmSync(part, { force: true });
    if (err?.status === 22) fs.writeFileSync(file + '.absent', '');
    return null;
  }
}

/**
 * The public method names of a class file (its constant pool, then its methods). Kotlin's top-level
 * functions and Scala's package-object defs are methods of the facade classes read here.
 */
export interface ClassMethod {
  name: string;
  access: number;
  descriptor: string;
}

/** The methods of a class file: name, access flags and descriptor (`(I)V`). */
export function classMethods(bytes: Buffer): ClassMethod[] {
  const methods: ClassMethod[] = [];
  if (bytes.length < 10 || bytes.readUInt32BE(0) !== 0xcafebabe) return methods;
  const count = bytes.readUInt16BE(8);
  const utf8 = new Map<number, string>();
  let p = 10;
  for (let idx = 1; idx < count; idx++) {
    const tag = bytes[p];
    p += 1;
    switch (tag) {
      case 1: {
        const len = bytes.readUInt16BE(p);
        utf8.set(idx, bytes.toString('utf8', p + 2, p + 2 + len));
        p += 2 + len;
        break;
      }
      case 3: case 4: p += 4; break;
      case 5: case 6: p += 8; idx++; break;
      case 7: case 8: case 16: case 19: case 20: p += 2; break;
      case 15: p += 3; break;
      case 9: case 10: case 11: case 12: case 17: case 18: p += 4; break;
      default: return methods; // an unknown constant: not a class file this reads
    }
  }
  p += 6; // access flags, this class, super class
  p += 2 + 2 * bytes.readUInt16BE(p); // interfaces
  const fields = bytes.readUInt16BE(p);
  p += 2;
  for (let f = 0; f < fields; f++) {
    p += 6;
    p = skipAttributes(bytes, p);
  }
  const count2 = bytes.readUInt16BE(p);
  p += 2;
  for (let m = 0; m < count2; m++) {
    const access = bytes.readUInt16BE(p);
    const name = utf8.get(bytes.readUInt16BE(p + 2)) ?? '';
    const descriptor = utf8.get(bytes.readUInt16BE(p + 4)) ?? '';
    p += 6;
    p = skipAttributes(bytes, p);
    methods.push({ name, access, descriptor });
  }
  return methods;
}

/**
 * The public method names of a class file: the public methods of a Kotlin facade (its top-level functions)
 * and of a Scala package object (its defs).
 */
export function classMethodNames(bytes: Buffer): Set<string> {
  const names = new Set<string>();
  for (const m of classMethods(bytes)) {
    if (!m.name.startsWith('<') && (m.access & 0x0001) !== 0) names.add(m.name);
  }
  return names;
}

function skipAttributes(bytes: Buffer, p: number): number {
  const count = bytes.readUInt16BE(p);
  p += 2;
  for (let a = 0; a < count; a++) p += 6 + bytes.readUInt32BE(p + 2);
  return p;
}

/** The parameter types of a method descriptor: `(ILjava/lang/String;)V` gives `I` and `Ljava/lang/String;`. */
export function descriptorParams(descriptor: string): string[] {
  const params: string[] = [];
  let i = 1;
  while (i < descriptor.length && descriptor[i] !== ')') {
    const start = i;
    while (descriptor[i] === '[') i++;
    i = descriptor[i] === 'L' ? descriptor.indexOf(';', i) + 1 : i + 1;
    params.push(descriptor.slice(start, i));
  }
  return params;
}

function readClassBytes(jar: string, className: string): Buffer | null {
  try {
    return execFileSync('unzip', ['-p', jar, className.split('.').join('/') + '.class'], { maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return null;
  }
}

/**
 * The Scala implicit conversions of a package, with the public instance methods of the class each gives.
 * A conversion is a one-parameter def of the package object that returns a class of the package:
 * `implicit class RichX(x: X)` and `implicit def toRichX(x: X): RichX` both are. Their parameter's type is not
 * needed: which conversion applies depends on the type of the value, which is not known here.
 */
export function scalaConversions(info: JarInfo, pkg: string): Map<string, Set<string>> {
  const targets = new Set<string>();
  for (const className of [`${pkg}.package`, `${pkg}.package$`]) {
    if (!info.classes.has(className)) continue;
    const bytes = readClassBytes(info.jar, className);
    if (!bytes) continue;
    for (const m of classMethods(bytes)) {
      if ((m.access & 0x0001) === 0 || m.name.startsWith('<')) continue;
      if (descriptorParams(m.descriptor).length !== 1) continue;
      const ret = m.descriptor.slice(m.descriptor.indexOf(')') + 1);
      if (!ret.startsWith('L') || !ret.endsWith(';')) continue;
      const target = ret.slice(1, -1).replace(/\//g, '.');
      if (target.slice(0, target.lastIndexOf('.')) === pkg && info.classes.has(target)) targets.add(target);
    }
  }
  const result = new Map<string, Set<string>>();
  for (const target of targets) {
    const bytes = readClassBytes(info.jar, target);
    if (!bytes) continue;
    const methods = classMethods(bytes)
      .filter(m => (m.access & 0x0001) !== 0 && (m.access & 0x0008) === 0 && !m.name.startsWith('<'))
      .map(m => m.name);
    result.set(target, new Set(methods));
  }
  return result;
}

/**
 * The top-level names of a package: the public methods of its Kotlin facade classes (`XKt`) and of its
 * Scala package object (`package`, `package$`). A class file that cannot be read adds nothing.
 */
export function facadeMemberNames(info: JarInfo, pkg: string): Set<string> {
  const names = new Set<string>();
  for (const c of info.classes) {
    const dot = c.lastIndexOf('.');
    if (dot <= 0 || c.slice(0, dot) !== pkg) continue;
    const simple = c.slice(dot + 1);
    if (!(simple.endsWith('Kt') || simple === 'package' || simple === 'package$')) continue;
    try {
      const bytes = execFileSync('unzip', ['-p', info.jar, c.split('.').join('/') + '.class'], { maxBuffer: 64 * 1024 * 1024 });
      for (const n of classMethodNames(bytes)) names.add(n);
    } catch {
      // unreadable: no names from this class
    }
  }
  return names;
}

/** Languages whose import nodes name packages and classes (Java, Kotlin, Scala). */
const JVM_IMPORT_LANGUAGES = new Set(['java', 'kotlin', 'scala']);

export function packagesFromJarListing(entries: string[]): Set<string> {
  return packagesOfClasses(jarClassesFromListing(entries));
}

/** The fully qualified class names in a jar listing (`org/a/B.class` → `org.a.B`), not META-INF. */
export function jarClassesFromListing(entries: string[]): Set<string> {
  const classes = new Set<string>();
  for (const entry of entries) {
    if (!entry.endsWith('.class') || entry.startsWith('META-INF/')) continue;
    classes.add(entry.slice(0, -'.class'.length).replace(/\//g, '.'));
  }
  return classes;
}

/** The packages of a set of class names: `org.a.B` → `org.a`. Classes with no package are skipped. */
export function packagesOfClasses(classes: Set<string>): Set<string> {
  const packages = new Set<string>();
  for (const c of classes) {
    const dot = c.lastIndexOf('.');
    if (dot > 0) packages.add(c.slice(0, dot));
  }
  return packages;
}

/**
 * The jar of a Maven artifact in a local cache, or null. Maven keeps it at
 * ~/.m2/repository/<group>/<artifact>/<version>/; Gradle at
 * ~/.gradle/caches/modules-2/files-2.1/<group>/<artifact>/<version>/<hash>/ (the hash is a directory
 * per downloaded file, so it is searched).
 */
export function findLocalJar(groupId: string, artifactId: string, version: string): string | null {
  const file = `${artifactId}-${version}.jar`;
  const maven = path.join(os.homedir(), '.m2', 'repository', ...groupId.split('.'), artifactId, version, file);
  if (fs.existsSync(maven)) return maven;
  const gradleVersionDir = path.join(os.homedir(), '.gradle', 'caches', 'modules-2', 'files-2.1', groupId, artifactId, version);
  try {
    for (const hash of fs.readdirSync(gradleVersionDir)) {
      const candidate = path.join(gradleVersionDir, hash, file);
      if (fs.existsSync(candidate)) return candidate;
    }
  } catch {
    // not in the Gradle cache
  }
  return null;
}

/**
 * The packages a Maven or Gradle dependency provides, read from its jar in a local cache (see
 * findLocalJar). Null when the jar is not there or cannot be listed: the caller then falls back to the
 * groupId rule. Only the jar's directory is read; nothing is extracted and nothing is downloaded.
 */
export function mavenJarClasses(groupId: string, artifactId: string, version: string): Set<string> | null {
  const jar = findLocalJar(groupId, artifactId, version);
  if (!jar) return null;
  try {
    const listing = execFileSync('unzip', ['-Z1', jar], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const classes = jarClassesFromListing(listing.split('\n'));
    return classes.size > 0 ? classes : null;
  } catch {
    return null;
  }
}

export function mavenJarPackages(groupId: string, artifactId: string, version: string): Set<string> | null {
  const classes = mavenJarClasses(groupId, artifactId, version);
  if (!classes) return null;
  const packages = packagesOfClasses(classes);
  return packages.size > 0 ? packages : null;
}

/**
 * The package of a wildcard import, or null when the import names classes: `org.a.*` (Java), `org.a.`
 * (Kotlin, which stores the import without the star), `org.a._` (Scala) and a Scala selector with `_`
 * (`org.a.{B, _}`) all bring in org.a.
 */
export function jvmWildcardPackage(name: string): string | null {
  const brace = name.indexOf('{');
  if (brace >= 0) {
    const selectors = name.slice(brace + 1, name.lastIndexOf('}')).split(',').map(s => s.trim());
    return selectors.includes('_') ? name.slice(0, brace).replace(/\.$/, '') : null;
  }
  if (name.endsWith('.*') || name.endsWith('._')) return name.slice(0, -2);
  // Kotlin stores the wildcard without the star: org.a.
  return name.endsWith('.') ? name.slice(0, -1) : null;
}

export class DependencyGraphIntegrator {
  private readonly db: GraphDatabase;
  private readonly projectRoot: string;

  constructor(db: GraphDatabase, projectRoot: string) {
    this.db = db;
    this.projectRoot = projectRoot;
  }

  /**
   * Create import/reference edges between code symbols and Dependency_Nodes.
   *
   * Per Requirement 2.1: creates `imports` edges from file nodes that contain
   * import statements resolving to a dependency → the Dependency_Node.
   *
   * Per Requirement 2.2: creates `references` edges from code symbols that
   * reference classes/functions from a dependency → the Dependency_Node.
   */
  async integrate(): Promise<IntegrationResult> {
    let importsEdgesCreated = 0;
    let referencesEdgesCreated = 0;

    const rawDb = this.db.getRawDb();

    // Get all dependency nodes with their package names and ecosystems
    const depRows: Array<{ node_id: string; package_name: string; ecosystem: string; resolved_version: string | null; declared_constraint: string | null }> =
      rawDb.all('SELECT node_id, package_name, ecosystem, resolved_version, declared_constraint FROM sec_dependencies');

    if (depRows.length === 0) {
      return { importsEdgesCreated, referencesEdgesCreated };
    }


    // Edges into dependency nodes are rebuilt on every run. Without this, each re-index
    // stacks another copy of the same imports/references edges. (Extractor edges point at
    // import nodes, never at dependency nodes, so this does not touch them.)
    rawDb.run(
      `DELETE FROM edges WHERE kind IN ('imports', 'references')
         AND target IN (SELECT node_id FROM sec_dependencies)`,
    );

    // Build a lookup map: package name → dependency node ID
    const depByName = new Map<string, string>();
    for (const row of depRows) {
      depByName.set(row.package_name, row.node_id);
    }

    // Maven and Gradle: the jar of each dependency, with the classes it lists. The local repository first;
    // when the project has JVM imports, the jar is downloaded from Maven Central once (see downloadMavenJar).
    const importNodes = this.db.getNodesByKind('import');
    const projectUsesJvm = importNodes.some(n => JVM_IMPORT_LANGUAGES.has(n.language));
    const mavenJars = new Map<string, JarInfo>();
    for (const row of depRows) {
      if (row.ecosystem !== 'maven' && row.ecosystem !== 'gradle') continue;
      // The locked version; a Gradle dependency without a lockfile has only its declared version, when exact
      const version = row.resolved_version ?? (/^\d+(\.\d+)+([-.][\w.]+)?$/.test(row.declared_constraint ?? '') ? row.declared_constraint : null);
      const colon = row.package_name.indexOf(':');
      if (!version || colon <= 0) continue;
      const groupId = row.package_name.slice(0, colon);
      const artifactId = row.package_name.slice(colon + 1);
      const jar = findLocalJar(groupId, artifactId, version) ?? (projectUsesJvm ? downloadMavenJar(groupId, artifactId, version) : null);
      if (!jar) continue;
      const classes = jarClassesOf(jar);
      if (classes) mavenJars.set(row.node_id, { jar, classes });
    }
    const mavenPackages = new Map<string, Set<string>>();
    for (const [depId, info] of mavenJars) mavenPackages.set(depId, packagesOfClasses(info.classes));

    // ── Step 1: Create `imports` edges (file → dependency) ────────────────────
    // Scan import nodes. The import node's `name` field contains the module
    // specifier (e.g., 'express', '@nestjs/core', 'github.com/gin-gonic/gin').
    // For each match, create an edge from the FILE node to the Dependency_Node.
    // Track (file, dep) pairs to avoid duplicate edges
    const createdImportEdges = new Set<string>();

    for (const importNode of importNodes) {
      // Use the import node's `name` field which is the raw module specifier
      const specifier = importNode.name;

      const matchedDepId = this.matchImportToDependency(specifier, depByName, mavenPackages);
      if (!matchedDepId) continue;

      // Find the file node for this import's file path
      const fileNodeId = this.findFileNodeId(rawDb, importNode.filePath);
      if (!fileNodeId) continue;

      const edgeKey = `${fileNodeId}→${matchedDepId}`;
      if (createdImportEdges.has(edgeKey)) continue;

      const edge: Edge = {
        source: fileNodeId,
        target: matchedDepId,
        kind: 'imports',
        line: importNode.startLine,
        confidence: 'inferred',
        confidenceScore: 0.9,
      };
      this.db.insertEdge(edge);
      createdImportEdges.add(edgeKey);
      importsEdgesCreated++;
    }

    // ── Step 1b: Java type names → import nodes ───────────────────────────────
    // A Java method names the types it uses (`BeanFactory`), and the import of the file gives the full
    // name (`org.springframework.beans.factory.BeanFactory`). Link the method to that import, so
    // Step 2 sees a reference from a code symbol to the import, as it does for JS/TS.
    const javaImportsByName = new Map<string, Array<string>>(); // "file::simpleName" → import node IDs
    const javaFiles = new Set<string>();
    for (const importNode of importNodes) {
      if (!JVM_IMPORT_LANGUAGES.has(importNode.language)) continue;
      javaFiles.add(importNode.filePath);
      for (const simple of jvmImportLocalNames(importNode.name)) {
        const key = `${importNode.filePath}::${simple}`;
        const list = javaImportsByName.get(key);
        if (list) list.push(importNode.id); else javaImportsByName.set(key, [importNode.id]);
      }
    }
    const createdJavaEdges = new Set<string>();
    for (const file of javaFiles) {
      const typeRefs = rawDb.all(
        `SELECT source_id, ref_name FROM unresolved_refs WHERE file_path = ? AND ref_kind = 'reference'`,
        [file],
      ) as Array<{ source_id: string; ref_name: string }>;
      for (const ref of typeRefs) {
        for (const importId of javaImportsByName.get(`${file}::${ref.ref_name}`) ?? []) {
          const key = `${ref.source_id}→${importId}`;
          if (createdJavaEdges.has(key)) continue;
          this.db.insertEdge({ source: ref.source_id, target: importId, kind: 'references', confidence: 'inferred', confidenceScore: 0.8 });
          createdJavaEdges.add(key);
        }
      }
    }

    // ── Step 1c: wildcard imports → the names a file uses from that package ────
    // `import org.a.*` (Java, Kotlin) and `import org.a._` (Scala) bring in every class of org.a without
    // naming it. The jar lists the classes, so a type name used in the file links to the wildcard import
    // when the package has a class of that name. Without the jar, a wildcard links nothing.
    const wildcards: Array<{ importId: string; filePath: string; pkg: string; depId: string }> = [];
    for (const importNode of importNodes) {
      if (!JVM_IMPORT_LANGUAGES.has(importNode.language)) continue;
      const pkg = jvmWildcardPackage(importNode.name);
      if (!pkg) continue;
      const depId = this.matchImportToDependency(importNode.name, depByName, mavenPackages);
      if (depId && mavenJars.has(depId)) wildcards.push({ importId: importNode.id, filePath: importNode.filePath, pkg, depId });
    }
    for (const file of new Set(wildcards.map(w => w.filePath))) {
      const typeRefs = rawDb.all(
        `SELECT source_id, ref_name FROM unresolved_refs WHERE file_path = ? AND ref_kind = 'reference'`,
        [file],
      ) as Array<{ source_id: string; ref_name: string }>;
      for (const w of wildcards.filter(x => x.filePath === file)) {
        const info = mavenJars.get(w.depId)!;
        let members: Set<string> | undefined; // the top-level names of the package, read once
        for (const ref of typeRefs) {
          if (!info.classes.has(`${w.pkg}.${ref.ref_name}`)) {
            members ??= facadeMemberNames(info, w.pkg);
            if (!members.has(ref.ref_name)) continue;
          }
          const key = `${ref.source_id}→${w.importId}`;
          if (createdJavaEdges.has(key)) continue;
          this.db.insertEdge({ source: ref.source_id, target: w.importId, kind: 'references', confidence: 'inferred', confidenceScore: 0.8 });
          createdJavaEdges.add(key);
        }
      }
    }

    // ── Step 1d: Scala implicit conversions → the members a file calls on other values ────
    // `x.doThing` compiles through an implicit conversion of the package the file imports, when the conversion
    // gives a class with `doThing`. The type of `x` is not known here, so a member name links to the import
    // of any package whose conversions give a class with that name. Approximate: it can link a name that
    // another value has, which makes the verdict more conservative, not less.
    const conversionImports: Array<{ importId: string; filePath: string; names: Set<string> }> = [];
    const conversionCache = new Map<string, Map<string, Set<string>>>();
    for (const importNode of importNodes) {
      if (importNode.language !== 'scala') continue;
      const name = importNode.name;
      let pkg: string;
      let only: string | null = null; // an explicit import of one class: only its conversions come into scope
      const wildcardPkg = jvmWildcardPackage(name);
      if (wildcardPkg) pkg = wildcardPkg;
      else if (!name.includes('{') && name.includes('.')) {
        pkg = name.slice(0, name.lastIndexOf('.'));
        only = name;
      } else continue;
      const depId = this.matchImportToDependency(name, depByName, mavenPackages);
      const info = depId ? mavenJars.get(depId) : undefined;
      if (!depId || !info) continue;
      const key = `${depId}|${pkg}`;
      if (!conversionCache.has(key)) conversionCache.set(key, scalaConversions(info, pkg));
      const names = new Set<string>();
      for (const [target, methods] of conversionCache.get(key)!) {
        if (only && target !== only) continue;
        for (const m of methods) names.add(m);
      }
      if (names.size > 0) conversionImports.push({ importId: importNode.id, filePath: importNode.filePath, names });
    }
    for (const file of new Set(conversionImports.map(c => c.filePath))) {
      const refs = rawDb.all(
        `SELECT source_id, ref_name FROM unresolved_refs WHERE file_path = ? AND ref_kind = 'reference'`,
        [file],
      ) as Array<{ source_id: string; ref_name: string }>;
      for (const c of conversionImports.filter(x => x.filePath === file)) {
        for (const ref of refs) {
          if (!c.names.has(ref.ref_name)) continue;
          const key = `${ref.source_id}→${c.importId}`;
          if (createdJavaEdges.has(key)) continue;
          this.db.insertEdge({ source: ref.source_id, target: c.importId, kind: 'references', confidence: 'inferred', confidenceScore: 0.6 });
          createdJavaEdges.add(key);
        }
      }
    }

    // ── Step 2: Create `references` edges (code symbol → dependency) ──────────
    // For each import node that matched a dependency, find code symbols in the
    // same file that call or reference that import node. Those symbols effectively
    // reference the dependency.
    // 'route': inline Fastify/Express handlers attribute their calls to the route node
    const codeKinds = new Set(['function', 'method', 'class', 'variable', 'constant', 'property', 'route']);
    const createdRefEdges = new Set<string>();

    for (const importNode of importNodes) {
      const specifier = importNode.name;
      const matchedDepId = this.matchImportToDependency(specifier, depByName, mavenPackages);
      if (!matchedDepId) continue;

      // Get all nodes in the same file
      const fileNodes = this.db.getNodesByFile(importNode.filePath);
      const codeSymbols = fileNodes.filter(n => codeKinds.has(n.kind));
      if (codeSymbols.length === 0) continue;

      // Check edges from code symbols to this import node
      const symbolIds = codeSymbols.map(n => n.id);
      const edges = this.db.getEdgesForNodes(symbolIds);

      for (const edge of edges) {
        // A code symbol calls or references the import node → it references the dependency
        if (
          (edge.kind === 'calls' || edge.kind === 'references') &&
          edge.target === importNode.id &&
          symbolIds.includes(edge.source)
        ) {
          const refKey = `${edge.source}→${matchedDepId}`;
          if (createdRefEdges.has(refKey)) continue;

          const refEdge: Edge = {
            source: edge.source,
            target: matchedDepId,
            kind: 'references',
            confidence: 'inferred',
            confidenceScore: 0.8,
          };
          this.db.insertEdge(refEdge);
          createdRefEdges.add(refKey);
          referencesEdgesCreated++;
        }
      }
    }

    return { importsEdgesCreated, referencesEdgesCreated };
  }

  /**
   * Find the file node ID for a given file path.
   * File nodes have kind='file' and their file_path matches.
   */
  private findFileNodeId(rawDb: any, filePath: string): string | null {
    const row = rawDb.get(
      'SELECT id FROM nodes WHERE kind = ? AND file_path = ? LIMIT 1',
      ['file', filePath],
    );
    return row ? row.id : null;
  }

  /**
   * Match an import specifier to a dependency node ID.
   *
   * Handles:
   * - Exact match: `express` → dep:npm:express
   * - Scoped packages: `@scope/pkg` → dep:npm:@scope/pkg
   * - Subpath imports: `express/Router` → dep:npm:express
   * - Scoped subpath: `@angular/core/testing` → dep:npm:@angular/core
   * - Go modules: `github.com/gin-gonic/gin` → dep:go:github.com/gin-gonic/gin
   * - Go subpath: `github.com/gin-gonic/gin/internal` → dep:go:github.com/gin-gonic/gin
   */
  private matchImportToDependency(
    specifier: string,
    depByName: Map<string, string>,
    mavenPackages: Map<string, Set<string>> = new Map(),
  ): string | null {
    if (!specifier) return null;

    // Skip relative imports
    if (specifier.startsWith('.') || specifier.startsWith('/')) return null;

    // Direct match
    if (depByName.has(specifier)) {
      return depByName.get(specifier)!;
    }

    // For scoped packages: @scope/name/subpath → @scope/name
    if (specifier.startsWith('@')) {
      const parts = specifier.split('/');
      if (parts.length >= 2) {
        const scopedName = `${parts[0]}/${parts[1]}`;
        if (depByName.has(scopedName)) {
          return depByName.get(scopedName)!;
        }
      }
    }

    // For unscoped packages: name/subpath → name
    if (!specifier.startsWith('@')) {
      const slashIdx = specifier.indexOf('/');
      if (slashIdx > 0) {
        const baseName = specifier.slice(0, slashIdx);
        if (depByName.has(baseName)) {
          return depByName.get(baseName)!;
        }
      }
    }

    // Maven, from the jar: the import's class lies in a package the dependency's jar provides. The
    // longest such package wins. This covers packages that do not start with the groupId.
    if (mavenPackages.size > 0 && specifier.includes('.') && !specifier.includes('/')) {
      const parts = specifier.split('.');
      let best: { length: number; depId: string } | null = null;
      for (const [depId, pkgs] of mavenPackages) {
        for (let i = parts.length - 1; i >= 1; i--) {
          const pkg = parts.slice(0, i).join('.');
          if (pkgs.has(pkg)) {
            if (!best || pkg.length > best.length) best = { length: pkg.length, depId };
            break;
          }
        }
      }
      if (best) return best.depId;
    }

    // Maven (Java/Kotlin) without a jar: the dependency is keyed "groupId:artifactId" but an import is a
    // package name, which starts with the groupId (org.springframework.beans.factory.BeanFactory
    // → org.springframework:spring-beans). Only Maven keys (containing ":") are considered, so
    // npm/Go names are not matched by this rule. When several groupIds match, the longest wins.
    if (specifier.includes(".") && !specifier.includes("/")) {
      let best: { groupId: string; depId: string } | null = null;
      for (const [key, depId] of depByName) {
        const colon = key.indexOf(":");
        if (colon <= 0) continue;
        const groupId = key.slice(0, colon);
        if (specifier !== groupId && !specifier.startsWith(groupId + ".")) continue;
        if (!best || groupId.length > best.groupId.length) best = { groupId, depId };
      }
      if (best) return best.depId;
    }

    // Go module path matching: try progressively shorter prefixes
    // e.g. github.com/gin-gonic/gin/internal → github.com/gin-gonic/gin
    if (specifier.includes('.') && specifier.includes('/')) {
      const parts = specifier.split('/');
      for (let i = parts.length - 1; i >= 2; i--) {
        const prefix = parts.slice(0, i).join('/');
        if (depByName.has(prefix)) {
          return depByName.get(prefix)!;
        }
      }
    }

    return null;
  }

  /**
   * Resolve transitive dependencies up to maxDepth levels.
   *
   * For each ecosystem with a lock file:
   * 1. Parse the lock file to extract dependency relationships
   * 2. Create `depends_on` edges between Dependency_Nodes
   * 3. Traverse up to maxDepth levels of transitive depth
   *
   * If a lock file is missing for an ecosystem, mark all dependencies of that
   * ecosystem with `transitive_status: 'incomplete'` and log a warning.
   *
   * @param maxDepth - Maximum levels of transitive depth to resolve (default: 10)
   */
  async resolveTransitives(maxDepth: number = 10): Promise<TransitiveResult> {
    let dependsOnEdgesCreated = 0;
    const incompleteNodes: string[] = [];
    const rawDb = this.db.getRawDb();

    // Get all dependency nodes grouped by ecosystem
    const depRows: Array<{ node_id: string; package_name: string; ecosystem: string }> =
      rawDb.all('SELECT node_id, package_name, ecosystem FROM sec_dependencies');

    if (depRows.length === 0) {
      return { dependsOnEdgesCreated, incompleteNodes };
    }

    // Group dependencies by ecosystem
    const depsByEcosystem = new Map<string, Map<string, string>>();
    for (const row of depRows) {
      if (!depsByEcosystem.has(row.ecosystem)) {
        depsByEcosystem.set(row.ecosystem, new Map());
      }
      depsByEcosystem.get(row.ecosystem)!.set(row.package_name, row.node_id);
    }

    // Discover available lock files
    const lockFiles = discoverLockFiles(this.projectRoot);
    const ecosystemsWithLockFile = new Set(lockFiles.map(lf => lf.ecosystem));

    // Mark ecosystems without lock files as incomplete
    for (const [ecosystem, depsMap] of depsByEcosystem) {
      if (!ecosystemsWithLockFile.has(ecosystem)) {
        // No lock file for this ecosystem — mark all deps as incomplete and log once per ecosystem.
        for (const [, nodeId] of depsMap) {
          rawDb.run(
            `UPDATE sec_dependencies SET transitive_status = 'incomplete' WHERE node_id = ?`,
            [nodeId],
          );
          incompleteNodes.push(nodeId);
        }
        logDebug(
          `[sec:integrator] No lock file parser for ${ecosystem} — transitive depth unavailable for ` +
          `${depsMap.size} package(s). Direct vulnerability scanning is unaffected.`,
        );
      }
    }

    // Parse each lock file and create depends_on edges
    for (const lockFile of lockFiles) {
      const transitives = lockFile.parser(lockFile.lockPath);
      const ecosystemDeps = depsByEcosystem.get(lockFile.ecosystem);
      if (!ecosystemDeps) continue;

      if (transitives.length === 0 && ecosystemDeps.size > 0) {
        // Lock file exists but yielded no transitive info (e.g., go.sum has only checksums,
        // pip requirements.txt has no tree). Mark all deps incomplete and log once per ecosystem.
        if (lockFile.ecosystem === 'go' || lockFile.ecosystem === 'python') {
          for (const [, nodeId] of ecosystemDeps) {
            rawDb.run(
              `UPDATE sec_dependencies SET transitive_status = 'incomplete' WHERE node_id = ?`,
              [nodeId],
            );
            incompleteNodes.push(nodeId);
          }
          // Single debug note per ecosystem — known limitation, not an error.
          logDebug(
            `[sec:integrator] ${lockFile.ecosystem === 'go' ? 'go.sum' : 'requirements.txt'} does not encode a ` +
            `dependency tree — transitive depth unavailable for ${ecosystemDeps.size} ${lockFile.ecosystem} ` +
            `package(s). Direct vulnerability scanning is unaffected.`,
          );
        }
        continue;
      }

      // Build adjacency list from transitive relationships
      const adjacency = new Map<string, Set<string>>();
      for (const { parent, child } of transitives) {
        if (!adjacency.has(parent)) {
          adjacency.set(parent, new Set());
        }
        adjacency.get(parent)!.add(child);
      }

      // BFS from each direct dependency up to maxDepth levels
      // Create depends_on edges only between nodes that exist in our dep graph
      const createdEdges = new Set<string>();

      for (const [pkgName, nodeId] of ecosystemDeps) {
        const visited = new Set<string>([pkgName]);
        let frontier = [pkgName];
        let depth = 0;

        while (frontier.length > 0 && depth < maxDepth) {
          const nextFrontier: string[] = [];
          depth++;

          for (const current of frontier) {
            const children = adjacency.get(current);
            if (!children) continue;

            for (const child of children) {
              if (visited.has(child)) continue;
              visited.add(child);

              // Create depends_on edge if the child is a known dependency node
              const childNodeId = ecosystemDeps.get(child);
              const parentNodeId = current === pkgName ? nodeId : ecosystemDeps.get(current);

              if (parentNodeId && childNodeId) {
                const edgeKey = `${parentNodeId}->${childNodeId}`;
                if (!createdEdges.has(edgeKey)) {
                  const edge: Edge = {
                    source: parentNodeId,
                    target: childNodeId,
                    kind: 'depends_on',
                    confidence: 'inferred',
                    confidenceScore: 1.0,
                  };
                  this.db.insertEdge(edge);
                  createdEdges.add(edgeKey);
                  dependsOnEdgesCreated++;
                }
              }

              nextFrontier.push(child);
            }
          }

          frontier = nextFrontier;
        }
      }
    }

    return { dependsOnEdgesCreated, incompleteNodes };
  }

  /**
   * Remove orphaned Dependency_Nodes and their edges.
   *
   * A Dependency_Node is orphaned if:
   * 1. It has no `declared_in` edges (manifest no longer declares it), OR
   * 2. None of its source manifests still exist on disk
   *
   * Also removes transitive Dependency_Nodes that are no longer reachable from
   * any remaining direct dependency via `depends_on` edges.
   *
   * @param manifestExists - Optional function to check if a manifest path exists.
   *   Defaults to fs.existsSync. Useful for testing.
   */
  async cleanup(manifestExists?: (absolutePath: string) => boolean): Promise<CleanupResult> {
    let nodesRemoved = 0;
    let edgesRemoved = 0;
    const rawDb = this.db.getRawDb();
    const checkExists = manifestExists ?? ((p: string) => fs.existsSync(p));

    // Step 1: Find dependency nodes that are orphaned because they have no
    // declared_in edges (manifest no longer declares them)
    const orphanedByEdge: Array<{ node_id: string }> = rawDb.all(
      `SELECT sd.node_id FROM sec_dependencies sd
       WHERE NOT EXISTS (
         SELECT 1 FROM edges e
         WHERE e.source = sd.node_id AND e.kind = 'declared_in'
       )`,
    );

    const orphanedNodeIds = new Set<string>(orphanedByEdge.map(r => r.node_id));

    // Step 2: Also check if source manifests still exist on disk
    const allDeps: Array<{ node_id: string; source_manifests: string }> = rawDb.all(
      `SELECT node_id, source_manifests FROM sec_dependencies`,
    );

    for (const dep of allDeps) {
      if (orphanedNodeIds.has(dep.node_id)) continue; // already marked

      const sourceManifests: string[] = JSON.parse(dep.source_manifests);
      const hasValidManifest = sourceManifests.some(manifest => {
        const absolutePath = path.isAbsolute(manifest)
          ? manifest
          : path.join(this.projectRoot, manifest);
        return checkExists(absolutePath);
      });

      if (!hasValidManifest) {
        orphanedNodeIds.add(dep.node_id);
      }
    }

    // Step 3: Find transitive Dependency_Nodes no longer reachable from any
    // remaining direct dependency via `depends_on` edges
    const remainingNodeIds = new Set<string>(
      allDeps
        .filter(d => !orphanedNodeIds.has(d.node_id))
        .map(d => d.node_id),
    );

    // BFS from remaining nodes following `depends_on` edges to find all reachable transitives
    const reachableFromDirect = new Set<string>(remainingNodeIds);
    let frontier = [...remainingNodeIds];

    while (frontier.length > 0) {
      const placeholders = frontier.map(() => '?').join(',');
      const nextRows: Array<{ target: string }> = rawDb.all(
        `SELECT DISTINCT target FROM edges WHERE source IN (${placeholders}) AND kind = 'depends_on'`,
        frontier,
      );

      frontier = [];
      for (const row of nextRows) {
        if (!reachableFromDirect.has(row.target)) {
          reachableFromDirect.add(row.target);
          frontier.push(row.target);
        }
      }
    }

    // Any dependency node that is NOT reachable from a remaining direct dependency is also orphaned
    for (const dep of allDeps) {
      if (!orphanedNodeIds.has(dep.node_id) && !reachableFromDirect.has(dep.node_id)) {
        orphanedNodeIds.add(dep.node_id);
      }
    }

    if (orphanedNodeIds.size === 0) {
      return { nodesRemoved: 0, edgesRemoved: 0 };
    }

    // Step 4: Remove orphaned nodes and their edges
    const orphanedIds = [...orphanedNodeIds];

    for (const nodeId of orphanedIds) {
      // Count edges being removed
      const edgeCount = rawDb.get(
        `SELECT COUNT(*) as c FROM edges
         WHERE source = ? OR target = ?`,
        [nodeId, nodeId],
      );
      edgesRemoved += edgeCount?.c ?? 0;

      // Delete edges connected to this node
      rawDb.run('DELETE FROM edges WHERE source = ? OR target = ?', [nodeId, nodeId]);

      // Remove from sec_dependencies (explicit delete before nodes for clarity)
      rawDb.run('DELETE FROM sec_dependencies WHERE node_id = ?', [nodeId]);

      // Remove from the full-text index first, by rowid. It is an external-content table: it reads
      // the node's old text to remove its tokens, so the node must still exist. Deleting the node
      // first left entries behind (tens of thousands after a few syncs) and, by id, scanned the
      // whole table.
      rawDb.run('DELETE FROM nodes_fts WHERE rowid = (SELECT rowid FROM nodes WHERE id = ?)', [nodeId]);

      // Remove from nodes table
      rawDb.run('DELETE FROM nodes WHERE id = ?', [nodeId]);

      nodesRemoved++;
    }

    return { nodesRemoved, edgesRemoved };
  }
}
