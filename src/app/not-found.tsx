import Link from 'next/link';
import { LogoMarca } from '@/components/LogoMarca';

export default function NotFoundPage() {
  return (
    <main className="nl-auth-shell">
      <div className="nl-card p-4 mx-auto w-100 text-center" style={{ maxInlineSize: 440 }}>
        <div className="nl-monogram mx-auto mb-3" aria-hidden="true">
          <LogoMarca size={32} />
        </div>
        <h1 className="h5 fw-bold mb-2">Página no encontrada</h1>
        <p className="nl-muted small mb-4">
          La dirección que buscas no existe o fue movida dentro de NutriLens.
        </p>
        <Link href="/" className="btn nl-brand-btn px-4">
          Volver al panel diario
        </Link>
      </div>
    </main>
  );
}
