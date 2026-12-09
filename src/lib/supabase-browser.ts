import {
  createClient,
  type SupabaseClient
} from "@supabase/supabase-js";

import type { Database } from "@/types/database";

let client: SupabaseClient<Database> | undefined;

export function getSupabase(): SupabaseClient<Database> {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!url || !key) {
      throw new Error("Supabase não configurado.");
    }

    client = createClient<Database>(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    });
  }

  return client;
}

let signingIn: Promise<void> | null = null;

export async function ensureSession() {
  const supabase = getSupabase();

  if (!signingIn) {
    signingIn = (async () => {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      if (!data.session) {
        const result = await supabase.auth.signInAnonymously();

        if (result.error) throw result.error;
      }
    })().finally(() => {
      signingIn = null;
    });
  }

  await signingIn;
  return supabase;
}