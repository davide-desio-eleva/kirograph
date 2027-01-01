import { describe, it, expect } from 'vitest';
import { compress } from '../src/compression/index';

const TSC_OUTPUT = [
  "src/a.ts(1,14): error TS2322: Type 'string' is not assignable to type 'number'.",
  "src/a.ts(3,3): error TS2322: Type 'string' is not assignable to type 'number'.",
  "src/a.ts(5,36): error TS2353: Object literal may only specify known properties, and 'name' does not exist in type '{ id: number; }'.",
  "src/b.ts(2,3): error TS2345: Argument of type 'number' is not assignable to parameter of type 'string'.",
  "src/b.ts(3,7): error TS2322: Type 'number' is not assignable to type 'string'.",
  "src/b.ts(4,20): error TS2551: Property 'lenght' does not exist on type 'string'. Did you mean 'length'?",
].join('\n');

const TSC_ALT_OUTPUT = [
  "src/a.ts:1:14 - error TS2322: Type 'string' is not assignable to type 'number'.",
  "src/b.ts:4:20 - error TS2551: Property 'lenght' does not exist on type 'string'. Did you mean 'length'?",
].join('\n');

const ESLINT_STYLISH = [
  '/tmp/kg-linecol/es/src/one.js',
  "  1:5   warning  'a' is never reassigned. Use 'const' instead  prefer-const",
  "  2:1   error    'console' is not defined                      no-undef",
  '  2:1   warning  Unexpected console statement                  no-console',
  "  3:7   error    Expected '===' and instead saw '=='           eqeqeq",
  "  4:3   error    'b' is defined                                no-undef",
  "  6:10  error    'unused' is defined but never used            no-unused-vars",
  '',
  '/tmp/kg-linecol/es/src/two.js',
  "  2:7   error    'x2' is assigned a value but never used  no-unused-vars",
  "  3:1   error    Unexpected 'debugger' statement          no-debugger",
  "  4:1   error    'console' is not defined                 no-undef",
  '  4:1   warning  Unexpected console statement             no-console',
  "  4:15  error    Expected '===' and instead saw '=='      eqeqeq",
  '',
  '✖ 11 problems (8 errors, 3 warnings)',
  '  0 errors and 1 warning potentially fixable with the `--fix` option.',
].join('\n');

const ESLINT_RELATIVE = [
  'src/one.js',
  "  1:5  warning  'a' is never reassigned. Use 'const' instead  prefer-const",
  "  2:1  error    'console' is not defined                      no-undef",
].join('\n');

const ESLINT_WARNINGS_ONLY = [
  'src/warn.js',
  "  1:5  warning  'a' is never reassigned. Use 'const' instead  prefer-const",
  '  2:1  warning  Unexpected console statement                  no-console',
  '',
  '✖ 2 problems (0 errors, 2 warnings)',
].join('\n');

describe('lint compression line:col preservation (#151)', () => {
  it('preserves line:col in tsc grouped output at normal and aggressive levels', () => {
    for (const level of ['normal', 'aggressive'] as const) {
      for (const preserveErrors of [false, true]) {
        const res = compress('npx tsc --noEmit -p .', TSC_OUTPUT, { level, preserveErrors });
        expect(res.output).toContain("  1:14 TS2322: Type 'string' is not assignable to type 'number'.");
        expect(res.output).toContain("  3:3 TS2322: Type 'string' is not assignable to type 'number'.");
        expect(res.output).toContain("  5:36 TS2353:");
        expect(res.output).toContain("  2:3 TS2345:");
      }
    }
  });

  it('preserves line:col for alternative tsc file:line:col - error TSxxxx format', () => {
    const res = compress('tsc --noEmit', TSC_ALT_OUTPUT, { level: 'normal', preserveErrors: false });
    expect(res.output).toContain("  1:14 TS2322: Type 'string' is not assignable to type 'number'.");
    expect(res.output).toContain("  4:20 TS2551:");
  });

  it('activates preserveErrors for failing tsc output even at ultra level', () => {
    const res = compress('npx tsc --noEmit -p .', TSC_OUTPUT, { level: 'ultra', preserveErrors: true });
    expect(res.strategy).toBe('tsc:grouped:error-preserved');
    expect(res.output).toContain('  1:14 TS2322:');
    expect(res.output).toContain('  4:20 TS2551:');
  });

  it('keeps compact line:col locations in tsc ultra mode when preserveErrors is false', () => {
    const res = compress('tsc --noEmit', TSC_OUTPUT, { level: 'ultra', preserveErrors: false });
    expect(res.strategy).toBe('tsc:ultra');
    expect(res.output).toContain('src/a.ts: 3 errors (1:14, 3:3, 5:36)');
    expect(res.output).toContain('src/b.ts: 3 errors (2:3, 3:7, 4:20)');
  });

  it('preserves line:col in eslint grouped output for absolute and relative paths', () => {
    const abs = compress('npx eslint src', ESLINT_STYLISH, { level: 'normal', preserveErrors: false });
    expect(abs.strategy).toBe('eslint:grouped');
    expect(abs.output).toContain("  1:5 prefer-const: 'a' is never reassigned. Use 'const' instead");
    expect(abs.output).toContain("  2:1 no-undef: 'console' is not defined");
    expect(abs.output).toContain('  2:1 no-console: Unexpected console statement');

    const rel = compress('eslint src/one.js', ESLINT_RELATIVE, { level: 'normal', preserveErrors: false });
    expect(rel.output).toContain('src/one.js (2):');
    expect(rel.output).toContain("  1:5 prefer-const: 'a' is never reassigned. Use 'const' instead");
    expect(rel.output).toContain("  2:1 no-undef: 'console' is not defined");
  });

  it('activates preserveErrors for failing eslint output at aggressive and ultra levels', () => {
    for (const level of ['aggressive', 'ultra'] as const) {
      const res = compress('npx eslint src', ESLINT_STYLISH, { level, preserveErrors: true });
      expect(res.strategy).toBe('eslint:grouped:error-preserved');
      expect(res.output).toContain('  1:5 prefer-const:');
    }
  });

  it('does not trigger preserveErrors on eslint warnings-only output', () => {
    const res = compress('eslint src/warn.js', ESLINT_WARNINGS_ONLY, { level: 'aggressive', preserveErrors: true });
    expect(res.strategy).toBe('eslint:byrule');
    expect(res.output).toContain('src/warn.js:1:5');
    expect(res.output).toContain('src/warn.js:2:1');
  });

  it('includes file:line:col locations in eslint aggressive and ultra modes when preserveErrors is false', () => {
    const agg = compress('npx eslint src', ESLINT_STYLISH, { level: 'aggressive', preserveErrors: false });
    expect(agg.strategy).toBe('eslint:byrule');
    expect(agg.output).toContain('Locations:');
    expect(agg.output).toContain('/tmp/kg-linecol/es/src/one.js:2:1');
    expect(agg.output).toContain('…+6 more');

    const ultra = compress('npx eslint src', ESLINT_STYLISH, { level: 'ultra', preserveErrors: false });
    expect(ultra.strategy).toBe('eslint:ultra');
    expect(ultra.output).toContain('/tmp/kg-linecol/es/src/one.js:2:1');
    expect(ultra.output).toContain('…+8');
  });

  it('never returns negative savings on short single-error failing outputs', () => {
    const tscSingle = compress('tsc --noEmit', "a.ts(1,2): error TS2322: bad", { preserveErrors: true });
    expect(tscSingle.strategy).toBe('tsc:grouped:error-preserved');
    expect(tscSingle.savings).toBeGreaterThanOrEqual(0);

    const eslintSingle = compress('eslint a.js', "a.js\n  1:2  error  bad msg  no-undef", { preserveErrors: true });
    expect(eslintSingle.strategy).toBe('eslint:grouped:error-preserved');
    expect(eslintSingle.output).toContain('1:2 no-undef: bad msg');
    expect(eslintSingle.savings).toBeGreaterThanOrEqual(0);
  });

  it('handles Windows paths, CRLF line endings, root files, and special path characters', () => {
    const winTsc = [
      "C:\\proj\\src\\app\\[id]\\page.tsx(7,12): error TS2322: bad",
      "C:\\proj\\src\\app\\[id]\\page.tsx:9:4 - error TS2345: worse",
    ].join('\r\n');
    const tscRes = compress('tsc --noEmit', winTsc, { preserveErrors: false });
    expect(tscRes.output).toContain('  7:12 TS2322: bad');
    expect(tscRes.output).toContain('  9:4 TS2345: worse');

    const specialEslint = [
      'src/app/[id]/page.tsx',
      '  4:9  warning  warn 1  no-console',
      'src/routes/(auth)/login.tsx',
      '  1:1  warning  w1  r1',
      '  2:1  warning  w2  r2',
      '  3:1  warning  w3  r3',
      '  8:2  error    err 1  no-undef',
    ].join('\r\n');
    const esRes = compress('npx eslint src', specialEslint, { level: 'normal', preserveErrors: false });
    expect(esRes.output).toContain('4:9 no-console: warn 1');
    expect(esRes.output).toContain('src/routes/(auth)/login.tsx (4):');
    expect(esRes.output).toContain('8:2 no-undef: err 1');
  });

  it('scopes lint error indicators to lint commands and catches mid-output eslint errors via summary', () => {
    const diffSnippet = [
      'diff --git a/src/lint.ts b/src/lint.ts',
      '+  src/a.ts(1,14): error TS2322: sample',
      '+  12:30 error retrying operation',
    ].join('\n');
    const diffRes = compress('git diff', diffSnippet, { level: 'ultra', preserveErrors: true });
    expect(diffRes.strategy).not.toContain(':error-preserved');

    const longWarnings = Array.from({ length: 15 }, (_, i) => `  ${i + 1}:1  warning  Long warning message padding text ${i}  no-console`).join('\n');
    const midErrorEslint = [
      'src/big.js',
      longWarnings,
      '  25:4  error    Hidden middle err  no-undef',
      longWarnings,
      '✖ 31 problems (1 error, 30 warnings)',
    ].join('\n');
    const esMid = compress('npx eslint src/big.js', midErrorEslint, { level: 'ultra', preserveErrors: true });
    expect(esMid.strategy).toBe('eslint:grouped:error-preserved');
    expect(esMid.output).toContain('25:4 no-undef: Hidden middle err');
  });
});
