import { isSupabaseConfigured } from '@/lib/env';
import { signMealPhotoUrls } from '@/lib/meals-client';
import { getDateStringInTimeZone } from '@/lib/nutrition-calc';
import {
  fetchUserProfileWithFallback,
  getAuthenticatedSessionOrRedirect,
  getRequestTimeZone,
} from '@/lib/server-auth';
import type { Meal, WaterLog } from '@/types/nutrition';
import { DashboardClient } from '@/components/DashboardClient';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';

interface HomePageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  if (!isSupabaseConfigured()) {
    return <SetupRequiredBanner />;
  }

  const [{ supabase, user }, resolvedParams, requestTz] = await Promise.all([
    getAuthenticatedSessionOrRedirect(),
    searchParams,
    getRequestTimeZone(),
  ]);

  const hasExplicitDate = Boolean(
    resolvedParams.date && /^\d{4}-\d{2}-\d{2}$/.test(resolvedParams.date)
  );
  const initialDate = hasExplicitDate
    ? (resolvedParams.date as string)
    : getDateStringInTimeZone(requestTz);

  const [{ profile }, mealsRes, waterRes] = await Promise.all([
    fetchUserProfileWithFallback(supabase, user),
    supabase
      .from('comidas')
      .select('*, alimentos_comida(*)')
      .eq('user_id', user.id)
      .eq('logged_date', initialDate)
      .order('created_at', { ascending: true }),
    supabase
      .from('registros_agua')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_date', initialDate)
      .order('created_at', { ascending: true }),
  ]);

  const initialMeals = await signMealPhotoUrls(
    supabase,
    (mealsRes.data ?? []) as Meal[]
  );
  const initialWaterLogs = (waterRes.data ?? []) as WaterLog[];

  return (
    <DashboardClient
      userId={user.id}
      initialDate={initialDate}
      hasExplicitDate={hasExplicitDate || Boolean(requestTz)}
      initialProfile={profile}
      initialMeals={initialMeals}
      initialWaterLogs={initialWaterLogs}
    />
  );
}
