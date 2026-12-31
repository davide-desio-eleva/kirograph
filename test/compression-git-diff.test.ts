import { describe, it, expect } from 'vitest';
import { compress } from '../src/compression';

const STAT = ` a.txt    | 2 +-\n src/c.js | 1 +\n 2 files changed, 2 insertions(+), 1 deletion(-)`;
const SHORTSTAT = ` 2 files changed, 3 insertions(+)`;
const NUMSTAT = `1\t1\ta.txt\n1\t0\tsrc/c.js`;
const NAME_ONLY = `a.txt\nsrc/c.js`;
const NAME_STATUS = `M\ta.txt\nM\tsrc/c.js`;

const CONTEXT_BEFORE = Array.from({ length: 10 }, (_, i) => ` context-before-${i}`);
const CONTEXT_AFTER = Array.from({ length: 10 }, (_, i) => ` context-after-${i}`);
const PATCH = [
  'diff --git a/a.txt b/a.txt',
  'index 1111111..2222222 100644',
  '--- a/a.txt',
  '+++ b/a.txt',
  '@@ -1,21 +1,21 @@',
  ...CONTEXT_BEFORE,
  '-old line',
  '+changed line',
  ...CONTEXT_AFTER,
].join('\n');

describe('git diff shell compression', () => {
  it.each([
    ['git diff --stat', STAT],
    ['git diff --shortstat', SHORTSTAT],
    ['git diff --numstat', NUMSTAT],
    ['git diff --name-only', NAME_ONLY],
    ['git diff --name-status', NAME_STATUS],
  ])('keeps non-patch output unchanged for %s at every level', (command, raw) => {
    for (const level of ['normal', 'aggressive', 'ultra'] as const) {
      const result = compress(command, raw, { level });
      expect(result.output).toBe(raw);
      expect(result.strategy).toBe('git:diff');
      expect(result.compressedTokens).toBe(result.originalTokens);
    }
  });

  it('still compresses patch output', () => {
    const result = compress('git diff', PATCH, { level: 'normal' });
    expect(result.output).toContain('+changed line');
    expect(result.output).toContain(' context-before-9');
    expect(result.output).not.toContain(' context-after-5');
    expect(result.compressedTokens).toBeLessThan(result.originalTokens);
  });

  it('keeps a leading stat block when patch output follows it', () => {
    const raw = `${STAT}\n\n${PATCH}`;
    const result = compress('git diff --stat -p', raw, { level: 'normal' });
    expect(result.output).toContain(' a.txt    | 2 +-');
    expect(result.output).toContain(' 2 files changed, 2 insertions(+), 1 deletion(-)');
    expect(result.output).toContain('+changed line');
    expect(result.output).not.toContain(' context-after-5');
  });
});
