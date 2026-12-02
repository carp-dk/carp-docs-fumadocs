import { createFileRoute } from '@tanstack/react-router';
import { getPageSection, source } from '@/lib/source';
import { olderVersionFolder, searchViews } from '@/lib/versions';
import { createFromSource } from 'fumadocs-core/search/server';

// The folders of all older versions of versioned sections, which name their search views.
const olderFolders = [...new Set(source.getPages().flatMap(page => olderVersionFolder(page.path) ?? []))];

const server = createFromSource(source, {
  // https://docs.orama.com/docs/orama-js/supported-languages
  language: 'english',
  // As the default index, except that Backend API endpoint pages, named after operations such as
  // "Get all", also index their group ("Data points"), so searching for a resource finds them.
  // Each page is tagged with the search views it is in, so a search in one version does not
  // return the near-identical pages of another (see src/lib/versions.ts).
  async buildIndex(page) {
    const { structuredData } = page.type === 'openapi' ? page.data : await page.data.load();
    const group = page.type === 'openapi' ? getPageSection(page.url)?.group : undefined;
    return {
      id: page.url,
      url: page.url,
      title: page.data.title ?? page.url,
      description: page.data.description,
      tag: searchViews(page.path, olderFolders),
      structuredData: group ? { ...structuredData, contents: [...structuredData.contents, { heading: undefined, content: group }] } : structuredData,
    };
  },
});

export const Route = createFileRoute('/api/search')({
  server: {
    handlers: {
      GET: async ({ request }) => server.GET(request),
    },
  },
});
