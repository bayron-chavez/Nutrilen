import { LogoMarca } from '@/components/LogoMarca';

export default function LoadingPage() {
  return (
    <main className="nl-loading-screen" role="status" aria-live="polite" aria-label="Cargando">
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
              opacity="0.55"
            />
            <circle
              cx="56"
              cy="56"
              r="50"
              stroke="var(--nl-brand)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray="92 220"
            />
          </svg>

          <svg className="nl-loading-ring nl-loading-ring--mid" viewBox="0 0 112 112" fill="none">
            <circle
              cx="56"
              cy="56"
              r="38"
              stroke="var(--nl-protein)"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeDasharray="68 180"
            />
          </svg>

          <div className="nl-loading-core">
            <LogoMarca size={36} />
          </div>
        </div>

        <p className="nl-loading-label">Cargando tu panel</p>
      </div>
    </main>
  );
}
