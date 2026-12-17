import { FREE_LINKS, LIBRARY_LABEL, PLANS, SITE_NAME, TIERS } from "../site";
import { HttpError } from "./supabase-admin";

// The website assistant: short answers from Groq, grounded in the product facts below.
// Kept light on purpose: a small model, a short system prompt, the last few messages only,
// and a low token cap. Three keys spread the load; on a rate limit or error the next one is tried.

const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
const MAX_OUTPUT_TOKENS = 350;
const HISTORY = 6;            // messages sent to the model
const MAX_CHARS = 600;        // per message

const plans = TIERS.map(t => `${PLANS[t].name}: ₹${PLANS[t].monthly} for ${PLANS[t].days} days${PLANS[t].yearly === null ? "" : ` or ₹${PLANS[t].yearly} for 1 year`}, ${PLANS[t].links ? `up to ${PLANS[t].linksLabel}` : `all ${LIBRARY_LABEL}`} links per run`).join("; ");

// Everything the assistant may state as fact. Keep it short: it's sent with every question.
const KNOWLEDGE = `You are the help assistant for ${SITE_NAME} (backlinkgenerator.in), an Indian SEO tool.
FACTS:
- The generator submits a website or YouTube URL to public lookup, WHOIS, site-stats, SEO-checker and archive pages that create a page mentioning or linking to it. These are discovery links: they help search engines find and crawl pages. They do NOT guarantee indexing, rankings or traffic, and most are nofollow.
- Free: ${FREE_LINKS} links every day with a free account (no card; resets daily), for a website or a YouTube video, plus one full website audit.
- Paid plans are one-time passes with no auto-renewal: ${plans}. All paid plans: unlimited runs, every YouTube video page, saved websites with weekly runs, unlimited audits with PDF reports. Pay by UPI, cards, net banking or wallets via Razorpay. 7-day refund on the first payment.
- Dashboard: Overview, Websites (each site's runs, SEO score, authority), Generator, Backlink history (each run's link list, live check, CSV export), SEO analytics, Website audit (90+ checks, score out of 100), authority checker (up to 10 domains), Broken link checker, Account, Support.
- Unfinished runs can be resumed from Backlink history. Links can be exported as CSV.
- Help from a person: the Support page in the dashboard, or "Contact us" in this chat window.
RULES: Answer in at most 3 short sentences, in plain words. Only use the facts above and the user context. If you don't know, or it's about a payment problem, a bug or the user's account data, say so and suggest creating a support ticket. Never promise rankings. Never invent prices, features or links. Reply in the user's language.`;

export type ChatMessage = { role: "user" | "assistant"; content: string };

export function cleanHistory(value: unknown): ChatMessage[] {
  const list = Array.isArray(value) ? value : [];
  return list
    .filter((m): m is ChatMessage => !!m && typeof m === "object" && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map(m => ({ role: m.role, content: m.content.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").trim().slice(0, MAX_CHARS) }))
    .filter(m => m.content)
    .slice(-HISTORY);
}

const keys = () => [process.env.GROQ_API_KEY, process.env.GROQ_API_KEY1, process.env.GROQ_API_KEY2].filter((k): k is string => !!k);
let next = 0;

export const assistantConfigured = () => keys().length > 0;

// One answer. `context` is a short line about the signed-in user (plan, days left); never an email.
export async function askAssistant(history: ChatMessage[], context: string) {
  const list = keys();
  if (!list.length) throw new HttpError(503, "The assistant isn't set up yet. Please use Contact us.");
  if (!history.length || history.at(-1)!.role !== "user") throw new HttpError(400, "Ask a question first.");
  const body = JSON.stringify({
    model: MODEL,
    messages: [{ role: "system", content: `${KNOWLEDGE}\nUSER CONTEXT: ${context}` }, ...history],
    max_completion_tokens: MAX_OUTPUT_TOKENS,
    temperature: 0.3,
    reasoning_effort: "low",
  });
  const start = next++ % list.length;
  for (let i = 0; i < list.length; i++) {
    const key = list[(start + i) % list.length];
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 429 || res.status >= 500 || res.status === 401 || res.status === 403) { await res.body?.cancel().catch(() => {}); continue; }
      const data = await res.json().catch(() => null);
      const reply = String(data?.choices?.[0]?.message?.content ?? "").trim();
      if (!res.ok || !reply) continue;
      return reply.slice(0, 1500);
    } catch {
      // Timeout or network error: try the next key.
    }
  }
  throw new HttpError(503, "The assistant is busy right now. Try again in a minute, or use Contact us.");
}
