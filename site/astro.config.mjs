// @ts-check
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import { AstroPWAIntegration as AstroPWA } from '@vite-pwa/astro'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  site: 'https://tts.oriz.in',
  output: 'static',
  integrations: [
    react(),
    sitemap(),
    AstroPWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'icons/icon-192.png', 'icons/icon-256.png', 'icons/icon-384.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/icon.svg', 'icons/maskable.svg', 'screenshots/desktop.png', 'screenshots/mobile.png'],
      manifest: {
        name: 'oriz Speech',
        short_name: 'Speech',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        lang: 'en',
        dir: 'ltr',
        description: 'Free text-to-speech using browser voices. Optional AI rewriting sends text to external providers.',
        categories: ['tools'],
        background_color: '#f7f9fc',
        theme_color: '#f7f9fc',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-256.png', sizes: '256x256', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-384.png', sizes: '384x384', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
        screenshots: [
          { src: '/screenshots/desktop.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: 'oriz Speech desktop console' },
          { src: '/screenshots/mobile.png', sizes: '412x915', type: 'image/png', form_factor: 'narrow', label: 'oriz Speech on mobile' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        navigateFallback: '/',
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /(?:pollinations\.ai|g4f|api\.)/.test(url.hostname) || /pollinations|g4f/.test(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'oz-ai-calls',
              networkTimeoutSeconds: 10,
              expiration: { maxEntries: 32, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    css: { postcss: {} },
    resolve: { dedupe: ['react', 'react-dom'] },
    server: {
      fs: {
        allow: [
          fileURLToPath(new URL('.', import.meta.url)),
          fileURLToPath(new URL('.', import.meta.resolve('@chirag127/oriz-shell/package.json'))),
          fileURLToPath(new URL('.', import.meta.resolve('@chirag127/oriz-design/package.json'))),
        ],
      },
    },
    // Linked shell controls must use the site's React during SSR as well as hydration.
    ssr: {
      noExternal: ['@chirag127/oriz-shell', 'lucide-react', 'radix-ui', /^@radix-ui\//, 'cmdk', '@base-ui/react'],
    },
  },
})
