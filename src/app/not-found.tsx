import Link from 'next/link';
import { LogoMarca } from '@/components/LogoMarca';

export default function NotFoundPage() {
  return (
    <main className="nl-auth-shell">
      <div className="nl-panel nl-stack nl-stack--sm nl-text-center" style={{ maxInlineSize: 440, inlineSize: '100%' }}>
        <div className="nl-monogram" style={{ marginInline: 'auto', inlineSize: 44, blockSize: 44 }} aria-hidden="true">
          <LogoMarca size={44} />
        </div>
        <h1>Página no encontrada</h1>
        <p className="nl-muted nl-text-sm" style={{ marginInline: 'auto' }}>
          La dirección que buscas no existe o fue movida dentro de NutriLens.
        </p>
        <div style={{ marginBlockStart: '0.5rem' }}>
          <Link href="/" className="nl-btn nl-btn--primary">
            Volver al panel diario
          </Link>
        </div>
      </div>
    </main>
  );
}
