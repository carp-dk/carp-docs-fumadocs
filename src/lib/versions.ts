// Versioned sections. Each version of a section lives in a folder named v<major> under the
// section folder: a Fumadocs root folder with "root": "version" in its meta.json, which gives the
// sidebar a Version dropdown that keeps the reader on the same page. The section's meta.json lists
// the version folders newest first, and the section has no pages outside them.
//
// The latest version is served at the section's own URLs, so links into the section open the
// current docs: content/docs/flutter-plugins/health/v14/reading/basic.mdx is served at
// /docs/flutter-plugins/health/reading/basic. Older versions keep their folder in the URL:
// /docs/flutter-plugins/health/v13/reading/basic.
//
// Keys are section paths in content/docs; values are the latest version's folder.
export const latestVersions: Record<string, string> = {
  'flutter-plugins/health': 'v14',
};

const versionFolder = /^v\d+$/;

/** The versioned section that a path (as slugs or path segments) is in, and its version folder. */
function findVersion(segments: string[]) {
  for (const [section, latest] of Object.entries(latestVersions)) {
    const parts = section.split('/');
    const folder = segments[parts.length];
    if (folder && versionFolder.test(folder) && parts.every((part, index) => segments[index] === part)) return { depth: parts.length, folder, latest };
  }
}

const without = (segments: string[], index: number) => [...segments.slice(0, index), ...segments.slice(index + 1)];

/** A page's slugs without the latest version's folder, which serves that version at the section's URLs. */
export function versionSlugs(slugs: string[]) {
  const version = findVersion(slugs);
  return version && version.folder === version.latest ? without(slugs, version.depth) : slugs;
}

/** A page's slugs without any version folder: the section path for every version of a page. */
export function unversionedSlugs(slugs: string[]) {
  const version = findVersion(slugs);
  return version ? without(slugs, version.depth) : slugs;
}

/** Whether a file, by its path in content/docs, belongs to an older version of a versioned section. */
export function isOlderVersion(path: string) {
  return Boolean(olderVersionFolder(path));
}

/** The folder of the older version that a file belongs to (`flutter-plugins/health/v13`), if any. */
export function olderVersionFolder(path: string) {
  const segments = path.split('/');
  const version = findVersion(segments);
  return version && version.folder !== version.latest ? segments.slice(0, version.depth + 1).join('/') : undefined;
}

// Search views. Search shows the pages of one view: the latest view (every page outside older
// versions), or, on a page of an older version, that version's view (every page outside the
// other versions of its section). The search index tags each page with the views it is in, and
// the sidebar scope names the reader's view (see sidebar-tabs.tsx).
export const latestView = 'version:latest';
export const olderVersionView = (folder: string) => `version:${folder}`;

/** The search views a file is in, given the folders of all older versions. */
export function searchViews(path: string, olderFolders: string[]) {
  const segments = path.split('/');
  const version = findVersion(segments);
  if (!version) return [latestView, ...olderFolders.map(olderVersionView)];
  const folder = segments.slice(0, version.depth + 1).join('/');
  const section = segments.slice(0, version.depth).join('/');
  // A versioned section's pages are in their own version's view only, and the latest version's
  // pages also in the views of other sections' older versions.
  if (version.folder !== version.latest) return [olderVersionView(folder)];
  return [latestView, ...olderFolders.filter(other => !other.startsWith(`${section}/`)).map(olderVersionView)];
}
