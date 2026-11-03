import { fail, requireUser } from "../../../lib/server/supabase-admin";
import { decode, metaContent, pageTitle } from "../../../lib/server/html";
import { parseUserUrl, readText, safeFetch } from "../../../lib/server/web";

// Title and description of a site's homepage, for the onboarding "We found your site" card.
// Signed-in users only; reads the first 300 KB, which is where <head> lives.
export async function GET(request: Request) {
  try {
    await requireUser(request);
    const input = new URL(request.url).searchParams.get("url") ?? "";
    const { res, url } = await safeFetch(parseUserUrl(input), { timeoutMs: 8_000 });
    const html = res.ok ? await readText(res, 300_000) : "";
    if (!res.ok) res.body?.cancel().catch(() => {});
    const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
    const name = metaContent(html, "og:site_name") || decode(url.hostname.replace(/^www\./, ""));
    const title = metaContent(html, "og:title") || pageTitle(html);
    const description = metaContent(html, "description") || metaContent(html, "og:description");
    return Response.json({
      found: res.ok,
      domain: url.hostname.replace(/^www\./, ""),
      name: clip(name, 60),
      title: clip(title, 90),
      description: clip(description, 180),
    });
  } catch (cause) {
    return fail(cause);
  }
}
