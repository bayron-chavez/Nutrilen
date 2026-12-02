import { LogoMarca } from '@/components/LogoMarca';

export default function LoadingPage() {
  return (
    <main
      className="nl-loading-screen"
      role="status"
      aria-live="polite"
      aria-label="Cargando"
    >
      <div className="nl-loading-glow" aria-hidden="true" />

      <div className="nl-loading-content">
        <div className="nl-loading-orbit" aria-hidden="true">
          <svg
            className="nl-loading-ring nl-loading-ring--outer"
            viewBox="0 0 112 112"
            fill="none"
          >
            <circle
              cx="56"
              cy="56"
              r="50"
              stroke="var(--nl-border)"
              strokeWidth="3"
              opacity="0.45"
            />
            <circle
              cx="56"
              cy="56"
              r="50"
              stroke="var(--nl-brand)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray="95 220"
            />
          </svg>

          <svg
            className="nl-loading-ring nl-loading-ring--mid"
            viewBox="0 0 112 112"
            fill="none"
          >
            <circle
              cx="56"
              cy="56"
              r="39"
              stroke="var(--nl-protein)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="70 180"
            />
          </svg>

          <svg
            className="nl-loading-ring nl-loading-ring--inner"
            viewBox="0 0 112 112"
            fill="none"
          >
            <circle
              cx="56"
              cy="56"
              r="29"
              stroke="var(--nl-carbs)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="45 140"
            />
          </svg>

          <div className="nl-loading-core">
            <LogoMarca size={36} />
          </div>
        </div>

        <p className="nl-loading-label">
          <span>Cargando</span>
          <span aria-hidden="true" className="d-inline-flex">
            <span className="nl-loading-dot">.</span>
            <span className="nl-loading-dot">.</span>
            <span className="nl-loading-dot">.</span>
          </span>
        </p>
      </div>
    </main>
  );
}
