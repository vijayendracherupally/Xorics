import type { MetadataRoute } from 'next';

/**
 * What a phone uses when somebody adds Xorics to their home screen.
 *
 * Most of this audience is on a phone, and without this the home-screen
 * shortcut was a blank letter tile. The icon is the mark on ink, full bleed:
 * the drawing sits inside the middle 80%, so a phone that crops it to a circle
 * (a "maskable" icon) still shows all of it.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Xorics',
    short_name: 'Xorics',
    description: 'Say out loud where you are stuck on a coding problem, and get matched live.',
    start_url: '/home',
    display: 'standalone',
    background_color: '#0b0b0c',
    theme_color: '#0b0b0c',
    icons: [
      { src: '/pwa-icon', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  };
}
