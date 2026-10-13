import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { clientIp, hit, ruleFor } from "./lib/server/rate-limit";

// Applies a request-rate limit and a body-size limit to every API route.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const rule = ruleFor(request.method, pathname);
  if (!rule || request.method === "OPTIONS") return NextResponse.next();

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

  const response = NextResponse.next();
  response.headers.set("X-RateLimit-Limit", String(rule.limit));
  response.headers.set("X-RateLimit-Remaining", String(result.remaining));
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
