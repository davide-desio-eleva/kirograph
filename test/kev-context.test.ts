import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { GraphDatabase } from '../src/db/database';
import { getSecurityWarningsForNodes, formatSecurityWarnings } from '../src/security/context-warnings';

describe('security context warnings and KEV', () => {
  let dir: string;
  let db: GraphDatabase;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-kevctx-'));
    db = new GraphDatabase(dir);
    db.applySecuritySchema();
    const raw = db.getRawDb();
    raw.run('PRAGMA foreign_keys=OFF');
    // Two CVEs in the same dependency, both reachable from the context node 'ctx1'.
    // v-kev is in KEV with a lower EPSS; v-plain has a higher EPSS but is not in KEV.
    raw.run(`INSERT INTO sec_dependencies (node_id, package_name, ecosystem, declared_constraint, source_manifests) VALUES ('dep1', 'log4j-core', 'maven', '2.14.1', '[]')`);
    raw.run(`INSERT INTO edges (source, target, kind) VALUES ('dep1', 'v-kev', 'has_vulnerability')`);
    raw.run(`INSERT INTO edges (source, target, kind) VALUES ('dep1', 'v-plain', 'has_vulnerability')`);
    raw.run(`INSERT INTO sec_vulnerabilities (node_id, cve_id, severity_score, epss_score, epss_percentile, kev, kev_date_added, affected_ranges, source_database)
             VALUES ('v-kev', 'CVE-2021-44228', 10.0, 0.5, 0.9, 1, '2021-12-10', '[]', 'osv')`);
    raw.run(`INSERT INTO sec_vulnerabilities (node_id, cve_id, severity_score, epss_score, epss_percentile, kev, affected_ranges, source_database)
             VALUES ('v-plain', 'CVE-2099-0001', 9.0, 0.95, 0.99, 0, '[]', 'osv')`);
    const paths = JSON.stringify([{ entryPoint: 'ctx1', path: ['ctx1', 'lib'] }]);
    for (const id of ['v-kev', 'v-plain']) {
      raw.run(`INSERT INTO sec_reachability (vulnerability_node_id, verdict, paths, analyzed_at) VALUES (?, 'affected', ?, 0)`, [id, paths]);
    }
  });

  afterEach(() => {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('returns KEV status with the date added, and puts KEV first', () => {
    const warnings = getSecurityWarningsForNodes(db.getRawDb(), ['ctx1']);
    expect(warnings.map(w => w.cveId)).toEqual(['CVE-2021-44228', 'CVE-2099-0001']);
    expect(warnings[0]).toMatchObject({ kev: true, kevDateAdded: '2021-12-10' });
    expect(warnings[1]).toMatchObject({ kev: false, kevDateAdded: null });
  });

  it('marks the KEV entry in the context text with its date', () => {
    const warnings = getSecurityWarningsForNodes(db.getRawDb(), ['ctx1']);
    const text = formatSecurityWarnings(warnings, new Map([['ctx1', 'handler']]));
    const kevLine = text.split('\n').find(l => l.includes('CVE-2021-44228'))!;
    expect(kevLine).toContain('**[KEV since 2021-12-10]**');
    const plainLine = text.split('\n').find(l => l.includes('CVE-2099-0001'))!;
    expect(plainLine).not.toContain('KEV');
  });
});
