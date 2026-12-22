import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import KiroGraph from '../../src/index';
import { DependencyGraphIntegrator } from '../../src/security/integrator';
import { ReachabilityAnalyzer } from '../../src/security/reachability';
import { loadConfig } from '../../src/config';

const SPRING_POM = `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0">
  <modelVersion>4.0.0</modelVersion>
  <groupId>demo</groupId>
  <artifactId>java-reach</artifactId>
  <version>1.0.0</version>
  <dependencies>
    <dependency>
      <groupId>org.springframework</groupId>
      <artifactId>spring-beans</artifactId>
      <version>5.3.17</version>
    </dependency>
  </dependencies>
</project>
`;

const service = (modifier: string) => `import org.springframework.beans.factory.BeanFactory;
import org.springframework.beans.factory.support.DefaultListableBeanFactory;

public class Service {
    ${modifier}BeanFactory make() {
        return new DefaultListableBeanFactory();
    }
}
`;

/** A class that only keeps the dependency's type in a field, and uses it in no method. */
const fieldHolder = (classModifier: string) => `import org.springframework.beans.factory.BeanFactory;

${classModifier}class Holder {
    private final BeanFactory factory;

    Holder(BeanFactory factory) {
        this.factory = factory;
    }
}
`;

let root: string;
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

/** Index a Maven project with the given Java sources, then ask reachability about one CVE. */
async function verdictFor(sources: Record<string, string>): Promise<string | undefined> {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-java-reach-'));
  fs.writeFileSync(path.join(root, 'pom.xml'), SPRING_POM);
  fs.mkdirSync(path.join(root, 'src'));
  for (const [name, text] of Object.entries(sources)) fs.writeFileSync(path.join(root, 'src', name), text);
  // No network: auto-enrichment off. The vulnerability is recorded below, by hand.
  const kg = await KiroGraph.init(root, { enableSecurity: true, enableArchitecture: true, securityAutoEnrich: false });
  try {
    await kg.indexAll();
    const db = kg.getDatabase();
    const raw = db.getRawDb();
    const dep = raw.get(`SELECT node_id FROM sec_dependencies WHERE package_name = 'org.springframework:spring-beans'`);
    expect(dep).toBeDefined();
    const vulnId = 'vuln:CVE-2022-22965';
    raw.run(`INSERT INTO nodes (id, kind, name, qualified_name, file_path, language, start_line, end_line, start_column, end_column, updated_at)
             VALUES (?, 'vulnerability', 'CVE-2022-22965', 'CVE-2022-22965', 'CVE-2022-22965', 'unknown', 0, 0, 0, 0, 0)`, [vulnId]);
    raw.run(`INSERT INTO sec_vulnerabilities (node_id, cve_id, severity_score, affected_ranges, source_database)
             VALUES (?, 'CVE-2022-22965', 9.8, '[]', 'osv')`, [vulnId]);
    raw.run(`INSERT INTO edges (source, target, kind) VALUES (?, ?, 'has_vulnerability')`, [dep.node_id, vulnId]);
    await new DependencyGraphIntegrator(db, root).integrate();
    const result = await new ReachabilityAnalyzer(db, await loadConfig(root)).analyze(vulnId);
    return result.verdict;
  } finally {
    kg.close();
  }
}

describe('Maven reachability through Java sources', () => {
  it('is affected when a public method of the project uses the dependency', async () => {
    expect(await verdictFor({ 'Service.java': service('public ') })).toBe('affected');
  });

  it('is under_investigation (non_public_use) when the only use is in non-public code', async () => {
    expect(await verdictFor({ 'Service.java': service('') })).toBe('under_investigation');
  });

  it('is affected when a public class keeps the dependency in a field', async () => {
    expect(await verdictFor({ 'Holder.java': fieldHolder('public ') })).toBe('affected');
  });

  it('is under_investigation when a non-public class only keeps it in a field', async () => {
    expect(await verdictFor({ 'Holder.java': fieldHolder('') })).toBe('under_investigation');
  });
});

describe('Java extraction for reachability', () => {
  it('marks public members as exported and records the types a method uses', async () => {
    const { extractFile } = await import('../../src/extraction/extractor');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-java-extract-'));
    try {
      const file = path.join(dir, 'Service.java');
      fs.writeFileSync(file, service('public '));
      const result = await extractFile(file, dir, fs.readFileSync(file, 'utf8'));
      expect(result).not.toBeNull();
      const make = result!.nodes.find(n => n.kind === 'method' && n.name === 'make')!;
      expect(make.visibility).toBe('public');
      expect(make.isExported).toBe(false);
      const refs = result!.unresolvedRefs.filter(r => r.sourceId === make.id).map(r => r.refName);
      expect(refs).toEqual(expect.arrayContaining(['BeanFactory', 'DefaultListableBeanFactory']));

      fs.writeFileSync(file, service(''));
      const hidden = await extractFile(file, dir, fs.readFileSync(file, 'utf8'));
      expect(hidden!.nodes.find(n => n.kind === 'method' && n.name === 'make')!.visibility).toBeUndefined();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('records the types of a class field on the class, not on its methods', async () => {
    const { extractFile } = await import('../../src/extraction/extractor');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-java-field-'));
    try {
      const file = path.join(dir, 'Holder.java');
      fs.writeFileSync(file, fieldHolder('public '));
      const result = await extractFile(file, dir, fs.readFileSync(file, 'utf8'));
      const cls = result!.nodes.find(n => n.kind === 'class' && n.name === 'Holder')!;
      expect(cls.visibility).toBe('public');
      const refs = result!.unresolvedRefs.filter(r => r.sourceId === cls.id).map(r => r.refName);
      expect(refs).toContain('BeanFactory');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

const kotlinService = (modifier: string) => `import org.springframework.beans.factory.BeanFactory
import org.springframework.beans.factory.support.DefaultListableBeanFactory

class Service {
    ${modifier}fun make(): BeanFactory {
        return DefaultListableBeanFactory()
    }
}
`;

const kotlinHolder = (classModifier: string) => `import org.springframework.beans.factory.BeanFactory

${classModifier}class Holder(private val factory: BeanFactory)
`;

describe('Kotlin reachability through Kotlin sources', () => {
  it('is affected when a public-by-default function uses the dependency', async () => {
    expect(await verdictFor({ 'Service.kt': kotlinService('') })).toBe('affected');
  });

  it('is under_investigation when the only use is in a private function', async () => {
    expect(await verdictFor({ 'Service.kt': kotlinService('private ') })).toBe('under_investigation');
  });

  it('is affected when a public class keeps the dependency in its primary constructor', async () => {
    expect(await verdictFor({ 'Holder.kt': kotlinHolder('') })).toBe('affected');
  });

  it('is under_investigation when the class holding it is private', async () => {
    expect(await verdictFor({ 'Holder.kt': kotlinHolder('private ') })).toBe('under_investigation');
  });
});

describe('Kotlin extraction for reachability', () => {
  it('makes members public by default, and records the types and calls of a function', async () => {
    const { extractFile } = await import('../../src/extraction/extractor');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-kt-extract-'));
    try {
      const file = path.join(dir, 'Service.kt');
      fs.writeFileSync(file, kotlinService(''));
      const result = await extractFile(file, dir, fs.readFileSync(file, 'utf8'));
      const make = result!.nodes.find(n => n.name === 'make')!;
      expect(make.visibility).toBe('public');
      const refs = result!.unresolvedRefs.filter(r => r.sourceId === make.id).map(r => r.refName);
      expect(refs).toEqual(expect.arrayContaining(['BeanFactory', 'DefaultListableBeanFactory']));

      fs.writeFileSync(file, kotlinService('private '));
      const hidden = await extractFile(file, dir, fs.readFileSync(file, 'utf8'));
      expect(hidden!.nodes.find(n => n.name === 'make')!.visibility).toBeUndefined();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

const scalaService = (modifier: string) => `import org.springframework.beans.factory.BeanFactory
import org.springframework.beans.factory.support.DefaultListableBeanFactory

class Service {
  ${modifier}def make(): BeanFactory = {
    new DefaultListableBeanFactory()
  }
}
`;

const scalaHolder = (classModifier: string) => `import org.springframework.beans.factory.BeanFactory

${classModifier}class Holder(factory: BeanFactory)
`;

describe('Scala reachability through Scala sources', () => {
  it('is affected when a public-by-default method uses the dependency', async () => {
    expect(await verdictFor({ 'Service.scala': scalaService('') })).toBe('affected');
  });

  it('is under_investigation when the only use is in a private method', async () => {
    expect(await verdictFor({ 'Service.scala': scalaService('private ') })).toBe('under_investigation');
  });

  it('is affected when a public class keeps the dependency in its constructor parameters', async () => {
    expect(await verdictFor({ 'Holder.scala': scalaHolder('') })).toBe('affected');
  });

  it('is under_investigation when the class holding it is private', async () => {
    expect(await verdictFor({ 'Holder.scala': scalaHolder('private ') })).toBe('under_investigation');
  });

  it('links a name brought in by a renaming selector import, under its local name', async () => {
    // In Scala, { X => Y } brings Y into scope, so the code uses Dlbf
    const selector = `import org.springframework.beans.factory.support.{DefaultListableBeanFactory => Dlbf, _}

class Service {
  def make(): Any = {
    new Dlbf()
  }
}
`;
    expect(await verdictFor({ 'Service.scala': selector })).toBe('affected');
  });
});

describe('jvmImportLocalNames', () => {
  it('gives the name a file uses for a plain, a selector and a wildcard import', async () => {
    const { jvmImportLocalNames } = await import('../../src/security/integrator');
    expect(jvmImportLocalNames('org.a.B')).toEqual(['B']);
    expect(jvmImportLocalNames('org.a.*')).toEqual([]);
    expect(jvmImportLocalNames('org.a.{B => C, D, _}')).toEqual(['C', 'D']);
    expect(jvmImportLocalNames('org.a.{B => _, E}')).toEqual(['E']);
  });
});

/**
 * A wildcard links to the classes a jar lists, so these tests need a jar. It is built in a temporary
 * home directory (HOME), which the jar lookup uses, so the real ~/.m2 is not touched.
 */
function useFakeJarHome(): void {
  let realHome: string | undefined;
  let fakeHome = '';
  beforeEach(() => {
    realHome = process.env.HOME;
    fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-fake-home-'));
    const jarDir = path.join(fakeHome, '.m2', 'repository', 'org', 'springframework', 'spring-beans', '5.3.17');
    const classes = path.join(fakeHome, 'classes');
    fs.mkdirSync(path.join(classes, 'org', 'springframework', 'beans', 'factory', 'support'), { recursive: true });
    fs.writeFileSync(path.join(classes, 'org', 'springframework', 'beans', 'factory', 'BeanFactory.class'), '');
    fs.writeFileSync(path.join(classes, 'org', 'springframework', 'beans', 'factory', 'support', 'DefaultListableBeanFactory.class'), '');
    // A Kotlin facade: a top-level function of the package, compiled by javac from a Java stand-in
    const src = path.join(fakeHome, 'src', 'org', 'springframework', 'beans', 'factory');
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(path.join(src, 'UtilsKt.java'), 'package org.springframework.beans.factory;\npublic class UtilsKt {\n  public static void helperFn() {}\n  static void hidden() {}\n}\n');
    // A Scala package object with an implicit conversion: a one-parameter def returning RichBean. Named
    // package$, the class file a Scala package object compiles to.
    fs.writeFileSync(path.join(src, 'RichBean.java'), 'package org.springframework.beans.factory;\npublic class RichBean {\n  public void doThing() {}\n  void hiddenThing() {}\n}\n');
    fs.writeFileSync(path.join(src, 'package$.java'), 'package org.springframework.beans.factory;\npublic class package$ {\n  public static RichBean RichBean(Object x) { return new RichBean(); }\n}\n');
    execFileSync('javac', ['-d', classes, path.join(src, 'UtilsKt.java'), path.join(src, 'RichBean.java'), path.join(src, 'package$.java')]);
    fs.mkdirSync(jarDir, { recursive: true });
    execFileSync('zip', ['-qr', path.join(jarDir, 'spring-beans-5.3.17.jar'), 'org'], { cwd: classes });
    process.env.HOME = fakeHome;
  });
  afterEach(() => {
    process.env.HOME = realHome;
    fs.rmSync(fakeHome, { recursive: true, force: true });
  });
}

describe('wildcard imports and member calls', () => {
  useFakeJarHome();

  it('Kotlin: a wildcard import links the type names the file uses from that package', async () => {
    const src = `import org.springframework.beans.factory.*

class Service {
    fun make(): BeanFactory = TODO()
}
`;
    expect(await verdictFor({ 'Service.kt': src })).toBe('affected');
  });

  it('Scala: a wildcard import (org.a._) links the names the file uses', async () => {
    const src = `import org.springframework.beans.factory._

class Service {
  def make(): BeanFactory = null
}
`;
    expect(await verdictFor({ 'Service.scala': src })).toBe('affected');
  });

  it('a wildcard links nothing when the file uses no class of that package', async () => {
    const src = `import org.springframework.beans.factory.*

class Service {
    fun make(): String = "x"
}
`;
    expect(await verdictFor({ 'Service.kt': src })).not.toBe('affected');
  });

  it('Kotlin: a member call x.foo() links to an explicit import of foo', async () => {
    const src = `import org.springframework.beans.factory.getBeanFactory

fun make(x: Any) {
    x.getBeanFactory()
}
`;
    expect(await verdictFor({ 'Service.kt': src })).toBe('affected');
  });
});

describe('jvmWildcardPackage', () => {
  it('gives the package of a wildcard, and nothing for a named import', async () => {
    const { jvmWildcardPackage } = await import('../../src/security/integrator');
    expect(jvmWildcardPackage('org.a.*')).toBe('org.a');
    expect(jvmWildcardPackage('org.a._')).toBe('org.a');
    expect(jvmWildcardPackage('org.a.')).toBe('org.a');
    expect(jvmWildcardPackage('org.a.{B, _}')).toBe('org.a');
    expect(jvmWildcardPackage('org.a.B')).toBeNull();
    expect(jvmWildcardPackage('org.a.{B => C, D}')).toBeNull();
  });
});

describe('top-level names and the Maven Central jar', () => {
  it('reads the public methods of a class file, and no constructor or private method', async () => {
    const { classMethodNames } = await import('../../src/security/integrator');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-classfile-'));
    try {
      fs.writeFileSync(path.join(dir, 'UtilsKt.java'), 'public class UtilsKt {\n  public static void helperFn() {}\n  static void hidden() {}\n  public UtilsKt() {}\n}\n');
      execFileSync('javac', ['-d', dir, path.join(dir, 'UtilsKt.java')]);
      const names = classMethodNames(fs.readFileSync(path.join(dir, 'UtilsKt.class')));
      expect(names.has('helperFn')).toBe(true);
      expect(names.has('hidden')).toBe(false);
      expect(names.has('<init>')).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('builds the Maven Central URL of a jar, and refuses a coordinate that is not a plain name', async () => {
    const { mavenCentralJarUrl } = await import('../../src/security/integrator');
    expect(mavenCentralJarUrl('org.springframework', 'spring-beans', '5.3.17'))
      .toBe('https://repo1.maven.org/maven2/org/springframework/spring-beans/5.3.17/spring-beans-5.3.17.jar');
    expect(mavenCentralJarUrl('org.x', '../evil', '1.0')).toBeNull();
    expect(mavenCentralJarUrl('org.x', 'a', '1.0/../../b')).toBeNull();
  });
});

describe('wildcard imports reach top-level functions', () => {
  useFakeJarHome();

  it('Kotlin: a call to a top-level function of a wildcard package links to the wildcard', async () => {
    const src = `import org.springframework.beans.factory.*

fun make() {
    helperFn()
}
`;
    expect(await verdictFor({ 'Service.kt': src })).toBe('affected');
  });

  it('a private function of the package is not a name the wildcard brings in', async () => {
    const src = `import org.springframework.beans.factory.*

fun make() {
    hidden()
}
`;
    expect(await verdictFor({ 'Service.kt': src })).not.toBe('affected');
  });
});

describe('Scala implicit conversions', () => {
  useFakeJarHome();

  it('a member call links to a wildcard import of the package whose conversion gives its class', async () => {
    const src = `import org.springframework.beans.factory._

class Service {
  def make(x: Any): Unit = x.doThing()
}
`;
    expect(await verdictFor({ 'Service.scala': src })).toBe('affected');
  });

  it('a member call links to an explicit import of the converted class', async () => {
    const src = `import org.springframework.beans.factory.RichBean

class Service {
  def make(x: Any): Unit = x.doThing()
}
`;
    expect(await verdictFor({ 'Service.scala': src })).toBe('affected');
  });

  it('a member that the converted class does not have links to nothing', async () => {
    const src = `import org.springframework.beans.factory._

class Service {
  def make(x: Any): Unit = x.somethingElse()
}
`;
    expect(await verdictFor({ 'Service.scala': src })).not.toBe('affected');
  });

  it('a private member of the converted class is not reached', async () => {
    const src = `import org.springframework.beans.factory._

class Service {
  def make(x: Any): Unit = x.hiddenThing()
}
`;
    expect(await verdictFor({ 'Service.scala': src })).not.toBe('affected');
  });

  it('without the import, a member call reaches nothing', async () => {
    const src = `class Service {
  def make(x: Any): Unit = x.doThing()
}
`;
    expect(await verdictFor({ 'Service.scala': src })).not.toBe('affected');
  });
});
