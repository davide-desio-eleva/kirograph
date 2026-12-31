/**
 * kirograph wrapped — the year in review of a codebase.
 *
 * Git activity and token savings cover the requested year. Everything read from
 * the graph describes the index as it is now: the graph keeps no history.
 */

import { execFileSync } from 'child_process';
import * as path from 'path';
import { Command } from 'commander';
import { renderNewYearLogo } from '../banner';
import { bold, dim, green, reset, violet } from '../ui';
import type { Node } from '../../types';

const gold = '\x1b[38;5;220m';

const TEST_PATH = /(^|\/)(tests?|__tests__|spec|mocks?|fixtures?|vendor|node_modules|dist)\/|\.(test|spec)\.|\.min\./i;
const NOISY_FILE = /(^|\/)(changelog[^/]*|package\.json|[^/]*lock[^/]*\.(json|ya?ml)|[^/]*\.lock|go\.sum)$/i;
const SYMBOL_KINDS = new Set(['function', 'method', 'class', 'interface', 'struct', 'trait', 'type_alias', 'enum', 'component']);
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export interface GitYear {
  commits: number;
  activeDays: number;
  /** Commits authored between 22:00 and 04:59, in the author's own timezone. */
  nightCommits: number;
  busiestDay: { date: string; commits: number };
  favoriteWeekday: string;
  topFile: { file: string; commits: number } | null;
}

export interface WrappedStats {
  year: number;
  git: GitYear | null;
  tokens: { saved: number; calls: number };
  graph: { files: number; symbols: number; edges: number; languages: number };
  star: { name: string; kind: string; file: string; callers: number } | null;
  oddCouple: { source: string; sourceFile: string; target: string; targetFile: string; kind: string } | null;
  deadCode: { count: number; ratio: number };
  cycles: number;
}

export interface Personality { name: string; why: string }

/** In January the year worth wrapping up is the one that just ended. */
export function defaultYear(now: Date): number {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

/** Parse `git log --format=%x00%aI --name-only`, keeping the commits authored in `year`. */
export function parseGitLog(log: string, year: number): GitYear | null {
  const byDate = new Map<string, number>();
  const byWeekday = new Array<number>(7).fill(0);
  const byFile = new Map<string, number>();
  let commits = 0;
  let nightCommits = 0;

  for (const entry of log.split('\0')) {
    const [stamp, ...files] = entry.split('\n').map(l => l.trim()).filter(Boolean);
    if (!stamp?.startsWith(`${year}-`)) continue;
    commits++;
    const date = stamp.slice(0, 10);
    const hour = Number(stamp.slice(11, 13));
    if (hour >= 22 || hour < 5) nightCommits++;
    byDate.set(date, (byDate.get(date) ?? 0) + 1);
    byWeekday[new Date(`${date}T00:00:00Z`).getUTCDay()]++;
    for (const f of files) {
      if (!NOISY_FILE.test(f)) byFile.set(f, (byFile.get(f) ?? 0) + 1);
    }
  }
  if (commits === 0) return null;

  const top = (m: Map<string, number>) => [...m].reduce((a, b) => (b[1] > a[1] ? b : a));
  const [date, dayCommits] = top(byDate);
  const topFile = byFile.size > 0 ? top(byFile) : null;
  return {
    commits,
    activeDays: byDate.size,
    nightCommits,
    busiestDay: { date, commits: dayCommits },
    favoriteWeekday: WEEKDAYS[byWeekday.indexOf(Math.max(...byWeekday))],
    topFile: topFile && { file: topFile[0], commits: topFile[1] },
  };
}

function readGitYear(root: string, year: number): GitYear | null {
  try {
    const log = execFileSync(
      'git',
      // --since reads the commit date; the exact filter on the author date is in parseGitLog.
      ['-c', 'core.quotePath=false', 'log', '--no-merges', `--since=${year - 1}-12-30`, '--format=%x00%aI', '--name-only', '--relative', '--', '.'],
      { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
    );
    return parseGitLog(log, year);
  } catch {
    return null; // not a git repository, or git is not installed
  }
}

/** The first trait that stands out wins, from the most to the least distinctive. */
export function personality(s: WrappedStats): Personality {
  const night = s.git ? s.git.nightCommits / s.git.commits : 0;
  if (s.git && s.git.commits >= 10 && night >= 0.25) {
    return { name: 'The Night Owl', why: `${Math.round(night * 100)}% of commits happened after 10pm. Please drink some water.` };
  }
  if (s.cycles >= 10) {
    return { name: 'The Ouroboros', why: `${s.cycles} import cycles. Everything depends on everything, and that is beautiful.` };
  }
  if (s.deadCode.count >= 10 && s.deadCode.ratio >= 0.1) {
    return { name: 'The Haunted Mansion', why: 'Plenty of functions here that nobody calls. At night, you can hear them.' };
  }
  if (s.star && s.graph.edges >= 500 && s.star.callers / s.graph.edges >= 0.03) {
    return { name: 'The Sentimental Monolith', why: `Everyone leans on ${s.star.name}. Nobody dares to touch it.` };
  }
  if (s.graph.languages >= 6) {
    return { name: 'The Polyglot', why: `${s.graph.languages} languages, and an opinion in each of them.` };
  }
  if (s.graph.symbols < 200) {
    return { name: 'The Bonsai', why: 'Small, tidy, pruned with love.' };
  }
  return { name: 'The Zen Garden', why: 'No drama, no cycles to speak of. Suspiciously well raked.' };
}

const plural = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

/** One string per card, so that the caller can pace them. */
export function renderCards(s: WrappedStats): string[] {
  const hi = (t: string | number) => `${violet}${bold}${typeof t === 'number' ? t.toLocaleString('en-US') : t}${reset}`;
  const card = (icon: string, title: string, ...lines: string[]) =>
    [`  ${icon} ${bold}${title}${reset}`, ...lines.map(l => `     ${l}`), ''].join('\n');
  const cards: string[] = [];

  cards.push(renderNewYearLogo(s.year + 1));
  cards.push(`\n  ${gold}${bold}✨ KIROGRAPH WRAPPED ${s.year} ✨${reset}\n`);

  if (s.git) {
    const g = s.git;
    cards.push(card('📅', 'You showed up',
      `${hi(plural(g.commits, 'commit'))} on ${hi(plural(g.activeDays, 'day'))}. Favorite day: ${hi(g.favoriteWeekday)}.`,
      `${dim}Busiest: ${g.busiestDay.date}, ${plural(g.busiestDay.commits, 'commit')}. What happened?${reset}`));
    if (g.topFile) {
      cards.push(card('💿', 'Your file on repeat', hi(g.topFile.file), `${dim}changed in ${plural(g.topFile.commits, 'commit')}${reset}`));
    }
  }

  if (s.tokens.calls > 0) {
    cards.push(card('💸', 'Tokens you did not burn',
      `${green}${bold}${s.tokens.saved.toLocaleString('en-US')}${reset} saved over ${plural(s.tokens.calls, 'call')}`,
      `${dim}partly estimated, see kirograph gain${reset}`));
  }

  cards.push(card('🕸️ ', 'Your codebase today',
    `${hi(s.graph.symbols)} symbols, ${hi(s.graph.edges)} connections, ${hi(plural(s.graph.files, 'file'))}, ${hi(plural(s.graph.languages, 'language'))}`));

  if (s.star) {
    cards.push(card('🌟', 'Most popular symbol', `${hi(s.star.name)} ${dim}${s.star.kind}, ${plural(s.star.callers, 'incoming edge')}${reset}`, `${dim}${s.star.file}${reset}`));
  }
  if (s.oddCouple) {
    const o = s.oddCouple;
    cards.push(card('💞', 'Odd couple of the year', `${hi(o.source)} ${dim}─[${o.kind}]→${reset} ${hi(o.target)}`, `${dim}${o.sourceFile} → ${o.targetFile}${reset}`));
  }

  cards.push(card('🗑️ ', `To leave behind in ${s.year}`,
    s.deadCode.count > 0
      ? `${hi(plural(s.deadCode.count, 'symbol'))} that nothing seems to use ${dim}(kirograph dead-code)${reset}`
      : `${green}No dead code found. Show-off.${reset}`,
    s.cycles > 0
      ? `${hi(plural(s.cycles, 'import cycle'))} ${dim}(kirograph circular-deps)${reset}`
      : `${green}No import cycles.${reset}`));

  const p = personality(s);
  cards.push(card('🔮', 'Your codebase personality', `${gold}${bold}${p.name}${reset}`, `${dim}${p.why}${reset}`));
  return cards;
}

export function register(program: Command): void {
  program
    .command('wrapped [projectPath]')
    .description('Your codebase year in review')
    .option('--year <year>', 'Year to review (default: this year, or last year in January)')
    .option('--no-animation', 'Print everything at once')
    .option('--json', 'Output as JSON')
    .action(async (projectPath: string | undefined, opts: { year?: string; animation: boolean; json?: boolean }) => {
      if (opts.year !== undefined && !/^\d{4}$/.test(opts.year)) {
        console.error(`\n  Invalid year: ${opts.year}\n`);
        process.exit(1);
      }
      const year = opts.year ? Number(opts.year) : defaultYear(new Date());
      const target = path.resolve(projectPath ?? process.cwd());

      const KiroGraph = (await import('../../index')).default;
      const { TokenTracker } = await import('../../compression/tracker');
      const cg = await KiroGraph.open(target);
      let stats: WrappedStats;
      try {
        const graph = await cg.getStats();
        if (graph.nodes === 0) {
          console.log(`\n  ${dim}Nothing to wrap yet. Run kirograph index first.${reset}\n`);
          return;
        }
        const isOwnSymbol = (n: Node) => SYMBOL_KINDS.has(n.kind) && !TEST_PATH.test(n.filePath);
        const star = cg.findHotspots(500).filter(isOwnSymbol).sort((a, b) => b.inDegree - a.inDegree)[0];
        // Methods are resolved by name, so JSON.parse() can land on any parse(): not a couple to celebrate.
        const odd = cg.findSurprisingConnections(1000)
          .find(c => isOwnSymbol(c.source) && isOwnSymbol(c.target) && c.target.kind !== 'method');
        const dead = cg.findDeadCode(1_000_000).length;
        const candidates = ['function', 'method', 'class'].reduce((n, k) => n + (graph.nodesByKind[k] ?? 0), 0);
        const records = new TokenTracker(target).getHistory(Infinity).filter(r => new Date(r.timestamp).getFullYear() === year);

        stats = {
          year,
          git: readGitYear(target, year),
          tokens: { saved: records.reduce((n, r) => n + r.originalTokens - r.compressedTokens, 0), calls: records.length },
          graph: { files: graph.files, symbols: graph.nodes, edges: graph.edges, languages: Object.keys(graph.filesByLanguage).length },
          star: star && star.inDegree > 0 ? { name: star.name, kind: star.kind, file: star.filePath, callers: star.inDegree } : null,
          oddCouple: odd ? { source: odd.source.name, sourceFile: odd.source.filePath, target: odd.target.name, targetFile: odd.target.filePath, kind: odd.kind } : null,
          deadCode: { count: dead, ratio: candidates > 0 ? dead / candidates : 0 },
          cycles: cg.findCircularDependencies().length,
        };
      } finally {
        cg.close();
      }

      if (opts.json) {
        console.log(JSON.stringify({ ...stats, personality: personality(stats) }, null, 2));
        return;
      }
      const animate = opts.animation && process.stdout.isTTY;
      for (const c of renderCards(stats)) {
        console.log(c);
        if (animate) await new Promise(r => setTimeout(r, 700));
      }
    });
}
