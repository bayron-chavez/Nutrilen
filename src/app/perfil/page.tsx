import { isSupabaseConfigured } from '@/lib/env';
import {
  fetchUserProfileWithFallback,
  getAuthenticatedSessionOrRedirect,
} from '@/lib/server-auth';
import { ProfileClient } from '@/components/ProfileClient';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';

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
