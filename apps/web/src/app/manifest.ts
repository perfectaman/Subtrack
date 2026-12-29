import type { MetadataRoute } from 'next';

/** Permet d'installer SubTrack sur l'écran d'accueil d'un téléphone. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SubTrack',
    short_name: 'SubTrack',
    description: "Gestionnaire personnel d'abonnements et de finances",
    lang: 'fr-CA',
    start_url: '/',
    display: 'standalone',
    background_color: '#f4f7f7',
    theme_color: '#ffffff',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
