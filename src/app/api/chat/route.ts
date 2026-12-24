import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type CoreMessage } from "ai";
import type { NextRequest } from "next/server";
import { buildSystemPrompt, retrieveContext, type AssistantSource } from "@/lib/assistant";
import { VoyageConfigError } from "@/lib/embeddings";
import { getUserFromSessionToken, SESSION_COOKIE } from "@/lib/session";
import { workhubConfigured, workhubTools } from "@/lib/workhub";
import { canLookUpToolAccess, toolAccessConfigured, toolAccessTools } from "@/lib/toolaccess";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Chat endpoint: embeds the incoming query via Voyage, retrieves the top-6
 * most similar chunks from kb_chunks (pgvector), and streams a Claude
 * (via OpenRouter) completion that's restricted to that retrieved context.
 * Shares its retrieval + system prompt with the Slack bot (lib/assistant.ts),
 * which answers non-streaming instead since Slack can't stream tokens.
 *
 * Nothing here touches Voyage/Postgres/OpenRouter until a request actually
 * comes in — all config/env reads happen inside the POST handler, so
 * `next build` never needs live credentials.
 */
export async function POST(req: NextRequest): Promise<Response> {
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  if (!openRouterKey) {
    return Response.json(
      {
        error:
          "OPENROUTER_API_KEY is not set on the server. Add it to .env.local (see .env.example) to enable the chatbot.",
      },
      { status: 503 }
    );
  }

  const { messages } = (await req.json()) as { messages: CoreMessage[] };

  // Retrieve against BOTH the latest user message alone AND the last couple
  // of turns combined. The combined form helps a vague follow-up ("what
  // about for contractors?") that only makes sense with the prior turn's
  // topic; the latest-message-alone form stops a topic pivot from getting
  // dragged toward whatever the previous, unrelated question was about
  // (e.g. asking about the Team Directory right after asking about referral
  // bonuses shouldn't keep retrieving referral-bonus chunks). See
  // lib/assistant.ts's retrieveContext for how these get merged.
  const recentUserMessages = messages
    .filter((m) => m.role === "user" && typeof m.content === "string")
    .slice(-2) as { content: string }[];
  const latestMessage = recentUserMessages.at(-1)?.content ?? "";
  const combinedRecentTurns = recentUserMessages.map((m) => m.content).join("\n");

  let sources: AssistantSource[] = [];
  let contextBlock = "(no context retrieved)";

  // Retrieval (Voyage + Postgres) and the session lookup (Postgres) don't
  // depend on each other, so kick both off together instead of waiting for
  // retrieval to finish before even starting the session lookup.
  const needsSession = workhubConfigured() || toolAccessConfigured();
  const sessionPromise = needsSession
    ? getUserFromSessionToken(req.cookies.get(SESSION_COOKIE)?.value)
    : Promise.resolve(null);

  let user: Awaited<typeof sessionPromise>;
  try {
    const [retrieved, resolvedUser] = await Promise.all([
      retrieveContext([latestMessage, combinedRecentTurns]),
      sessionPromise,
    ]);
    contextBlock = retrieved.contextBlock;
    sources = retrieved.sources;
    user = resolvedUser;
  } catch (err) {
    if (err instanceof VoyageConfigError) {
      return Response.json(
        {
          error:
            "VOYAGE_API_KEY is not set on the server. Add it to .env.local (see .env.example) to enable retrieval.",
        },
        { status: 503 }
      );
    }
    // Postgres not configured / unreachable — surface a clear error instead
    // of crashing, since no live database exists in this scaffold either.
    return Response.json(
      {
        error:
          "Could not query the knowledge base (is POSTGRES_URL set and has `npm run ingest` been run?). " +
          `Underlying error: ${err instanceof Error ? err.message : String(err)}`,
      },
      { status: 503 }
    );
  }

  const openrouter = createOpenAI({
    apiKey: openRouterKey,
    baseURL: "https://openrouter.ai/api/v1",
  });

  const model = process.env.OPENROUTER_MODEL || "anthropic/claude-sonnet-5";

  // The signed-in person's WorkHub tasks, when WorkHub is configured (see
  // lib/workhub.ts). Their email comes from the session (resolved above,
  // in parallel with retrieval), not the message. Tool access lookups
  // (lib/toolaccess.ts) are limited to allowed people; the web chat is
  // private to the signed-in person, so no DM rule here.
  const asker = user ? { email: user.email } : null;
  const withWorkhub = !!asker && workhubConfigured();
  const withToolAccess = canLookUpToolAccess(asker);
  const tools = { ...(withWorkhub ? workhubTools(asker!) : {}), ...(withToolAccess ? toolAccessTools() : {}) };

  try {
    const result = await streamText({
      model: openrouter(model),
      system: buildSystemPrompt(contextBlock, {
        ...(withWorkhub ? { workhub: "web" as const } : {}),
        ...(withToolAccess ? { toolAccess: "web" as const } : toolAccessConfigured() ? { toolAccessProblem: "not_allowed" as const } : {}),
      }),
      messages,
      ...(Object.keys(tools).length ? { tools, maxSteps: 3 } : {}),
    });

    // Vercel AI SDK data stream response, with retrieved sources attached as a
    // stream annotation so the client can render "cited from" links alongside
    // the streamed answer.
    return result.toDataStreamResponse({
      headers: {
        "x-kb-sources": encodeURIComponent(JSON.stringify(sources)),
      },
    });
  } catch (err) {
    // Surface the real OpenRouter/model error instead of a bare 500, since
    // this is the step most likely to fail on a misconfigured model id,
    // missing OpenRouter credit, or an invalid API key.
    return Response.json(
      {
        error: `OpenRouter/Claude request failed: ${err instanceof Error ? err.message : String(err)}`,
      },
      { status: 502 }
    );
  }
}
