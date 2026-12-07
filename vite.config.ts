import react from '@vitejs/plugin-react';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { defineConfig, type Plugin } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fumadocsMdx } from 'fumadocs-mdx/vite';
import { nitro } from 'nitro/vite';
import { remarkMdxFiles } from 'fumadocs-core/mdx-plugins/remark-mdx-files';
import { remarkMdxMermaid } from 'fumadocs-core/mdx-plugins/remark-mdx-mermaid';
import { createGenerator, remarkAutoTypeTable } from 'fumadocs-typescript';
import { readdirSync } from 'node:fs';
import { codeThemes } from './src/lib/code-theme.ts';
import { backendApiDocumentUrl, backendApiPagePaths, fetchBackendApiDocument, type BackendApiDocument } from './src/lib/backend-api.ts';
import { versionSlugs } from './src/lib/versions.ts';
import { readPageDates } from './src/lib/page-dates.ts';

const typeGenerator = createGenerator();
// Every MDX page at its URL; the latest version of a versioned section has the section's URLs.
const docsPages = readdirSync('content/docs', { recursive: true })
  .filter((path): path is string => typeof path === 'string' && /\.mdx?$/.test(path))
  .map(path => ({ path: ['/docs', ...versionSlugs(path.replace(/(^|\/)index\.mdx?$/, '').replace(/\.mdx?$/, '').split('/').filter(Boolean))].join('/') }));
// Unified merges repeated plugin registrations, so give the PascalCase alias
// its own plugin identity to keep both MDX spellings available.
function remarkNamedAutoTypeTable() {
  return remarkAutoTypeTable({ generator: typeGenerator, name: 'AutoTypeTable', shiki: { themes: codeThemes } });
}

// The Backend API pages come from the CAWS OpenAPI document, fetched once per run and built into the
// server as `virtual:backend-api-document` (see src/lib/backend-api.ts). A build fails without it;
// the dev server warns and shows the section without endpoint pages. The prerender step loads this
// config again in the same process (TanStack Start sets TSS_PRERENDERING first) and reuses the fetch.
const fetched = globalThis as { carpBackendApi?: Promise<{ document: BackendApiDocument; error: unknown }> };
const backendApi = await (process.env.TSS_PRERENDERING === 'true' && fetched.carpBackendApi || (fetched.carpBackendApi = fetchBackendApiDocument().then(
  document => ({ document, error: undefined }),
  (error: unknown) => ({ document: { openapi: '3.1.0', info: { title: 'CARP Web Services', version: '0' }, paths: {} } as BackendApiDocument, error }),
)));

function backendApiDocument(): Plugin {
  const id = 'virtual:backend-api-document';
  return {
    name: 'carp:backend-api-document',
    configResolved(config) {
      if (!backendApi.error) return;
      if (config.command === 'build') throw new Error(`Could not load the Backend API document from ${backendApiDocumentUrl}`, { cause: backendApi.error });
      config.logger.warn(`[backend-api] Could not load ${backendApiDocumentUrl}, so the Backend API section has no endpoint pages: ${backendApi.error}`);
    },
    resolveId: source => source === id ? `\0${id}` : undefined,
    load: resolved => resolved === `\0${id}` ? `export default ${JSON.stringify(backendApi.document)};` : undefined,
  };
}

// The last change date of each MDX page, built into the server as `virtual:page-dates` for the
// sitemap's `lastmod` (see src/lib/page-dates.ts). Without dates, the sitemap has no `lastmod`.
const pageDates = readPageDates();

function pageDatesModule(): Plugin {
  const id = 'virtual:page-dates';
  return {
    name: 'carp:page-dates',
    configResolved(config) {
      if (config.command === 'build' && !Object.keys(pageDates).length) config.logger.warn('[page-dates] No page dates: there is no full git history and no .page-dates.json, so the sitemap has no lastmod. Run `bun run page-dates` on a full checkout.');
    },
    resolveId: source => source === id ? `\0${id}` : undefined,
    load: resolved => resolved === `\0${id}` ? `export default ${JSON.stringify(pageDates)};` : undefined,
  };
}

export default defineConfig({
  server: {
    port: 3000,
  },
  // The prerenderer fetches pages from a preview server at its local URL. Bound to "localhost", Node
  // may listen on ::1 while the fetches go to 127.0.0.1 (as in the Docker build), and then the
  // build prerenders no pages without failing.
  preview: {
    host: '127.0.0.1',
  },
  plugins: [
    backendApiDocument(),
    pageDatesModule(),
    fumadocsMdx({
      globalOptions: {
        mdxOptions: {
          remarkPlugins: [remarkMdxFiles, remarkMdxMermaid, [remarkAutoTypeTable, { generator: typeGenerator, shiki: { themes: codeThemes } }], remarkNamedAutoTypeTable],
          rehypeCodeOptions: { themes: codeThemes },
        },
      },
    }),
    tailwindcss(),
    tanstackStart({
      // M3E link properties hydrate on the client; seed every section/version, and the Backend API
      // endpoint pages, which have no files in content/docs.
      // sitemap.xml and robots.txt are written as static files too.
      pages: [...docsPages, ...backendApiPagePaths(backendApi.document).map(path => ({ path })), { path: '/sitemap.xml' }, { path: '/robots.txt' }],
      prerender: {
        enabled: true,
        // The root only redirects to /docs (see routeRules below), so it has no page to render;
        // in-page anchor links found while crawling are the same pages.
        filter: page => page.path !== '/' && !page.path.includes('#'),
      },
    }),
    react(),
    // please see https://tanstack.com/start/latest/docs/framework/react/guide/hosting#nitro for guides on hosting
    nitro({
      // A Node server for the Docker image; set NITRO_PRESET (e.g. vercel) to build for another host.
      preset: process.env.NITRO_PRESET || 'node-server',
      // Ship Brotli and gzip copies of the static files, so the server sends them precompressed.
      compressPublicAssets: true,
      routeRules: {
        // The site opens on the docs: redirect the root permanently, before any static file.
        '/': { redirect: { to: '/docs', status: 308 } },
        // Pages that the latest version of a versioned section dropped (see src/lib/versions.ts).
        '/docs/flutter-plugins/health/reading/aggregate': { redirect: { to: '/docs/flutter-plugins/health/upgrading#replace-aggregate-reads', status: 308 } },
        '/docs/flutter-plugins/health/reading/aggregate.md': { redirect: { to: '/docs/flutter-plugins/health/upgrading.md', status: 308 } },
        // The documentation link that pub.dev shows for health 13.3.2, from the previous docs site.
        '/packages/flutter-health-plugin': { redirect: { to: '/docs/flutter-plugins/health/v13', status: 308 } },
        '/packages/flutter-health-plugin/**': { redirect: { to: '/docs/flutter-plugins/health/v13', status: 308 } },
        // Fingerprinted build assets never change, so browsers and proxies can keep them for a year.
        '/assets/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
      },
      // M3E's compiled helpers must be bundled, including tslib's ESM entry.
      noExternals: ['tslib'],
    }),
  ],
  resolve: {
    tsconfigPaths: true,
    alias: {
      tslib: 'tslib/tslib.es6.js',
    },
  },
});
