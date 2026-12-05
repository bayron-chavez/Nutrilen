'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BottomNav } from '@/components/NavegacionInferior';
import { LogoMarca } from '@/components/LogoMarca';

interface AppShellProps {
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: '/', label: 'Hoy', icon: 'bi-house-door', match: (p: string) => p === '/' },
  {
    href: '/historial',
    label: 'Historial',
    icon: 'bi-calendar3',
    match: (p: string) => p.startsWith('/historial'),
  },
  {
    href: '/progreso',
    label: 'Progreso',
    icon: 'bi-graph-up-arrow',
    match: (p: string) => p.startsWith('/progreso'),
  },
  {
    href: '/perfil',
    label: 'Perfil',
    icon: 'bi-person',
    match: (p: string) => p.startsWith('/perfil'),
  },
];

export function AppShell({ title, subtitle, headerRight, children }: AppShellProps) {
  const pathname = usePathname();
  const isScanRoute = pathname.startsWith('/escanear');

  return (
    <>
      <header className="nl-header">
        <div className="nl-header-inner">
          <Link href="/" className="nl-brand-link" aria-label="NutriLens, ir a inicio">
            <span className="nl-monogram">
              <LogoMarca size={34} />
            </span>
            <span className="nl-brand-wordmark">NutriLens</span>
          </Link>

          <nav className="nl-desktop-nav" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nl-desktop-link ${active ? 'active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <i className={`bi ${item.icon}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="nl-header-actions">
            {!isScanRoute ? (
              <Link href="/escanear" className="nl-btn nl-btn--primary nl-btn--sm nl-btn--pill">
                <i className="bi bi-camera-fill" aria-hidden="true" />
                <span>Escanear</span>
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <main className="nl-main">
        <div className="nl-page-head">
          <div className="nl-min-w-0">
            <h1>{title}</h1>
            {subtitle ? <p className="nl-page-subtitle">{subtitle}</p> : null}
          </div>
          {headerRight ? <div className="nl-shrink-0">{headerRight}</div> : null}
        </div>

        {children}
      </main>

      <BottomNav />
    </>
  );
}
