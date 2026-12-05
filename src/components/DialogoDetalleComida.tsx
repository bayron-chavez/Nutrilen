'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import type { Meal } from '@/types/nutricion';
import { getMealTypeMeta } from '@/lib/calculo-nutricion';
import { NativeDialog } from '@/components/DialogoNativo';

interface MealDetailDialogProps {
  meal: Meal | null;
  onClose: () => void;
  onDelete: (mealId: number, imagePath: string | null) => Promise<void>;
}

export function MealDetailDialog({ meal, onClose, onDelete }: MealDetailDialogProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmOpen(false);
    setDeleting(false);
    setDeleteError(null);
  }, [meal?.id]);

  const handleCloseAll = () => {
    if (deleting) return;
    setConfirmOpen(false);
    setDeleteError(null);
    onClose();
  };

  const handleConfirmDelete = async () => {
    if (!meal || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(meal.id, meal.image_path);
      setConfirmOpen(false);
      onClose();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'No se pudo eliminar la comida. Intenta nuevamente.'
      );
    } finally {
      setDeleting(false);
    }
  };

  if (!meal) return null;
  const meta = getMealTypeMeta(meal.meal_type);

  return (
    <NativeDialog
      open={Boolean(meal)}
      onClose={handleCloseAll}
      title={confirmOpen ? '¿Eliminar esta comida?' : meal.title}
      lightDismiss={!confirmOpen && !deleting}
      footer={
        confirmOpen ? (
          <>
            <button
              type="button"
              className="nl-btn nl-btn--ghost"
              disabled={deleting}
              onClick={() => {
                setConfirmOpen(false);
                setDeleteError(null);
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="nl-btn nl-btn--danger"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? 'Eliminando...' : 'Sí, eliminar'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="nl-btn nl-btn--danger-outline"
              onClick={() => {
                setDeleteError(null);
                setConfirmOpen(true);
              }}
            >
              <i className="bi bi-trash3" aria-hidden="true" />
              Eliminar
            </button>
            <button type="button" className="nl-btn nl-btn--primary" onClick={handleCloseAll}>
              Cerrar
            </button>
          </>
        )
      }
    >
      {deleteError ? (
        <div className="nl-alert nl-alert--danger" style={{ marginBlockEnd: '1rem' }} role="alert">
          <span>{deleteError}</span>
        </div>
      ) : null}

      {confirmOpen ? (
        <p>
          Se eliminará <strong>{meal.title}</strong> y todo su desglose de alimentos de tu
          historial. Esta acción no se puede deshacer.
        </p>
      ) : (
        <div className="nl-stack nl-stack--sm">
          <div className="nl-row nl-row--between nl-row--wrap nl-text-sm">
            <span className="nl-muted">
              <i className={`bi ${meta.icon}`} aria-hidden="true" /> {meta.label}
              {meal.ai_confidence ? ` · Confianza IA: ${meal.ai_confidence}` : ''}
            </span>
            <span className="nl-brand-text nl-fw-bold nl-tabular">
              {Math.round(meal.total_calories)} kcal
            </span>
          </div>

          {meal.signed_image_url ? (
            <div style={{ borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--nl-border)' }}>
              <Image
                src={meal.signed_image_url}
                alt={`Foto de ${meal.title}`}
                width={560}
                height={240}
                unoptimized
                style={{ inlineSize: '100%', maxBlockSize: 240, objectFit: 'cover' }}
              />
            </div>
          ) : null}

          <div className="nl-grid-3 nl-text-center nl-tabular">
            <div className="nl-tint-block">
              <div className="nl-text-sm nl-fw-semibold" style={{ color: 'var(--nl-protein)' }}>
                Proteína
              </div>
              <div className="nl-fw-bold">{meal.total_protein_g} g</div>
            </div>
            <div className="nl-tint-block">
              <div className="nl-text-sm nl-fw-semibold" style={{ color: 'var(--nl-carbs)' }}>
                Carbos
              </div>
              <div className="nl-fw-bold">{meal.total_carbs_g} g</div>
            </div>
            <div className="nl-tint-block">
              <div className="nl-text-sm nl-fw-semibold" style={{ color: 'var(--nl-fat)' }}>
                Grasas
              </div>
              <div className="nl-fw-bold">{meal.total_fat_g} g</div>
            </div>
          </div>

          {meal.user_notes ? (
            <p className="nl-text-sm">
              <strong>Tu nota:</strong> {meal.user_notes}
            </p>
          ) : null}

          {meal.ai_notes ? (
            <p className="nl-text-sm nl-muted">
              <strong>Análisis IA:</strong> {meal.ai_notes}
            </p>
          ) : null}

          <div>
            <h3 style={{ marginBlockEnd: '0.6rem' }}>Alimentos detectados</h3>
            <ul className="nl-list">
              {(meal.alimentos_comida ?? []).map((item, idx) => (
                <li key={item.id ?? `${item.name}-${idx}`} className="nl-list-item">
                  <div className="nl-min-w-0">
                    <div className="nl-fw-semibold">{item.name}</div>
                    <div className="nl-text-sm nl-muted nl-tabular">
                      {item.portion_label} ({item.grams} g) · P {item.protein_g}g · C{' '}
                      {item.carbs_g}g · G {item.fat_g}g
                    </div>
                  </div>
                  <span className="nl-fw-bold nl-nowrap nl-tabular">{item.calories} kcal</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </NativeDialog>
  );
}
