export function SetupRequiredBanner() {
  return (
    <main className="nl-auth-shell">
      <div className="nl-panel nl-stack" style={{ maxInlineSize: 560, inlineSize: '100%' }}>
        <div className="nl-row">
          <i
            className="bi bi-gear-wide-connected nl-brand-text"
            style={{ fontSize: '1.5rem' }}
            aria-hidden="true"
          />
          <h1>Configuración inicial requerida</h1>
        </div>
        <p className="nl-muted">
          NutriLens IA está lista, pero aún falta conectar tu proyecto de <strong>Supabase</strong> y
          tu clave de <strong>Gemini</strong> en el archivo <code>.env.local</code>.
        </p>
        <ol className="nl-stack nl-stack--xs" style={{ paddingInlineStart: '1.25rem' }}>
          <li>
            Copia <code>.env.local.example</code> a <code>.env.local</code>.
          </li>
          <li>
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
