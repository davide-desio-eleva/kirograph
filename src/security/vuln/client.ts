/**
 * VulnerabilityDatabaseClient
 *
 * Orchestrates vulnerability enrichment by querying configured databases,
 * merging and deduplicating results by CVE identifier, creating Vulnerability_Nodes
 * linked to affected Dependency_Nodes, and handling unreachable databases gracefully.
 *
 * Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.7
 */

import type { GraphDatabase } from '../../db/database';
import type { Edge } from '../../types';
import type { CVERecord, EnrichmentResult } from '../types';
import type { VulnDatabaseAdapter, BatchQuery } from './types';
import { logError, logWarn } from '../../errors';
import { EpssClient } from './epss-client';
import { KevClient } from './kev-client';

const BATCH_CHUNK_SIZE = 1000;

/**
 * Compute a combined risk score (0.0–10.0) for a vulnerability.
 *
 * Formula:
 *   risk = reachability_factor × (0.4 × cvss_normalized + 0.6 × exploitation) × staleness_bonus
 *   scaled to 0–10: min(risk × 10, 10.0)
 *   exploitation = 1.0 when the CVE is listed in CISA KEV (known to be exploited), else its EPSS
 *
 * @param cvss        - CVSS base score (0.0–10.0), null treated as 5.0
 * @param epss        - EPSS exploitation probability (0.0–1.0), null treated as 0.0
 * @param verdict     - Reachability verdict or null/undefined
 * @param staleness   - Dependency staleness score (0.0–1.0), null treated as 0.0
 * @param kev         - Listed in CISA KEV
 */
export function computeRiskScore(
  cvss: number | null | undefined,
  epss: number | null | undefined,
  verdict: string | null | undefined,
  staleness: number | null | undefined,
  kev?: boolean | null,
): number {
  const cvssNormalized = (cvss ?? 5.0) / 10.0;
  const epssValue = kev ? 1.0 : (epss ?? 0.0);

  let reachabilityFactor: number;
  if (verdict === 'affected') {
    reachabilityFactor = 1.0;
  } else if (verdict === 'under_investigation') {
    reachabilityFactor = 0.5;
  } else if (verdict === 'not_affected') {
    reachabilityFactor = 0.1;
  } else {
    // no verdict
    reachabilityFactor = 0.3;
  }

  const stalenessBonus = 1.0 + ((staleness ?? 0) * 0.2);

  const raw = reachabilityFactor * (0.4 * cvssNormalized + 0.6 * epssValue) * stalenessBonus;
  return Math.min(raw * 10, 10.0);
}

/**
 * Dependency row from sec_dependencies table.
 */
interface DependencyRow {
  node_id: string;
  ecosystem: string;
  package_name: string;
  resolved_version: string | null;
  declared_constraint: string;
}

export class VulnerabilityDatabaseClient {
  private readonly adapters: VulnDatabaseAdapter[];
  private readonly db: GraphDatabase;
  private readonly timeoutMs: number;
  private readonly projectRoot?: string;

  constructor(
    adapters: VulnDatabaseAdapter[],
    db: GraphDatabase,
    timeoutMs: number = 30000,
    projectRoot?: string,
  ) {
    this.adapters = adapters;
    this.db = db;
    this.timeoutMs = timeoutMs;
    this.projectRoot = projectRoot;
  }

  /**
   * Enrich all Dependency_Nodes with vulnerability data.
   *
   * Uses batch queries (up to 1000 per HTTP request) when the adapter supports
   * `queryBatch`. Falls back to sequential single queries per dependency if batch
   * is unavailable or fails. Results are deduplicated by CVE ID across adapters.
   */
  async enrichAll(): Promise<EnrichmentResult> {
    const rawDb = this.db.getRawDb();
    const result: EnrichmentResult = {
      vulnerabilitiesFound: 0,
      dependenciesChecked: 0,
      errors: [],
      staleNodes: [],
    };

    const depRows: DependencyRow[] = rawDb.all(
      `SELECT node_id, ecosystem, package_name, resolved_version, declared_constraint
       FROM sec_dependencies`,
    );

    // Filter out deps with no usable version
    const queryableDeps = depRows.filter(d => d.resolved_version || d.declared_constraint);

    for (const adapter of this.adapters) {
      if (adapter.queryBatch) {
        await this.enrichAllBatch(adapter as typeof adapter & Required<Pick<typeof adapter, 'queryBatch'>>, queryableDeps, result);
      } else {
        await this.enrichAllSequential(adapter, queryableDeps, result);
      }
    }

    // Record lastVulnCheck for all queried deps (do once, after all adapters)
    const now = Date.now();
    for (const dep of queryableDeps) {
      rawDb.run(
        `UPDATE sec_dependencies SET last_vuln_check = ? WHERE node_id = ?`,
        [now, dep.node_id],
      );
    }
    result.dependenciesChecked = queryableDeps.length;

    // A package name can resolve to more than one distinct version in the
    // same tree (npm's nested node_modules layout); the query above only
    // checked whichever single version got recorded on the Dependency_Node.
    // Check the other installed copies too, without changing what's stored.
    await this.enrichDuplicateVersions(rawDb, queryableDeps, result);

    // Enrich stored vulnerabilities with EPSS scores and CISA KEV status
    await this.enrichEpss(rawDb);
    await this.enrichKev(rawDb);

    // Compute combined risk scores after all enrichment is done
    await this.computeRiskScores(rawDb);

    return result;
  }

  /**
   * Fetch EPSS scores for all stored vulnerabilities and update the database.
   */
  private async enrichEpss(rawDb: any): Promise<void> {
    try {
      const cveRows: Array<{ cve_id: string }> = rawDb.all(
        `SELECT cve_id FROM sec_vulnerabilities`,
      );

      if (cveRows.length === 0) {
        return;
      }

      const cveIds = cveRows.map(r => r.cve_id);
      const epssClient = new EpssClient();
      const scores = await epssClient.fetchScores(cveIds);

      if (scores.size === 0) {
        return;
      }

      const fetchedAt = Date.now();
      for (const [cveId, { score, percentile }] of scores) {
        rawDb.run(
          `UPDATE sec_vulnerabilities SET epss_score = ?, epss_percentile = ?, epss_fetched_at = ? WHERE cve_id = ?`,
          [score, percentile, fetchedAt, cveId],
        );
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      logWarn(`[sec:epss] EPSS enrichment failed (non-critical): ${msg}`);
    }
  }

  /**
   * Mark which stored vulnerabilities are listed in CISA KEV, with the date each was added.
   * Every stored CVE is set: a CVE that has left the catalog is unmarked. A failed download leaves
   * the marks as they were.
   */
  private async enrichKev(rawDb: any): Promise<void> {
    try {
      const catalog = await new KevClient().fetchCatalog();
      if (catalog.size === 0) return;
      const cveRows: Array<{ cve_id: string }> = rawDb.all(`SELECT cve_id FROM sec_vulnerabilities`);
      for (const { cve_id } of cveRows) {
        const entry = catalog.get(cve_id.toUpperCase());
        rawDb.run(
          `UPDATE sec_vulnerabilities SET kev = ?, kev_date_added = ? WHERE cve_id = ?`,
          [entry ? 1 : 0, entry?.dateAdded ?? null, cve_id],
        );
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      logWarn(`[sec:kev] KEV enrichment failed (non-critical): ${msg}`);
    }
  }

  /**
   * Compute and persist combined risk scores for all stored vulnerabilities.
   * Called after EPSS and KEV enrichment so their values are up to date.
   */
  private async computeRiskScores(rawDb: any): Promise<void> {
    const rows: Array<{
      node_id: string;
      severity_score: number | null;
      epss_score: number | null;
      kev: number | null;
      verdict: string | null;
      staleness_score: number | null;
    }> = rawDb.all(`
      SELECT v.node_id, v.severity_score, v.epss_score, v.kev,
             r.verdict,
             d.staleness_score
      FROM sec_vulnerabilities v
      LEFT JOIN edges e ON e.target = v.node_id AND e.kind = 'has_vulnerability'
      LEFT JOIN sec_dependencies d ON d.node_id = e.source
      LEFT JOIN sec_reachability r ON r.vulnerability_node_id = v.node_id
    `);
    for (const row of rows) {
      const score = computeRiskScore(row.severity_score, row.epss_score, row.verdict, row.staleness_score, row.kev === 1);
      rawDb.run(`UPDATE sec_vulnerabilities SET risk_score = ? WHERE node_id = ?`, [score, row.node_id]);
    }
  }

  /**
   * Batch enrichment path: groups deps into chunks of BATCH_CHUNK_SIZE and sends
   * one HTTP request per chunk. Falls back to sequential on batch failure.
   */
  private async enrichAllBatch(
    adapter: VulnDatabaseAdapter & Required<Pick<VulnDatabaseAdapter, 'queryBatch'>>,
    deps: DependencyRow[],
    result: EnrichmentResult,
  ): Promise<void> {
    const rawDb = this.db.getRawDb();

    for (let i = 0; i < deps.length; i += BATCH_CHUNK_SIZE) {
      const chunk = deps.slice(i, i + BATCH_CHUNK_SIZE);
      const queries: BatchQuery[] = chunk.map(dep => ({
        ecosystem: dep.ecosystem,
        packageName: dep.package_name,
        version: dep.resolved_version || dep.declared_constraint,
      }));

      let batchResults: Array<CVERecord[]>;
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
        try {
          batchResults = await adapter.queryBatch(queries, controller.signal);
        } finally {
          clearTimeout(timeout);
        }
      } catch (error: unknown) {
        // Batch failed — fall back to sequential for this chunk
        const msg = error instanceof Error ? error.message : String(error);
        logWarn(`[sec:vuln] ${adapter.name} batch query failed (${msg}), falling back to sequential for chunk of ${chunk.length}`);
        await this.enrichAllSequential(adapter, chunk, result);
        continue;
      }

      for (let j = 0; j < chunk.length; j++) {
        const dep = chunk[j]!;
        const cveRecords = batchResults[j] ?? [];
        const uniqueCves = this.deduplicateByCveId(cveRecords);
        for (const cve of uniqueCves) {
          this.upsertVulnerabilityNode(rawDb, cve, dep.node_id);
          result.vulnerabilitiesFound++;
        }
      }
    }
  }

  /**
   * Sequential enrichment path: queries one dependency at a time.
   * Used when the adapter does not support queryBatch, or as a fallback.
   */
  private async enrichAllSequential(
    adapter: VulnDatabaseAdapter,
    deps: DependencyRow[],
    result: EnrichmentResult,
  ): Promise<void> {
    const rawDb = this.db.getRawDb();

    for (const dep of deps) {
      const version = dep.resolved_version || dep.declared_constraint;
      const cveRecords = await this.queryAdaptersForDependency(dep, version, result, [adapter]);
      const uniqueCves = this.deduplicateByCveId(cveRecords);
      for (const cve of uniqueCves) {
        this.upsertVulnerabilityNode(rawDb, cve, dep.node_id);
        result.vulnerabilitiesFound++;
      }
    }
  }

  /**
   * Check every other distinct resolved version of a package that npm's
   * nested node_modules layout may have installed alongside the one
   * recorded on its Dependency_Node — e.g. `qs@6.16.0` at the top level and
   * a separately-nested `qs@6.15.3` under `body-parser`. Only the recorded
   * version gets queried by the normal enrichment pass above; a vulnerable
   * copy at a different version would otherwise go undetected even though
   * it's genuinely installed.
   *
   * Doesn't change what's stored as `resolved_version` — any vulnerability
   * found against an alternate version is linked to the same
   * Dependency_Node the same way `enrichAllBatch`/`enrichAllSequential` do.
   * npm-only for now (see `findNpmDuplicateVersions`); best-effort — a
   * missing or unparseable lock file just means this pass finds nothing.
   */
  private async enrichDuplicateVersions(
    rawDb: any,
    deps: DependencyRow[],
    result: EnrichmentResult,
  ): Promise<void> {
    if (!this.projectRoot) return;
    const npmDeps = deps.filter(d => d.ecosystem === 'npm');
    if (npmDeps.length === 0) return;

    let duplicates: Map<string, Set<string>>;
    try {
      const { findNpmDuplicateVersions } = await import('../manifest/plugins/npm');
      duplicates = findNpmDuplicateVersions(this.projectRoot);
    } catch {
      return;
    }
    if (duplicates.size === 0) return;

    for (const dep of npmDeps) {
      const versions = duplicates.get(dep.package_name);
      if (!versions) continue;

      const alreadyChecked = dep.resolved_version || dep.declared_constraint;
      for (const version of versions) {
        if (version === alreadyChecked) continue;

        const cveRecords = await this.queryAdaptersForDependency(dep, version, result);
        const uniqueCves = this.deduplicateByCveId(cveRecords);
        for (const cve of uniqueCves) {
          this.upsertVulnerabilityNode(rawDb, cve, dep.node_id);
          result.vulnerabilitiesFound++;
        }
      }
    }
  }

  /**
   * Enrich a single Dependency_Node with vulnerability data.
   *
   * @param dependencyNodeId - The node ID of the dependency to enrich
   * @returns Array of CVE records found for this dependency
   */
  async enrichOne(dependencyNodeId: string): Promise<CVERecord[]> {
    const rawDb = this.db.getRawDb();

    const dep: DependencyRow | undefined = rawDb.get(
      `SELECT node_id, ecosystem, package_name, resolved_version, declared_constraint
       FROM sec_dependencies WHERE node_id = ?`,
      [dependencyNodeId],
    );

    if (!dep) {
      return [];
    }

    const version = dep.resolved_version || dep.declared_constraint;
    if (!version) {
      return [];
    }

    const enrichResult: EnrichmentResult = {
      vulnerabilitiesFound: 0,
      dependenciesChecked: 0,
      errors: [],
      staleNodes: [],
    };

    const cveRecords = await this.queryAdaptersForDependency(
      dep,
      version,
      enrichResult,
    );

    // Deduplicate by CVE ID
    const uniqueCves = this.deduplicateByCveId(cveRecords);

    // Create Vulnerability_Nodes and edges
    for (const cve of uniqueCves) {
      this.upsertVulnerabilityNode(rawDb, cve, dep.node_id);
    }

    // Record lastVulnCheck timestamp
    const now = Date.now();
    rawDb.run(
      `UPDATE sec_dependencies SET last_vuln_check = ? WHERE node_id = ?`,
      [now, dep.node_id],
    );

    return uniqueCves;
  }

  /**
   * Query a set of adapters for a single dependency.
   * Handles timeouts and unreachable databases gracefully.
   * Defaults to all configured adapters when adapterList is omitted.
   */
  private async queryAdaptersForDependency(
    dep: DependencyRow,
    version: string,
    result: EnrichmentResult,
    adapterList: VulnDatabaseAdapter[] = this.adapters,
  ): Promise<CVERecord[]> {
    const allRecords: CVERecord[] = [];
    let hadError = false;

    for (const adapter of adapterList) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

        try {
          const records = await adapter.query(
            dep.ecosystem,
            dep.package_name,
            version,
            controller.signal,
          );
          allRecords.push(...records);
        } finally {
          clearTimeout(timeout);
        }
      } catch (error: unknown) {
        // Handle unreachable database (Requirement 3.5)
        hadError = true;
        const errorMessage = error instanceof Error ? error.message : String(error);
        logError(
          `[sec:vuln] Failed to query ${adapter.name} for ${dep.package_name}@${version}: ${errorMessage}`,
        );

        result.errors.push({
          dependency: dep.package_name,
          database: adapter.name,
          error: errorMessage,
        });

        // Set vulnDataStale flag on the dependency node
        this.markDependencyStale(dep.node_id, result);
      }
    }

    // Every adapter answered without error: the dependency's vuln data is fresh
    // again, so clear any stale flag a previous failed run left behind. Without
    // this, one offline/flaky run marks a dependency stale permanently — no
    // later successful sync ever resets it.
    if (!hadError) {
      this.clearDependencyStale(dep.node_id, result);
    }

    return allRecords;
  }

  /**
   * Mark a dependency node as having stale vulnerability data.
   * Retains cached data but sets the stale flag with timestamp.
   */
  private markDependencyStale(nodeId: string, result: EnrichmentResult): void {
    const rawDb = this.db.getRawDb();
    const now = Date.now();

    rawDb.run(
      `UPDATE sec_dependencies
       SET vuln_data_stale = 1, vuln_data_stale_since = ?
       WHERE node_id = ?`,
      [now, nodeId],
    );

    if (!result.staleNodes.includes(nodeId)) {
      result.staleNodes.push(nodeId);
    }

    logWarn(
      `[sec:vuln] Vulnerability data marked stale for dependency node ${nodeId}`,
    );
  }

  /**
   * Clear the stale-vulnerability-data flag on a dependency node after a
   * successful query. Paired with markDependencyStale: without a reset path, a
   * dependency flagged stale by one failed (e.g. offline) run would stay stale
   * forever, even after many successful online syncs.
   */
  private clearDependencyStale(nodeId: string, result: EnrichmentResult): void {
    const rawDb = this.db.getRawDb();

    rawDb.run(
      `UPDATE sec_dependencies
       SET vuln_data_stale = 0, vuln_data_stale_since = NULL
       WHERE node_id = ? AND vuln_data_stale = 1`,
      [nodeId],
    );

    const idx = result.staleNodes.indexOf(nodeId);
    if (idx !== -1) {
      result.staleNodes.splice(idx, 1);
    }
  }

  /**
   * Deduplicate CVE records by their ID.
   * When the same CVE is reported by multiple databases, keep the first occurrence.
   */
  private deduplicateByCveId(records: CVERecord[]): CVERecord[] {
    const seen = new Map<string, CVERecord>();
    for (const record of records) {
      if (!seen.has(record.id)) {
        seen.set(record.id, record);
      }
    }
    return [...seen.values()];
  }

  /**
   * Create or update a Vulnerability_Node and link it to the affected dependency.
   *
   * - Creates a node in `nodes` table with kind='vulnerability', ID format `vuln:<cve_id>`
   * - Inserts a row in `sec_vulnerabilities` with CVE metadata
   * - Creates a `has_vulnerability` edge from the Dependency_Node to the Vulnerability_Node
   */
  private upsertVulnerabilityNode(
    rawDb: any,
    cve: CVERecord,
    dependencyNodeId: string,
  ): void {
    const vulnNodeId = `vuln:${cve.id}`;
    const now = Date.now();

    // Truncate summary to 500 characters (Requirement 3.3)
    const summary = cve.summary.length > 500
      ? cve.summary.slice(0, 500)
      : cve.summary;

    // Determine source database from the first adapter that returned this CVE
    // (in practice, the adapter name is not stored on CVERecord, so we use
    // the first configured adapter's name as the source)
    const sourceDatabase = this.adapters.length > 0 ? this.adapters[0].name : 'unknown';

    // Upsert into nodes table
    rawDb.run(
      `INSERT OR REPLACE INTO nodes
        (id, kind, name, qualified_name, file_path, language,
         start_line, end_line, start_column, end_column,
         is_exported, is_async, is_static, is_abstract, updated_at)
       VALUES (?, 'vulnerability', ?, ?, '', 'unknown', 0, 0, 0, 0, 0, 0, 0, 0, ?)`,
      [vulnNodeId, cve.id, cve.id, now],
    );

    // Upsert into sec_vulnerabilities table
    const affectedRangesJson = JSON.stringify(cve.affectedVersionRanges);
    rawDb.run(
      `INSERT OR REPLACE INTO sec_vulnerabilities
        (node_id, cve_id, severity_score, affected_ranges, fixed_version, summary, source_database)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        vulnNodeId,
        cve.id,
        cve.severity,
        affectedRangesJson,
        cve.fixedVersion ?? null,
        summary,
        sourceDatabase,
      ],
    );

    // Create has_vulnerability edge from Dependency_Node to Vulnerability_Node
    const edge: Edge = {
      source: dependencyNodeId,
      target: vulnNodeId,
      kind: 'has_vulnerability',
      confidence: 'extracted',
      confidenceScore: 1.0,
    };
    this.db.insertEdge(edge);
  }
}
