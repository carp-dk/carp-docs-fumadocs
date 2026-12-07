// Writes the last change date of every MDX page to `.page-dates.json`, for the sitemap's `lastmod`.
// The deployment pipeline runs it (`bun run page-dates`) on a full checkout before it builds the
// Docker image, because the image has no git history. See src/lib/page-dates.ts.
import { writeFileSync } from 'node:fs';
import { gitPageDates, pageDatesFile } from '../src/lib/page-dates.ts';

const dates = gitPageDates();
if (!dates) {
  console.error('No full git history here, so the page dates are unknown. Check out the whole history (fetch-depth: 0).');
  process.exit(1);
}
writeFileSync(pageDatesFile, `${JSON.stringify(dates, null, 2)}\n`);
console.log(`Wrote the dates of ${Object.keys(dates).length} pages to ${pageDatesFile}.`);
