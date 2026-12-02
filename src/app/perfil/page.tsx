import { isSupabaseConfigured } from '@/lib/entorno';
import {
  fetchUserProfileWithFallback,
  getAuthenticatedSessionOrRedirect,
} from '@/lib/autenticacion-servidor';
import { ProfileClient } from '@/components/PerfilCliente';
import { SetupRequiredBanner } from '@/components/AvisoConfiguracionRequerida';

export default async function ProfilePage() {
  if (!isSupabaseConfigured()) {
    return <SetupRequiredBanner />;
  }

  const { supabase, user } = await getAuthenticatedSessionOrRedirect();
  const { profile, loadError } = await fetchUserProfileWithFallback(supabase, user);

  return (
    <ProfileClient
      userEmail={user.email ?? ''}
      initialProfile={profile}
      loadError={loadError}
    />
  );
}
