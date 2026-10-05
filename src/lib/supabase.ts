import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { projectId, publicAnonKey } from "../../utils/supabase/info";

const globalSupabase = globalThis as typeof globalThis & {
  __linkPulseSupabase?: SupabaseClient;
};

export const supabase = globalSupabase.__linkPulseSupabase ?? createClient(
  `https://${projectId}.supabase.co`,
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

globalSupabase.__linkPulseSupabase = supabase;

export const apiBase = `https://${projectId}.supabase.co/functions/v1/make-server-d5eaa3f2`;

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { data } = await supabase.auth.getSession();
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
  if (!response.ok) throw new Error(body.error || "Something went wrong");
  return body as T;
}
