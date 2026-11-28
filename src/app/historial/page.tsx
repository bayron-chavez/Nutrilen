import { isSupabaseConfigured } from '@/lib/env';
import { getDateStringInTimeZone } from '@/lib/nutrition-calc';
import {
  getAuthenticatedSessionOrRedirect,
  getRequestTimeZone,
} from '@/lib/server-auth';
import { HistoryClient } from '@/components/HistoryClient';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';

export default async function HistoryPage() {
  if (!isSupabaseConfigured()) {
    return <SetupRequiredBanner />;
  }

  const [{ supabase, user }, requestTz] = await Promise.all([
    getAuthenticatedSessionOrRedirect(),
    getRequestTimeZone(),
  ]);

  const { data: profile } = await supabase
    .from('perfiles')
    .select('target_calories')
    .eq('id', user.id)
    .maybeSingle();

  return (
    <HistoryClient
      userId={user.id}
      targetCalories={profile?.target_calories ?? 2200}
      initialToday={getDateStringInTimeZone(requestTz)}
      hasServerTz={Boolean(requestTz)}
    />
  );
}
