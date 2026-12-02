interface MacroBarsProps {
  protein: number;
  targetProtein: number;
  carbs: number;
  targetCarbs: number;
  fat: number;
  targetFat: number;
}

export function MacroBars({
  protein,
  targetProtein,
  carbs,
  targetCarbs,
  fat,
  targetFat,
}: MacroBarsProps) {
  const items = [
    {
      label: 'Proteína',
      value: protein,
      target: targetProtein,
      color: 'var(--nl-protein)',
    },
    {
      label: 'Carbs',
      value: carbs,
      target: targetCarbs,
      color: 'var(--nl-carbs)',
    },
    {
      label: 'Grasas',
      value: fat,
      target: targetFat,
      color: 'var(--nl-fat)',
    },
  ];

  return (
    <div
      className="row g-3 mt-3 pt-3"
      style={{ borderTop: '1px solid var(--nl-border)' }}
    >
      {items.map((item) => {
        const pct = Math.min(100, Math.round((item.value / Math.max(1, item.target)) * 100));
        return (
          <div key={item.label} className="col-4">
            <div className="d-flex justify-content-between align-items-baseline mb-1">
              <span
                className="nl-section-label"
                style={{ color: item.color, fontSize: '0.75rem' }}
              >
                {item.label}
              </span>
              <span className="nl-muted nl-tabular" style={{ fontSize: '0.75rem' }}>
                {pct}%
              </span>
            </div>

            <div className="small fw-bold nl-tabular mb-1">
              {Math.round(item.value)}
              <span className="nl-muted fw-normal"> / {item.target}g</span>
            </div>

            <div
              className="nl-progress-track nl-progress-track--sm"
              role="progressbar"
              aria-label={item.label}
              aria-valuenow={Math.round(item.value)}
              aria-valuemin={0}
              aria-valuemax={item.target}
            >
              <div
                className="nl-progress-fill"
                style={{
                  inlineSize: `${pct}%`,
                  backgroundColor: item.color,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
