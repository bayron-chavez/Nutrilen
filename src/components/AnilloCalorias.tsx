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
      <div className="d-flex align-items-start justify-content-between gap-3">
        <div>
          <div className="d-flex align-items-baseline gap-2">
            <span
              className="nl-display nl-tabular fw-bold lh-1"
              style={{
                fontSize: 'clamp(2.1rem, 1.6rem + 2vw, 2.65rem)',
                color: isOver ? 'var(--nl-danger)' : 'var(--nl-text)',
              }}
            >
              {isOver ? `+${Math.abs(Math.round(remaining))}` : Math.round(remaining)}
            </span>
            <span
              className="nl-display fw-bold text-uppercase"
              style={{
                fontSize: '0.85rem',
                color: isOver ? 'var(--nl-danger)' : 'var(--nl-brand)',
              }}
            >
              kcal
            </span>
          </div>
          <div className="nl-muted small mt-1">
            {isOver ? (
              <>
                <i className="bi bi-exclamation-triangle-fill me-1" aria-hidden="true" />
                sobre tu meta diaria
              </>
            ) : (
              'restantes para el balance de hoy'
            )}
          </div>
        </div>

        <div className="text-end nl-tabular flex-shrink-0">
          <div className="small fw-bold">
            {Math.round(consumed)}{' '}
            <span className="nl-muted fw-normal">/ {target}</span>
          </div>
          <div className="nl-muted" style={{ fontSize: '0.78rem' }}>
            {pct}% completado
          </div>
        </div>
      </div>

      <div
        className="nl-progress-track mt-3"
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
