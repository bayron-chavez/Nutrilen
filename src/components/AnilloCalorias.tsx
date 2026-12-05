interface CalorieRingProps {
  consumed: number;
  target: number;
}

export function CalorieRing({ consumed, target }: CalorieRingProps) {
  const safeTarget = Math.max(1, target);
  const pct = Math.round((consumed / safeTarget) * 100);
  const clampedPct = Math.min(100, Math.max(0, pct));
  const remaining = target - consumed;
  const isOver = remaining < 0;

  return (
    <div>
      <div className="nl-row nl-row--between" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="nl-row nl-row--baseline" style={{ gap: '0.45rem' }}>
            <span
              className="nl-metric-hero"
              style={{ color: isOver ? 'var(--nl-danger)' : 'var(--nl-text)' }}
            >
              {isOver ? `+${Math.abs(Math.round(remaining))}` : Math.round(remaining)}
            </span>
            <span
              className="nl-metric-unit"
              style={{ color: isOver ? 'var(--nl-danger)' : 'var(--nl-brand)' }}
            >
              kcal
            </span>
          </div>
          <p className="nl-muted nl-text-sm" style={{ marginBlockStart: '0.35rem' }}>
            {isOver ? (
              <>
                <i className="bi bi-exclamation-triangle-fill" aria-hidden="true" /> sobre tu meta
                diaria
              </>
            ) : (
              'restantes para tu meta de hoy'
            )}
          </p>
        </div>

        <div className="nl-text-end nl-tabular nl-shrink-0">
          <div className="nl-fw-bold">
            {Math.round(consumed)} <span className="nl-muted" style={{ fontWeight: 400 }}>/ {target}</span>
          </div>
          <div className="nl-muted nl-text-sm">{pct}% completado</div>
        </div>
      </div>

      <div
        className="nl-progress-track"
        style={{ marginBlockStart: '1rem' }}
        role="progressbar"
        aria-label="Progreso diario de calorías"
        aria-valuenow={Math.round(consumed)}
        aria-valuemin={0}
        aria-valuemax={target}
      >
        <div
          className="nl-progress-fill"
          style={{
            inlineSize: `${clampedPct}%`,
            backgroundColor: isOver ? 'var(--nl-danger)' : 'var(--nl-brand)',
          }}
        />
      </div>
    </div>
  );
}
