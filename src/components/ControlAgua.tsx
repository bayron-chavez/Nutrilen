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
      className="nl-panel nl-panel--compact nl-row nl-row--between nl-row--wrap"
      aria-label="Seguimiento de hidratación"
    >
      <div className="nl-row nl-flex-1 nl-min-w-0" style={{ minInlineSize: 200 }}>
        <div
          className="nl-tint-block nl-shrink-0"
          style={{
            inlineSize: 40,
            blockSize: 40,
            padding: 0,
            display: 'grid',
            placeItems: 'center',
            color: 'var(--nl-water)',
          }}
          aria-hidden="true"
        >
          <i className="bi bi-droplet-fill" />
        </div>

        <div className="nl-flex-1 nl-min-w-0">
          <div className="nl-row nl-row--between nl-row--baseline" style={{ marginBlockEnd: '0.35rem' }}>
            <h2 style={{ fontSize: 'var(--text-body)' }}>Hidratación</h2>
            <span className="nl-text-sm nl-fw-bold nl-tabular">
              {liters} L{' '}
              <span className="nl-muted" style={{ fontWeight: 400 }}>
                / {targetLiters} L
              </span>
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

      <div className="nl-row nl-shrink-0" style={{ gap: '0.4rem' }}>
        <button
          type="button"
          className="nl-btn nl-btn--ghost nl-btn--sm nl-tabular"
          disabled={busy}
          onClick={() => onAddWater(250)}
          aria-label="Añadir 250 ml de agua"
        >
          +250 ml
        </button>
        <button
          type="button"
          className="nl-btn nl-btn--ghost nl-btn--sm nl-tabular"
          disabled={busy}
          onClick={() => onAddWater(500)}
          aria-label="Añadir 500 ml de agua"
        >
          +500 ml
        </button>
        {canUndo ? (
          <button
            type="button"
            className="nl-btn nl-btn--ghost nl-btn--icon"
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
