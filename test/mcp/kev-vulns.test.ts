import { describe, it, expect, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import KiroGraph from '../../src/index';
import { ToolHandler } from '../../src/mcp/handler';

let root: string;
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('kirograph_vulns: CISA KEV', () => {
  it('tags KEV CVEs and filters to them with kev: true', async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-mcp-kev-'));
    fs.mkdirSync(path.join(root, 'src'));
    fs.writeFileSync(path.join(root, 'src', 'a.ts'), 'export const a = 1;\n');
    const kg = await KiroGraph.init(root);
    try {
      fs.writeFileSync(path.join(root, '.kirograph', 'config.json'),
        JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(root, '.kirograph', 'config.json'), 'utf8')), enableSecurity: true }));
      const db = kg.getDatabase();
      db.applySecuritySchema();
      const raw = db.getRawDb();
      raw.run('PRAGMA foreign_keys=OFF');
      raw.run(`INSERT INTO sec_dependencies (node_id, package_name, ecosystem, declared_constraint, resolved_version, source_manifests)
               VALUES ('dep1', 'next', 'npm', '14.2.24', '14.2.24', '[]')`);
      raw.run(`INSERT INTO edges (source, target, kind) VALUES ('dep1', 'v-kev', 'has_vulnerability')`);
      raw.run(`INSERT INTO edges (source, target, kind) VALUES ('dep1', 'v-plain', 'has_vulnerability')`);
      raw.run(`INSERT INTO sec_vulnerabilities (node_id, cve_id, severity_score, epss_score, kev, kev_date_added, risk_score, affected_ranges, source_database)
               VALUES ('v-kev', 'CVE-2025-29927', 9.1, 0.9, 1, '2026-12-16', 2.9, '[]', 'osv')`);
      raw.run(`INSERT INTO sec_vulnerabilities (node_id, cve_id, severity_score, epss_score, kev, risk_score, affected_ranges, source_database)
               VALUES ('v-plain', 'CVE-2099-0002', 9.5, 0.95, 0, 1.0, '[]', 'osv')`);

      const handler = new ToolHandler(kg);
      const all = (await handler.handle('kirograph_vulns', {})).content[0].text;
      expect(all).toContain('CVE-2025-29927');
      expect(all).toContain('CVE-2099-0002');
      const kevLine = all.split('\n').find(l => l.includes('CVE-2025-29927'))!;
      expect(kevLine).toContain('[KEV]');
      const plainLine = all.split('\n').find(l => l.includes('CVE-2099-0002'))!;
      expect(plainLine).not.toContain('[KEV]');

      const onlyKev = (await handler.handle('kirograph_vulns', { kev: true })).content[0].text;
      expect(onlyKev).toContain('CVE-2025-29927');
      expect(onlyKev).not.toContain('CVE-2099-0002');
    } finally {
      kg.close();
    }
  });
});
