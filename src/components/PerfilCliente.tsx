'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/cliente';
import {
  ACTIVITY_MULTIPLIERS,
  GOAL_LABELS,
  calculateDailyTargets,
} from '@/lib/calculo-nutricion';
import type {
  ActivityLevel,
  FitnessGoal,
  Profile,
  Sex,
  ThemePreference,
} from '@/types/nutricion';
import { AppShell } from '@/components/EstructuraApp';
import {
  applyThemePreference,
  readStoredThemePreference,
} from '@/components/SincronizadorTema';
import { ToastAviso } from '@/components/ToastAviso';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ProfileClientProps {
  userEmail: string;
  initialProfile: Profile;
  loadError?: string | null;
}

function parseBoundedInt(raw: string, fallback: number, min: number, max: number): number {
  const trimmed = raw.trim();
  if (trimmed === '') return fallback;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function parseOptionalBoundedNumber(
  raw: string,
  min: number,
  max: number,
  decimals = 0
): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;
  const clamped = Math.max(min, Math.min(max, num));
  return decimals === 0 ? Math.round(clamped) : Number(clamped.toFixed(decimals));
}

export function ProfileClient({ userEmail, initialProfile, loadError = null }: ProfileClientProps) {
  const router = useRouter();

  const [fullName, setFullName] = useState(initialProfile.full_name || '');
  const [age, setAge] = useState(String(initialProfile.age ?? 26));
  const [sex, setSex] = useState<Sex>(initialProfile.sex ?? 'male');
  const [heightCm, setHeightCm] = useState(String(initialProfile.height_cm ?? 175));
  const [weightKg, setWeightKg] = useState(String(initialProfile.weight_kg ?? 75));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    initialProfile.activity_level ?? 'moderate'
  );
  const [goal, setGoal] = useState<FitnessGoal>(initialProfile.goal ?? 'maintain');

  const [targetCalories, setTargetCalories] = useState(String(initialProfile.target_calories));
  const [targetProtein, setTargetProtein] = useState(String(initialProfile.target_protein_g));
  const [targetCarbs, setTargetCarbs] = useState(String(initialProfile.target_carbs_g));
  const [targetFat, setTargetFat] = useState(String(initialProfile.target_fat_g));
  const [targetWater, setTargetWater] = useState(String(initialProfile.target_water_ml));

  const [calcSummary, setCalcSummary] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(loadError);

  const [themePref, setThemePref] = useState<ThemePreference>('system');
  const [systemIsDark, setSystemIsDark] = useState<boolean | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    setThemePref(readStoredThemePreference());
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemIsDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mq.addEventListener('change', onChange);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const handleCalculate = () => {
    const numAge = parseBoundedInt(age, 26, 12, 110);
    const numHeight = parseOptionalBoundedNumber(heightCm, 100, 250, 1) ?? 175;
    const numWeight = parseOptionalBoundedNumber(weightKg, 25, 350, 1) ?? 75;

    const res = calculateDailyTargets({
      sex,
      age: numAge,
      heightCm: numHeight,
      weightKg: numWeight,
      activityLevel,
      goal,
    });

    setTargetCalories(String(res.target_calories));
    setTargetProtein(String(res.target_protein_g));
    setTargetCarbs(String(res.target_carbs_g));
    setTargetFat(String(res.target_fat_g));
    setTargetWater(String(res.target_water_ml));
    setCalcSummary(
      `TMB: ${res.bmr} kcal · Gasto diario estimado (TDEE): ${res.tdee} kcal · Objetivo aplicado: ${GOAL_LABELS[goal].label}.`
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);

    const safeCalories = parseBoundedInt(targetCalories, 2200, 800, 8000);
    const safeProtein = parseBoundedInt(targetProtein, 160, 20, 600);
    const safeCarbs = parseBoundedInt(targetCarbs, 220, 0, 1000);
    const safeFat = parseBoundedInt(targetFat, 70, 10, 400);
    const safeWater = parseBoundedInt(targetWater, 2500, 500, 10000);
    const safeAge = parseOptionalBoundedNumber(age, 12, 110, 0);
    const safeHeight = parseOptionalBoundedNumber(heightCm, 100, 250, 1);
    const safeWeight = parseOptionalBoundedNumber(weightKg, 25, 350, 1);

    try {
      const supabase = createClient();
      const { error } = await supabase.from('perfiles').upsert({
        id: initialProfile.id,
        full_name: fullName.trim(),
        age: safeAge,
        sex,
        height_cm: safeHeight,
        weight_kg: safeWeight,
        activity_level: activityLevel,
        goal,
        target_calories: safeCalories,
        target_protein_g: safeProtein,
        target_carbs_g: safeCarbs,
        target_fat_g: safeFat,
        target_water_ml: safeWater,
        onboarding_completed: true,
      });

      if (error) throw error;

      setTargetCalories(String(safeCalories));
      setTargetProtein(String(safeProtein));
      setTargetCarbs(String(safeCarbs));
      setTargetFat(String(safeFat));
      setTargetWater(String(safeWater));
      if (safeAge !== null) setAge(String(safeAge));
      if (safeHeight !== null) setHeightCm(String(safeHeight));
      if (safeWeight !== null) setWeightKg(String(safeWeight));

      setSavedMsg('Perfil y metas guardados correctamente.');
      router.refresh();
    } catch {
      setErrorMsg('No se pudieron guardar los cambios. Revisa los valores e intenta nuevamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleThemeSelect = (next: ThemePreference) => {
    setThemePref(next);
    applyThemePreference(next);
  };

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <AppShell title="Perfil y metas" subtitle={userEmail}>
      {loadError ? (
        <div className="nl-alert nl-alert--warning" style={{ marginBlockEnd: '1.25rem' }} role="alert">
          <span>{loadError}</span>
        </div>
      ) : null}
      {errorMsg ? (
        <div className="nl-alert nl-alert--danger" style={{ marginBlockEnd: '1.25rem' }} role="alert">
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <div className="nl-split">
        <form onSubmit={handleSave} className="nl-stack">
          {/* Calculadora automática */}
          <section className="nl-panel nl-stack nl-stack--sm">
            <h2>Calculadora de metas</h2>

            <div className="nl-field">
              <label htmlFor="profile-name" className="nl-label">
                Nombre
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={120}
                className="nl-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="nl-grid-4">
              <div className="nl-field">
                <label htmlFor="profile-age" className="nl-label">
                  Edad
                </label>
                <input
                  id="profile-age"
                  type="number"
                  min={12}
                  max={110}
                  step={1}
                  className="nl-input nl-tabular"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                />
              </div>

              <div className="nl-field">
                <label htmlFor="profile-sex" className="nl-label">
                  Sexo
                </label>
                <select
                  id="profile-sex"
                  className="nl-select"
                  value={sex}
                  onChange={(e) => setSex(e.target.value as Sex)}
                >
                  <option value="male">Hombre</option>
                  <option value="female">Mujer</option>
                </select>
              </div>

              <div className="nl-field">
                <label htmlFor="profile-height" className="nl-label">
                  Altura (cm)
                </label>
                <input
                  id="profile-height"
                  type="number"
                  min={100}
                  max={250}
                  step="0.1"
                  className="nl-input nl-tabular"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                />
              </div>

              <div className="nl-field">
                <label htmlFor="profile-weight" className="nl-label">
                  Peso (kg)
                </label>
                <input
                  id="profile-weight"
                  type="number"
                  step="0.1"
                  min={25}
                  max={350}
                  className="nl-input nl-tabular"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                />
              </div>
            </div>

            <div className="nl-grid-form nl-grid-form--2">
              <div className="nl-field">
                <label htmlFor="profile-activity" className="nl-label">
                  Nivel de actividad
                </label>
                <select
                  id="profile-activity"
                  className="nl-select"
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                >
                  {(Object.keys(ACTIVITY_MULTIPLIERS) as ActivityLevel[]).map((key) => (
                    <option key={key} value={key}>
                      {ACTIVITY_MULTIPLIERS[key].label}: {ACTIVITY_MULTIPLIERS[key].description}
                    </option>
                  ))}
                </select>
              </div>

              <div className="nl-field">
                <label htmlFor="profile-goal" className="nl-label">
                  Objetivo
                </label>
                <select
                  id="profile-goal"
                  className="nl-select"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as FitnessGoal)}
                >
                  {(Object.keys(GOAL_LABELS) as FitnessGoal[]).map((key) => (
                    <option key={key} value={key}>
                      {GOAL_LABELS[key].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button type="button" className="nl-btn nl-btn--ghost nl-btn--full" onClick={handleCalculate}>
              <i className="bi bi-calculator" aria-hidden="true" />
              Calcular metas recomendadas
            </button>

            {calcSummary ? (
              <p className="nl-text-sm nl-muted nl-tint-block nl-tabular">{calcSummary}</p>
            ) : null}
          </section>

          {/* Ajuste manual de metas */}
          <section className="nl-panel nl-stack nl-stack--sm">
            <h2>Metas diarias</h2>

            <div className="nl-grid-form nl-grid-form--3">
              <div className="nl-field">
                <label htmlFor="target-kcal" className="nl-label">
                  Calorías (kcal)
                </label>
                <input
                  id="target-kcal"
                  type="number"
                  min={800}
                  max={8000}
                  className="nl-input nl-tabular"
                  value={targetCalories}
                  onChange={(e) => setTargetCalories(e.target.value)}
                />
              </div>

              <div className="nl-field">
                <label htmlFor="target-prot" className="nl-label">
                  Proteína (g)
                </label>
                <input
                  id="target-prot"
                  type="number"
                  min={20}
                  max={600}
                  className="nl-input nl-tabular"
                  value={targetProtein}
                  onChange={(e) => setTargetProtein(e.target.value)}
                />
              </div>

              <div className="nl-field">
                <label htmlFor="target-carbs" className="nl-label">
                  Carbohidratos (g)
                </label>
                <input
                  id="target-carbs"
                  type="number"
                  min={0}
                  max={1000}
                  className="nl-input nl-tabular"
                  value={targetCarbs}
                  onChange={(e) => setTargetCarbs(e.target.value)}
                />
              </div>
            </div>

            <div className="nl-grid-form nl-grid-form--2">
              <div className="nl-field">
                <label htmlFor="target-fat" className="nl-label">
                  Grasas (g)
                </label>
                <input
                  id="target-fat"
                  type="number"
                  min={10}
                  max={400}
                  className="nl-input nl-tabular"
                  value={targetFat}
                  onChange={(e) => setTargetFat(e.target.value)}
                />
              </div>

              <div className="nl-field">
                <label htmlFor="target-water" className="nl-label">
                  Agua diaria (ml)
                </label>
                <input
                  id="target-water"
                  type="number"
                  min={500}
                  max={10000}
                  step={50}
                  className="nl-input nl-tabular"
                  value={targetWater}
                  onChange={(e) => setTargetWater(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" className="nl-btn nl-btn--primary nl-btn--full" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar perfil y metas'}
            </button>
          </section>
        </form>

        {/* Columna derecha: Apariencia, PWA y Cuenta */}
        <div className="nl-stack">
          <section className="nl-panel nl-stack nl-stack--sm">
            <div>
              <h2>Apariencia</h2>
              <p className="nl-text-sm nl-muted" style={{ marginBlockStart: '0.25rem' }}>
                Sigue el tema de tu dispositivo o fija el modo oscuro o claro.
              </p>
            </div>

            <div className="nl-segmented" role="radiogroup" aria-label="Selector de tema visual">
              <button
                type="button"
                role="radio"
                aria-checked={themePref === 'system'}
                className={`nl-segmented-option ${themePref === 'system' ? 'active' : ''}`}
                onClick={() => handleThemeSelect('system')}
              >
                Sistema{systemIsDark === null ? '' : ` (${systemIsDark ? 'Oscuro' : 'Claro'})`}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={themePref === 'dark'}
                className={`nl-segmented-option ${themePref === 'dark' ? 'active' : ''}`}
                onClick={() => handleThemeSelect('dark')}
              >
                Oscuro
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={themePref === 'light'}
                className={`nl-segmented-option ${themePref === 'light' ? 'active' : ''}`}
                onClick={() => handleThemeSelect('light')}
              >
                Claro
              </button>
            </div>
          </section>

          <section className="nl-panel nl-stack nl-stack--sm">
            <h2>Instalar en tu dispositivo</h2>
            {installPrompt ? (
              <button
                type="button"
                className="nl-btn nl-btn--primary nl-btn--full"
                onClick={handleInstallClick}
              >
                <i className="bi bi-download" aria-hidden="true" />
                Instalar NutriLens ahora
              </button>
            ) : null}
            <ul className="nl-stack nl-stack--xs nl-muted" style={{ paddingInlineStart: '1.15rem' }}>
              <li>
                <strong>Android (Chrome):</strong> Toca el menú y elige <em>Instalar aplicación</em>{' '}
                o <em>Añadir a pantalla de inicio</em>.
              </li>
              <li>
                <strong>iPhone (Safari):</strong> Toca <em>Compartir</em> y selecciona{' '}
                <em>Añadir a pantalla de inicio</em>.
              </li>
            </ul>
          </section>

          <section className="nl-panel nl-panel--compact">
            <button
              type="button"
              className="nl-btn nl-btn--danger-outline nl-btn--full"
              onClick={handleLogout}
            >
              <i className="bi bi-box-arrow-right" aria-hidden="true" />
              Cerrar sesión
            </button>
          </section>
        </div>
      </div>

      <ToastAviso message={savedMsg} onDismiss={() => setSavedMsg(null)} />
    </AppShell>
  );
}
