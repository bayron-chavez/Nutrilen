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
      <div className="nl-panel nl-stack nl-stack--sm nl-text-center" style={{ maxInlineSize: 440, inlineSize: '100%' }}>
        <div className="nl-monogram" style={{ marginInline: 'auto', inlineSize: 44, blockSize: 44 }} aria-hidden="true">
          <LogoMarca size={44} />
        </div>
        <h1>Ocurrió un problema inesperado</h1>
        <p className="nl-muted nl-text-sm" style={{ marginInline: 'auto' }}>
          No pudimos completar esta vista en este momento. Verifica tu conexión o vuelve a
          intentarlo.
        </p>
        <div className="nl-row nl-row--wrap" style={{ justifyContent: 'center', marginBlockStart: '0.5rem' }}>
          <button type="button" className="nl-btn nl-btn--primary" onClick={() => reset()}>
            Reintentar
          </button>
          <Link href="/" className="nl-btn nl-btn--ghost">
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
