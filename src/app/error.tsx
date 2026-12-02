'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { LogoMarca } from '@/components/LogoMarca';

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Error en ruta de aplicación:', error);
  }, [error]);

  return (
    <main className="nl-auth-shell">
      <div className="nl-card p-4 mx-auto w-100 text-center" style={{ maxInlineSize: 440 }}>
        <div className="nl-monogram mx-auto mb-3" aria-hidden="true">
          <LogoMarca size={32} />
        </div>
        <h1 className="h5 fw-bold mb-2">Ocurrió un problema inesperado</h1>
        <p className="nl-muted small mb-4">
          No pudimos completar esta vista en este momento. Verifica tu conexión o vuelve a
          intentarlo.
        </p>
        <div className="d-flex justify-content-center gap-2">
          <button type="button" className="btn nl-brand-btn px-4" onClick={() => reset()}>
            Reintentar
          </button>
          <Link href="/" className="btn nl-ghost-btn px-3">
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
