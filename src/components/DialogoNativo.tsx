'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

interface NativeDialogProps {
  open: boolean;
  onClose: (returnValue?: string) => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  lightDismiss?: boolean;
}

export function NativeDialog({
  open,
  onClose,
  title,
  children,
  footer,
  lightDismiss = true,
}: NativeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const value = dialog.returnValue;
      dialog.returnValue = '';
      onClose(value);
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  // Fallback para navegadores que aún no soportan closedby="any" (ej. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !lightDismiss) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [lightDismiss]);

  return (
    <dialog
      ref={dialogRef}
      className="nl-dialog"
      aria-labelledby={titleId}
      {...({ closedby: lightDismiss ? 'any' : 'closerequest' } as Record<string, string>)}
    >
      <div className="nl-dialog-header">
        <h2 id={titleId} className="nl-dialog-title">
          {title}
        </h2>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary rounded-circle"
          aria-label="Cerrar ventana"
          onClick={() => dialogRef.current?.close()}
        >
          <i className="bi bi-x-lg" aria-hidden="true" />
        </button>
      </div>
      <div className="nl-dialog-body">{children}</div>
      {footer ? <div className="nl-dialog-footer">{footer}</div> : null}
    </dialog>
  );
}
