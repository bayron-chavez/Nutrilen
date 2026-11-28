import { isSupabaseConfigured } from '@/lib/env';
import {
  getDateStringInTimeZone,
  inferMealTypeInTimeZone,
} from '@/lib/nutrition-calc';
import {
  getAuthenticatedSessionOrRedirect,
  getRequestTimeZone,
} from '@/lib/server-auth';
import type { MealType } from '@/types/nutrition';
import { ScanMealClient } from '@/components/ScanMealClient';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';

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
