// Signed pass for a multi-page audit (see audit-batch.ts). Kept free of other server imports so
// the API proxy can check a pass cheaply before the request reaches the route.
import { createHmac, timingSafeEqual } from "node:crypto";

export type BatchPass = { u: string; urls: string[]; exp: number };

const secret = () => process.env.AUDIT_BATCH_SECRET || process.env.SUPABASE_SECRET_KEY || process.env.TOOL_QUOTA_SALT || "lp-audit-batch";
const sign = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");

export function signPass(data: BatchPass) {
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${body}.${sign(body)}`;
}

// The pass's contents when it is genuine and unexpired, otherwise null.
export function readPass(token: unknown): BatchPass | null {
  if (typeof token !== "string" || token.length > 20_000) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body)), given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString()) as BatchPass;
    return data.exp > Date.now() ? data : null;
  } catch { return null; }
}
