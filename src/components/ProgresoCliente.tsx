'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/cliente';
import { getLocalDateString, shiftDateString } from '@/lib/calculo-nutricion';
import type { WeightLog } from '@/types/nutricion';
import { AppShell } from '@/components/EstructuraApp';
import { NativeDialog } from '@/components/DialogoNativo';

interface DailyCaloriePoint {
  date: string;
  calories: number;
}

interface ProgressClientProps {
  userId: string;
  targetCalories: number;
  initialDate: string;
  initialWeights: WeightLog[];
  initialCalories7d: DailyCaloriePoint[];
}

export function ProgressClient({
  userId,
  targetCalories,
  initialDate,
  initialWeights,
  initialCalories7d,
}: ProgressClientProps) {
  const [weights, setWeights] = useState<WeightLog[]>(initialWeights);
  const [todayStr, setTodayStr] = useState(initialDate);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [weightInput, setWeightInput] = useState(
    initialWeights.length > 0 ? String(initialWeights[initialWeights.length - 1].weight_kg) : ''
  );
  const [dateInput, setDateInput] = useState(initialDate);
  const [notesInput, setNotesInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [dialogErrorMsg, setDialogErrorMsg] = useState<string | null>(null);
  const [pageErrorMsg, setPageErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const localToday = getLocalDateString();
    setTodayStr(localToday);
    setDateInput(localToday);
  }, []);

  const stats = useMemo(() => {
    if (weights.length === 0) return null;
    const first = Number(weights[0].weight_kg);
    const current = Number(weights[weights.length - 1].weight_kg);
    const diff = Number((current - first).toFixed(1));
    return { first, current, diff };
  }, [weights]);

  const openWeightDialog = () => {
    setDialogErrorMsg(null);
    setDateInput(getLocalDateString());
    setDialogOpen(true);
  };

  const closeWeightDialog = () => {
    setDialogErrorMsg(null);
    setDialogOpen(false);
  };

  const handleSaveWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericWeight = Number(weightInput);
    if (!Number.isFinite(numericWeight) || numericWeight <= 20 || numericWeight >= 400) {
      setDialogErrorMsg('Ingresa un peso válido mayor a 20 kg y menor a 400 kg.');
      return;
    }

    setSaving(true);
    setDialogErrorMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('registros_peso')
        .upsert(
          {
            user_id: userId,
            logged_date: dateInput,
            weight_kg: Number(numericWeight.toFixed(1)),
            notes: notesInput.trim() || null,
          },
          { onConflict: 'user_id,logged_date' }
        )
        .select()
        .single();

      if (error) throw error;

      const saved = data as WeightLog;
      setWeights((prev) =>
        [...prev.filter((w) => w.logged_date !== saved.logged_date), saved].sort((a, b) =>
          a.logged_date.localeCompare(b.logged_date)
        )
      );
      setNotesInput('');
      setDialogOpen(false);
    } catch {
      setDialogErrorMsg('No se pudo guardar el registro de peso.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWeight = async (id: number) => {
    setPageErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('registros_peso')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);
      if (error) throw error;
      setWeights((prev) => prev.filter((w) => w.id !== id));
    } catch {
      setPageErrorMsg('No se pudo eliminar el registro de peso. Intenta nuevamente.');
    }
  };

  const chartPoints = useMemo(() => {
    if (weights.length < 2) return null;
    const width = 320;
    const height = 128;
    const padX = 12;
    const padY = 16;
    const values = weights.map((w) => Number(w.weight_kg));
    const min = Math.min(...values) - 0.5;
    const max = Math.max(...values) + 0.5;
    const span = Math.max(1, max - min);

    const coords = weights.map((w, idx) => {
      const x = padX + (idx / (weights.length - 1)) * (width - padX * 2);
      const y = height - padY - ((Number(w.weight_kg) - min) / span) * (height - padY * 2);
      return { x, y, weight: Number(w.weight_kg), date: w.logged_date };
    });

    const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const last = coords[coords.length - 1];
    const first = coords[0];
    const areaPath = `M ${first.x.toFixed(1)} ${height - 6} L ${coords
      .map((c) => `${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' L ')} L ${last.x.toFixed(1)} ${height - 6} Z`;

    return {
      width,
      height,
      coords,
      polyline,
      areaPath,
      min: min.toFixed(1),
      max: max.toFixed(1),
    };
  }, [weights]);

  const last7DaysBars = useMemo(() => {
    const map = new Map(initialCalories7d.map((d) => [d.date, d.calories]));
    const days: Array<{ date: string; shortLabel: string; calories: number; isToday: boolean }> =
      [];
    for (let i = 6; i >= 0; i--) {
      const dateStr = shiftDateString(todayStr, -i);
      const [y, m, d] = dateStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const shortLabel = new Intl.DateTimeFormat('es-ES', { weekday: 'narrow' }).format(dt);
      days.push({
        date: dateStr,
        shortLabel,
        calories: map.get(dateStr) ?? 0,
        isToday: i === 0,
      });
    }
    return days;
  }, [initialCalories7d, todayStr]);

  const avgCalories = useMemo(() => {
    const nonZero = last7DaysBars.filter((d) => d.calories > 0);
    if (nonZero.length === 0) return 0;
    return Math.round(nonZero.reduce((sum, d) => sum + d.calories, 0) / nonZero.length);
  }, [last7DaysBars]);

  const maxBarKcal = Math.max(targetCalories * 1.15, ...last7DaysBars.map((b) => b.calories), 1);
  const targetLinePct = Math.min(95, Math.round((targetCalories / maxBarKcal) * 100));

  return (
    <AppShell
      title="Progreso"
      subtitle="Evolución de peso y balance semanal"
      headerRight={
        <button
          type="button"
          className="btn btn-sm nl-brand-btn rounded-pill px-3"
          onClick={openWeightDialog}
        >
          + Pesarme
        </button>
      }
    >
      {pageErrorMsg ? (
        <div className="alert alert-danger py-2 small mb-3" role="alert">
          {pageErrorMsg}
        </div>
      ) : null}

      {/* Peso corporal */}
      <section className="nl-card p-3 p-sm-4 mb-3">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
          <h2 className="nl-section-label mb-0">Peso corporal</h2>
          {stats ? (
            <span className="nl-accent-badge nl-tabular">
              {stats.diff > 0 ? `+${stats.diff}` : stats.diff} kg total
            </span>
          ) : null}
        </div>

        {stats ? (
          <div className="d-flex align-items-baseline justify-content-between gap-2 mb-3 flex-wrap">
            <div className="d-flex align-items-baseline gap-1">
              <span
                className="nl-display nl-tabular fw-bold lh-1"
                style={{ fontSize: 'clamp(2rem, 1.5rem + 1.8vw, 2.5rem)' }}
              >
                {stats.current}
              </span>
              <span className="nl-muted fw-semibold">kg</span>
            </div>
            <div className="small nl-muted nl-tabular">Inicio: {stats.first} kg</div>
          </div>
        ) : (
          <p className="nl-muted small mb-0">
            Aún no registras tu peso. Toca <strong>+ Pesarme</strong> arriba para iniciar tu curva.
          </p>
        )}

        {chartPoints ? (
          <div>
            <svg
              viewBox={`0 0 ${chartPoints.width} ${chartPoints.height}`}
              className="w-100 d-block"
              role="img"
              aria-label="Gráfica de evolución de peso corporal"
            >
              <defs>
                <linearGradient id="nlWeightFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--nl-brand)" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="var(--nl-brand)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line
                x1="0"
                y1="28"
                x2={chartPoints.width}
                y2="28"
                stroke="var(--nl-border)"
                strokeDasharray="3 3"
              />
              <line
                x1="0"
                y1="68"
                x2={chartPoints.width}
                y2="68"
                stroke="var(--nl-border)"
                strokeDasharray="3 3"
              />
              <path d={chartPoints.areaPath} fill="url(#nlWeightFill)" />
              <polyline
                fill="none"
                stroke="var(--nl-brand)"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartPoints.polyline}
              />
              {chartPoints.coords.map((pt, idx) => {
                const isLast = idx === chartPoints.coords.length - 1;
                return (
                  <g key={pt.date}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isLast ? 4.8 : 3.2}
                      fill={isLast ? 'var(--nl-brand)' : 'var(--nl-surface)'}
                      stroke="var(--nl-brand)"
                      strokeWidth="2"
                    />
                    <title>{`${pt.date}: ${pt.weight} kg`}</title>
                  </g>
                );
              })}
            </svg>
            <div className="d-flex justify-content-between small nl-muted nl-tabular mt-2">
              <span>{weights[0]?.logged_date}</span>
              <span>
                Rango {chartPoints.min}–{chartPoints.max} kg
              </span>
              <span className="fw-semibold" style={{ color: 'var(--nl-text)' }}>
                {weights[weights.length - 1]?.logged_date}
              </span>
            </div>
          </div>
        ) : null}
      </section>

      {/* Calorías últimos 7 días con línea de meta */}
      <section className="nl-card p-3 p-sm-4 mb-3">
        <div className="d-flex justify-content-between align-items-baseline mb-3">
          <div>
            <h2 className="nl-section-label mb-1">Calorías · Últimos 7 días</h2>
            <div className="small nl-muted nl-tabular">Meta: {targetCalories} kcal</div>
          </div>
          {avgCalories > 0 ? (
            <div className="text-end nl-tabular">
              <div className="fw-bold">{avgCalories}</div>
              <div className="nl-muted" style={{ fontSize: '0.75rem' }}>
                kcal prom.
              </div>
            </div>
          ) : null}
        </div>

        <div className="position-relative pt-3">
          <div
            className="position-absolute start-0 end-0"
            style={{
              bottom: `calc(1.75rem + ${targetLinePct * 0.78}%)`,
              borderTop: '1px dashed var(--nl-brand)',
              opacity: 0.55,
              pointerEvents: 'none',
            }}
            aria-hidden="true"
          />

          <div
            className="d-flex align-items-end justify-content-between gap-2"
            style={{ blockSize: 150 }}
            role="list"
            aria-label="Calorías diarias de los últimos 7 días"
          >
            {last7DaysBars.map((day) => {
              const pct = Math.min(100, Math.round((day.calories / maxBarKcal) * 100));
              const over = day.calories > targetCalories;
              return (
                <div
                  key={day.date}
                  role="listitem"
                  aria-label={`${day.date}: ${day.calories} kcal`}
                  className="flex-grow-1 d-flex flex-column align-items-center h-100 justify-content-end nl-tabular"
                >
                  <div className="nl-muted mb-1" style={{ fontSize: '0.75rem' }}>
                    {day.calories > 0 ? day.calories : '—'}
                  </div>
                  <div
                    className="w-100 rounded-top"
                    style={{
                      maxInlineSize: 28,
                      blockSize: `${Math.max(5, pct)}%`,
                      backgroundColor:
                        day.calories === 0
                          ? 'var(--nl-surface-elevated)'
                          : day.isToday
                            ? 'var(--nl-brand)'
                            : over
                              ? 'var(--nl-carbs)'
                              : 'var(--nl-border)',
                    }}
                    aria-hidden="true"
                  />
                  <div
                    className="small fw-bold mt-1 text-uppercase"
                    style={{
                      color: day.isToday ? 'var(--nl-brand)' : 'var(--nl-muted)',
                    }}
                  >
                    {day.shortLabel}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Historial de pesajes */}
      {weights.length > 0 ? (
        <section className="nl-card p-3">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <h2 className="nl-section-label mb-0">Últimos pesajes</h2>
            <span className="small nl-muted nl-tabular">{weights.length} registros</span>
          </div>
          <ul className="list-group list-group-flush">
            {[...weights]
              .reverse()
              .slice(0, 10)
              .map((w) => (
                <li
                  key={w.id}
                  className="list-group-item px-0 d-flex align-items-center justify-content-between gap-2 bg-transparent"
                >
                  <div>
                    <div className="fw-bold nl-tabular">{w.weight_kg} kg</div>
                    <div className="small nl-muted nl-tabular">
                      {w.logged_date}
                      {w.notes ? ` · ${w.notes}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm nl-ghost-btn text-danger"
                    aria-label={`Eliminar registro del ${w.logged_date}`}
                    onClick={() => handleDeleteWeight(w.id)}
                  >
                    <i className="bi bi-trash3" aria-hidden="true" />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ) : null}

      <NativeDialog
        open={dialogOpen}
        onClose={closeWeightDialog}
        title="Registrar peso corporal"
      >
        {dialogErrorMsg ? (
          <div className="alert alert-danger py-2 small" role="alert">
            {dialogErrorMsg}
          </div>
        ) : null}
        <form onSubmit={handleSaveWeight}>
          <div className="mb-3">
            <label htmlFor="weight-kg" className="form-label fw-semibold">
              Peso (kg)
            </label>
            <input
              id="weight-kg"
              type="number"
              step="0.1"
              min="20"
              max="400"
              required
              autoFocus
              className="form-control nl-tabular"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
            />
          </div>
          <div className="mb-3">
            <label htmlFor="weight-date" className="form-label fw-semibold">
              Fecha
            </label>
            <input
              id="weight-date"
              type="date"
              required
              className="form-control nl-tabular"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
            />
          </div>
          <div className="mb-3">
            <label htmlFor="weight-notes" className="form-label fw-semibold">
              Nota opcional
            </label>
            <input
              id="weight-notes"
              type="text"
              maxLength={160}
              className="form-control"
              placeholder="Ej: En ayunas"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
            />
          </div>
          <div className="d-flex justify-content-end gap-2">
            <button
              type="button"
              className="btn nl-ghost-btn"
              onClick={closeWeightDialog}
            >
              Cancelar
            </button>
            <button type="submit" className="btn nl-brand-btn" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar peso'}
            </button>
          </div>
        </form>
      </NativeDialog>
    </AppShell>
  );
}
