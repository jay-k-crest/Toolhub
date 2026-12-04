import type { APIRoute } from "astro";

export const prerender = false;

const maxResponseBytes = 4 * 1024 * 1024;
const shareHosts = new Set(["chatgpt.com", "chat.openai.com", "claude.ai"]);

function getShareEndpoints(input: string): string[] {
  try {
    const url = new URL(input);
    const id = /^\/share\/([a-zA-Z0-9_-]{1,128})\/?$/.exec(url.pathname)?.[1];
    if (!id || url.protocol !== "https:" || url.port || url.username || url.password || !shareHosts.has(url.hostname)) {
      return [];
    }
    if (url.hostname === "claude.ai") {
      return [
        `https://claude.ai/api/chat_snapshots/${id}?rendering_mode=messages&render_all_tools=true&renders_source_card=true&renders_tally_table_bars=true`,
        `https://claude.ai/api/chat_snapshots/${id}`,
        `https://claude.ai/share/${id}`,
      ];
    }
    return [
      `https://chatgpt.com/backend-api/share/${id}`,
      `https://chat.openai.com/backend-anon/share/${id}`,
      `https://chatgpt.com/share/${id}`,
    ];
  } catch {
    return [];
  }
}

async function readContent(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let bytes = 0;
  let content = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return content + decoder.decode();
      bytes += value.byteLength;
      if (bytes > maxResponseBytes) {
        await reader.cancel();
        throw new RangeError("The shared conversation exceeds the 4 MB limit.");
      }
      content += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export const GET: APIRoute = async ({ request }) => {
  const input = new URL(request.url).searchParams.get("url")?.trim() ?? "";
  const endpoints = input.length <= 2048 ? getShareEndpoints(input) : [];
  if (!endpoints.length) {
    return reply({ error: "Enter a public ChatGPT or Claude HTTPS share link." }, 400);
  }

  const deadline = AbortSignal.timeout(10_000);
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        redirect: "error",
        signal: AbortSignal.any([request.signal, deadline, AbortSignal.timeout(3500)]),
        headers: { Accept: "application/json, text/html" },
      });
      const type = response.headers.get("content-type") ?? "";
      if (!response.ok || !/^(application\/json|text\/html)(?:;|$)/i.test(type)) {
        await response.body?.cancel();
        continue;
      }
      const content = await readContent(response);
      if (content.trim()) return reply({ content });
    } catch (error) {
      if (error instanceof RangeError) return reply({ error: error.message }, 413);
      if (deadline.aborted || request.signal.aborted) break;
    }
  }
  return reply({ error: "The provider could not return this shared conversation. Try pasting the transcript." }, 502);
};
