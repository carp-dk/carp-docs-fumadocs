import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The date of the last commit that changed each MDX page, for the `lastmod` of the sitemap. Search
// engines ignore a `lastmod` that is not true, so a page without a known date has none.
//
// The dates come from git, so they are only known where the history is: a local build, and the
// pipeline before it builds the Docker image. The Docker context has no .git, so the pipeline
// writes the dates to `.page-dates.json` first (`bun run page-dates`), and the image build reads
// that file. This module only runs in Node (vite.config.ts and scripts/page-dates.ts).

/** Page path under content/docs (`mobile-sensing/installation.mdx`) to an ISO 8601 date. */
export type PageDates = Record<string, string>;

export const pageDatesFile = '.page-dates.json';

const docsDir = 'content/docs';

/**
 * The dates from the git history of `root`, or undefined without git or a history. A shallow clone
 * has no history, and every page would get the date of the one commit that it has.
 */
export function gitPageDates(root = process.cwd()): PageDates | undefined {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') return;
    const dates: PageDates = {};
    let date = '';
    // The newest commit comes first, so the first commit that lists a file is the last that changed it.
    for (const line of git('log', '--format=date:%cI', '--name-only', '--', docsDir).split('\n')) {
      if (line.startsWith('date:')) date = line.slice('date:'.length);
      else if (line.startsWith(`${docsDir}/`) && /\.mdx?$/.test(line)) dates[line.slice(docsDir.length + 1)] ??= date;
    }
    return dates;
  } catch {
    return;
  }
}

/** The dates from git, else from `.page-dates.json`, else none. */
export function readPageDates(root = process.cwd()): PageDates {
  const fromGit = gitPageDates(root);
  if (fromGit) return fromGit;
  const file = join(root, pageDatesFile);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as PageDates : {};
}
