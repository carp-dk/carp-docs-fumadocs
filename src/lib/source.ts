import { llms, loader, update } from 'fumadocs-core/source';
import { findPath, flattenTree, type Folder, type Node } from 'fumadocs-core/page-tree';
import { docs } from './docs';
import { icons as lucideIcons } from 'lucide-react';
import { createElement } from 'react';
import { materialIcons } from '@/components/ui/icons';
import { docsRoute } from './shared';
import { backendApiDir } from './backend-api';
import { backendApiFolders, backendApiTreePlugin, getBackendApiSource } from './openapi';
import { backendApiMarkdown } from './backend-api-markdown';
import { isOlderVersion, latestVersions, versionSlugs } from './versions';

export { docs };

// The MDX pages, and the Backend API endpoint pages generated from the CAWS OpenAPI document. The
// endpoint folders go after the `---Endpoints---` label in content/docs/backend-api/meta.json.
export const source = loader({
  docs: update(docs.toFumadocsSource()).meta(file => file.path === `${backendApiDir}/meta.json` ? { ...file, data: { ...file.data, pages: withEndpointFolders(file.data.pages ?? []) } } : file).build(),
  openapi: await getBackendApiSource(),
}, {
  baseUrl: docsRoute,
  // The latest version of a versioned section is served at the section's own URLs (see versions.ts).
  slugs: (_file, next) => versionSlugs(next()),
  // Adds the method badges of endpoint pages to the page tree.
  plugins: [backendApiTreePlugin()],
  icon(name) {
    if (!name) return;
    const Icon = materialIcons[name as keyof typeof materialIcons] ?? lucideIcons[name as keyof typeof lucideIcons];
    return Icon ? createElement(Icon) : undefined;
  },
});

// latestVersions in versions.ts must name the version folder that each versioned section's
// meta.json lists first: the sidebar, search and the older-version notice take that one as the
// latest. Fail early when they disagree.
function checkVersions(nodes: Node[], found = new Set<string>()) {
  for (const node of nodes) {
    if (node.type !== 'folder') continue;
    const versions = node.children.filter((child): child is Folder => child.type === 'folder' && child.root === 'version');
    if (versions.length) {
      const section = node.$ref?.folder ?? String(node.name);
      const first = versions[0].$ref?.folder?.split('/').at(-1);
      if (latestVersions[section] !== first) throw new Error(`content/docs/${section}/meta.json lists the version folder ${first} first, but latestVersions in src/lib/versions.ts names ${latestVersions[section]}. List the latest version first and name it in latestVersions.`);
      found.add(section);
    }
    checkVersions(node.children, found);
  }
  return found;
}
const versionedSections = checkVersions(source.getPageTree().children);
for (const section of Object.keys(latestVersions)) {
  if (!versionedSections.has(section)) throw new Error(`latestVersions in src/lib/versions.ts names ${section}, which has no version folders.`);
}

function withEndpointFolders(pages: string[]) {
  const at = pages.indexOf('---Endpoints---');
  return at < 0 ? [...pages, ...backendApiFolders] : [...pages.slice(0, at + 1), ...backendApiFolders, ...pages.slice(at + 1)];
}

export type SourcePage = NonNullable<ReturnType<typeof source.getPage>>;

/**
 * The package section (root folder) of a page, whether the page is that section's overview, and
 * the name of the group folder in the section that holds the page, if any. In an older version of
 * a versioned section, the name includes the version ("Health 13.x") and `olderVersion` is set.
 */
export function getPageSection(url: string) {
  // The path also holds the separators before each node; only folders map to URL segments.
  const folders = (findPath(source.getPageTree().children, node => node.type === 'page' && node.url === url) ?? [])
    .filter((node): node is Folder => node.type === 'folder');
  const depth = folders.findIndex(folder => folder.root);
  const section = folders[depth];
  if (!section || typeof section.name !== 'string') return;
  // Folders above the section map to URL segments, so the section's URL sits at its folder's depth.
  const sectionUrl = `${docsRoute}/${url.slice(docsRoute.length + 1).split('/').slice(0, depth + 1).join('/')}`;
  // In a versioned section, the overview is the version's index page, and versions.ts says
  // whether the version is an older one.
  const version = folders.find(folder => folder.root === 'version');
  const versionIndex = version && (version.index ?? flattenTree(version.children).find(item => item.$ref?.replace(/\.mdx?$/, '') === `${version.$ref?.folder}/index`));
  const path = source.getPage(url.slice(docsRoute.length + 1).split('/').filter(Boolean))?.path;
  const olderVersion = version && path && isOlderVersion(path) && typeof version.name === 'string' ? version.name : undefined;
  // (A section that lists "index" in meta.json keeps its overview as a child page, not as folder.index.)
  const overview = versionIndex?.url ?? section.index?.url ?? sectionUrl;
  const group = folders.at(-1);
  return {
    name: olderVersion ? `${section.name} ${olderVersion}` : section.name,
    isOverview: overview === url,
    olderVersion,
    group: group !== section && group !== version && typeof group?.name === 'string' ? group.name : undefined,
  };
}

const renderLlmsPage = async (page: SourcePage) => page.type === 'openapi' ? backendApiMarkdown(page) : `# ${page.data.title} (${page.url})

${await page.data.getText('processed')}`;

const allLlms = llms(source, { renderPage: renderLlmsPage });

// llms-full.txt holds the latest version of each versioned section only: older versions would
// repeat its pages with outdated APIs. llms.txt lists every page, older versions included.
export const docsLlms = {
  ...allLlms,
  full: async () => (await Promise.all(source.getPages().filter(page => !isOlderVersion(page.path)).map(renderLlmsPage))).join('\n\n'),
};
