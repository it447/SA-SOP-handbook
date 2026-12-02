import { jsonSchema, tool } from "ai";
import type { Asker } from "@/lib/workhub";

/**
 * Tool Access integration: lets the assistant answer "what tools does Ali have access to?"
 * or "who has access to HubSpot?" with live data from the Tool Access dashboard
 * (sa-tool-access-log, its /api/ask webhook).
 *
 * Enabled when TOOL_ACCESS_URL and TOOL_ACCESS_API_KEY are set. Access data is sensitive, so:
 * - only people in TOOL_ACCESS_ALLOWED_EMAILS can look it up (checked against their Slack
 *   profile or web login email, never against anything typed in the question), and
 * - in a Slack channel the answer is posted as "only visible to you" (app/api/slack/events).
 */

export function toolAccessConfigured(): boolean {
  return !!(process.env.TOOL_ACCESS_URL && process.env.TOOL_ACCESS_API_KEY);
}

const allowedEmails = () =>
  (process.env.TOOL_ACCESS_ALLOWED_EMAILS || "").split(/[,\s]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);

export function canLookUpToolAccess(asker: Asker | null | undefined): boolean {
  return !!asker && toolAccessConfigured() && allowedEmails().includes(asker.email.toLowerCase());
}

// As pasted into Vercel, minus anything after the first space/newline.
const toolAccessKey = () => (process.env.TOOL_ACCESS_API_KEY || "").trim().split(/\s+/)[0];
const toolAccessBase = () => (process.env.TOOL_ACCESS_URL || "https://sa-tool-access-log.vercel.app").replace(/\/$/, "");

/** Calls the dashboard's /api/ask. Never throws — errors come back as { error, message }. */
export async function askToolAccess(question: string): Promise<unknown> {
  try {
    const res = await fetch(`${toolAccessBase()}/api/ask`, {
      method: "POST",
      headers: { Authorization: `Bearer ${toolAccessKey()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
      cache: "no-store",
      redirect: "manual",
    });
    if (res.status >= 300 && res.status < 400) {
      return { error: "redirected", message: `The Tool Access dashboard redirected the request (HTTP ${res.status}). Check that TOOL_ACCESS_URL is https://sa-tool-access-log.vercel.app.` };
    }
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) {
      const why = res.status === 401
        ? "The Tool Access dashboard rejected the key: TOOL_ACCESS_API_KEY here must exactly match PERSON_ACCESS_API_KEY in the dashboard's Vercel project (then redeploy both)."
        : res.status === 404
          ? "The Tool Access dashboard doesn't have the /api/ask webhook yet (redeploy it from main)."
          : body?.error || `The Tool Access dashboard returned HTTP ${res.status}.`;
      console.error(`Tool Access API error: ${res.status}`);
      return { error: body?.error || `http_${res.status}`, message: why };
    }
    // The model writes its own answer; the pre-formatted Slack text isn't needed.
    delete (body as { slack_text?: string }).slack_text;
    return body;
  } catch (err) {
    // Never echo the raw error: fetch errors can include the header value (the key).
    console.error("Tool Access request failed", err instanceof Error ? err.name : "error");
    return { error: "unreachable", message: "Couldn't reach the Tool Access dashboard (network error). Check TOOL_ACCESS_URL and try again." };
  }
}

export function toolAccessTools() {
  return {
    lookup_tool_access: tool({
      description:
        "Look up who has access to which software tools at Scale Army, from the Tool Access dashboard (synced from each tool, plus hand-kept lists and Ramp cards). Use for any question about a person's tools, accounts, logins, roles or admin rights (\"what tools does Ali have access to?\", \"is Joel an admin anywhere?\"), or about who is in a tool (\"who has access to HubSpot?\", \"who are the admins in Clay?\"). Pass the person's name or work email, or the tool question, in plain words. Not for SOP or policy questions.",
      parameters: jsonSchema<{ question: string }>({
        type: "object",
        properties: {
          question: {
            type: "string",
            description: "The person's name or email (e.g. \"Ali\" or \"ali@scalearmy.com\"), or a tool question like \"who has access to HubSpot\".",
          },
        },
        required: ["question"],
        additionalProperties: false,
      }),
      execute: async ({ question }) => askToolAccess(question),
    }),
  };
}

/** Prompt section when the asker may look up tool access here. */
export function toolAccessPromptSection(surface: "slack" | "web"): string {
  const link = surface === "slack" ? "Slack's link syntax <url|text>" : "the plain URL";
  return `

Tool access (overrides the "context only" and "I don't know" rules above for this kind of question):
You have a tool, lookup_tool_access, that reads live data from Scale Army's Tool Access dashboard. Use it whenever the question is about which tools, accounts or logins someone has, their role or admin rights in a tool, or who has access to a tool. Answer those from the tool, never from the SOP context, and never guess access from SOP mentions.
- Result "type": "person" (that person's tools), "tool" (that tool's people), "choose" (several people match: list them and ask which one), "not_found" (say you couldn't find them and suggest their work email).
- For a person: reply with ONE line only, their page link and the count, using ${link} with the person's name as the text, e.g. "<https://...|Ali Abouzeid> has access to 14 tools." Don't list their own tools: the page lists them. If via_shared_inboxes isn't empty, add a second line naming those tools and the shared inbox each comes through, e.g. "Also through shared inboxes: HubSpot (via it@scalearmy.com), OpenAI (via hello@scalearmy.com)." If their person.status is "suspended", add " (suspended in Google)" to the first line.
- For a tool: lead with the count ("12 people have access to HubSpot:"), then one line per person starting with "-": their name linked to their page (each people[].link, using ${link}) and their role. Admins and owners first, at most 25 lines; if there are more, say how many more. If people_via_shared_inboxes isn't empty, end with "Also through shared inboxes:" and those people, each name linked to their page, with "(via <inbox>)".
- If the tool returns an error, say you couldn't check tool access and repeat its "message" word for word.`;
}

/** Prompt section when tool access lookups aren't allowed for this message, so the answer says why. */
export function toolAccessUnavailableSection(reason: "not_allowed" | "channel" | "not_configured"): string {
  const say = {
    not_allowed: "Tool access lookups are limited to IT and leadership, so I can't share that. Ask Seif in IT if you need to know.",
    channel: "I only share tool access in a direct message. Send me the question in a DM and I'll look it up.",
    not_configured: "I can't check tool access right now: the assistant's server is missing the TOOL_ACCESS_URL or TOOL_ACCESS_API_KEY setting.",
  }[reason];
  return `

Tool access: if the question is about which tools, accounts or logins someone has, their role in a tool, or who has access to a tool, don't answer from the SOPs and don't guess. Reply with exactly: "${say}"`;
}
