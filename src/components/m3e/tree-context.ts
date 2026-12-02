'use client';

import { createContext, use } from 'react';
import type * as PageTree from 'fumadocs-core/page-tree';
import type { OlderVersion } from './sidebar-tabs';

export const TreeContext = createContext<PageTree.Root | null>(null);

/** Set while the reader is in an older version of a versioned section. */
export const OlderVersionContext = createContext<OlderVersion | undefined>(undefined);

export function useDocsTree() {
  const tree = use(TreeContext);
  if (!tree) throw new Error('DocsPage must be rendered inside DocsLayout.');
  return tree;
}

export function flattenPages(nodes: PageTree.Node[]): PageTree.Item[] {
  return nodes.flatMap(node => node.type === 'page' ? [node] : node.type === 'folder' ? [...(node.index ? [node.index] : []), ...flattenPages(node.children)] : []);
}
