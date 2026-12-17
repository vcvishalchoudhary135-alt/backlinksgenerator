import { track } from "../../../../../lib/server/activity";
import { db, fail, HttpError, requireAdmin } from "../../../../../lib/server/supabase-admin";
import { categorize } from "../../../../../lib/server/templates";

const CATEGORIES = ["stats", "whois", "seo", "archive"];

// Accepts full template objects or plain URL strings.
export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const body = await request.json().catch(() => ({}));
    if (!Array.isArray(body.templates)) throw new HttpError(400, "Send { templates: [...] }.");
    if (body.templates.length > 20_000) throw new HttpError(413, "Import at most 20,000 templates at a time.");
    const rows = [];
    for (const item of body.templates as unknown[]) {
      const raw = typeof item === "string" ? { template: item } : (item ?? {}) as Record<string, unknown>;
      const template = String(raw.template ?? "").trim();
      if (!/^https?:\/\//i.test(template)) continue;
      let name = String(raw.name ?? "").trim();
      if (!name) name = new URL(template.replace(/\{\{[^}]*\}\}|\[[A-Z_]+\]/g, "x")).hostname.replace(/^www\./, "");
      const category = String(raw.category ?? "");
      rows.push({
        name,
        template,
        category: CATEGORIES.includes(category) ? category : categorize(template),
        type: raw.type === "youtube" ? "youtube" : "website",
        tier: raw.tier === "pro" ? "pro" : "free",
        active: raw.active !== false && raw.active !== "false",
      });
    }
    if (!rows.length) throw new HttpError(400, "No valid templates found in the file.");
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await db().from("lp_templates").upsert(rows.slice(i, i + 500), { onConflict: "template" });
      if (error) throw error;
    }
    await track("admin", null, `Imported ${rows.length.toLocaleString("en-IN")} templates`);
    return Response.json({ imported: rows.length });
  } catch (cause) {
    return fail(cause);
  }
}
