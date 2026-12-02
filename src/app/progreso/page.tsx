import { isSupabaseConfigured } from '@/lib/entorno';
import { getDateStringInTimeZone, shiftDateString } from '@/lib/calculo-nutricion';
import {
  getAuthenticatedSessionOrRedirect,
  getRequestTimeZone,
} from '@/lib/autenticacion-servidor';
import type { WeightLog } from '@/types/nutricion';
import { ProgressClient } from '@/components/ProgresoCliente';
import { SetupRequiredBanner } from '@/components/AvisoConfiguracionRequerida';

export default async function ProgressPage() {
  if (!isSupabaseConfigured()) {
    return <SetupRequiredBanner />;
  }

  const [{ supabase, user }, requestTz] = await Promise.all([
    getAuthenticatedSessionOrRedirect(),
    getRequestTimeZone(),
  ]);

  const today = getDateStringInTimeZone(requestTz);
  // Ventana de 9 días (+1/-8) para cubrir cualquier diferencia horaria UTC vs navegador local
  const rangeStart = shiftDateString(today, -8);
  const rangeEnd = shiftDateString(today, 1);

  const [profileRes, weightsRes, mealsRes] = await Promise.all([
    supabase
      .from('perfiles')
      .select('target_calories')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('registros_peso')
      .select('*')
      .eq('user_id', user.id)
      .order('logged_date', { ascending: false })
      .limit(180),
    supabase
      .from('comidas')
      .select('logged_date, total_calories')
      .eq('user_id', user.id)
      .gte('logged_date', rangeStart)
      .lte('logged_date', rangeEnd),
  ]);

  const caloriesMap = new Map<string, number>();
  for (const row of mealsRes.data ?? []) {
    caloriesMap.set(
      row.logged_date,
      (caloriesMap.get(row.logged_date) ?? 0) + Number(row.total_calories || 0)
    );
  }

  const initialCaloriesWindow = Array.from(caloriesMap.entries()).map(([date, calories]) => ({
    date,
    calories,
  }));

  const sortedWeights = ((weightsRes.data ?? []) as WeightLog[]).slice().reverse();

  return (
    <ProgressClient
      userId={user.id}
      targetCalories={profileRes.data?.target_calories ?? 2200}
      initialDate={today}
      initialWeights={sortedWeights}
      initialCalories7d={initialCaloriesWindow}
    />
  );
}
