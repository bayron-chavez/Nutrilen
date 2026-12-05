'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { compressMealImage, type CompressedImageResult } from '@/lib/compresion-imagen';
import { saveMealWithPhoto } from '@/lib/comidas-cliente';
import {
  MEAL_TYPE_OPTIONS,
  getLocalDateString,
  inferMealTypeByHour,
  sumMealItems,
} from '@/lib/calculo-nutricion';
import type { AnalyzedFoodItem, MealType } from '@/types/nutricion';
import { AppShell } from '@/components/EstructuraApp';

interface EditableFoodItem extends AnalyzedFoodItem {
  clientId: string;
  gramsInput: string;
  basePer100g: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  };
}

interface ScanMealClientProps {
  userId: string;
  initialDate: string;
  initialMealType: MealType;
  hasExplicitDate?: boolean;
  hasExplicitMealType?: boolean;
}

function makeClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function toEditableItem(item: AnalyzedFoodItem): EditableFoodItem {
  const safeGrams = item.grams > 0 ? item.grams : 100;
  const ratio = 100 / safeGrams;
  return {
    ...item,
    clientId: makeClientId(),
    gramsInput: String(item.grams),
    basePer100g: {
      calories: item.calories * ratio,
      protein_g: item.protein_g * ratio,
      carbs_g: item.carbs_g * ratio,
      fat_g: item.fat_g * ratio,
    },
  };
}

export function ScanMealClient({
  userId,
  initialDate,
  initialMealType,
  hasExplicitDate = false,
  hasExplicitMealType = false,
}: ScanMealClientProps) {
  const router = useRouter();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [inputMode, setInputMode] = useState<'photo' | 'text'>('photo');
  const [compressed, setCompressed] = useState<CompressedImageResult | null>(null);
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [loggedDate, setLoggedDate] = useState(initialDate);
  const [userContext, setUserContext] = useState('');

  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [lastAnalyzedSig, setLastAnalyzedSig] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [confidence, setConfidence] = useState<'alta' | 'media' | 'baja'>('media');
  const [aiNotes, setAiNotes] = useState('');
  const [items, setItems] = useState<EditableFoodItem[]>([]);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);

  useEffect(() => {
    if (!hasExplicitDate) {
      setLoggedDate(getLocalDateString());
    }
    if (!hasExplicitMealType) {
      setMealType(inferMealTypeByHour());
    }
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [hasExplicitDate, hasExplicitMealType]);

  const totals = useMemo(() => sumMealItems(items), [items]);

  const trimmedContext = userContext.trim();
  const usePhotoForAnalysis = inputMode === 'photo' && compressed !== null;
  const canAnalyze = usePhotoForAnalysis || trimmedContext.length >= 3;

  const currentAnalysisSig = usePhotoForAnalysis
    ? `photo:${compressed.base64.slice(0, 64)}:${compressed.compressedSizeKB}:${trimmedContext}`
    : trimmedContext.length >= 3
      ? `text:${trimmedContext}`
      : null;
  const alreadyAnalyzedSameInput =
    hasAnalyzed && currentAnalysisSig !== null && currentAnalysisSig === lastAnalyzedSig;

  const handleModeChange = (mode: 'photo' | 'text') => {
    if (mode === inputMode) return;
    setInputMode(mode);
    setErrorMsg(null);
  };

  const handleClearPhoto = () => {
    abortControllerRef.current?.abort();
    setAnalyzing(false);
    setCompressed(null);
    setLastAnalyzedSig(null);
    setErrorMsg(null);
    setStatusMsg('');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    abortControllerRef.current?.abort();
    setAnalyzing(false);
    setErrorMsg(null);
    setStatusMsg('Comprimiendo imagen...');

    try {
      const result = await compressMealImage(file, 1024, 0.8);
      setCompressed(result);
      setHasAnalyzed(false);
      setLastAnalyzedSig(null);
      setItems([]);
      setStatusMsg(
        `Imagen lista (${result.compressedSizeKB} KB, reducida desde ${result.originalSizeKB} KB).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
      setStatusMsg('');
    }
  };

  const handleAnalyze = async () => {
    if (!canAnalyze || analyzing) return;
    if (alreadyAnalyzedSameInput) {
      setStatusMsg('Esta entrada ya fue analizada. Puedes editar el desglose abajo.');
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setAnalyzing(true);
    setErrorMsg(null);
    setStatusMsg(
      usePhotoForAnalysis
        ? 'Analizando foto con Gemini IA...'
        : 'Analizando descripción con Gemini IA...'
    );

    const requestSig = currentAnalysisSig;

    try {
      const requestBody = usePhotoForAnalysis
        ? {
            imageBase64: compressed.base64,
            mimeType: compressed.mimeType,
            userContext: trimmedContext || undefined,
          }
        : {
            userContext: trimmedContext,
          };

      const response = await fetch('/api/analyze-meal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await response.json()
        : { error: `Error del servidor (${response.status}). Intenta nuevamente.` };

      if (!response.ok) {
        throw new Error(payload.error || 'Error al analizar la comida.');
      }

      const parsedItems: AnalyzedFoodItem[] = Array.isArray(payload.items) ? payload.items : [];
      setTitle(payload.title || 'Comida analizada');
      setConfidence(payload.confidence || 'media');
      setAiNotes(payload.notes || '');
      setItems(parsedItems.map(toEditableItem));
      setHasAnalyzed(true);
      setLastAnalyzedSig(requestSig);
      setStatusMsg('Análisis completado. Puedes editar las porciones antes de guardar.');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo analizar la comida con IA.'
      );
      setStatusMsg('');
    } finally {
      if (abortControllerRef.current === controller) {
        setAnalyzing(false);
      }
    }
  };

  const updateItemField = (
    clientId: string,
    field: 'name' | 'portion_label' | 'calories' | 'protein_g' | 'carbs_g' | 'fat_g',
    rawValue: string
  ) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.clientId !== clientId) return item;
        if (field === 'name' || field === 'portion_label') {
          return { ...item, [field]: rawValue };
        }
        const num = Math.max(0, Math.min(20000, Number(rawValue) || 0));
        const safeGrams = item.grams > 0 ? item.grams : 100;
        const per100 = (num / safeGrams) * 100;
        return {
          ...item,
          [field]: field === 'calories' ? Math.round(num) : Number(num.toFixed(1)),
          basePer100g: {
            ...item.basePer100g,
            [field]: per100,
          },
        };
      })
    );
  };

  const scaleItemByGrams = (clientId: string, newGramsRaw: string) => {
    const parsed = Number(newGramsRaw);
    const newGrams =
      newGramsRaw.trim() === '' || !Number.isFinite(parsed)
        ? 0
        : Math.max(0, Math.min(20000, Number(parsed.toFixed(1))));

    setItems((prev) =>
      prev.map((item) => {
        if (item.clientId !== clientId) return item;
        const factor = newGrams / 100;
        return {
          ...item,
          gramsInput: newGramsRaw,
          grams: newGrams,
          calories: Math.round(item.basePer100g.calories * factor),
          protein_g: Number((item.basePer100g.protein_g * factor).toFixed(1)),
          carbs_g: Number((item.basePer100g.carbs_g * factor).toFixed(1)),
          fat_g: Number((item.basePer100g.fat_g * factor).toFixed(1)),
        };
      })
    );
  };

  const adjustGramsStep = (clientId: string, currentGrams: number, delta: number) => {
    const next = Math.max(0, Math.min(20000, Math.round(currentGrams + delta)));
    scaleItemByGrams(clientId, String(next));
  };

  const addEmptyItem = () => {
    setItems((prev) => [
      ...prev,
      toEditableItem({
        name: 'Alimento adicional',
        portion_label: '100 g',
        grams: 100,
        calories: 100,
        protein_g: 5,
        carbs_g: 10,
        fat_g: 3,
      }),
    ]);
  };

  const removeItem = (clientId: string) => {
    setItems((prev) => prev.filter((item) => item.clientId !== clientId));
  };

  const handleSaveMeal = async () => {
    if (items.length === 0 || saving) return;

    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(
      usePhotoForAnalysis
        ? 'Guardando foto y registros en Supabase...'
        : 'Guardando registro en Supabase...'
    );

    try {
      await saveMealWithPhoto({
        userId,
        compressedFile: usePhotoForAnalysis ? compressed.file : null,
        loggedDate,
        mealType,
        title,
        userNotes: userContext,
        confidence,
        aiNotes,
        items,
      });

      router.push(`/?date=${loggedDate}`);
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Error al guardar la comida en tu historial.'
      );
      setStatusMsg('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="Escanear comida" subtitle="Foto o texto con IA y ajuste proporcional de porciones">
      <div aria-live="polite" className="visually-hidden">
        {statusMsg}
      </div>

      {errorMsg ? (
        <div className="nl-alert nl-alert--danger" style={{ marginBlockEnd: '1.25rem' }} role="alert">
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <div
        className={hasAnalyzed ? 'nl-split' : ''}
        style={hasAnalyzed ? undefined : { maxInlineSize: 680 }}
      >
        {/* Captura por foto o texto */}
        <section className={`nl-panel nl-stack nl-stack--sm ${hasAnalyzed ? 'nl-split-sticky' : ''}`}>
          <div className="nl-row nl-row--between nl-row--wrap">
            <h2>{inputMode === 'photo' ? 'Captura o describe tu plato' : 'Describe tu comida'}</h2>
            {inputMode === 'photo' && compressed ? (
              <div className="nl-row">
                <span className="nl-text-sm nl-muted nl-tabular">{compressed.compressedSizeKB} KB</span>
                <button
                  type="button"
                  className="nl-btn nl-btn--ghost nl-btn--sm"
                  onClick={handleClearPhoto}
                >
                  Quitar foto
                </button>
              </div>
            ) : null}
          </div>

          <div className="nl-segmented" role="tablist" aria-label="Método de análisis">
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'photo'}
              className={`nl-segmented-option ${inputMode === 'photo' ? 'active' : ''}`}
              onClick={() => handleModeChange('photo')}
            >
              <i className="bi bi-camera-fill" aria-hidden="true" />
              Con foto
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'text'}
              className={`nl-segmented-option ${inputMode === 'text' ? 'active' : ''}`}
              onClick={() => handleModeChange('text')}
            >
              <i className="bi bi-chat-square-text-fill" aria-hidden="true" />
              Por texto
            </button>
          </div>

          {inputMode === 'photo' ? (
            <>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="nl-sr-file"
                onChange={handleFileSelected}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="nl-sr-file"
                onChange={handleFileSelected}
              />

              <div className="nl-viewfinder">
                <span className="nl-viewfinder-corner nl-viewfinder-corner--tl" aria-hidden="true" />
                <span className="nl-viewfinder-corner nl-viewfinder-corner--tr" aria-hidden="true" />
                <span className="nl-viewfinder-corner nl-viewfinder-corner--bl" aria-hidden="true" />
                <span className="nl-viewfinder-corner nl-viewfinder-corner--br" aria-hidden="true" />

                {compressed ? (
                  <Image
                    src={compressed.previewUrl}
                    alt="Vista previa de tu comida"
                    width={640}
                    height={280}
                    unoptimized
                    style={{ inlineSize: '100%', maxBlockSize: 260, objectFit: 'cover' }}
                  />
                ) : (
                  <div className="nl-text-center nl-muted nl-text-sm" style={{ padding: '2.5rem 1.25rem' }}>
                    <i
                      className="bi bi-camera"
                      style={{ fontSize: '1.75rem', display: 'block', marginBlockEnd: '0.5rem' }}
                      aria-hidden="true"
                    />
                    Encuadra el plato desde arriba con buena luz, o escribe tu comida abajo sin
                    subir foto.
                  </div>
                )}
              </div>

              <div className="nl-grid-2">
                <button
                  type="button"
                  className="nl-btn nl-btn--primary"
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <i className="bi bi-camera-fill" aria-hidden="true" />
                  Cámara
                </button>
                <button
                  type="button"
                  className="nl-btn nl-btn--ghost"
                  onClick={() => galleryInputRef.current?.click()}
                >
                  <i className="bi bi-images" aria-hidden="true" />
                  Galería
                </button>
              </div>
            </>
          ) : null}

          <div className="nl-field">
            <span className="nl-label">Categoría</span>
            <div className="nl-segmented" role="radiogroup" aria-label="Categoría de comida">
              {MEAL_TYPE_OPTIONS.map((opt) => {
                const active = mealType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`nl-segmented-option ${active ? 'active' : ''}`}
                    onClick={() => setMealType(opt.value)}
                  >
                    <i className={`bi ${opt.icon}`} aria-hidden="true" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="nl-field">
            <label htmlFor="meal-date-input" className="nl-label">
              Fecha de registro
            </label>
            <input
              id="meal-date-input"
              type="date"
              className="nl-input nl-tabular"
              value={loggedDate}
              onChange={(e) => {
                if (e.target.value) setLoggedDate(e.target.value);
              }}
            />
          </div>

          <div className="nl-field">
            <label htmlFor="user-context" className="nl-label">
              {usePhotoForAnalysis
                ? 'Nota opcional (aceites, salsas o gramos exactos)'
                : 'Describe tu comida (alimentos, cantidades o preparación)'}
            </label>
            <textarea
              id="user-context"
              className="nl-textarea"
              rows={inputMode === 'text' ? 3 : 2}
              maxLength={500}
              placeholder={
                usePhotoForAnalysis
                  ? 'Ej: 180g de pechuga a la plancha, arroz blanco y 1 cucharada de aceite de oliva'
                  : 'Ej: 2 huevos revueltos, 2 rebanadas de pan tostado con mantequilla y 1 café con leche'
              }
              value={userContext}
              onChange={(e) => setUserContext(e.target.value)}
            />
            {!usePhotoForAnalysis ? (
              <span className="nl-hint">
                Puedes escribir porciones aproximadas o gramos exactos; la IA calculará calorías y
                macros.
              </span>
            ) : null}
          </div>

          <button
            type="button"
            className="nl-btn nl-btn--primary nl-btn--full"
            disabled={!canAnalyze || analyzing || alreadyAnalyzedSameInput}
            onClick={handleAnalyze}
          >
            {analyzing ? (
              <>
                <span className="nl-spinner" role="status" aria-hidden="true" />
                Analizando con IA...
              </>
            ) : alreadyAnalyzedSameInput ? (
              <>
                <i className="bi bi-check2-circle" aria-hidden="true" />
                Ya analizado (ajusta el desglose o edita la nota)
              </>
            ) : (
              <>
                <i className="bi bi-stars" aria-hidden="true" />
                {usePhotoForAnalysis ? 'Analizar plato con IA' : 'Analizar texto con IA'}
              </>
            )}
          </button>
        </section>

        {/* Revisión y edición antes de guardar */}
        {hasAnalyzed ? (
          <section className="nl-panel nl-stack nl-stack--sm">
            <div className="nl-row nl-row--between nl-row--wrap">
              <h2>Desglose editable</h2>
              <span className="nl-text-sm nl-brand-text nl-fw-semibold">
                Confianza IA: {confidence}
              </span>
            </div>

            <div className="nl-field">
              <label htmlFor="meal-title" className="nl-label">
                Nombre del plato
              </label>
              <input
                id="meal-title"
                type="text"
                maxLength={180}
                className="nl-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {aiNotes ? (
              <p className="nl-text-sm nl-muted nl-tint-block">
                <i className="bi bi-info-circle" aria-hidden="true" /> {aiNotes}
              </p>
            ) : null}

            <div className="nl-grid-4 nl-text-center nl-tabular">
              <div className="nl-tint-block">
                <div className="nl-text-sm nl-muted">Calorías</div>
                <div className="nl-fw-bold nl-brand-text">{totals.calories}</div>
              </div>
              <div className="nl-tint-block">
                <div className="nl-text-sm nl-fw-semibold" style={{ color: 'var(--nl-protein)' }}>
                  Proteína
                </div>
                <div className="nl-fw-bold">{totals.protein_g} g</div>
              </div>
              <div className="nl-tint-block">
                <div className="nl-text-sm nl-fw-semibold" style={{ color: 'var(--nl-carbs)' }}>
                  Carbos
                </div>
                <div className="nl-fw-bold">{totals.carbs_g} g</div>
              </div>
              <div className="nl-tint-block">
                <div className="nl-text-sm nl-fw-semibold" style={{ color: 'var(--nl-fat)' }}>
                  Grasas
                </div>
                <div className="nl-fw-bold">{totals.fat_g} g</div>
              </div>
            </div>

            <div className="nl-stack nl-stack--sm">
              {items.map((item, idx) => {
                const idPrefix = `food-${item.clientId}`;
                return (
                  <div key={item.clientId} className="nl-tint-block nl-stack nl-stack--xs">
                    <div className="nl-row">
                      <input
                        id={`${idPrefix}-name`}
                        type="text"
                        maxLength={160}
                        className="nl-input nl-input--sm nl-fw-semibold nl-flex-1"
                        aria-label={`Nombre del alimento ${idx + 1}`}
                        value={item.name}
                        onChange={(e) => updateItemField(item.clientId, 'name', e.target.value)}
                      />
                      <button
                        type="button"
                        className="nl-btn nl-btn--danger-outline nl-btn--icon"
                        aria-label={`Eliminar ${item.name || `alimento ${idx + 1}`}`}
                        onClick={() => removeItem(item.clientId)}
                      >
                        <i className="bi bi-trash3" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="nl-grid-form nl-grid-form--2">
                      <div className="nl-field">
                        <label htmlFor={`${idPrefix}-portion`} className="nl-hint">
                          Porción
                        </label>
                        <input
                          id={`${idPrefix}-portion`}
                          type="text"
                          maxLength={120}
                          className="nl-input nl-input--sm"
                          value={item.portion_label}
                          onChange={(e) =>
                            updateItemField(item.clientId, 'portion_label', e.target.value)
                          }
                        />
                      </div>

                      <div className="nl-field">
                        <label htmlFor={`${idPrefix}-grams`} className="nl-hint">
                          Gramos (recalcula macros)
                        </label>
                        <div className="nl-input-group">
                          <input
                            id={`${idPrefix}-grams`}
                            type="number"
                            min={0}
                            max={20000}
                            step="1"
                            className="nl-input nl-input--sm nl-tabular"
                            value={item.gramsInput}
                            onChange={(e) => scaleItemByGrams(item.clientId, e.target.value)}
                          />
                          <div className="nl-stepper">
                            <button
                              type="button"
                              aria-label={`Restar 10 gramos a ${item.name}`}
                              onClick={() => adjustGramsStep(item.clientId, item.grams, -10)}
                            >
                              -10
                            </button>
                            <button
                              type="button"
                              aria-label={`Sumar 10 gramos a ${item.name}`}
                              onClick={() => adjustGramsStep(item.clientId, item.grams, 10)}
                            >
                              +10
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="nl-grid-4">
                      <div className="nl-field">
                        <label htmlFor={`${idPrefix}-kcal`} className="nl-hint">
                          Kcal
                        </label>
                        <input
                          id={`${idPrefix}-kcal`}
                          type="number"
                          min={0}
                          max={20000}
                          className="nl-input nl-input--sm nl-tabular"
                          value={item.calories}
                          onChange={(e) => updateItemField(item.clientId, 'calories', e.target.value)}
                        />
                      </div>
                      <div className="nl-field">
                        <label htmlFor={`${idPrefix}-prot`} className="nl-hint">
                          Prot (g)
                        </label>
                        <input
                          id={`${idPrefix}-prot`}
                          type="number"
                          min={0}
                          max={2000}
                          step="0.1"
                          className="nl-input nl-input--sm nl-tabular"
                          value={item.protein_g}
                          onChange={(e) =>
                            updateItemField(item.clientId, 'protein_g', e.target.value)
                          }
                        />
                      </div>
                      <div className="nl-field">
                        <label htmlFor={`${idPrefix}-carbs`} className="nl-hint">
                          Carb (g)
                        </label>
                        <input
                          id={`${idPrefix}-carbs`}
                          type="number"
                          min={0}
                          max={2000}
                          step="0.1"
                          className="nl-input nl-input--sm nl-tabular"
                          value={item.carbs_g}
                          onChange={(e) => updateItemField(item.clientId, 'carbs_g', e.target.value)}
                        />
                      </div>
                      <div className="nl-field">
                        <label htmlFor={`${idPrefix}-fat`} className="nl-hint">
                          Grasa (g)
                        </label>
                        <input
                          id={`${idPrefix}-fat`}
                          type="number"
                          min={0}
                          max={2000}
                          step="0.1"
                          className="nl-input nl-input--sm nl-tabular"
                          value={item.fat_g}
                          onChange={(e) => updateItemField(item.clientId, 'fat_g', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="nl-row nl-row--wrap">
              <button type="button" className="nl-btn nl-btn--ghost" onClick={addEmptyItem}>
                <i className="bi bi-plus-lg" aria-hidden="true" />
                Añadir alimento
              </button>
              <button
                type="button"
                className="nl-btn nl-btn--primary nl-flex-1"
                disabled={saving || items.length === 0}
                onClick={handleSaveMeal}
              >
                {saving ? 'Guardando...' : 'Guardar en mi día'}
              </button>
            </div>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
