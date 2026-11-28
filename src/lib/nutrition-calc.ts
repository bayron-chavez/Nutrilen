import type {
  ActivityLevel,
  FitnessGoal,
  MealItem,
  MealType,
  Profile,
  Sex,
} from '@/types/nutrition';

export const MEAL_TYPE_OPTIONS: Array<{
  value: MealType;
  label: string;
  icon: string;
}> = [
  { value: 'breakfast', label: 'Desayuno', icon: 'bi-sunrise' },
  { value: 'lunch', label: 'Almuerzo', icon: 'bi-sun' },
  { value: 'dinner', label: 'Cena', icon: 'bi-moon-stars' },
  { value: 'pre_workout', label: 'Pre-entreno', icon: 'bi-lightning-charge' },
  { value: 'post_workout', label: 'Post-entreno', icon: 'bi-trophy' },
  { value: 'snack', label: 'Snack', icon: 'bi-apple' },
];

export const ACTIVITY_MULTIPLIERS: Record<
  ActivityLevel,
  { factor: number; label: string; description: string }
> = {
  sedentary: {
    factor: 1.2,
    label: 'Sedentario',
    description: 'Trabajo de oficina, poco o nada de ejercicio',
  },
  light: {
    factor: 1.375,
    label: 'Ligero',
    description: 'Ejercicio ligero 1-3 días por semana',
  },
  moderate: {
    factor: 1.55,
    label: 'Moderado',
    description: 'Entrenamiento 3-5 días por semana',
  },
  active: {
    factor: 1.725,
    label: 'Activo',
    description: 'Entrenamiento intenso 6-7 días por semana',
  },
  very_active: {
    factor: 1.9,
    label: 'Muy activo',
    description: 'Doble sesión diaria o trabajo físico exigente',
  },
};

export const GOAL_LABELS: Record<
  FitnessGoal,
  { label: string; deltaCalories: number; proteinPerKg: number; fatPerKg: number }
> = {
  cut: {
    label: 'Definición (perder grasa)',
    deltaCalories: -400,
    proteinPerKg: 2.2,
    fatPerKg: 0.8,
  },
  maintain: {
    label: 'Mantenimiento',
    deltaCalories: 0,
    proteinPerKg: 1.8,
    fatPerKg: 0.9,
  },
  bulk: {
    label: 'Volumen (ganar músculo)',
    deltaCalories: 300,
    proteinPerKg: 2.0,
    fatPerKg: 0.9,
  },
};

export function getMealTypeMeta(mealType: MealType): { label: string; icon: string } {
  return (
    MEAL_TYPE_OPTIONS.find((item) => item.value === mealType) ?? {
      label: 'Comida',
      icon: 'bi-egg-fried',
    }
  );
}

export function buildDefaultProfile(userId: string, fullName = ''): Profile {
  return {
    id: userId,
    full_name: fullName,
    age: null,
    sex: null,
    height_cm: null,
    weight_kg: null,
    activity_level: null,
    goal: null,
    target_calories: 2200,
    target_protein_g: 160,
    target_carbs_g: 220,
    target_fat_g: 70,
    target_water_ml: 2500,
    onboarding_completed: false,
  };
}

/**
 * Calcula las metas diarias recomendadas con la ecuación de Mifflin-St Jeor.
 */
export function calculateDailyTargets(params: {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: FitnessGoal;
}) {
  const { sex, age, heightCm, weightKg, activityLevel, goal } = params;

  const bmr =
    sex === 'male'
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;

  const tdee = bmr * ACTIVITY_MULTIPLIERS[activityLevel].factor;
  const goalConfig = GOAL_LABELS[goal];
  const target_calories = Math.max(1200, Math.round(tdee + goalConfig.deltaCalories));

  const target_protein_g = Math.max(60, Math.round(weightKg * goalConfig.proteinPerKg));
  const target_fat_g = Math.max(35, Math.round(weightKg * goalConfig.fatPerKg));
  const remainingCalories = Math.max(
    200,
    target_calories - target_protein_g * 4 - target_fat_g * 9
  );
  const target_carbs_g = Math.max(40, Math.round(remainingCalories / 4));
  const target_water_ml = Math.round((weightKg * 35) / 50) * 50;

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    target_calories,
    target_protein_g,
    target_carbs_g,
    target_fat_g,
    target_water_ml: Math.min(5000, Math.max(1800, target_water_ml)),
  };
}

export function sumMealItems(
  items: Pick<MealItem, 'calories' | 'protein_g' | 'carbs_g' | 'fat_g'>[]
) {
  const raw = items.reduce(
    (acc, item) => ({
      calories: acc.calories + (Number(item.calories) || 0),
      protein_g: acc.protein_g + (Number(item.protein_g) || 0),
      carbs_g: acc.carbs_g + (Number(item.carbs_g) || 0),
      fat_g: acc.fat_g + (Number(item.fat_g) || 0),
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
  );

  return {
    calories: Math.round(raw.calories),
    protein_g: Number(raw.protein_g.toFixed(1)),
    carbs_g: Number(raw.carbs_g.toFixed(1)),
    fat_g: Number(raw.fat_g.toFixed(1)),
  };
}

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDateStringInTimeZone(timeZone?: string | null, date: Date = new Date()): string {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(date);
      const y = parts.find((p) => p.type === 'year')?.value;
      const m = parts.find((p) => p.type === 'month')?.value;
      const d = parts.find((p) => p.type === 'day')?.value;
      if (y && m && d) {
        return `${y}-${m}-${d}`;
      }
    } catch {
      // Fallback a reloj local si la zona horaria es inválida
    }
  }
  return getLocalDateString(date);
}

export function shiftDateString(dateStr: string, daysDelta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  date.setDate(date.getDate() + daysDelta);
  return getLocalDateString(date);
}

export function formatDateEs(dateStr: string, referenceTodayStr?: string): string {
  const today = referenceTodayStr ?? getLocalDateString();
  const yesterday = shiftDateString(today, -1);
  if (dateStr === today) return 'Hoy';
  if (dateStr === yesterday) return 'Ayer';

  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export function inferMealTypeByHour(date: Date = new Date()): MealType {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 19) return 'snack';
  return 'dinner';
}

export function inferMealTypeInTimeZone(
  timeZone?: string | null,
  date: Date = new Date()
): MealType {
  if (timeZone) {
    try {
      const hourStr = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour: 'numeric',
        hour12: false,
      }).format(date);
      const hour = Number(hourStr) % 24;
      if (Number.isFinite(hour)) {
        if (hour >= 5 && hour < 11) return 'breakfast';
        if (hour >= 11 && hour < 16) return 'lunch';
        if (hour >= 16 && hour < 19) return 'snack';
        return 'dinner';
      }
    } catch {
      // Fallback
    }
  }
  return inferMealTypeByHour(date);
}
