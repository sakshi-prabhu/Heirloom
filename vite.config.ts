import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// PWA: installable on parents' phones, opens offline (the whole app shell + fonts are cached).
// autoUpdate: a new version replaces the old one quietly on the next visit, with no "update?" prompt to confuse anyone.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Heirloom',
        short_name: 'Heirloom',
        description: "Your family's recipes, in the voices that taught them.",
        lang: 'en-IN',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any', // cooking mode is often a tablet propped up sideways
        theme_color: '#EAF7F2',
        background_color: '#F7FCFA',
        categories: ['food', 'lifestyle'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Long-press the app icon on Android
        shortcuts: [
          { name: 'Add a recipe', url: '/capture', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Talk', url: '/talk', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // Old browsers get .woff; every phone we target reads .woff2, so cache only those
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html', // deep links like /recipe/halwa open offline too
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false }, // service worker only in builds; use `npm run build && npm run preview` to test
    }),
  ],
})
