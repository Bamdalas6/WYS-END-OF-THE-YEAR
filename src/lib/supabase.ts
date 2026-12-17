import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export class ConfigError extends Error {}

let client: SupabaseClient | null = null;

/** Server-side Supabase client using the service-role key. Never import this in client code. */
export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new ConfigError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

export function missingEnv(): string[] {
  return ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "ADMIN_PASSWORD", "SESSION_SECRET"].filter(
    (k) => !process.env[k],
  );
}
