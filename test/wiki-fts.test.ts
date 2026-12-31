import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { GraphDatabase } from '../src/db/database';
import { WikiDatabase } from '../src/wiki/database';

describe('WikiDatabase.search', () => {
  let root: string; let db: GraphDatabase; let wiki: WikiDatabase;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-wikifts-'));
    db = new GraphDatabase(root);
    wiki = new WikiDatabase(db.getRawDb());
    wiki.initialize();
  });
  afterEach(() => { db.close(); fs.rmSync(root, { recursive: true, force: true }); });

  it('does not fail on characters that are not words, and finds the page', () => {
    wiki.upsertPage({ slug: 'helm-release', title: 'Helm release', content: 'uses values.yaml with replicas=3 # see ticket <INFRA-12>', filePath: 'wiki/helm-release.md' });
    for (const q of ['replicas=3 #', 'ticket <INFRA', 'values.yaml | helm', 'helm; DROP TABLE x', "it's helm", '"helm"', 'helm*', 'a@b & c', '`helm`', '$helm %', 'helm > release!']) {
      expect(() => wiki.search(q), q).not.toThrow();
    }
    expect(wiki.search('replicas=3 # see').length).toBeGreaterThan(0);
    expect(wiki.search('ticket <INFRA').length).toBeGreaterThan(0);
    expect(wiki.search('`helm`').length).toBeGreaterThan(0);
  });

  it('returns nothing for a query that has no word', () => {
    wiki.upsertPage({ slug: 'p', title: 'Helm', content: 'helm', filePath: 'wiki/p.md' });
    expect(wiki.search('#<>|;= ')).toEqual([]);
  });
});
