'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/cliente';
import { attachAccessibleValidation } from '@/lib/a11y/validacion-formulario';
import { LogoMarca } from '@/components/LogoMarca';

interface AuthFormProps {
  mode: 'login' | 'register';
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    return attachAccessibleValidation(form);
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector<HTMLElement>(':invalid');
      firstInvalid?.focus();
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const supabase = createClient();

      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg('Correo o contraseña incorrectos. Verifica tus datos e intenta de nuevo.');
          return;
        }
        router.push('/');
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              full_name: fullName.trim(),
            },
          },
        });

        if (error) {
          setErrorMsg(error.message || 'No se pudo crear la cuenta. Intenta nuevamente.');
          return;
        }

        if (data.session && data.user) {
          const { error: profileError } = await supabase.from('perfiles').upsert({
            id: data.user.id,
            full_name: fullName.trim(),
          });
          if (profileError) {
            console.warn('No se pudo inicializar el perfil tras signUp:', profileError.message);
          }
          router.push('/perfil');
          router.refresh();
        } else {
          setInfoMsg(
            'Cuenta creada. Revisa tu bandeja de correo para confirmar tu cuenta y luego inicia sesión.'
          );
        }
      }
    } catch {
      setErrorMsg('Ocurrió un problema de conexión. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const isRegister = mode === 'register';

  return (
    <main className="nl-auth-shell">
      <div className="nl-panel nl-stack" style={{ maxInlineSize: 440, inlineSize: '100%' }}>
        <div className="nl-stack nl-stack--xs nl-text-center" style={{ alignItems: 'center' }}>
          <div
            className="nl-monogram"
            style={{ inlineSize: 48, blockSize: 48, borderRadius: '0.85rem' }}
            aria-hidden="true"
          >
            <LogoMarca size={48} />
          </div>
          <h1>{isRegister ? 'Crea tu cuenta en NutriLens' : 'Inicia sesión en NutriLens'}</h1>
          <p className="nl-muted nl-text-sm">
            Control diario de calorías, macros e hidratación
          </p>
        </div>

        {errorMsg ? (
          <div className="nl-alert nl-alert--danger" role="alert">
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {infoMsg ? (
          <div className="nl-alert nl-alert--ok" role="status">
            <span>{infoMsg}</span>
          </div>
        ) : null}

        <form ref={formRef} onSubmit={handleSubmit} noValidate className="nl-stack nl-stack--sm">
          {isRegister ? (
            <div className="nl-field">
              <label htmlFor="full-name" className="nl-label">
                Nombre
              </label>
              <span id="name-hint" className="nl-hint">
                Cómo quieres que te llamemos en la app
              </span>
              <input
                type="text"
                id="full-name"
                name="full-name"
                className="nl-input"
                autoComplete="name"
                enterKeyHint="next"
                required
                aria-describedby="name-hint"
                data-error="name-error"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <div id="name-error" className="nl-error-msg">
                <span role="img" aria-label="Error">
                  ⚠️
                </span>{' '}
                Ingresa tu nombre para continuar.
              </div>
            </div>
          ) : null}

          <div className="nl-field">
            <label htmlFor="email" className="nl-label">
              Correo electrónico
            </label>
            <span id="email-hint" className="nl-hint">
              Formato: tu@correo.com
            </span>
            <input
              type="email"
              id="email"
              name="email"
              className="nl-input"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
              aria-describedby="email-hint"
              data-error="email-error"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div id="email-error" className="nl-error-msg">
              <span role="img" aria-label="Error">
                ⚠️
              </span>{' '}
              Ingresa un correo electrónico válido (ej. tu@correo.com).
            </div>
          </div>

          <div className="nl-field">
            <label htmlFor="password" className="nl-label">
              Contraseña
            </label>

            {isRegister ? (
              <ul id="password-rules" className="nl-rules-list">
                <li>Al menos 8 caracteres</li>
                <li>Una letra mayúscula y una minúscula</li>
                <li>Al menos un número</li>
              </ul>
            ) : null}

            <div className="nl-input-group">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                name="password"
                className="nl-input"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                enterKeyHint="done"
                required
                minLength={isRegister ? 8 : 6}
                pattern={isRegister ? '(?=.*\\d)(?=.*[a-z])(?=.*[A-Z]).{8,}' : undefined}
                aria-describedby={isRegister ? 'password-rules' : undefined}
                data-error="password-error"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="nl-btn nl-btn--ghost nl-btn--icon"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                <i
                  className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}
                  aria-hidden="true"
                />
              </button>
            </div>
            <div id="password-error" className="nl-error-msg">
              <span role="img" aria-label="Error">
                ⚠️
              </span>{' '}
              {isRegister
                ? 'La contraseña debe cumplir los requisitos indicados arriba.'
                : 'Ingresa tu contraseña (mínimo 6 caracteres).'}
            </div>
          </div>

          <button
            type="submit"
            className="nl-btn nl-btn--primary nl-btn--full"
            style={{ marginBlockStart: '0.25rem' }}
            disabled={loading}
          >
            {loading ? 'Procesando...' : isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
          </button>
        </form>

        <p className="nl-text-center nl-text-sm nl-muted" style={{ marginInline: 'auto' }}>
          {isRegister ? (
            <>
              ¿Ya tienes cuenta?{' '}
              <Link href="/login" className="nl-fw-semibold nl-brand-text">
                Inicia sesión
              </Link>
            </>
          ) : (
            <>
              ¿No tienes cuenta?{' '}
              <Link href="/registro" className="nl-fw-semibold nl-brand-text">
                Crear cuenta gratis
              </Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
