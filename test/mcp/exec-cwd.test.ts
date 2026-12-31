import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ToolHandler } from '../../src/mcp/handler';

// node instead of pwd/seq, so the commands run on every platform
const PWD = `"${process.execPath}" -p "process.cwd()"`;
const FIFTY_LINES = `"${process.execPath}" -e "for (let i = 1; i <= 50; i++) console.log('row ' + 'abcdefghijklmnopqrstuvwxyz'.slice(0, i % 26 + 1) + ' end')"`;

let root: string;
let sub: string;

const records = (dir: string): Array<{ command: string }> => {
  const file = path.join(dir, '.kirograph', 'token-savings.jsonl');
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
};

const index = (dir: string, config?: object) => {
  fs.mkdirSync(path.join(dir, '.kirograph'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.kirograph', 'kirograph.db'), '');
  if (config) fs.writeFileSync(path.join(dir, '.kirograph', 'config.json'), JSON.stringify(config));
};

const exec = async (args: Record<string, unknown>): Promise<string> =>
  (await new ToolHandler(null).handle('kirograph_exec', args)).content[0].text;

beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kg-exec-')));
  sub = path.join(root, 'packages', 'api');
  fs.mkdirSync(sub, { recursive: true });
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe('kirograph_exec cwd', () => {
  it('runs in cwd but records savings in the nearest indexed project', async () => {
    index(root);
    expect((await exec({ command: PWD, cwd: sub })).trim()).toBe(sub);
    expect(fs.existsSync(path.join(sub, '.kirograph'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'packages', '.kirograph'))).toBe(false);
    expect(records(root).map(r => r.command)).toEqual([PWD]);
  });

  it('reads shellCompressionLevel from that project', async () => {
    const lines = async () => (await exec({ command: FIFTY_LINES, cwd: sub })).split('\n').filter(l => l.startsWith('row ')).length;
    index(sub, { version: 2, shellCompressionLevel: 'normal' });
    const normal = await lines();
    fs.rmSync(path.join(sub, '.kirograph'), { recursive: true });
    index(root, { version: 2, shellCompressionLevel: 'ultra' });
    const ultra = await lines();
    expect(normal).toBe(50);
    expect(ultra).toBeLessThan(50);
  });

  it('uses projectPath when given, over an indexed folder above cwd', async () => {
    index(root);
    const other = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-exec-other-'));
    try {
      expect((await exec({ command: PWD, cwd: sub, projectPath: other })).trim()).toBe(sub);
      expect(records(other).map(r => r.command)).toEqual([PWD]);
      expect(records(root)).toEqual([]);
      expect(fs.existsSync(path.join(sub, '.kirograph'))).toBe(false);
    } finally {
      fs.rmSync(other, { recursive: true, force: true });
    }
  });

  it('falls back to cwd when no folder above it is indexed', async () => {
    await exec({ command: PWD, cwd: sub });
    expect(records(sub).map(r => r.command)).toEqual([PWD]);
  });

  it('skips a .kirograph folder with no graph, like ~/.kirograph', async () => {
    fs.mkdirSync(path.join(root, '.kirograph', 'models'), { recursive: true });
    fs.writeFileSync(path.join(root, '.kirograph', 'config.json'), '{}');
    await exec({ command: PWD, cwd: sub });
    expect(records(root)).toEqual([]);
    expect(records(sub).map(r => r.command)).toEqual([PWD]);
  });

  it('skips a folder an older version created in a subfolder, and records at the project', async () => {
    index(root);
    const stray = path.join(root, 'packages', '.kirograph');
    fs.mkdirSync(stray);
    fs.writeFileSync(path.join(stray, 'config.json'), '{}');
    fs.writeFileSync(path.join(stray, 'token-savings.jsonl'), '');
    await exec({ command: PWD, cwd: sub });
    expect(records(path.join(root, 'packages'))).toEqual([]);
    expect(records(root).map(r => r.command)).toEqual([PWD]);
  });
});
