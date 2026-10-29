import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { clientIp, hit, ruleFor } from "./lib/server/rate-limit";

const DEVICE_COOKIE = "lp_did";
const TWO_YEARS = 2 * 365 * 24 * 60 * 60;

// Anonymous random device ID behind the free-use limits (src/lib/server/tool-quota.ts).
// On a first visit the new ID also travels to the route in x-lp-device, because the cookie
// only exists from the next request on. Clients can't set that header themselves: it's
// always replaced here.
function withDevice(request: NextRequest) {
  const existing = request.cookies.get(DEVICE_COOKIE)?.value;
  const id = existing && /^[a-f0-9]{32}$/.test(existing) ? existing : crypto.randomUUID().replace(/-/g, "");
  const headers = new Headers(request.headers);
  headers.delete("x-lp-device");
  if (id !== existing) headers.set("x-lp-device", id);
  const response = NextResponse.next({ request: { headers } });
  if (id !== existing) {
    response.cookies.set(DEVICE_COOKIE, id, { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: TWO_YEARS });
  }
  return response;
}

// Applies a request-rate limit and a body-size limit to every API route.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const rule = ruleFor(request.method, pathname);
  if (!rule || request.method === "OPTIONS") return withDevice(request);

  const length = Number(request.headers.get("content-length") || 0);
  if (length > rule.maxBody) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  const result = hit(`${rule.name}:${clientIp(request.headers)}`, rule.limit, rule.windowMs);
  if (!result.allowed) {
    const wait = result.retryAfter >= 120 ? `${Math.ceil(result.retryAfter / 60)} minutes` : `${result.retryAfter} seconds`;
    return NextResponse.json(
      { error: `Too many requests. Please try again in ${wait}.` },
      { status: 429, headers: { "Retry-After": String(result.retryAfter), "X-RateLimit-Limit": String(rule.limit), "X-RateLimit-Remaining": "0" } },
    );
  }

  const response = withDevice(request);
  response.headers.set("X-RateLimit-Limit", String(rule.limit));
  response.headers.set("X-RateLimit-Remaining", String(result.remaining));
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
