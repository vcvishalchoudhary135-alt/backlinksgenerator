// The 11-character video ID of a watch, youtu.be, Shorts, embed or live link; "" for anything else.
export function youtubeId(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\.|^m\./, "");
    let id = "";
    if (host === "youtu.be") id = parsed.pathname.slice(1).split("/")[0];
    else if (host.endsWith("youtube.com")) {
      id = parsed.searchParams.get("v") ?? "";
      if (!id) id = parsed.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? "";
    }
    return /^[\w-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}
