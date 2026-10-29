import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { projectId as defaultProjectId, publicAnonKey as defaultAnonKey } from "../../utils/supabase/info";

// Values from .env.local take priority; the Figma Make defaults are the fallback.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || `https://${defaultProjectId}.supabase.co`;
const publicAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || defaultAnonKey;
const projectId = new URL(supabaseUrl).hostname.split(".")[0];

const globalSupabase = globalThis as typeof globalThis & {
  __linkPulseSupabase?: SupabaseClient;
  __linkPulseAdminSupabase?: SupabaseClient;
};

// Customer app session.
export const supabase = globalSupabase.__linkPulseSupabase ?? createClient(
  supabaseUrl,
  publicAnonKey,
  {
    auth: {
      storageKey: `linkpulse-${projectId}-auth-token`,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

// Admin dashboard session. A separate storage key keeps it independent of the
// customer login: signing in or out on one never affects the other.
export const adminSupabase = globalSupabase.__linkPulseAdminSupabase ?? createClient(
  supabaseUrl,
  publicAnonKey,
  {
    auth: {
      storageKey: `linkpulse-admin-${projectId}-auth-token`,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);

globalSupabase.__linkPulseSupabase = supabase;
globalSupabase.__linkPulseAdminSupabase = adminSupabase;

// Backend lives in this Next.js app under src/app/api.
export const apiBase = "/api";

function apiWith(client: SupabaseClient) {
  return async function <T>(path: string, options: RequestInit = {}): Promise<T> {
    const { data } = await client.auth.getSession();
    const authorization = data.session?.access_token ?? publicAnonKey;
    const response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authorization}`,
        apikey: publicAnonKey,
        ...options.headers,
      },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(body.error || "Something went wrong"), { status: response.status });
    return body as T;
  };
}

export const api = apiWith(supabase);
export const adminApi = apiWith(adminSupabase);
