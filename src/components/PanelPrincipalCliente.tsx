'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/cliente';
import { deleteMealSafely, signMealPhotoUrls } from '@/lib/comidas-cliente';
import type { Meal, MealType, Profile, WaterLog } from '@/types/nutricion';
import {
  MEAL_TYPE_OPTIONS,
  formatDateEs,
  getLocalDateString,
  getMealTypeMeta,
  shiftDateString,
} from '@/lib/calculo-nutricion';
import { AppShell } from '@/components/EstructuraApp';
import { CalorieRing } from '@/components/AnilloCalorias';
import { MacroBars } from '@/components/BarrasMacros';
import { WaterTracker } from '@/components/ControlAgua';
import { MealDetailDialog } from '@/components/DialogoDetalleComida';
import { ToastAviso } from '@/components/ToastAviso';

interface DashboardClientProps {
  userId: string;
  initialDate: string;
  hasExplicitDate?: boolean;
  initialProfile: Profile;
  initialMeals: Meal[];
  initialWaterLogs: WaterLog[];
}

const CORE_SLOTS: MealType[] = ['breakfast', 'lunch', 'dinner'];

export function DashboardClient({
  userId,
  initialDate,
  hasExplicitDate = false,
  initialProfile,
  initialMeals,
  initialWaterLogs,
}: DashboardClientProps) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [todayStr, setTodayStr] = useState(initialDate);
  const [meals, setMeals] = useState<Meal[]>(initialMeals);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>(initialWaterLogs);
  const [loading, setLoading] = useState(false);
  const [waterBusy, setWaterBusy] = useState(false);
  const [activeMeal, setActiveMeal] = useState<Meal | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const loadedDateRef = useRef<string>(initialDate);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const localToday = getLocalDateString();
    setTodayStr(localToday);
    if (!hasExplicitDate && localToday !== initialDate) {
      setSelectedDate(localToday);
    }
  }, [hasExplicitDate, initialDate]);

  const loadDayData = useCallback(
    async (dateStr: string) => {
      const reqId = ++requestSeqRef.current;
      setLoading(true);
      setErrorMsg(null);
      try {
        const supabase = createClient();

        const [mealsRes, waterRes] = await Promise.all([
          supabase
            .from('comidas')
            .select('*, alimentos_comida(*)')
            .eq('user_id', userId)
            .eq('logged_date', dateStr)
            .order('created_at', { ascending: true }),
          supabase
            .from('registros_agua')
            .select('*')
            .eq('user_id', userId)
            .eq('logged_date', dateStr)
            .order('created_at', { ascending: true }),
        ]);

        if (mealsRes.error) throw mealsRes.error;
        if (waterRes.error) throw waterRes.error;

        const rawMeals = (mealsRes.data ?? []) as Meal[];
        const mealsWithUrls = await signMealPhotoUrls(supabase, rawMeals);

        if (requestSeqRef.current !== reqId) return;

        loadedDateRef.current = dateStr;
        setMeals(mealsWithUrls);
        setWaterLogs((waterRes.data ?? []) as WaterLog[]);
      } catch {
        if (requestSeqRef.current === reqId) {
          setErrorMsg('No se pudieron cargar los datos de este día.');
        }
      } finally {
        if (requestSeqRef.current === reqId) {
          setLoading(false);
        }
      }
    },
    [userId]
  );

  useEffect(() => {
    if (selectedDate === loadedDateRef.current) {
      return;
    }
    loadDayData(selectedDate);
  }, [selectedDate, loadDayData]);

  const totals = useMemo(() => {
    return meals.reduce(
      (acc, meal) => ({
        calories: acc.calories + Number(meal.total_calories || 0),
        protein: acc.protein + Number(meal.total_protein_g || 0),
        carbs: acc.carbs + Number(meal.total_carbs_g || 0),
        fat: acc.fat + Number(meal.total_fat_g || 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [meals]);

  const totalWaterMl = useMemo(
    () => waterLogs.reduce((acc, log) => acc + Number(log.amount_ml || 0), 0),
    [waterLogs]
  );

  const weekDays = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const current = new Date(y, (m || 1) - 1, d || 1);
    const mondayOffset = (current.getDay() + 6) % 7;
    const mondayStr = shiftDateString(selectedDate, -mondayOffset);

    return Array.from({ length: 7 }).map((_, idx) => {
      const dateStr = shiftDateString(mondayStr, idx);
      const [yy, mm, dd] = dateStr.split('-').map(Number);
      const dt = new Date(yy, (mm || 1) - 1, dd || 1);
      const letter = new Intl.DateTimeFormat('es-ES', { weekday: 'narrow' })
        .format(dt)
        .toUpperCase();
      return {
        dateStr,
        letter,
        dayNumber: dd,
      };
    });
  }, [selectedDate]);

  const missingCoreCategories = useMemo(() => {
    const present = new Set(meals.map((m) => m.meal_type));
    return MEAL_TYPE_OPTIONS.filter(
      (opt) => CORE_SLOTS.includes(opt.value) && !present.has(opt.value)
    );
  }, [meals]);

  const handleAddWater = async (amountMl: number) => {
    setWaterBusy(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/water', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loggedDate: selectedDate,
          amountMl,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.log) {
        throw new Error(payload.error || 'No se pudo registrar el agua.');
      }
      setWaterLogs((prev) => [...prev, payload.log as WaterLog]);
      setToastMsg(`+${amountMl} ml de agua registrados`);
    } catch {
      setErrorMsg('No se pudo registrar el agua.');
    } finally {
      setWaterBusy(false);
    }
  };

  const handleUndoWater = async () => {
    const last = waterLogs[waterLogs.length - 1];
    if (!last) return;
    setWaterBusy(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/water', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: last.id }),
      });
      if (!response.ok) {
        throw new Error('No se pudo deshacer el registro de agua.');
      }
      setWaterLogs((prev) => prev.slice(0, -1));
      setToastMsg('Último registro de agua deshecho');
    } catch {
      setErrorMsg('No se pudo deshacer el registro de agua.');
    } finally {
      setWaterBusy(false);
    }
  };

  const handleDeleteMeal = async (mealId: number, imagePath: string | null) => {
    await deleteMealSafely(userId, mealId, imagePath);
    setMeals((prev) => prev.filter((m) => m.id !== mealId));
    setToastMsg('Comida eliminada del registro');
  };

  return (
    <AppShell
      title={formatDateEs(selectedDate, todayStr)}
      subtitle={
        initialProfile.full_name
          ? `${initialProfile.full_name} · ${selectedDate}`
          : selectedDate
      }
      headerRight={
        <Link href="/perfil" className="nl-btn nl-btn--ghost nl-btn--sm nl-tabular">
          Meta diaria: {initialProfile.target_calories} kcal
        </Link>
      }
    >
      {!initialProfile.onboarding_completed ? (
        <div
          className="nl-panel nl-panel--compact nl-row nl-row--between nl-row--wrap"
          style={{ marginBlockEnd: '1.25rem' }}
        >
          <p className="nl-text-sm">
            <strong>Personaliza tus metas:</strong> Calcula calorías y macros según tu peso y
            objetivo.
          </p>
          <Link href="/perfil" className="nl-btn nl-btn--primary nl-btn--sm nl-btn--pill">
            Configurar
          </Link>
        </div>
      ) : null}

      {errorMsg ? (
        <div className="nl-alert nl-alert--danger" style={{ marginBlockEnd: '1.25rem' }} role="alert">
          <span>{errorMsg}</span>
          <button
            type="button"
            className="nl-btn nl-btn--ghost nl-btn--sm"
            onClick={() => loadDayData(selectedDate)}
          >
            Reintentar
          </button>
        </div>
      ) : null}

      <div className="nl-split">
        {/* Columna izquierda: Calendario semanal, balance nutricional e hidratación */}
        <div className="nl-stack nl-split-sticky">
          <section className="nl-stack nl-stack--xs" aria-label="Selector de fecha semanal">
            <div className="nl-row nl-row--between">
              <div className="nl-row" style={{ gap: '0.35rem' }}>
                <button
                  type="button"
                  className="nl-btn nl-btn--ghost nl-btn--icon"
                  aria-label="Semana anterior"
                  onClick={() => setSelectedDate((d) => shiftDateString(d, -7))}
                >
                  <i className="bi bi-chevron-left" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="nl-btn nl-btn--ghost nl-btn--icon"
                  aria-label="Semana siguiente"
                  onClick={() => setSelectedDate((d) => shiftDateString(d, 7))}
                >
                  <i className="bi bi-chevron-right" aria-hidden="true" />
                </button>
                {selectedDate !== todayStr ? (
                  <button
                    type="button"
                    className="nl-btn nl-btn--subtle nl-btn--sm"
                    onClick={() => setSelectedDate(todayStr)}
                  >
                    Volver a hoy
                  </button>
                ) : null}
              </div>

              <label
                className="nl-btn nl-btn--ghost nl-btn--sm"
                style={{ position: 'relative', overflow: 'hidden', cursor: 'pointer' }}
                title="Elegir cualquier fecha"
              >
                <i className="bi bi-calendar3" aria-hidden="true" />
                <span>Fecha</span>
                <input
                  type="date"
                  aria-label="Elegir fecha específica"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    opacity: 0,
                    cursor: 'pointer',
                  }}
                />
              </label>
            </div>

            <div className="nl-week-strip">
              {weekDays.map((day) => {
                const active = day.dateStr === selectedDate;
                const isToday = day.dateStr === todayStr;
                return (
                  <button
                    key={day.dateStr}
                    type="button"
                    className={`nl-week-pill nl-tabular ${active ? 'active' : ''}`}
                    aria-label={`Ver ${day.dateStr}`}
                    aria-pressed={active}
                    onClick={() => setSelectedDate(day.dateStr)}
                  >
                    <span className="nl-week-letter">{day.letter}</span>
                    <span className="nl-week-num">{day.dayNumber}</span>
                    <span
                      className="nl-week-dot"
                      style={{
                        backgroundColor: active
                          ? 'var(--nl-brand-contrast)'
                          : isToday
                            ? 'var(--nl-brand)'
                            : 'transparent',
                      }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="nl-panel" aria-label="Resumen nutricional del día">
            <CalorieRing consumed={totals.calories} target={initialProfile.target_calories} />
            <MacroBars
              protein={totals.protein}
              targetProtein={initialProfile.target_protein_g}
              carbs={totals.carbs}
              targetCarbs={initialProfile.target_carbs_g}
              fat={totals.fat}
              targetFat={initialProfile.target_fat_g}
            />
          </section>

          <WaterTracker
            totalMl={totalWaterMl}
            targetMl={initialProfile.target_water_ml}
            busy={waterBusy}
            onAddWater={handleAddWater}
            onUndoLastWater={handleUndoWater}
            canUndo={waterLogs.length > 0}
          />
        </div>

        {/* Columna derecha: Timeline de comidas */}
        <section aria-label="Comidas registradas" className="nl-meal-list-container nl-stack nl-stack--sm">
          <div className="nl-section-head" style={{ marginBlockEnd: 0 }}>
            <h2>Registro del día</h2>
            <span className="nl-section-meta">
              {meals.length} {meals.length === 1 ? 'comida' : 'comidas'} · {Math.round(totals.calories)} kcal
            </span>
          </div>

          {loading ? (
            <div className="nl-stack nl-stack--xs" aria-busy="true" aria-label="Cargando comidas">
              <div className="nl-skeleton" style={{ blockSize: 78 }} />
              <div className="nl-skeleton" style={{ blockSize: 78 }} />
              <div className="nl-skeleton" style={{ blockSize: 78 }} />
            </div>
          ) : (
            <div className="nl-stack nl-stack--xs">
              {meals.map((meal) => {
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
                      <div className="nl-text-sm nl-muted nl-tabular">
                        <span style={{ color: 'var(--nl-protein)' }}>{meal.total_protein_g}P</span> ·{' '}
                        <span style={{ color: 'var(--nl-carbs)' }}>{meal.total_carbs_g}C</span> ·{' '}
                        <span style={{ color: 'var(--nl-fat)' }}>{meal.total_fat_g}G</span>
                      </div>
                    </div>

                    <div className="nl-text-end nl-shrink-0 nl-tabular nl-nowrap nl-fw-bold">
                      {meal.total_calories} kcal
                    </div>
                  </button>
                );
              })}

              {missingCoreCategories.map((slot) => (
                <div key={slot.value} className="nl-pending-slot">
                  <div className="nl-row">
                    <i className={`bi ${slot.icon}`} aria-hidden="true" />
                    <span className="nl-text-sm">
                      <strong style={{ color: 'var(--nl-text)' }}>{slot.label}</strong> · Sin
                      registrar
                    </span>
                  </div>
                  <Link
                    href={`/escanear?mealType=${slot.value}&date=${selectedDate}`}
                    className="nl-btn nl-btn--ghost nl-btn--sm nl-btn--pill"
                  >
                    + Añadir
                  </Link>
                </div>
              ))}

              <div className="nl-row nl-row--wrap" style={{ paddingBlockStart: '0.25rem' }}>
                {MEAL_TYPE_OPTIONS.filter((opt) => !CORE_SLOTS.includes(opt.value)).map((opt) => (
                  <Link
                    key={opt.value}
                    href={`/escanear?mealType=${opt.value}&date=${selectedDate}`}
                    className="nl-btn nl-btn--ghost nl-btn--sm nl-btn--pill"
                  >
                    + {opt.label}
                  </Link>
                ))}
              </div>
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
