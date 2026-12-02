'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/cliente';
import { deleteMealSafely, signMealPhotoUrls } from '@/lib/comidas-cliente';
import type { Meal, WaterLog } from '@/types/nutricion';
import { formatDateEs, getLocalDateString, getMealTypeMeta } from '@/lib/calculo-nutricion';
import { AppShell } from '@/components/EstructuraApp';
import { MealDetailDialog } from '@/components/DialogoDetalleComida';

interface HistoryClientProps {
  userId: string;
  targetCalories: number;
  initialToday: string;
  hasServerTz?: boolean;
}

export function HistoryClient({
  userId,
  targetCalories,
  initialToday,
  hasServerTz = false,
}: HistoryClientProps) {
  const [initY, initM] = initialToday.split('-').map(Number);

  const [todayStr, setTodayStr] = useState(initialToday);
  const [viewYear, setViewYear] = useState(initY || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState((initM || 1) - 1);
  const [selectedDate, setSelectedDate] = useState(initialToday);

  const [monthMeals, setMonthMeals] = useState<Meal[]>([]);
  const [monthWater, setMonthWater] = useState<WaterLog[]>([]);
  const [signedUrlsByPath, setSignedUrlsByPath] = useState<Record<string, string>>({});
  const signedCacheRef = useRef<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeMeal, setActiveMeal] = useState<Meal | null>(null);

  useEffect(() => {
    const localToday = getLocalDateString();
    setTodayStr(localToday);
    if (!hasServerTz && localToday !== initialToday) {
      const [ly, lm] = localToday.split('-').map(Number);
      setViewYear(ly);
      setViewMonth(lm - 1);
      setSelectedDate(localToday);
    }
  }, [hasServerTz, initialToday]);

  const monthRange = useMemo(() => {
    const start = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(viewYear, viewMonth + 1, 0).getDate();
    const end = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { start, end, lastDay };
  }, [viewYear, viewMonth]);

  const loadMonth = useCallback(
    async (isCancelled?: () => boolean) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const supabase = createClient();
        const [mealsRes, waterRes] = await Promise.all([
          supabase
            .from('comidas')
            .select('*, alimentos_comida(*)')
            .eq('user_id', userId)
            .gte('logged_date', monthRange.start)
            .lte('logged_date', monthRange.end)
            .order('created_at', { ascending: true }),
          supabase
            .from('registros_agua')
            .select('*')
            .eq('user_id', userId)
            .gte('logged_date', monthRange.start)
            .lte('logged_date', monthRange.end),
        ]);

        if (mealsRes.error) throw mealsRes.error;
        if (waterRes.error) throw waterRes.error;

        if (isCancelled?.()) return;

        setMonthMeals((mealsRes.data ?? []) as Meal[]);
        setMonthWater((waterRes.data ?? []) as WaterLog[]);
      } catch {
        if (!isCancelled?.()) {
          setErrorMsg('No se pudo cargar el historial de este mes.');
        }
      } finally {
        if (!isCancelled?.()) {
          setLoading(false);
        }
      }
    },
    [userId, monthRange]
  );

  useEffect(() => {
    let cancelled = false;
    loadMonth(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadMonth]);

  const selectedDayRawMeals = useMemo(
    () => monthMeals.filter((m) => m.logged_date === selectedDate),
    [monthMeals, selectedDate]
  );

  // Firmar bajo demanda únicamente las imágenes del día seleccionado (evita firmar todo el mes)
  useEffect(() => {
    const uncachedMeals = selectedDayRawMeals.filter(
      (m) => m.image_path && !signedCacheRef.current.has(m.image_path)
    );
    if (uncachedMeals.length === 0) return;

    let cancelled = false;
    const supabase = createClient();
    signMealPhotoUrls(supabase, uncachedMeals)
      .then((signed) => {
        if (cancelled) return;
        const updates: Record<string, string> = {};
        for (const m of signed) {
          if (m.image_path && m.signed_image_url) {
            signedCacheRef.current.set(m.image_path, m.signed_image_url);
            updates[m.image_path] = m.signed_image_url;
          }
        }
        if (Object.keys(updates).length > 0) {
          setSignedUrlsByPath((prev) => ({ ...prev, ...updates }));
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [selectedDayRawMeals]);

  const selectedDayMeals = useMemo(
    () =>
      selectedDayRawMeals.map((m) => ({
        ...m,
        signed_image_url: m.image_path
          ? (signedUrlsByPath[m.image_path] ?? signedCacheRef.current.get(m.image_path) ?? null)
          : null,
      })),
    [selectedDayRawMeals, signedUrlsByPath]
  );

  const caloriesByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of monthMeals) {
      map.set(m.logged_date, (map.get(m.logged_date) ?? 0) + Number(m.total_calories || 0));
    }
    return map;
  }, [monthMeals]);

  const onTargetDaysCount = useMemo(() => {
    let count = 0;
    for (const kcal of caloriesByDay.values()) {
      if (kcal >= targetCalories * 0.85 && kcal <= targetCalories * 1.1) {
        count += 1;
      }
    }
    return count;
  }, [caloriesByDay, targetCalories]);

  const selectedDayTotals = useMemo(() => {
    const kcal = selectedDayMeals.reduce((s, m) => s + Number(m.total_calories || 0), 0);
    const prot = selectedDayMeals.reduce((s, m) => s + Number(m.total_protein_g || 0), 0);
    const carbs = selectedDayMeals.reduce((s, m) => s + Number(m.total_carbs_g || 0), 0);
    const fat = selectedDayMeals.reduce((s, m) => s + Number(m.total_fat_g || 0), 0);
    const water = monthWater
      .filter((w) => w.logged_date === selectedDate)
      .reduce((s, w) => s + Number(w.amount_ml || 0), 0);
    return { kcal, prot, carbs, fat, water };
  }, [selectedDayMeals, monthWater, selectedDate]);

  const monthLabel = new Intl.DateTimeFormat('es-ES', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(viewYear, viewMonth, 1));

  const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const handleDeleteMeal = async (mealId: number, imagePath: string | null) => {
    await deleteMealSafely(userId, mealId, imagePath);
    if (imagePath) {
      signedCacheRef.current.delete(imagePath);
    }
    setMonthMeals((prev) => prev.filter((m) => m.id !== mealId));
  };

  return (
    <AppShell
      title="Historial"
      subtitle="Constancia mensual y desglose"
      headerRight={
        <span className="nl-pill-badge nl-tabular">
          <span
            className="rounded-circle"
            style={{ inlineSize: 7, blockSize: 7, backgroundColor: 'var(--nl-brand)' }}
            aria-hidden="true"
          />
          {onTargetDaysCount} d en meta
        </span>
      }
    >
      {errorMsg ? (
        <div className="alert alert-danger py-2 small mb-3 d-flex align-items-center justify-content-between gap-2" role="alert">
          <span>{errorMsg}</span>
          <button type="button" className="btn btn-sm nl-ghost-btn" onClick={() => loadMonth()}>
            Reintentar
          </button>
        </div>
      ) : null}

      <section className="nl-card p-3 mb-3">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <button
            type="button"
            className="btn btn-sm nl-ghost-btn"
            aria-label="Mes anterior"
            onClick={() => shiftMonth(-1)}
          >
            <i className="bi bi-chevron-left" aria-hidden="true" />
          </button>
          <h2 className="h6 mb-0 fw-bold text-capitalize">{monthLabel}</h2>
          <button
            type="button"
            className="btn btn-sm nl-ghost-btn"
            aria-label="Mes siguiente"
            onClick={() => shiftMonth(1)}
          >
            <i className="bi bi-chevron-right" aria-hidden="true" />
          </button>
        </div>

        <div className="nl-calendar-grid text-center small nl-muted mb-2">
          <span>Lun</span>
          <span>Mar</span>
          <span>Mié</span>
          <span>Jue</span>
          <span>Vie</span>
          <span>Sáb</span>
          <span>Dom</span>
        </div>

        <div className="nl-calendar-grid">
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`empty-${i}`} aria-hidden="true" />
          ))}

          {Array.from({ length: monthRange.lastDay }).map((_, idx) => {
            const dayNum = idx + 1;
            const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
            const kcal = caloriesByDay.get(dateStr) ?? 0;
            const hasMeals = kcal > 0;
            const onTarget =
              hasMeals && kcal >= targetCalories * 0.85 && kcal <= targetCalories * 1.1;

            return (
              <button
                key={dateStr}
                type="button"
                className={`nl-calendar-day ${selectedDate === dateStr ? 'selected' : ''}`}
                aria-label={`${dayNum} de ${monthLabel}${
                  onTarget
                    ? `, ${kcal} kcal, en meta`
                    : hasMeals
                      ? `, ${kcal} kcal`
                      : ', sin registros'
                }`}
                onClick={() => setSelectedDate(dateStr)}
              >
                <span>{dayNum}</span>
                {onTarget ? (
                  <span className="nl-calendar-marker-goal" aria-hidden="true" />
                ) : hasMeals ? (
                  <span className="nl-calendar-marker-partial" aria-hidden="true" />
                ) : (
                  <span className="nl-calendar-marker-empty" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {/* Leyenda dual forma + color */}
        <div className="d-flex gap-3 mt-3 small nl-muted justify-content-center flex-wrap">
          <span className="d-inline-flex align-items-center gap-1">
            <span className="nl-calendar-marker-goal" aria-hidden="true" />
            Meta cumplida (círculo)
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <span className="nl-calendar-marker-partial" aria-hidden="true" />
            Con registros (cuadrado)
          </span>
        </div>
      </section>

      <section className="nl-card p-3">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-3 flex-wrap">
          <div>
            <h2 className="h6 fw-bold mb-0">{formatDateEs(selectedDate, todayStr)}</h2>
            <div className="small nl-muted nl-tabular">{selectedDate}</div>
          </div>
          <Link
            href={`/?date=${selectedDate}`}
            className="btn btn-sm nl-brand-btn rounded-pill px-3"
          >
            Abrir día
          </Link>
        </div>

        <div className="row g-2 mb-3 text-center nl-tabular">
          <div className="col-3">
            <div className="nl-surface-elevated p-2">
              <div className="nl-section-label">Kcal</div>
              <div className="fw-bold">{selectedDayTotals.kcal}</div>
            </div>
          </div>
          <div className="col-3">
            <div className="nl-surface-elevated p-2">
              <div className="nl-section-label" style={{ color: 'var(--nl-protein)' }}>
                Prot
              </div>
              <div className="fw-bold">{selectedDayTotals.prot.toFixed(0)}g</div>
            </div>
          </div>
          <div className="col-3">
            <div className="nl-surface-elevated p-2">
              <div className="nl-section-label" style={{ color: 'var(--nl-carbs)' }}>
                Carb
              </div>
              <div className="fw-bold">{selectedDayTotals.carbs.toFixed(0)}g</div>
            </div>
          </div>
          <div className="col-3">
            <div className="nl-surface-elevated p-2">
              <div className="nl-section-label" style={{ color: 'var(--nl-water)' }}>
                Agua
              </div>
              <div className="fw-bold">{(selectedDayTotals.water / 1000).toFixed(1)}L</div>
            </div>
          </div>
        </div>

        {loading ? (
          <p className="nl-muted small mb-0">Cargando...</p>
        ) : selectedDayMeals.length === 0 ? (
          <p className="nl-muted small mb-0">No hay comidas registradas para esta fecha.</p>
        ) : (
          <div className="d-flex flex-column gap-2">
            {selectedDayMeals.map((meal) => {
              const meta = getMealTypeMeta(meal.meal_type);
              return (
                <button
                  key={meal.id}
                  type="button"
                  className="nl-meal-row"
                  onClick={() => setActiveMeal(meal)}
                >
                  {meal.signed_image_url ? (
                    <Image
                      src={meal.signed_image_url}
                      alt={meal.title}
                      width={54}
                      height={54}
                      unoptimized
                      className="nl-meal-thumb"
                    />
                  ) : (
                    <div className="nl-meal-thumb-placeholder" aria-hidden="true">
                      <i className={`bi ${meta.icon}`} />
                    </div>
                  )}
                  <div className="flex-grow-1 min-w-0">
                    <div className="nl-section-label" style={{ color: 'var(--nl-brand)' }}>
                      {meta.label}
                    </div>
                    <div className="fw-bold text-truncate">{meal.title}</div>
                  </div>
                  <div className="fw-bold nl-tabular text-nowrap flex-shrink-0">
                    {meal.total_calories} kcal
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <MealDetailDialog
        meal={activeMeal}
        onClose={() => setActiveMeal(null)}
        onDelete={handleDeleteMeal}
      />
    </AppShell>
  );
}
