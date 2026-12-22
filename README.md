# CARP Docs

Documentation for the [Copenhagen Research Platform (CARP)](https://carp.dk), built with
[Fumadocs](https://fumadocs.dev) on TanStack Start.

The interface is the [Fumadocs Material 3 theme](https://github.com/iarata/fumadocs-material-3-theme)
with CARP branding. Its README covers the components, colours and project structure.

## Run locally

```bash
bun install
bun run dev
```

Use Bun, which applies the M3E fix in `patches/`. To enable Ask AI, copy `.env.example` to
`.env.local` and set `OPENROUTER_API_KEY`.

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start the development server |
| `bun run build` | Build for production |
| `bun run types:check` | Type-check |
| `bun run lint` | Lint with oxlint |

## Write docs

Pages are MDX files in `content/docs`, ordered by each folder's `meta.json`.

| Section | Folder | Package |
| --- | --- | --- |
| Overview: introduction, quickstart, concepts, architecture, storing data, API reference | `content/docs` | |
| Mobile Sensing | `content/docs/mobile-sensing` | `carp_mobile_sensing` |
| Health | `content/docs/flutter-plugins/health`, versioned: `v14/` (latest) and `v13/` | `health` |
| Research Package | `content/docs/flutter-plugins/research-package` | `research_package` |
| Cognition Package | `content/docs/flutter-plugins/cognition-package` | `cognition_package` |
| Surveys Library | `content/docs/flutter-plugins/surveys-library` | `carp_surveys_library_package` |
| Debug Toolkit | `content/docs/flutter-plugins/debug-toolkit` | `carp_debug_flutter` |
| Movesense Plus | `content/docs/flutter-plugins/movesense-plus` | `movesense_plus` |
| Context Sampling | `content/docs/sampling-packages/context` | `carp_context_package` |
| Survey Sampling | `content/docs/sampling-packages/survey` | `carp_survey_package` |
| Health Sampling | `content/docs/sampling-packages/health` | `carp_health_package` |
| Audio Sampling | `content/docs/sampling-packages/audio` | `carp_audio_package` |
| Connectivity Sampling | `content/docs/sampling-packages/connectivity` | `carp_connectivity_package` |
| Communication Sampling | `content/docs/sampling-packages/communication` | `carp_communication_package` |
| Apps Sampling | `content/docs/sampling-packages/apps` | `carp_apps_package` |
| Apple Watch Sensing | `content/docs/sampling-packages/apple-watch` | `carp_aware_package` |
| Polar Sampling | `content/docs/sampling-packages/polar` | `carp_polar_package` |
| Movesense Sampling | `content/docs/sampling-packages/movesense` | `carp_movesense_package` |
| Movisens Sampling | `content/docs/sampling-packages/movisens` | `carp_movisens_package` |
| eSense Sampling | `content/docs/sampling-packages/esense` | `carp_esense_package` |
| Backend API: the CAWS REST API reference | `content/docs/backend-api` | |

- Packages are grouped like the navbar: `mobile-sensing`, `flutter-plugins/<package>` and
  `sampling-packages/<package>`. Each package folder has `"root": true` in its `meta.json`, which
  makes it a sidebar section; the grouping folders are not sections.
- The navbar menus are in `src/lib/layout.shared.tsx`: Get started, Mobile Sensing, Flutter Plugins,
  Sampling Packages, API Reference and Community. To add a package, add it to the `packages` list
  there with its `category` (`plugin` or `sampling`) and create its folder; its pub.dev name shows
  as a tag beside the menu item. Menus that do not fit the window move into a "More" menu.
- API reference docs are not generated here; link to the package's API docs on pub.dev. The exception
  is the [Backend API](#backend-api) section.
- Components work without imports. The theme's live catalogue is in its
  [`content/docs/test`](https://github.com/iarata/fumadocs-material-3-theme/tree/main/content/docs/test) folder.
- ```` ```mermaid ```` code blocks render as diagrams in the theme's colours.
- Images live in `public/images/<section>/`. Portrait screenshots are shown at phone width.

## Backend API

The Backend API section (`/docs/backend-api`, also in the navbar) is the reference of the CARP Web
Services (CAWS) REST API. Its endpoint pages are generated with
[Fumadocs OpenAPI](https://fumadocs.dev/docs/integrations/openapi) from the OpenAPI document at
`https://dev.carp.dk/doc/v3/api-docs`:

- `vite.config.ts` fetches the document once per build (and when `bun run dev` starts) and builds it
  into the server, so the running server never calls dev.carp.dk. API changes appear after the next
  run of the deployment pipeline. A build fails when the document cannot be fetched; the dev server
  warns and shows the section without endpoint pages.
- `src/lib/backend-api.ts` groups the endpoints by tag and names the pages; `src/lib/openapi.ts` makes
  the pages, and `src/components/api-page.tsx` renders them with the theme's components and colours.
- Each endpoint page has an API playground. It sends requests from the browser, so it works only for
  endpoints that CAWS allows from other origins.
- The hand-written overview is `content/docs/backend-api/index.mdx`.

## Changelogs

Each package section has a `changelog` page that renders `<Changelog />`. On every visit, the
visitor's browser fetches the package repository's `CHANGELOG.md` (one `## <version>` heading per
release) from GitHub and the version publish dates from pub.dev, and shows the releases as a
timeline grouped by year. While they load, the page shows a progress bar and a skeleton of the
timeline; if GitHub cannot be reached, it offers a retry and a link to the file.

The sources are in `src/lib/changelog.ts` (`changelogSources`); add a package there and give its
section a `changelog.mdx` page.

## SEO

- Pages get a title with their section (for example "Installation – Health | CARP Docs"), a
  description, a canonical URL, Open Graph and Twitter tags, and JSON-LD for the article and its
  breadcrumbs (`src/routes/docs/$.tsx`).
- Social images are 1200×630 PNGs generated per page at `/og/docs/<page>/image.png` (`src/lib/og.tsx`).
- `/sitemap.xml` lists every page and `/robots.txt` points to it; both are written at build time.
  A page's `lastmod` is the date of the last commit that changed its file (`src/lib/page-dates.ts`).
  Pages generated from the OpenAPI document, changelog pages and uncommitted pages have none.
- Each page's `.md` copy sends a `Link` header that names the HTML page as its canonical URL.
- Absolute URLs use `https://docs.carp.dk`. Set `VITE_SITE_URL` to serve the docs from another domain.

## Deploy

The site runs as a Docker container behind `docs.carp.dk`.

- `Dockerfile` makes a production build with Bun (minified, prerendered, with Brotli and gzip
  copies of the static files) and runs the self-contained Node server on port 3000. Docs pages are
  served from the prerendered HTML; build assets are cached for a year.
- `.github/workflows/docker.yml` type-checks and lints, writes `.page-dates.json` (`bun run page-dates`,
  the sitemap's `lastmod` dates, which the image cannot read from git), pushes the image to
  `registry.carp.dk/carp/carp-docs-fumadocs` (`latest` on every push to `main`, `1.2.3` and `1.2`
  for version tags, and a `sha-…` tag for every build), then redeploys the `docs` stack on
  `https://test.carp.dk/portainer` through the Portainer API. Pull requests only build.
- `deploy/docker-compose.yml` is the `docs` Portainer stack; it publishes the site on host port 3333.
- The build needs network access to `https://dev.carp.dk`, for the [Backend API](#backend-api) document.

| Setting | Where | Purpose |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | Portainer stack environment variable | Ask AI (required for Ask AI) |
| `OPENROUTER_MODEL` | Portainer stack environment variable | OpenRouter model id with tool support (optional; default `anthropic/claude-haiku-5.5`) |
| `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` | GitHub repository secrets | Push to `registry.carp.dk` |
| `PORTAINER_API_KEY` | GitHub repository secret | Redeploy the `docs` stack |
| `SITE_URL` | GitHub repository variable | Public URL, if not `https://docs.carp.dk` (optional) |

The OpenRouter settings are read when the container starts, so they never go into the image or
into GitHub. To build and run the image locally:

```bash
docker build -t carp-docs .
docker run -p 3000:3000 -e OPENROUTER_API_KEY=… carp-docs
```

## CARP-specific files

| What | Where |
| --- | --- |
| Site name and repository | `appName` and `gitConfig` in `src/lib/shared.ts` |
| CARP isotype | `BrandMark` in `src/components/ui/brand-icons.tsx` (sized in `navigation.css`) |
| Navbar menus | `src/lib/layout.shared.tsx` |
| Opening on the docs: `/` redirects to `/docs` | `src/routes/index.tsx` and `routeRules` in `vite.config.ts` |
| Favicon | `src/routes/__root.tsx`, `public/favicon.svg` |
| Package name | `package.json` and `bun.lock` |

The theme's default palette is already the CARP palette: CARP blue `#006398`, navy `#001d32`
and isotype red `#d61d41`, in `src/styles/theme.css`.

## Theme updates

The `template` remote points at the theme repository. Its history is separate from this one,
so bring changes over one commit at a time:

```bash
git fetch template
git log --oneline template/main
git cherry-pick <commit>
```
