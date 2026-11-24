// In-memory fixed-window rate limiter, keyed by client IP.
//
// Counters live in this server process, so they reset on restart and aren't
// shared between instances. That's fine for one server; behind several
// instances (e.g. serverless), swap the Map for a shared store like Redis.

type Rule = { limit: number; windowMs: number; maxBody: number };

const MINUTE = 60_000;
const KB = 1024;

// First match wins. Limits are per IP.
export const API_RULES: Array<{ method?: string; path: RegExp; name: string } & Rule> = [
  { name: "admin-login", method: "POST", path: /^\/api\/admin\/login$/, limit: 5, windowMs: 15 * MINUTE, maxBody: 4 * KB },
  { name: "template-import", method: "POST", path: /^\/api\/admin\/templates\/import$/, limit: 10, windowMs: 10 * MINUTE, maxBody: 5 * KB * KB },
  { name: "admin", path: /^\/api\/admin\//, limit: 120, windowMs: MINUTE, maxBody: 16 * KB },
  { name: "contact", method: "POST", path: /^\/api\/contact$/, limit: 3, windowMs: 10 * MINUTE, maxBody: 16 * KB },
  { name: "checkout", method: "POST", path: /^\/api\/create-checkout$/, limit: 10, windowMs: 60 * MINUTE, maxBody: 4 * KB },
  { name: "razorpay-webhook", path: /^\/api\/razorpay\/webhook$/, limit: 300, windowMs: MINUTE, maxBody: 256 * KB },
  { name: "razorpay-callback", path: /^\/api\/razorpay\/callback$/, limit: 20, windowMs: MINUTE, maxBody: 4 * KB },
  { name: "generate", method: "POST", path: /^\/api\/get-templates$/, limit: 10, windowMs: MINUTE, maxBody: 8 * KB },
  // Free SEO tools: each check fetches other websites, so keep bursts small.
  { name: "tool-link-check", method: "POST", path: /^\/api\/tools\/link-check$/, limit: 15, windowMs: 10 * MINUTE, maxBody: 4 * KB },
  { name: "tool-authority", method: "POST", path: /^\/api\/tools\/authority$/, limit: 15, windowMs: 10 * MINUTE, maxBody: 8 * KB },
  { name: "tool-site-audit", method: "POST", path: /^\/api\/tools\/site-audit$/, limit: 10, windowMs: 10 * MINUTE, maxBody: 4 * KB },
  // Pro report: the body carries the whole audit, and each one takes two screenshots.
  { name: "tool-audit-report", method: "POST", path: /^\/api\/tools\/audit-report$/, limit: 10, windowMs: 10 * MINUTE, maxBody: 512 * KB },
  { name: "tool-pagespeed", method: "POST", path: /^\/api\/tools\/pagespeed$/, limit: 10, windowMs: 10 * MINUTE, maxBody: 4 * KB },
  // Verifying a run: 100 links go in 5 batches of 20, so this allows about 6 runs per 10 minutes.
  { name: "tool-verify-links", method: "POST", path: /^\/api\/tools\/verify-links$/, limit: 30, windowMs: 10 * MINUTE, maxBody: 64 * KB },
  { name: "account", path:/^\/api\/(profile|runs)$/, limit: 60, windowMs: MINUTE, maxBody: 8 * KB },
  { name: "assistant", method: "POST", path: /^\/api\/chat$/, limit: 8, windowMs: MINUTE, maxBody: 8 * KB },
  { name: "support-new", method: "POST", path: /^\/api\/support\/tickets$/, limit: 5, windowMs: 10 * MINUTE, maxBody: 16 * KB },
  { name: "support-reply", method: "POST", path: /^\/api\/support\/tickets\/[^/]+\/messages$/, limit: 20, windowMs: 10 * MINUTE, maxBody: 16 * KB },
  { name: "default", path: /^\/api\//, limit: 60, windowMs: MINUTE, maxBody: 16 * KB },
];

const buckets = new Map<string, { count: number; resetAt: number }>();
let lastSweep = Date.now();

export function hit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (now - lastSweep > MINUTE) {
    for (const [k, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(k);
    lastSweep = now;
  }
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count++;
  return {
    allowed: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    retryAfter: Math.ceil((bucket.resetAt - now) / 1000),
  };
}

export function clientIp(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip") || "local";
}

export function ruleFor(method: string, pathname: string) {
  return API_RULES.find(rule => (!rule.method || rule.method === method) && rule.path.test(pathname));
}
