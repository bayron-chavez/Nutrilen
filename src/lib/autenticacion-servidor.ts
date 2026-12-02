import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/servidor';
import { buildDefaultProfile } from '@/lib/calculo-nutricion';
import type { Profile } from '@/types/nutricion';

export async function getRequestTimeZone(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get('nl_tz')?.value;
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export async function getAuthenticatedSessionOrRedirect() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return { supabase, user };
}

export async function fetchUserProfileWithFallback(
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: { id: string; user_metadata?: Record<string, unknown> }
): Promise<{ profile: Profile; loadError: string | null }> {
  const { data: profileRow, error } = await supabase
    .from('perfiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  const fallbackName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';

  if (error) {
    return {
      profile: buildDefaultProfile(user.id, fallbackName),
      loadError:
        'No se pudo cargar tu perfil guardado en este momento. Verifica tu conexión antes de sobrescribir metas.',
    };
  }

  return {
    profile: (profileRow as Profile | null) ?? buildDefaultProfile(user.id, fallbackName),
    loadError: null,
  };
}
