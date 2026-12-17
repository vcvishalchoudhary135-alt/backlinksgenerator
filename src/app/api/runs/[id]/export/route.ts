import { track } from "../../../../../lib/server/activity";
import { runWithLinks } from "../../../../../lib/server/run-detail";
import { fail, HttpError, requireUser } from "../../../../../lib/server/supabase-admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cell = (value: unknown) => {
  const text = value === null || value === undefined ? "" : String(value);
  // Quote every cell, and stop spreadsheet formulas from running.
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

// The whole link list of one run as a CSV file.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, "That run was not found.");
    const { run, exact, items } = await runWithLinks(user, id);
    const host = (() => { try { return new URL(run.target_url).hostname.replace(/^www\./, ""); } catch { return "run"; } })();
    const lines = [
      ["#", "URL", "Domain", "Source type", "Domain rank", "Sent in run", "Live check", "Checked at", "List"].map(cell).join(","),
      ...items.map(item => [item.n, item.url, item.domain, item.source ?? "", item.rank ?? "", item.sent ? "yes" : "no", item.check ?? "not checked", item.checkedAt ?? "", exact ? "saved at run start" : "rebuilt (approximate)"].map(cell).join(",")),
    ];
    const date = run.created_at.slice(0, 10);
    await track("export", user.id, `${host} · ${items.length.toLocaleString("en-IN")} links`, { request });
    return new Response(`﻿${lines.join("\r\n")}\r\n`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="backlinks-${host}-${date}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (cause) {
    return fail(cause);
  }
}
