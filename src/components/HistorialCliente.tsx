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
import { ToastAviso } from '@/components/ToastAviso';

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
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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
    setToastMsg('Comida eliminada del historial');
  };

  return (
    <AppShell
      title="Historial"
      subtitle="Constancia mensual y desglose diario"
      headerRight={
        <span className="nl-text-sm nl-fw-semibold nl-tabular nl-brand-text">
          {onTargetDaysCount} {onTargetDaysCount === 1 ? 'día' : 'días'} en meta
        </span>
      }
    >
      {errorMsg ? (
        <div className="nl-alert nl-alert--danger" style={{ marginBlockEnd: '1.25rem' }} role="alert">
          <span>{errorMsg}</span>
          <button type="button" className="nl-btn nl-btn--ghost nl-btn--sm" onClick={() => loadMonth()}>
            Reintentar
          </button>
        </div>
      ) : null}

      <div className="nl-split">
        {/* Calendario mensual */}
        <section className="nl-panel nl-split-sticky">
          <div className="nl-row nl-row--between" style={{ marginBlockEnd: '1rem' }}>
            <button
              type="button"
              className="nl-btn nl-btn--ghost nl-btn--icon"
              aria-label="Mes anterior"
              onClick={() => shiftMonth(-1)}
            >
              <i className="bi bi-chevron-left" aria-hidden="true" />
            </button>
            <h2 style={{ textTransform: 'capitalize' }}>{monthLabel}</h2>
            <button
              type="button"
              className="nl-btn nl-btn--ghost nl-btn--icon"
              aria-label="Mes siguiente"
              onClick={() => shiftMonth(1)}
            >
              <i className="bi bi-chevron-right" aria-hidden="true" />
            </button>
          </div>

          <div className="nl-calendar-grid">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
              <span key={d} className="nl-calendar-weekday">
                {d}
              </span>
            ))}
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

          <div
            className="nl-row nl-row--wrap nl-text-sm nl-muted"
            style={{ justifyContent: 'center', marginBlockStart: '1rem', gap: '1rem' }}
          >
            <span className="nl-row" style={{ gap: '0.35rem' }}>
              <span className="nl-calendar-marker-goal" aria-hidden="true" />
              Meta cumplida (círculo)
            </span>
            <span className="nl-row" style={{ gap: '0.35rem' }}>
              <span className="nl-calendar-marker-partial" aria-hidden="true" />
              Con registros (cuadrado)
            </span>
          </div>
        </section>

        {/* Detalle del día seleccionado */}
        <section className="nl-panel nl-stack nl-stack--sm">
          <div className="nl-row nl-row--between nl-row--wrap">
            <div>
              <h2>{formatDateEs(selectedDate, todayStr)}</h2>
              <div className="nl-text-sm nl-muted nl-tabular">{selectedDate}</div>
            </div>
            <Link
              href={`/?date=${selectedDate}`}
              className="nl-btn nl-btn--primary nl-btn--sm nl-btn--pill"
            >
              Abrir día
            </Link>
          </div>

          <div className="nl-grid-4 nl-text-center nl-tabular">
            <div className="nl-tint-block">
              <div className="nl-text-sm nl-muted">Calorías</div>
              <div className="nl-fw-bold">{selectedDayTotals.kcal}</div>
            </div>
            <div className="nl-tint-block">
              <div className="nl-text-sm nl-fw-semibold" style={{ color: 'var(--nl-protein)' }}>
                Proteína
              </div>
              <div className="nl-fw-bold">{selectedDayTotals.prot.toFixed(0)} g</div>
            </div>
            <div className="nl-tint-block">
              <div className="nl-text-sm nl-fw-semibold" style={{ color: 'var(--nl-carbs)' }}>
                Carbos
              </div>
              <div className="nl-fw-bold">{selectedDayTotals.carbs.toFixed(0)} g</div>
            </div>
            <div className="nl-tint-block">
              <div className="nl-text-sm nl-fw-semibold" style={{ color: 'var(--nl-water)' }}>
                Agua
              </div>
              <div className="nl-fw-bold">{(selectedDayTotals.water / 1000).toFixed(1)} L</div>
            </div>
          </div>

          {loading ? (
            <div className="nl-stack nl-stack--xs" aria-busy="true">
              <div className="nl-skeleton" style={{ blockSize: 72 }} />
              <div className="nl-skeleton" style={{ blockSize: 72 }} />
            </div>
          ) : selectedDayMeals.length === 0 ? (
            <div className="nl-empty">
              <i className="bi bi-journal-plus" aria-hidden="true" />
              <p className="nl-text-sm">No hay comidas registradas para esta fecha.</p>
              <Link
                href={`/escanear?date=${selectedDate}`}
                className="nl-btn nl-btn--ghost nl-btn--sm nl-btn--pill"
              >
                Registrar comida
              </Link>
            </div>
          ) : (
            <div className="nl-stack nl-stack--xs">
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
                        width={56}
                        height={56}
                        unoptimized
                        className="nl-meal-thumb"
                      />
                    ) : (
                      <div className="nl-meal-thumb-placeholder" aria-hidden="true">
                        <i className={`bi ${meta.icon}`} />
                      </div>
                    )}
                    <div className="nl-flex-1 nl-min-w-0">
                      <div className="nl-text-sm nl-brand-text nl-fw-semibold">{meta.label}</div>
                      <div className="nl-fw-bold nl-truncate">{meal.title}</div>
                    </div>
                    <div className="nl-fw-bold nl-tabular nl-nowrap nl-shrink-0">
                      {meal.total_calories} kcal
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <MealDetailDialog
        meal={activeMeal}
        onClose={() => setActiveMeal(null)}
        onDelete={handleDeleteMeal}
      />

      <ToastAviso message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </AppShell>
  );
}
