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
      label: 'Carbohidratos',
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
    <div className="nl-macro-grid">
      {items.map((item) => {
        const pct = Math.min(100, Math.round((item.value / Math.max(1, item.target)) * 100));
        return (
          <div key={item.label} className="nl-min-w-0">
            <div className="nl-row nl-row--between nl-row--baseline" style={{ gap: '0.25rem' }}>
              <span className="nl-text-sm nl-fw-semibold nl-truncate" style={{ color: item.color }}>
                {item.label}
              </span>
              <span className="nl-text-sm nl-muted nl-tabular">{pct}%</span>
            </div>

            <div
              className="nl-text-sm nl-fw-bold nl-tabular"
              style={{ marginBlock: '0.25rem 0.4rem' }}
            >
              {Math.round(item.value)}
              <span className="nl-muted" style={{ fontWeight: 400 }}>
                {' '}
                / {item.target}g
              </span>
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
