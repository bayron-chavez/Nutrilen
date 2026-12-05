'use client';

import { useEffect } from 'react';

interface ToastAvisoProps {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
}

export function ToastAviso({ message, onDismiss, durationMs = 3200 }: ToastAvisoProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [message, onDismiss, durationMs]);

  if (!message) return null;

  return (
    <div className="nl-toast" role="status" aria-live="polite">
      <i className="bi bi-check-circle-fill" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
