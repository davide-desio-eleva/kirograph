import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { GraphDatabase } from '../src/db/database';
import { VulnerabilityDatabaseClient } from '../src/security/vuln/client';

describe('CISA KEV enrichment', () => {
  let dir: string;
  let db: GraphDatabase;
  let client: VulnerabilityDatabaseClient;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-kev-'));
    db = new GraphDatabase(dir);
    db.applySecuritySchema();
    client = new VulnerabilityDatabaseClient([], db);
    const raw = db.getRawDb();
    raw.run('PRAGMA foreign_keys=OFF');
    for (const [id, cve] of [['n1', 'CVE-2021-44228'], ['n2', 'CVE-2020-0001']]) {
      raw.run(
        `INSERT INTO sec_vulnerabilities (node_id, cve_id, severity_score, affected_ranges, source_database)
         VALUES (?, ?, 9.0, '[]', 'osv')`,
        [id, cve],
      );
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const stubFeed = (feed: unknown) =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(feed), { status: 200 })));

  it('marks the listed CVEs with their date, and unmarks the others', async () => {
    const raw = db.getRawDb();
    raw.run(`UPDATE sec_vulnerabilities SET kev = 1 WHERE cve_id = 'CVE-2020-0001'`); // left the catalog
    stubFeed({ vulnerabilities: [{ cveID: 'CVE-2021-44228', dateAdded: '2021-12-10' }] });

    await (client as any).enrichKev(raw);

    const rows = raw.all(`SELECT cve_id, kev, kev_date_added FROM sec_vulnerabilities ORDER BY cve_id`);
    expect(rows).toEqual([
      { cve_id: 'CVE-2020-0001', kev: 0, kev_date_added: null },
      { cve_id: 'CVE-2021-44228', kev: 1, kev_date_added: '2021-12-10' },
    ]);
  });

  it('computes the risk score of a KEV CVE with exploitation 1.0', async () => {
    const raw = db.getRawDb();
    stubFeed({ vulnerabilities: [{ cveID: 'CVE-2021-44228', dateAdded: '2021-12-10' }] });
    await (client as any).enrichKev(raw);
    await (client as any).computeRiskScores(raw);
    const risk = (cve: string) => raw.get(`SELECT risk_score FROM sec_vulnerabilities WHERE cve_id = ?`, [cve]).risk_score;
    // no reachability verdict: factor 0.3; CVSS 9.0 → 0.9; KEV exploitation 1.0 → 0.3 × (0.36 + 0.6) × 10 = 2.88
    expect(risk('CVE-2021-44228')).toBeCloseTo(2.88, 10);
    // not in KEV, no EPSS: 0.3 × (0.36 + 0) × 10 = 1.08
    expect(risk('CVE-2020-0001')).toBeCloseTo(1.08, 10);
  });

  it('leaves the marks as they were when the feed cannot be read', async () => {
    const raw = db.getRawDb();
    raw.run(`UPDATE sec_vulnerabilities SET kev = 1, kev_date_added = '2020-01-01' WHERE cve_id = 'CVE-2020-0001'`);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    await expect((client as any).enrichKev(raw)).resolves.toBeUndefined();
    const row = raw.get(`SELECT kev, kev_date_added FROM sec_vulnerabilities WHERE cve_id = 'CVE-2020-0001'`);
    expect(row).toEqual({ kev: 1, kev_date_added: '2020-01-01' });
  });
});
