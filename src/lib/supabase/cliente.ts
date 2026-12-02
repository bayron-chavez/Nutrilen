import { createBrowserClient } from '@supabase/ssr';
import { getSupabaseEnv } from '@/lib/entorno';

// Evita deadlocks de navigator.locks en React StrictMode o navegadores móviles
const noOpLock = async <R>(
  _name: string,
  _acquireTimeout: number,
  fn: () => Promise<R>
): Promise<R> => {
  return await fn();
};

export function createClient() {
  const env = getSupabaseEnv();
  if (!env) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (o NEXT_PUBLIC_SUPABASE_ANON_KEY) en .env.local.'
    );
  }

  return createBrowserClient(env.url, env.publishableKey, {
    auth: {
      lock: noOpLock,
    },
  });
}
