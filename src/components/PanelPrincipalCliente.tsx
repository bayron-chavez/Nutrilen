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
    } catch {
      setErrorMsg('No se pudo deshacer el registro de agua.');
    } finally {
      setWaterBusy(false);
    }
  };

  const handleDeleteMeal = async (mealId: number, imagePath: string | null) => {
    await deleteMealSafely(userId, mealId, imagePath);
    setMeals((prev) => prev.filter((m) => m.id !== mealId));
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
        <Link href="/perfil" className="nl-pill-badge text-decoration-none nl-tabular">
          <span
            className="rounded-circle"
            style={{
              inlineSize: 7,
              blockSize: 7,
              backgroundColor: 'var(--nl-brand)',
            }}
            aria-hidden="true"
          />
          <span>Meta Calorias {initialProfile.target_calories}</span>
        </Link>
      }
    >
      {!initialProfile.onboarding_completed ? (
        <div className="nl-card p-3 mb-3 d-flex align-items-center justify-content-between gap-2 flex-wrap">
          <div className="small">
            <strong>Personaliza tus metas:</strong> Calcula calorías y macros según tu peso y
            objetivo.
          </div>
          <Link href="/perfil" className="btn btn-sm nl-brand-btn rounded-pill px-3">
            Configurar
          </Link>
        </div>
      ) : null}

      {/* Tira semanal de 7 días + salto rápido a calendario / Hoy */}
      <section className="mb-3" aria-label="Selector de fecha semanal">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm nl-ghost-btn px-2"
              aria-label="Semana anterior"
              onClick={() => setSelectedDate((d) => shiftDateString(d, -7))}
            >
              <i className="bi bi-chevron-left" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-sm nl-ghost-btn px-2"
              aria-label="Semana siguiente"
              onClick={() => setSelectedDate((d) => shiftDateString(d, 7))}
            >
              <i className="bi bi-chevron-right" aria-hidden="true" />
            </button>
            {selectedDate !== todayStr ? (
              <button
                type="button"
                className="btn btn-sm nl-brand-text fw-bold border-0 bg-transparent px-2"
                onClick={() => setSelectedDate(todayStr)}
              >
                Volver a hoy
              </button>
            ) : null}
          </div>

          <label
            className="btn btn-sm nl-ghost-btn position-relative overflow-hidden d-inline-flex align-items-center gap-1 px-2"
            title="Elegir cualquier fecha"
          >
            <i className="bi bi-calendar3" aria-hidden="true" />
            <span className="small">Fecha</span>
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
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    opacity: active ? 0.95 : 0.72,
                  }}
                >
                  {day.letter}
                </span>
                <span className="fw-bold" style={{ fontSize: '0.88rem' }}>
                  {day.dayNumber}
                </span>
                <span
                  className="rounded-circle"
                  style={{
                    inlineSize: 4,
                    blockSize: 4,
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

      {errorMsg ? (
        <div className="alert alert-danger py-2 small d-flex align-items-center justify-content-between gap-2" role="alert">
          <span>{errorMsg}</span>
          <button
            type="button"
            className="btn btn-sm nl-ghost-btn"
            onClick={() => loadDayData(selectedDate)}
          >
            Reintentar
          </button>
        </div>
      ) : null}

      {/* Tarjeta Hero unificada: Energía + Macros */}
      <section className="nl-card p-3 p-sm-4 mb-3" aria-label="Resumen nutricional del día">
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

      {/* Hidratación compacta */}
      <WaterTracker
        totalMl={totalWaterMl}
        targetMl={initialProfile.target_water_ml}
        busy={waterBusy}
        onAddWater={handleAddWater}
        onUndoLastWater={handleUndoWater}
        canUndo={waterLogs.length > 0}
      />

      {/* Timeline unificado de comidas */}
      <section aria-label="Comidas registradas" className="meal-list-container">
        <div className="d-flex align-items-center justify-content-between mb-2">
          <div className="d-flex align-items-center gap-2">
            <h2 className="nl-section-label mb-0">Registro del día</h2>
            <span className="nl-pill-badge nl-tabular py-0 px-2" style={{ fontSize: '0.75rem' }}>
              {meals.length}
            </span>
          </div>
          <span className="small nl-muted nl-tabular">
            {Math.round(totals.calories)} kcal sumadas
          </span>
        </div>

        {loading ? (
          <div className="nl-card p-4 text-center nl-muted small">
            <div className="spinner-border spinner-border-sm me-2" role="status" />
            Cargando registros...
          </div>
        ) : (
          <div className="d-flex flex-column gap-2">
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
                      width={54}
                      height={54}
                      unoptimized
                      className="nl-meal-thumb"
                    />
                  ) : (
                    <div className="nl-meal-thumb-placeholder" aria-hidden="true">
                      <i className={`bi ${meta.icon} fs-5`} />
                    </div>
                  )}

                  <div className="flex-grow-1 min-w-0">
                    <div
                      className="nl-section-label"
                      style={{ color: 'var(--nl-brand)', fontSize: '0.75rem' }}
                    >
                      {meta.label}
                    </div>
                    <div className="fw-bold text-truncate">{meal.title}</div>
                    <div className="small nl-muted nl-tabular">
                      <span style={{ color: 'var(--nl-protein)' }}>{meal.total_protein_g}P</span> ·{' '}
                      <span style={{ color: 'var(--nl-carbs)' }}>{meal.total_carbs_g}C</span> ·{' '}
                      <span style={{ color: 'var(--nl-fat)' }}>{meal.total_fat_g}G</span>
                    </div>
                  </div>

                  <div className="text-end flex-shrink-0 nl-tabular text-nowrap">
                    <div className="fw-bold">{meal.total_calories} kcal</div>
                  </div>
                </button>
              );
            })}

            {/* Slots pendientes compactos */}
            {missingCoreCategories.map((slot) => (
              <div key={slot.value} className="nl-pending-slot">
                <div className="d-flex align-items-center gap-2">
                  <i className={`bi ${slot.icon}`} aria-hidden="true" />
                  <span className="small">
                    <strong style={{ color: 'var(--nl-text)' }}>{slot.label}</strong> · Sin
                    registrar
                  </span>
                </div>
                <Link
                  href={`/escanear?mealType=${slot.value}&date=${selectedDate}`}
                  className="btn btn-sm nl-brand-btn rounded-pill px-3"
                >
                  + Añadir
                </Link>
              </div>
            ))}

            {/* Acceso rápido adicional para Pre/Post-entreno o Snack */}
            <div className="d-flex flex-wrap gap-2 pt-1">
              {MEAL_TYPE_OPTIONS.filter((opt) => !CORE_SLOTS.includes(opt.value)).map((opt) => (
                <Link
                  key={opt.value}
                  href={`/escanear?mealType=${opt.value}&date=${selectedDate}`}
                  className="btn btn-sm nl-ghost-btn rounded-pill px-3"
                >
                  + {opt.label}
                </Link>
              ))}
            </div>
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
