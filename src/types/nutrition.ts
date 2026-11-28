export type Sex = 'male' | 'female';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export type FitnessGoal = 'cut' | 'maintain' | 'bulk';

export type MealType =
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'pre_workout'
  | 'post_workout'
  | 'snack';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface Profile {
  id: string;
  full_name: string;
  age: number | null;
  sex: Sex | null;
  height_cm: number | null;
  weight_kg: number | null;
  activity_level: ActivityLevel | null;
  goal: FitnessGoal | null;
  target_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  target_water_ml: number;
  onboarding_completed: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface MealItem {
  id?: number;
  meal_id?: number;
  user_id?: string;
  name: string;
  portion_label: string;
  grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface Meal {
  id: number;
  user_id: string;
  logged_date: string;
  meal_type: MealType;
  title: string;
  user_notes: string | null;
  image_path: string | null;
  signed_image_url?: string | null;
  total_calories: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  ai_confidence: string | null;
  ai_notes: string | null;
  created_at: string;
  alimentos_comida?: MealItem[];
}

export interface WaterLog {
  id: number;
  user_id: string;
  logged_date: string;
  amount_ml: number;
  created_at: string;
}

export interface WeightLog {
  id: number;
  user_id: string;
  logged_date: string;
  weight_kg: number;
  notes: string | null;
  created_at: string;
}

export interface AnalyzedFoodItem {
  name: string;
  portion_label: string;
  grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface AnalyzedMealResult {
  title: string;
  confidence: 'alta' | 'media' | 'baja';
  notes: string;
  items: AnalyzedFoodItem[];
  totals: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  };
}
