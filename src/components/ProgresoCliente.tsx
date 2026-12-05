'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/cliente';
import { getLocalDateString, shiftDateString } from '@/lib/calculo-nutricion';
import type { WeightLog } from '@/types/nutricion';
import { AppShell } from '@/components/EstructuraApp';
import { NativeDialog } from '@/components/DialogoNativo';
import { ToastAviso } from '@/components/ToastAviso';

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
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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
      setToastMsg(`Peso registrado: ${saved.weight_kg} kg`);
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
      setToastMsg('Registro de peso eliminado');
    } catch {
      setPageErrorMsg('No se pudo eliminar el registro de peso. Intenta nuevamente.');
    }
  };

  const chartPoints = useMemo(() => {
    if (weights.length < 2) return null;
    const width = 340;
    const height = 136;
    const padX = 14;
    const padY = 18;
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
      subtitle="Evolución de peso corporal y balance de los últimos 7 días"
      headerRight={
        <button
          type="button"
          className="nl-btn nl-btn--primary nl-btn--sm nl-btn--pill"
          onClick={openWeightDialog}
        >
          + Pesarme
        </button>
      }
    >
      {pageErrorMsg ? (
        <div className="nl-alert nl-alert--danger" style={{ marginBlockEnd: '1.25rem' }} role="alert">
          <span>{pageErrorMsg}</span>
        </div>
      ) : null}

      <div className="nl-split nl-split--even">
        {/* Columna izquierda: Evolución de peso */}
        <div className="nl-stack">
          <section className="nl-panel nl-stack nl-stack--sm">
            <div className="nl-section-head" style={{ marginBlockEnd: 0 }}>
              <h2>Peso corporal</h2>
              {stats ? (
                <span className="nl-text-sm nl-brand-text nl-fw-semibold nl-tabular">
                  {stats.diff > 0 ? `+${stats.diff}` : stats.diff} kg acumulado
                </span>
              ) : null}
            </div>

            {stats ? (
              <div className="nl-row nl-row--between nl-row--baseline nl-row--wrap">
                <div className="nl-row nl-row--baseline" style={{ gap: '0.4rem' }}>
                  <span className="nl-metric-hero">{stats.current}</span>
                  <span className="nl-metric-unit">kg</span>
                </div>
                <span className="nl-text-sm nl-muted nl-tabular">Inicio: {stats.first} kg</span>
              </div>
            ) : (
              <div className="nl-empty">
                <i className="bi bi-speedometer2" aria-hidden="true" />
                <p className="nl-text-sm">
                  Aún no registras tu peso. Agrega tu primer pesaje para ver tu tendencia.
                </p>
                <button
                  type="button"
                  className="nl-btn nl-btn--ghost nl-btn--sm nl-btn--pill"
                  onClick={openWeightDialog}
                >
                  Registrar primer peso
                </button>
              </div>
            )}

            {chartPoints ? (
              <div>
                <svg
                  viewBox={`0 0 ${chartPoints.width} ${chartPoints.height}`}
                  style={{ inlineSize: '100%' }}
                  role="img"
                  aria-label="Gráfica de evolución de peso corporal"
                >
                  <defs>
                    <linearGradient id="nlWeightFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--nl-brand)" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="var(--nl-brand)" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <line
                    x1="0"
                    y1="30"
                    x2={chartPoints.width}
                    y2="30"
                    stroke="var(--nl-border)"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1="0"
                    y1="74"
                    x2={chartPoints.width}
                    y2="74"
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
                <div
                  className="nl-row nl-row--between nl-text-sm nl-muted nl-tabular"
                  style={{ marginBlockStart: '0.5rem' }}
                >
                  <span>{weights[0]?.logged_date}</span>
                  <span>
                    Rango {chartPoints.min} a {chartPoints.max} kg
                  </span>
                  <span className="nl-fw-semibold" style={{ color: 'var(--nl-text)' }}>
                    {weights[weights.length - 1]?.logged_date}
                  </span>
                </div>
              </div>
            ) : null}
          </section>

          {weights.length > 0 ? (
            <section className="nl-panel nl-stack nl-stack--sm">
              <div className="nl-section-head" style={{ marginBlockEnd: 0 }}>
                <h2>Últimos pesajes</h2>
                <span className="nl-section-meta">{weights.length} registros</span>
              </div>
              <ul className="nl-list">
                {[...weights]
                  .reverse()
                  .slice(0, 10)
                  .map((w) => (
                    <li key={w.id} className="nl-list-item">
                      <div>
                        <div className="nl-fw-bold nl-tabular">{w.weight_kg} kg</div>
                        <div className="nl-text-sm nl-muted nl-tabular">
                          {w.logged_date}
                          {w.notes ? ` · ${w.notes}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="nl-btn nl-btn--danger-outline nl-btn--icon"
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
        </div>

        {/* Columna derecha: Calorías últimos 7 días */}
        <section className="nl-panel nl-stack nl-stack--sm">
          <div className="nl-row nl-row--between nl-row--baseline">
            <div>
              <h2>Calorías de la semana</h2>
              <p className="nl-text-sm nl-muted nl-tabular" style={{ marginBlockStart: '0.2rem' }}>
                Meta diaria: {targetCalories} kcal
              </p>
            </div>
            {avgCalories > 0 ? (
              <div className="nl-text-end nl-tabular">
                <div className="nl-fw-bold">{avgCalories} kcal</div>
                <div className="nl-text-sm nl-muted">promedio</div>
              </div>
            ) : null}
          </div>

          <div style={{ position: 'relative', paddingBlockStart: '1rem' }}>
            <div
              style={{
                position: 'absolute',
                insetInline: 0,
                bottom: `calc(1.9rem + ${targetLinePct * 0.78}%)`,
                borderTop: '1px dashed var(--nl-brand)',
                opacity: 0.6,
                pointerEvents: 'none',
              }}
              aria-hidden="true"
            />

            <div
              className="nl-row nl-row--between"
              style={{ alignItems: 'flex-end', blockSize: 175 }}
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
                    className="nl-flex-1 nl-tabular"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      blockSize: '100%',
                    }}
                  >
                    <div className="nl-text-sm nl-muted" style={{ marginBlockEnd: '0.3rem' }}>
                      {day.calories > 0 ? day.calories : '-'}
                    </div>
                    <div
                      style={{
                        inlineSize: '100%',
                        maxInlineSize: 32,
                        blockSize: `${Math.max(6, pct)}%`,
                        borderRadius: '0.4rem 0.4rem 0 0',
                        backgroundColor:
                          day.calories === 0
                            ? 'var(--nl-surface-subtle)'
                            : day.isToday
                              ? 'var(--nl-brand)'
                              : over
                                ? 'var(--nl-carbs)'
                                : 'var(--nl-border-strong)',
                      }}
                      aria-hidden="true"
                    />
                    <div
                      className="nl-text-sm nl-fw-bold"
                      style={{
                        marginBlockStart: '0.35rem',
                        textTransform: 'uppercase',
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
      </div>

      <NativeDialog
        open={dialogOpen}
        onClose={closeWeightDialog}
        title="Registrar peso corporal"
      >
        {dialogErrorMsg ? (
          <div className="nl-alert nl-alert--danger" style={{ marginBlockEnd: '1rem' }} role="alert">
            <span>{dialogErrorMsg}</span>
          </div>
        ) : null}
        <form onSubmit={handleSaveWeight} className="nl-stack nl-stack--sm">
          <div className="nl-field">
            <label htmlFor="weight-kg" className="nl-label">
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
              className="nl-input nl-tabular"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
            />
          </div>
          <div className="nl-field">
            <label htmlFor="weight-date" className="nl-label">
              Fecha
            </label>
            <input
              id="weight-date"
              type="date"
              required
              className="nl-input nl-tabular"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
            />
          </div>
          <div className="nl-field">
            <label htmlFor="weight-notes" className="nl-label">
              Nota opcional
            </label>
            <input
              id="weight-notes"
              type="text"
              maxLength={160}
              className="nl-input"
              placeholder="Ej: En ayunas"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
            />
          </div>
          <div className="nl-row nl-row--end" style={{ marginBlockStart: '0.5rem' }}>
            <button type="button" className="nl-btn nl-btn--ghost" onClick={closeWeightDialog}>
              Cancelar
            </button>
            <button type="submit" className="nl-btn nl-btn--primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar peso'}
            </button>
          </div>
        </form>
      </NativeDialog>

      <ToastAviso message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </AppShell>
  );
}
