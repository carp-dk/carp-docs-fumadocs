import { createFileRoute } from '@tanstack/react-router';
import pageDates from 'virtual:page-dates';
import { source } from '@/lib/source';
import { absoluteUrl } from '@/lib/shared';
import { changelogKey } from '@/lib/changelog';

// Every docs page once, at its canonical URL, with the date of its last change where that is known.
// (The root only redirects to /docs.) A page has no date when it is generated from the OpenAPI
// document, when its file is not committed yet, or when it shows release notes that its file does
// not hold: a date that is not true makes search engines ignore every date.
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () => {
        const urls = source.getPages().map(page => {
          const date = page.type === 'openapi' || changelogKey(page.slugs) ? undefined : pageDates[page.path];
          return `  <url><loc>${absoluteUrl(page.url)}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`;
        }).sort();
        return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
      },
    },
  },
});
