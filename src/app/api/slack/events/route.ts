import { NextRequest, NextResponse } from "next/server";
import { answerQuestion } from "@/lib/assistant";
import { postSlackEphemeral, postSlackMessage, verifySlackSignature } from "@/lib/slack";
import { resolveSlackAsker, workhubConfigProblem } from "@/lib/workhub";

export const runtime = "nodejs";
export const maxDuration = 60;

interface SlackEvent {
  type: string;
  subtype?: string;
  channel: string;
  channel_type?: string;
  user?: string;
  bot_id?: string;
  text?: string;
  ts: string;
  thread_ts?: string;
}

interface SlackPayload {
  type: string;
  challenge?: string;
  event?: SlackEvent;
}

/** Strips a leading "<@BOTID>" mention (app_mention events include it) so the assistant sees just the question. */
function stripBotMention(text: string): string {
  return text.replace(/^\s*<@[^>]+>\s*/, "").trim();
}

/**
 * Slack Events API endpoint. Handles the one-time URL verification handshake
 * and app_mention / DM message events, answering with the same retrieval +
 * Claude-via-OpenRouter logic as the web chat widget (see lib/assistant.ts),
 * then posting the reply back into the same channel/thread via chat.postMessage.
 *
 * Slack expects a response within ~3s or it retries the same event; since
 * answering a question can take longer than that, we let the original
 * invocation run to completion (Vercel doesn't kill it just because Slack
 * stopped waiting) and simply no-op on retried deliveries (identified by the
 * X-Slack-Retry-Num header) to avoid posting the same answer twice.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  const signingSecret = process.env.SLACK_SIGNING_SECRET;
  if (!signingSecret) {
    return NextResponse.json({ error: "SLACK_SIGNING_SECRET is not set on the server." }, { status: 503 });
  }

  const isValid = verifySlackSignature({
    signingSecret,
    timestamp: req.headers.get("x-slack-request-timestamp"),
    signature: req.headers.get("x-slack-signature"),
    rawBody,
  });
  if (!isValid) {
    return NextResponse.json({ error: "Invalid Slack signature." }, { status: 401 });
  }

  const payload = JSON.parse(rawBody) as SlackPayload;

  // One-time handshake when configuring the Events API request URL in Slack.
  if (payload.type === "url_verification") {
    return NextResponse.json({ challenge: payload.challenge });
  }

  // Don't reprocess (and double-post) a retried delivery.
  if (req.headers.get("x-slack-retry-num")) {
    return NextResponse.json({ ok: true });
  }

  const event = payload.event;
  if (!event) {
    return NextResponse.json({ ok: true });
  }

  // Ignore anything from a bot (including ourselves) and message edits/etc.
  if (event.bot_id || event.subtype) {
    return NextResponse.json({ ok: true });
  }

  const isMention = event.type === "app_mention";
  const isDirectMessage = event.type === "message" && event.channel_type === "im";
  if (!isMention && !isDirectMessage) {
    return NextResponse.json({ ok: true });
  }

  const question = stripBotMention(event.text || "");
  if (!question) {
    return NextResponse.json({ ok: true });
  }

  try {
    // Who's asking (Slack profile email + timezone), so WorkHub questions
    // like "how many overdue tasks do I have?" read their own tasks.
    // If WorkHub lookups aren't possible, the answer says exactly why
    // (missing setting or Slack permission) instead of "not in the SOPs".
    // The asker is also needed for tool access lookups (lib/toolaccess.ts),
    // so resolve them even when WorkHub itself isn't configured.
    const configProblem = workhubConfigProblem();
    const resolved = await resolveSlackAsker(event.user);
    const asker = resolved.asker;
    const problem = configProblem ?? resolved.problem;
    console.log(`WorkHub lookup for ${event.user}: ${asker && !configProblem ? `ok (${asker.email})` : `unavailable (${problem})`}`);
    const { answer: rawAnswer, sources, usedToolAccess, toolAccessLinks } = await answerQuestion(question, asker, problem, { directMessage: isDirectMessage });
    // Every person lookup links to their page on the Tool Access dashboard, even if the model left it out.
    const missing = toolAccessLinks.filter((l, i, all) => !rawAnswer.includes(l.url) && !rawAnswer.includes(decodeURIComponent(l.url)) && all.findIndex((x) => x.url === l.url) === i);
    const answer = rawAnswer + (missing.length ? "\n" + missing.map((l) => `<${l.url}|${l.label}>`).join("\n") : "");
    // Slack's <url|text> link syntax needs an absolute URL — page_url from
    // the retriever is a relative site path (e.g. "/hr/..."), which Slack
    // can't render as a link and just shows as broken raw text instead.
    const appUrl = process.env.APP_URL || `https://${req.headers.get("host")}`;
    const sourcesBlock =
      sources.length > 0
        ? "\n\n*Sources:*\n" +
          sources.map((s) => (s.url ? `• <${appUrl}${s.url}|${s.title}>` : `• ${s.title}`)).join("\n")
        : "";

    // Tool access answers in a channel are only shown to the person who asked.
    if (usedToolAccess && !isDirectMessage && event.user) {
      await postSlackEphemeral({ channel: event.channel, user: event.user, text: answer, threadTs: event.thread_ts });
    } else {
      await postSlackMessage({
        channel: event.channel,
        text: answer + sourcesBlock,
        threadTs: event.thread_ts || event.ts,
      });
    }
  } catch (err) {
    // Best-effort: let the user know something broke instead of silently
    // never replying.
    await postSlackMessage({
      channel: event.channel,
      text: `Sorry, something went wrong answering that: ${err instanceof Error ? err.message : String(err)}`,
      threadTs: event.thread_ts || event.ts,
    }).catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
