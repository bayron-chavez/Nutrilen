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
              className="btn nl-ghost-btn"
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
              className="btn btn-danger"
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
              className="btn nl-ghost-btn text-danger"
              onClick={() => {
                setDeleteError(null);
                setConfirmOpen(true);
              }}
            >
              <i className="bi bi-trash3 me-1" aria-hidden="true" />
              Eliminar comida
            </button>
            <button type="button" className="btn nl-brand-btn" onClick={handleCloseAll}>
              Cerrar
            </button>
          </>
        )
      }
    >
      {deleteError ? (
        <div className="alert alert-danger py-2 small mb-3" role="alert">
          {deleteError}
        </div>
      ) : null}

      {confirmOpen ? (
        <p className="mb-0">
          Se eliminará <strong>{meal.title}</strong> y todo su desglose de alimentos de tu
          historial. Esta acción no se puede deshacer.
        </p>
      ) : (
        <>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <span className="nl-pill-badge">
              <i className={`bi ${meta.icon}`} aria-hidden="true" />
              {meta.label}
            </span>
            <span className="nl-accent-badge nl-tabular">
              {Math.round(meal.total_calories)} kcal
            </span>
            {meal.ai_confidence ? (
              <span className="nl-pill-badge">Confianza IA: {meal.ai_confidence}</span>
            ) : null}
          </div>

          {meal.signed_image_url ? (
            <div className="mb-3 rounded-3 overflow-hidden border">
              <Image
                src={meal.signed_image_url}
                alt={`Foto de ${meal.title}`}
                width={560}
                height={240}
                unoptimized
                className="w-100"
                style={{ maxHeight: 240, height: 'auto', objectFit: 'cover' }}
              />
            </div>
          ) : null}

          <div className="row g-2 mb-3 text-center nl-tabular">
            <div className="col-4">
              <div className="nl-surface-elevated p-2">
                <div className="nl-section-label" style={{ color: 'var(--nl-protein)' }}>
                  Proteína
                </div>
                <div className="fw-bold">{meal.total_protein_g} g</div>
              </div>
            </div>
            <div className="col-4">
              <div className="nl-surface-elevated p-2">
                <div className="nl-section-label" style={{ color: 'var(--nl-carbs)' }}>
                  Carbos
                </div>
                <div className="fw-bold">{meal.total_carbs_g} g</div>
              </div>
            </div>
            <div className="col-4">
              <div className="nl-surface-elevated p-2">
                <div className="nl-section-label" style={{ color: 'var(--nl-fat)' }}>
                  Grasas
                </div>
                <div className="fw-bold">{meal.total_fat_g} g</div>
              </div>
            </div>
          </div>

          {meal.user_notes ? (
            <p className="small mb-2">
              <strong>Tu nota:</strong> {meal.user_notes}
            </p>
          ) : null}

          {meal.ai_notes ? (
            <p className="small nl-muted mb-3">
              <strong>Análisis IA:</strong> {meal.ai_notes}
            </p>
          ) : null}

          <h3 className="nl-section-label mb-2">Alimentos detectados</h3>
          <ul className="list-group">
            {(meal.alimentos_comida ?? []).map((item, idx) => (
              <li
                key={item.id ?? `${item.name}-${idx}`}
                className="list-group-item d-flex justify-content-between align-items-start gap-2"
              >
                <div>
                  <div className="fw-semibold">{item.name}</div>
                  <div className="small nl-muted nl-tabular">
                    {item.portion_label} ({item.grams} g) · P {item.protein_g}g · C {item.carbs_g}g
                    · G {item.fat_g}g
                  </div>
                </div>
                <span className="fw-bold text-nowrap nl-tabular">{item.calories} kcal</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </NativeDialog>
  );
}
