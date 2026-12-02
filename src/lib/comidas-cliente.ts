import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/cliente';
import { sumMealItems } from '@/lib/calculo-nutricion';
import type { AnalyzedFoodItem, Meal, MealType } from '@/types/nutricion';

const BUCKET_NAME = 'meal-photos';
const SIGNED_URL_TTL_SECONDS = 3600;

export async function signMealPhotoUrls(
  supabase: SupabaseClient,
  meals: Meal[]
): Promise<Meal[]> {
  const paths = Array.from(
    new Set(meals.map((m) => m.image_path).filter((p): p is string => Boolean(p)))
  );

  if (paths.length === 0) {
    return meals.map((meal) => ({ ...meal, signed_image_url: null }));
  }

  const signedMap = new Map<string, string>();
  const { data: signedData, error } = await supabase.storage
    .from(BUCKET_NAME)
    .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);

  if (!error && signedData) {
    for (const entry of signedData) {
      if (entry.path && entry.signedUrl) {
        signedMap.set(entry.path, entry.signedUrl);
      }
    }
  }

  return meals.map((meal) => ({
    ...meal,
    signed_image_url: meal.image_path ? (signedMap.get(meal.image_path) ?? null) : null,
  }));
}

export async function saveMealWithPhoto(params: {
  userId: string;
  compressedFile?: File | null;
  loggedDate: string;
  mealType: MealType;
  title: string;
  userNotes?: string;
  confidence: 'alta' | 'media' | 'baja';
  aiNotes?: string;
  items: AnalyzedFoodItem[];
}): Promise<number> {
  const supabase = createClient();
  let imagePath: string | null = null;

  if (params.compressedFile) {
    const uniqueId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    imagePath = `${params.userId}/${uniqueId}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(imagePath, params.compressedFile, {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(
        `No se pudo subir la foto (${uploadError.message}). Verifica que el bucket meal-photos exista.`
      );
    }
  }

  const normalizedItems = params.items.map((item) => ({
    name: item.name.trim() || 'Alimento',
    portion_label: item.portion_label.trim() || `${Math.round(item.grams)} g`,
    grams: Number(Math.max(0, Number(item.grams) || 0).toFixed(1)),
    calories: Math.round(Math.max(0, Number(item.calories) || 0)),
    protein_g: Number(Math.max(0, Number(item.protein_g) || 0).toFixed(1)),
    carbs_g: Number(Math.max(0, Number(item.carbs_g) || 0).toFixed(1)),
    fat_g: Number(Math.max(0, Number(item.fat_g) || 0).toFixed(1)),
  }));

  try {
    // 1. Intentar guardado atómico mediante RPC transaccional en Postgres
    const { data: rpcMealId, error: rpcError } = await supabase.rpc(
      'create_meal_with_items',
      {
        p_logged_date: params.loggedDate,
        p_meal_type: params.mealType,
        p_title: params.title.trim() || 'Comida registrada',
        p_user_notes: params.userNotes?.trim() || null,
        p_image_path: imagePath,
        p_ai_confidence: params.confidence,
        p_ai_notes: params.aiNotes?.trim() || null,
        p_items: normalizedItems,
      }
    );

    if (!rpcError && rpcMealId !== null && rpcMealId !== undefined) {
      return Number(rpcMealId);
    }

    if (rpcError && rpcError.code !== 'PGRST202') {
      throw new Error(rpcError.message || 'No se pudo registrar la comida en la base de datos.');
    }

    // 2. Fallback compatible con rollback compensatorio si aún no se aplicó el RPC en Supabase
    const totals = sumMealItems(normalizedItems);
    const { data: mealRow, error: mealError } = await supabase
      .from('comidas')
      .insert({
        user_id: params.userId,
        logged_date: params.loggedDate,
        meal_type: params.mealType,
        title: params.title.trim() || 'Comida registrada',
        user_notes: params.userNotes?.trim() || null,
        image_path: imagePath,
        total_calories: totals.calories,
        total_protein_g: totals.protein_g,
        total_carbs_g: totals.carbs_g,
        total_fat_g: totals.fat_g,
        ai_confidence: params.confidence,
        ai_notes: params.aiNotes?.trim() || null,
      })
      .select('id')
      .single();

    if (mealError || !mealRow) {
      throw new Error(mealError?.message || 'No se pudo guardar la comida.');
    }

    const itemRows = normalizedItems.map((item) => ({
      meal_id: mealRow.id,
      user_id: params.userId,
      ...item,
    }));

    const { error: itemsError } = await supabase.from('alimentos_comida').insert(itemRows);
    if (itemsError) {
      await supabase.from('comidas').delete().eq('id', mealRow.id).eq('user_id', params.userId);
      throw new Error(itemsError.message || 'No se pudieron guardar los alimentos del plato.');
    }

    return Number(mealRow.id);
  } catch (dbErr) {
    // Limpieza compensatoria: eliminar la foto recién subida para no dejar archivos huérfanos
    if (imagePath) {
      await supabase.storage
        .from(BUCKET_NAME)
        .remove([imagePath])
        .catch(() => undefined);
    }
    throw dbErr;
  }
}

export async function deleteMealSafely(
  userId: string,
  mealId: number,
  imagePath: string | null
): Promise<void> {
  const supabase = createClient();

  // Primero eliminar en Postgres (ON DELETE CASCADE borra alimentos_comida atómicamente).
  // Si esto falla, la foto permanece intacta.
  const { error: dbError } = await supabase
    .from('comidas')
    .delete()
    .eq('id', mealId)
    .eq('user_id', userId);

  if (dbError) {
    throw new Error('No se pudo eliminar la comida. Verifica tu conexión e inténtalo de nuevo.');
  }

  if (imagePath) {
    const { error: storageError } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([imagePath]);
    if (storageError) {
      console.warn('No se pudo limpiar la imagen de Storage tras borrar comida:', storageError);
    }
  }
}
