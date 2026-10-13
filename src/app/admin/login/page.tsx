"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { adminApi, adminSupabase } from "../../../lib/supabase";

// Admin-only sign in: email and password, no Google and no sign-up. Uses the
// separate admin session, so it never signs a customer in or out.
export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try { document.documentElement.dataset.theme = localStorage.getItem("linkpulse-theme") === "dark" ? "dark" : "light"; } catch { /* storage blocked */ }
    // Already signed in as admin: go straight to the dashboard.
    adminSupabase.auth.getSession().then(({ data }) => {
      if (data.session) adminApi("/admin/me").then(() => router.replace("/admin")).catch(() => adminSupabase.auth.signOut());
    });
  }, [router]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      // The server checks ADMIN_EMAIL / ADMIN_PASSWORD from .env.local and returns a session.
      const tokens = await adminApi<{ access_token: string; refresh_token: string }>("/admin/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      const { error: sessionError } = await adminSupabase.auth.setSession(tokens);
      if (sessionError) throw sessionError;
      router.replace("/admin");
    } catch (cause) {
      setBusy(false);
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    }
  };

  return (
    <div className="ad-login">
      <form className="ad-login-card" onSubmit={submit}>
        <span className="ad-login-icon"><ShieldCheck /></span>
        <h1>Backlink Generator Admin</h1>
        <p>Sign in to manage users, plans and usage.</p>
        <label>Admin email<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {error && <div className="ad-error"><LockKeyhole /> {error}</div>}
        <button className="button button-primary full" disabled={busy}>{busy && <LoaderCircle className="spin" />} Sign in to admin <ArrowRight /></button>
        <small>Not an admin? <NextLink href="/login">Go to the customer login</NextLink></small>
      </form>
    </div>
  );
}
