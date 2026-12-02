import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import {
  APICallError,
  LoadAPIKeyError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  tool,
  toUIMessageStream,
  type InferToolOutput,
} from 'ai';
import { z } from 'zod';
import { source } from '@/lib/source';
import { isOlderVersion } from '@/lib/versions';
import { backendApiMarkdown } from '@/lib/backend-api-markdown';
import { Document, type DocumentData } from 'flexsearch';
import { ChatUIMessage, SearchTool } from '../components/ai/search';
import { createFileRoute } from '@tanstack/react-router';


interface CustomDocument extends DocumentData {
  url: string;
  title: string;
  description: string;
  content: string;
}
const searchServer = createSearchServer();

async function createSearchServer() {
  const search = new Document<CustomDocument>({
    document: {
      id: 'url',
      index: ['title', 'description', 'content'],
      store: true,
    },
  });

  // Ask AI answers from the latest version of each versioned section.
  const docs = await chunkedAll(
    source.getPages().filter(page => !isOlderVersion(page.path)).map(async (page) => {
      return {
        title: page.data.title,
        description: page.data.description,
        url: page.url,
        // Backend API endpoint pages have no MDX; index their Markdown rendering instead.
        content: page.type === 'openapi' ? backendApiMarkdown(page) : await page.data.getText('processed'),
      } as CustomDocument;
    }),
  );

  for (const doc of docs) {
    if (doc) search.add(doc);
  }

  return search;
}

async function chunkedAll<O>(promises: Promise<O>[]): Promise<O[]> {
  const SIZE = 50;
  const out: O[] = [];
  for (let i = 0; i < promises.length; i += SIZE) {
    out.push(...(await Promise.all(promises.slice(i, i + SIZE))));
  }
  return out;
}

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

/** System prompt, you can update it to provide more specific information */
const systemPrompt = [
  'You are an AI assistant for a documentation site.',
  'Use the `search` tool to retrieve relevant docs context before answering when needed.',
  'A user message may begin with [Client Context], the page they are reading. For questions about "this page", search its title.',
  'The `search` tool returns raw JSON results from documentation. Use those results to ground your answer and cite sources as markdown links using the document `url` field when available.',
  'If you cannot find the answer in search results, say you do not know and suggest a better search query.',
].join('\n');

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async (ctx) => {
        const req = ctx.request;
        const reqJson = await req.json();

        const result = streamText({
          // An empty OPENROUTER_MODEL (e.g. an unset stack variable) falls back to the default. The model
          // must support tool calling and be available through the OpenRouter API (some free ones are not).
          model: openrouter.chat(process.env.OPENROUTER_MODEL || 'anthropic/claude-haiku-5.5'),
          stopWhen: stepCountIs(5),
          tools: {
            search: searchTool,
          },
          // AI SDK 7 takes the system prompt as `instructions`; a system message in `messages` is rejected.
          instructions: systemPrompt,
          messages: await convertToModelMessages<ChatUIMessage>(reqJson.messages ?? [], {
            convertDataPart(part) {
              if (part.type === 'data-client')
                return {
                  type: 'text',
                  text: `[Client Context: ${JSON.stringify(part.data)}]`,
                };
            },
          }),
          toolChoice: 'auto',
        });

        return createUIMessageStreamResponse({
          stream: toUIMessageStream({ stream: result.stream, onError: describeError }),
        });
      },
    },
  },
});


/**
 * The AI SDK hides errors from readers ("An error occurred."). Log the cause for operators (it
 * shows in the container logs) and tell the reader why Ask AI could not answer, without anything
 * secret: provider messages carry the status and reason, never the key.
 */
function describeError(error: unknown): string {
  console.error('[Ask AI]', error);
  if (LoadAPIKeyError.isInstance(error) || !process.env.OPENROUTER_API_KEY) return 'Ask AI is not configured on this server (OPENROUTER_API_KEY is not set).';
  const call = APICallError.isInstance(error) ? error : APICallError.isInstance((error as { lastError?: unknown })?.lastError) ? (error as { lastError: APICallError }).lastError : undefined;
  if (call) {
    let reason = call.message;
    try {
      reason = (JSON.parse(call.responseBody ?? '') as { error?: { message?: string } }).error?.message ?? reason;
    } catch { /* not JSON; keep the SDK's message */ }
    return `OpenRouter could not answer${call.statusCode ? ` (${call.statusCode})` : ''}: ${reason.slice(0, 300)}`;
  }
  return `Ask AI could not answer: ${(error instanceof Error ? error.message : String(error)).slice(0, 300)}`;
}

const searchTool = tool({
  description: 'Search the docs content and return raw JSON results.',
  inputSchema: z.object({
    query: z.string(),
    limit: z.number().int().min(1).max(100).default(10),
  }),
  async execute({ query, limit }): Promise<InferToolOutput<SearchTool>> {
    const search = await searchServer;
    return await search.searchAsync(query, { limit, merge: true, enrich: true });
  },
}) satisfies SearchTool;