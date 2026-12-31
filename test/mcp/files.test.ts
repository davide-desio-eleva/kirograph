import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import KiroGraph from '../../src/index';
import { ToolHandler } from '../../src/mcp/handler';

let root: string;
let kg: KiroGraph;
let handler: ToolHandler;

const write = (rel: string, body: string) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), body);
};

const files = async (args: Record<string, unknown>): Promise<string[]> => {
  const res = await handler.handle('kirograph_files', { format: 'flat', includeMetadata: false, ...args });
  return res.content[0].text.split('\n').filter((l: string) => l.endsWith('.ts')).sort();
};

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-files-'));
  execFileSync('git', ['init', '-q'], { cwd: root });
  fs.writeFileSync(path.join(root, '.gitignore'), '.kirograph\n');
  write('src/util.ts', 'export const util = 1;\n');
  write('src/auth/login.ts', 'export function login() {}\n');
  write('src/auth/session/token.ts', 'export function token() {}\n');
  write('src/auth/session/keys/rotate.ts', 'export function rotate() {}\n');
  write('src/auth.ts', 'export const auth = 1;\n');
  write('src/billing/charge.ts', 'export function charge() {}\n');
  kg = await KiroGraph.init(root);
  await kg.indexAll();
  handler = new ToolHandler(kg);
});

afterAll(() => {
  kg?.close();
  fs.rmSync(root, { recursive: true, force: true });
});

describe('kirograph_files maxDepth', () => {
  it('counts the depth from filterPath', async () => {
    expect(await files({ filterPath: 'src/auth', maxDepth: 1 })).toEqual(['src/auth.ts', 'src/auth/login.ts']);
    expect(await files({ filterPath: 'src/auth/', maxDepth: 2 })).toEqual(['src/auth/login.ts', 'src/auth/session/token.ts']);
    expect(await files({ filterPath: 'src/auth/', maxDepth: 1 })).toEqual(['src/auth/login.ts']);
  });

  it('lists the same files in the default tree format', async () => {
    const res = await handler.handle('kirograph_files', { filterPath: 'src/auth/', maxDepth: 2, includeMetadata: false });
    const text: string = res.content[0].text;
    expect(text).toContain('login.ts');
    expect(text).toContain('token.ts');
    expect(text).not.toContain('rotate.ts');
  });

  it('lists nothing for a maxDepth of 0 or less, as without filterPath', async () => {
    expect(await files({ filterPath: 'src/auth', maxDepth: 0 })).toEqual([]);
    expect(await files({ filterPath: 'src/auth', maxDepth: -1 })).toEqual([]);
    expect(await files({ maxDepth: 0 })).toEqual([]);
  });

  it('counts the depth from the project root without filterPath', async () => {
    expect(await files({ maxDepth: 2 })).toEqual(['src/auth.ts', 'src/util.ts']);
  });

  it('lists every file under filterPath without maxDepth', async () => {
    expect(await files({ filterPath: 'src/auth/' })).toEqual(['src/auth/login.ts', 'src/auth/session/keys/rotate.ts', 'src/auth/session/token.ts']);
  });
});
