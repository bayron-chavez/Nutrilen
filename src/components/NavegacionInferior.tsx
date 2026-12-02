'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      <div className="bottom-nav-inner">
        <Link
          href="/"
          className={`bottom-nav-link ${pathname === '/' ? 'active' : ''}`}
          aria-current={pathname === '/' ? 'page' : undefined}
        >
          <i className="bi bi-house-door fs-6" aria-hidden="true" />
          <span>Hoy</span>
        </Link>

        <Link
          href="/historial"
          className={`bottom-nav-link ${pathname.startsWith('/historial') ? 'active' : ''}`}
          aria-current={pathname.startsWith('/historial') ? 'page' : undefined}
        >
          <i className="bi bi-calendar3 fs-6" aria-hidden="true" />
          <span>Historial</span>
        </Link>

        <Link
          href="/escanear"
          className="bottom-nav-scan"
          aria-label="Registrar comida con foto"
          aria-current={pathname.startsWith('/escanear') ? 'page' : undefined}
        >
          <i className="bi bi-camera-fill fs-6" aria-hidden="true" />
          <span>Escanear</span>
        </Link>

        <Link
          href="/progreso"
          className={`bottom-nav-link ${pathname.startsWith('/progreso') ? 'active' : ''}`}
          aria-current={pathname.startsWith('/progreso') ? 'page' : undefined}
        >
          <i className="bi bi-graph-up-arrow fs-6" aria-hidden="true" />
          <span>Progreso</span>
        </Link>

        <Link
          href="/perfil"
          className={`bottom-nav-link ${pathname.startsWith('/perfil') ? 'active' : ''}`}
          aria-current={pathname.startsWith('/perfil') ? 'page' : undefined}
        >
          <i className="bi bi-person fs-6" aria-hidden="true" />
          <span>Perfil</span>
        </Link>
      </div>
    </nav>
  );
}
