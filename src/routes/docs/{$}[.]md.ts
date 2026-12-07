import { createFileRoute, notFound } from '@tanstack/react-router';
import { docsLlms, source } from '@/lib/source';
import { absoluteUrl, decodeMarkdownUrl } from '@/lib/shared';

export const Route = createFileRoute('/docs/{$}.md')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const slugs = decodeMarkdownUrl(params._splat?.split('/') ?? []);
        const page = source.getPage(slugs);
        if (!page) throw notFound();

        return new Response(await docsLlms.page(page), {
          headers: {
            'Content-Type': 'text/markdown',
            // The HTML page is the canonical copy. Search engines read this header on a response
            // that is not HTML, so they list the page and not its Markdown.
            Link: `<${absoluteUrl(page.url)}>; rel="canonical"`,
          },
        });
      },
    },
  },
});
