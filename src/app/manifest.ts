import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'NutriLens — Calorías, Macros y Progreso',
    short_name: 'NutriLens',
    description:
      'Mide tus calorías, macronutrientes, hidratación y peso corporal con registro visual de platos.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0f100e',
    theme_color: '#0f100e',
    lang: 'es',
    categories: ['health', 'fitness', 'lifestyle'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
