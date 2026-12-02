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
      <div className="nl-card p-4 mx-auto w-100" style={{ maxInlineSize: 430 }}>
        <div className="text-center mb-4">
          <div
            className="nl-monogram mx-auto mb-3"
            style={{ inlineSize: 48, blockSize: 48, borderRadius: '0.85rem' }}
            aria-hidden="true"
          >
            <LogoMarca size={48} />
          </div>
          <h1 className="h4 fw-bold mb-1">
            {isRegister ? 'Crea tu cuenta en NutriLens' : 'Inicia sesión en NutriLens'}
          </h1>
          <p className="nl-muted small mb-0">
            Control diario de calorías, macros e hidratación
          </p>
        </div>

        {errorMsg ? (
          <div className="alert alert-danger py-2 small" role="alert">
            {errorMsg}
          </div>
        ) : null}

        {infoMsg ? (
          <div className="alert alert-success py-2 small" role="status">
            {infoMsg}
          </div>
        ) : null}

        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          {isRegister ? (
            <div className="mb-3 nl-field">
              <label htmlFor="full-name" className="form-label fw-semibold">
                Nombre
              </label>
              <span id="name-hint" className="nl-hint">
                Cómo quieres que te llamemos en la app
              </span>
              <input
                type="text"
                id="full-name"
                name="full-name"
                className="form-control"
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

          <div className="mb-3 nl-field">
            <label htmlFor="email" className="form-label fw-semibold">
              Correo electrónico
            </label>
            <span id="email-hint" className="nl-hint">
              Formato: tu@correo.com
            </span>
            <input
              type="email"
              id="email"
              name="email"
              className="form-control"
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

          <div className="mb-3 nl-field">
            <label htmlFor="password" className="form-label fw-semibold">
              Contraseña
            </label>

            {isRegister ? (
              <ul id="password-rules" className="nl-rules-list">
                <li>Al menos 8 caracteres</li>
                <li>Una letra mayúscula y una minúscula</li>
                <li>Al menos un número</li>
              </ul>
            ) : null}

            <div className="input-group">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                name="password"
                className="form-control"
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
                className="btn nl-ghost-btn"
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
            className="btn nl-brand-btn w-100 py-2 mt-2"
            disabled={loading}
          >
            {loading
              ? 'Procesando...'
              : isRegister
                ? 'Crear cuenta'
                : 'Iniciar sesión'}
          </button>
        </form>

        <div className="text-center mt-4 small">
          {isRegister ? (
            <>
              ¿Ya tienes cuenta?{' '}
              <Link href="/login" className="fw-semibold nl-brand-text text-decoration-none">
                Inicia sesión
              </Link>
            </>
          ) : (
            <>
              ¿No tienes cuenta?{' '}
              <Link href="/registro" className="fw-semibold nl-brand-text text-decoration-none">
                Crear cuenta gratis
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
