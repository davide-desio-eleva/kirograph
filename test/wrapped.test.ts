import { describe, it, expect } from 'vitest';
import { defaultYear, parseGitLog, personality, renderCards, type WrappedStats } from '../src/bin/commands/wrapped';

const base: WrappedStats = {
  year: 2026,
  git: null,
  tokens: { saved: 0, calls: 0 },
  graph: { files: 50, symbols: 1000, edges: 5000, languages: 2 },
  star: null,
  oddCouple: null,
  deadCode: { count: 0, ratio: 0 },
  cycles: 0,
};

describe('kirograph wrapped', () => {
  it('wraps the year that just ended in January, the current one otherwise', () => {
    expect(defaultYear(new Date(2026, 11, 31))).toBe(2026);
    expect(defaultYear(new Date(2027, 0, 3))).toBe(2026);
    expect(defaultYear(new Date(2027, 1, 1))).toBe(2027);
  });

  it('counts only commits authored in the year, in the author timezone', () => {
    const log = [
      '',
      '2027-01-01T00:10:00+01:00\n\nsrc/a.ts\n',
      '2026-12-31T23:50:00+01:00\n\nsrc/a.ts\nCHANGELOG.md\n',
      '2026-12-31T10:00:00+01:00\n\nsrc/a.ts\nsrc/b.ts\n',
      '2026-06-01T09:00:00Z\n\nCHANGELOG.md\npackage-lock.json\n',
      '2025-12-31T23:59:00Z\n\nsrc/b.ts\n',
    ].join('\0');
    expect(parseGitLog(log, 2026)).toEqual({
      commits: 3,
      activeDays: 2,
      nightCommits: 1,
      busiestDay: { date: '2026-12-31', commits: 2 },
      favoriteWeekday: 'Thursday',
      topFile: { file: 'src/a.ts', commits: 2 },
    });
  });

  it('has no git section without commits in the year', () => {
    expect(parseGitLog('', 2026)).toBeNull();
    expect(renderCards(base).join('\n')).not.toContain('You showed up');
  });

  it('opens with the New Year logo, greeting the year after the one reviewed', () => {
    const [logo] = renderCards(base);
    expect(logo).toContain('Happy New Year 2027!');
    expect(logo).toContain('█');
  });

  it('picks a personality from what stands out', () => {
    expect(personality(base).name).toBe('The Zen Garden');
    expect(personality({ ...base, cycles: 12 }).name).toBe('The Ouroboros');
    expect(personality({ ...base, deadCode: { count: 40, ratio: 0.2 } }).name).toBe('The Haunted Mansion');
    expect(personality({ ...base, graph: { ...base.graph, languages: 9 } }).name).toBe('The Polyglot');
    expect(personality({ ...base, graph: { ...base.graph, symbols: 20 } }).name).toBe('The Bonsai');
  });
});
