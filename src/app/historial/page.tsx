import { isSupabaseConfigured } from '@/lib/entorno';
import { getDateStringInTimeZone } from '@/lib/calculo-nutricion';
import {
  getAuthenticatedSessionOrRedirect,
  getRequestTimeZone,
} from '@/lib/autenticacion-servidor';
import { HistoryClient } from '@/components/HistorialCliente';
import { SetupRequiredBanner } from '@/components/AvisoConfiguracionRequerida';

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
