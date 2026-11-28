'use client';

import { useEffect } from 'react';
import type { ThemePreference } from '@/types/nutrition';

const STORAGE_KEY = 'color-scheme';
export const TIMEZONE_COOKIE_NAME = 'nl_tz';

export function resolveEffectiveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function applyThemePreference(pref: ThemePreference) {
  if (typeof window === 'undefined') return;

  try {
    if (pref === 'system') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // Ignorar si localStorage está bloqueado por privacidad
  }

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = pref === 'system' ? 'light dark' : pref;
  }

  document.documentElement.dataset.bsTheme = resolveEffectiveTheme(pref);
}

export function readStoredThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignorar
  }
  return 'system';
}

export function ThemeSync() {
  useEffect(() => {
    const sync = () => {
      const stored = readStoredThemePreference();
      const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
      if (meta) {
        meta.content = stored === 'system' ? 'light dark' : stored;
      }
      document.documentElement.dataset.bsTheme = resolveEffectiveTheme(stored);
    };

    sync();

    // Sincronizar zona horaria IANA del navegador en cookie para que SSR calcule fechas locales
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && /^[A-Za-z0-9_+-]+(\/[A-Za-z0-9_+-]+)*$/.test(tz)) {
        document.cookie = `${TIMEZONE_COOKIE_NAME}=${encodeURIComponent(tz)}; path=/; max-age=31536000; SameSite=Lax`;
      }
    } catch {
      // Ignorar si el entorno no expone zona horaria
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = () => sync();
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) sync();
    };

    mediaQuery.addEventListener('change', onMediaChange);
    window.addEventListener('storage', onStorage);

    return () => {
      mediaQuery.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return null;
}
