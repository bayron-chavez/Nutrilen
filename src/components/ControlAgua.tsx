'use client';

interface WaterTrackerProps {
  totalMl: number;
  targetMl: number;
  busy?: boolean;
  onAddWater: (amountMl: number) => void;
  onUndoLastWater: () => void;
  canUndo: boolean;
}

export function WaterTracker({
  totalMl,
  targetMl,
  busy = false,
  onAddWater,
  onUndoLastWater,
  canUndo,
}: WaterTrackerProps) {
  const pct = Math.min(100, Math.round((totalMl / Math.max(1, targetMl)) * 100));
  const liters = (totalMl / 1000).toFixed(2);
  const targetLiters = (targetMl / 1000).toFixed(2);

  return (
    <section
      className="nl-card p-3 mb-3 d-flex align-items-center justify-content-between gap-2 flex-wrap"
      aria-label="Seguimiento de hidratación"
    >
      <div className="d-flex align-items-center gap-2 flex-grow-1" style={{ minInlineSize: '180px' }}>
        <div
          className="nl-surface-elevated d-grid flex-shrink-0"
          style={{ inlineSize: 38, blockSize: 38, placeItems: 'center', color: 'var(--nl-water)' }}
          aria-hidden="true"
        >
          <i className="bi bi-droplet-fill" />
        </div>

        <div className="flex-grow-1 min-w-0">
          <div className="d-flex align-items-baseline justify-content-between gap-2 mb-1">
            <h2 className="nl-section-label mb-0">Agua</h2>
            <span className="small fw-bold nl-tabular">
              {liters} L <span className="nl-muted fw-normal">/ {targetLiters} L</span>
            </span>
          </div>

          <div
            className="nl-progress-track nl-progress-track--sm"
            role="progressbar"
            aria-label="Progreso de hidratación"
            aria-valuenow={totalMl}
            aria-valuemin={0}
            aria-valuemax={targetMl}
          >
            <div
              className="nl-progress-fill"
              style={{
                inlineSize: `${pct}%`,
                backgroundColor: 'var(--nl-water)',
              }}
            />
          </div>
        </div>
      </div>

      <div className="d-flex align-items-center gap-1 flex-shrink-0">
        <button
          type="button"
          className="btn btn-sm nl-ghost-btn nl-tabular px-2"
          disabled={busy}
          onClick={() => onAddWater(250)}
          aria-label="Añadir 250 ml de agua"
        >
          +250
        </button>
        <button
          type="button"
          className="btn btn-sm nl-ghost-btn nl-tabular px-2"
          disabled={busy}
          onClick={() => onAddWater(500)}
          aria-label="Añadir 500 ml de agua"
        >
          +500
        </button>
        {canUndo ? (
          <button
            type="button"
            className="btn btn-sm nl-ghost-btn px-2"
            disabled={busy}
            onClick={onUndoLastWater}
            aria-label="Deshacer último registro de agua"
            title="Deshacer último registro"
          >
            <i className="bi bi-arrow-counterclockwise" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </section>
  );
}
