import { isSupabaseConfigured } from '@/lib/entorno';
import {
  getDateStringInTimeZone,
  inferMealTypeInTimeZone,
} from '@/lib/calculo-nutricion';
import {
  getAuthenticatedSessionOrRedirect,
  getRequestTimeZone,
} from '@/lib/autenticacion-servidor';
import type { MealType } from '@/types/nutricion';
import { ScanMealClient } from '@/components/EscanearComidaCliente';
import { SetupRequiredBanner } from '@/components/AvisoConfiguracionRequerida';

const VALID_MEAL_TYPES: MealType[] = [
  'breakfast',
  'lunch',
  'dinner',
  'pre_workout',
  'post_workout',
  'snack',
];

interface ScanPageProps {
  searchParams: Promise<{ date?: string; mealType?: string }>;
}

export default async function ScanPage({ searchParams }: ScanPageProps) {
  if (!isSupabaseConfigured()) {
    return <SetupRequiredBanner />;
  }

  const [{ user }, params, requestTz] = await Promise.all([
    getAuthenticatedSessionOrRedirect(),
    searchParams,
    getRequestTimeZone(),
  ]);

  const hasExplicitDate = Boolean(params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date));
  const initialDate = hasExplicitDate
    ? (params.date as string)
    : getDateStringInTimeZone(requestTz);

  const hasExplicitMealType = VALID_MEAL_TYPES.includes(params.mealType as MealType);
  const initialMealType = hasExplicitMealType
    ? (params.mealType as MealType)
    : inferMealTypeInTimeZone(requestTz);

  return (
    <ScanMealClient
      userId={user.id}
      initialDate={initialDate}
      initialMealType={initialMealType}
      hasExplicitDate={hasExplicitDate || Boolean(requestTz)}
      hasExplicitMealType={hasExplicitMealType || Boolean(requestTz)}
    />
  );
}
