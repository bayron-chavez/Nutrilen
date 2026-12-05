'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="nl-bottom-nav" aria-label="Navegación móvil">
      <div className="nl-bottom-nav-inner">
        <Link
          href="/"
          className={`nl-bottom-link ${pathname === '/' ? 'active' : ''}`}
          aria-current={pathname === '/' ? 'page' : undefined}
        >
          <i className="bi bi-house-door" aria-hidden="true" />
          <span>Hoy</span>
        </Link>

        <Link
          href="/historial"
          className={`nl-bottom-link ${pathname.startsWith('/historial') ? 'active' : ''}`}
          aria-current={pathname.startsWith('/historial') ? 'page' : undefined}
        >
          <i className="bi bi-calendar3" aria-hidden="true" />
          <span>Historial</span>
        </Link>

        <Link
          href="/escanear"
          className="nl-bottom-scan"
          aria-label="Registrar comida con foto"
          aria-current={pathname.startsWith('/escanear') ? 'page' : undefined}
        >
          <i className="bi bi-camera-fill" aria-hidden="true" />
          <span>Escanear</span>
        </Link>

        <Link
          href="/progreso"
          className={`nl-bottom-link ${pathname.startsWith('/progreso') ? 'active' : ''}`}
          aria-current={pathname.startsWith('/progreso') ? 'page' : undefined}
        >
          <i className="bi bi-graph-up-arrow" aria-hidden="true" />
          <span>Progreso</span>
        </Link>

        <Link
          href="/perfil"
          className={`nl-bottom-link ${pathname.startsWith('/perfil') ? 'active' : ''}`}
          aria-current={pathname.startsWith('/perfil') ? 'page' : undefined}
        >
          <i className="bi bi-person" aria-hidden="true" />
          <span>Perfil</span>
        </Link>
      </div>
    </nav>
  );
}
