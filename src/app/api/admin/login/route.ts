import { track } from "../../../../lib/server/activity";
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { db, fail, HttpError } from "../../../../lib/server/supabase-admin";

// Admin credentials live in .env.local (ADMIN_EMAIL / ADMIN_PASSWORD). The matching
// Supabase account is created or re-synced here, so the env file is the single
// source of truth for the admin login.
function same(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

async function findUserId(email: string) {
  const { data } = await db().from("lp_profiles").select("id").ilike("email", email).maybeSingle();
  if (data) return data.id as string;
  for (let page = 1; ; page++) {
    const { data: list, error } = await db().auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const match = list.users.find(u => u.email?.toLowerCase() === email.toLowerCase());
    if (match) return match.id;
    if (list.users.length < 1000) return null;
  }
}

export async function POST(request: Request) {
  try {
    const adminEmail = (process.env.ADMIN_EMAIL || process.env.NEXT_PUBLIC_ADMIN_EMAIL || "").trim();
    const adminPassword = process.env.ADMIN_PASSWORD || "";
    if (!adminEmail || adminPassword.length < 8) {
      throw new HttpError(503, "Admin login is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in .env.local.");
    }

    const body = await request.json().catch(() => ({}));
    const email = String(body.email ?? "").trim();
    const password = String(body.password ?? "");
    if (!same(email.toLowerCase(), adminEmail.toLowerCase()) || !same(password, adminPassword)) {
      await track("admin", null, "Wrong admin password", { request });
      await new Promise(resolve => setTimeout(resolve, 600)); // slow down guessing
      throw new HttpError(401, "Wrong email or password.");
    }

    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    const auth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, publicKey, { auth: { persistSession: false } }).auth;
    let session = (await auth.signInWithPassword({ email: adminEmail, password: adminPassword })).data.session;
    if (session && session.user.app_metadata?.lp_admin !== true) {
      const { error } = await db().auth.admin.updateUserById(session.user.id, { app_metadata: { lp_admin: true } });
      if (error) throw error;
    }

    if (!session) {
      // First login, or the password in .env.local changed. An existing account with
      // this email is replaced rather than updated: deleting it ends every session it
      // had, so someone who registered the admin email first can't inherit admin.
      const id = await findUserId(adminEmail);
      if (id) {
        const { error: deleteError } = await db().auth.admin.deleteUser(id);
        if (deleteError) throw deleteError;
      }
      const { error } = await db().auth.admin.createUser({ email: adminEmail, password: adminPassword, email_confirm: true, app_metadata: { lp_admin: true } });
      if (error) throw error;
      const retry = await auth.signInWithPassword({ email: adminEmail, password: adminPassword });
      if (retry.error || !retry.data.session) throw new HttpError(500, retry.error?.message || "Could not start the admin session.");
      session = retry.data.session;
    }

    await track("admin", null, "Admin signed in", { request });
    return Response.json({ access_token: session.access_token, refresh_token: session.refresh_token });
  } catch (cause) {
    return fail(cause);
  }
}
