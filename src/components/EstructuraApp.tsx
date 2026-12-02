import type { ReactNode } from 'react';
import Link from 'next/link';
import { BottomNav } from '@/components/NavegacionInferior';
import { LogoMarca } from '@/components/LogoMarca';

interface AppShellProps {
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

export function AppShell({ title, subtitle, headerRight, children }: AppShellProps) {
  return (
    <>
      <header className="nl-header">
        <div
          className="d-flex align-items-center justify-content-between gap-2 py-2 px-3 mx-auto"
          style={{ maxInlineSize: 680 }}
        >
          <div className="d-flex align-items-center gap-2 min-w-0">
            <Link href="/" className="nl-monogram text-decoration-none" aria-label="Ir a inicio">
              <LogoMarca size={32} />
            </Link>
            <div className="min-w-0">
              <div className="nl-section-label lh-1" style={{ fontSize: '0.6875rem' }}>
                NutriLens
              </div>
              <h1 className="h6 mb-0 fw-bold text-truncate mt-1">{title}</h1>
              {subtitle ? (
                <p className="nl-muted mb-0 text-truncate" style={{ fontSize: '0.78rem' }}>
                  {subtitle}
                </p>
              ) : null}
            </div>
          </div>
          {headerRight ? <div className="flex-shrink-0">{headerRight}</div> : null}
        </div>
      </header>

      <main className="nl-app-container pt-3">{children}</main>

      <BottomNav />
    </>
  );
}
