export function SetupRequiredBanner() {
  return (
    <main className="nl-app-container py-5">
      <div className="nl-card p-4">
        <div className="d-flex align-items-center gap-2 mb-3">
          <i className="bi bi-gear-wide-connected fs-3 nl-brand-text" aria-hidden="true" />
          <h1 className="h4 mb-0 fw-bold">Configuración inicial requerida</h1>
        </div>
        <p className="nl-muted">
          NutriLens IA está lista, pero aún falta conectar tu proyecto de{' '}
          <strong>Supabase</strong> y tu clave de <strong>Gemini</strong> en el archivo{' '}
          <code>.env.local</code>.
        </p>
        <ol className="mb-3 ps-3">
          <li className="mb-2">
            Copia <code>.env.local.example</code> a <code>.env.local</code>.
          </li>
          <li className="mb-2">
            Ejecuta el script <code>supabase/esquema.sql</code> en el SQL Editor de Supabase.
          </li>
          <li>
            Agrega <code>NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (o{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) y <code>GEMINI_API_KEY</code>, y reinicia el
            servidor.
          </li>
        </ol>
      </div>
    </main>
  );
}
