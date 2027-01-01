/// <reference types="vitest/config" />
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Short commit hash of the build, shown in Me so a bug report says which
// version is running.
function buildId(): string {
  if (process.env.BUILD_ID) return process.env.BUILD_ID.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    return 'dev'
  }
}

// What people read in About and in a report: 2.0 for 2.0.0
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version.replace(
  /\.0$/,
  '',
)

// Only private sentence metadata uses these keys. Keep the same compact keys in every lazy chunk.
const sentenceFields = [
  'text',
  'raw',
  'folded',
  'locale',
  'opaque',
  'kind',
  'value',
  'confidence',
  'keep',
  'from',
  'to',
  'span',
  'certain',
  'weekdays',
  'weekday',
  'past',
  'range',
  'hour',
  'minute',
  'meridiem',
  'exact',
  'end',
  'absolute',
  'explicit',
  'word',
  'frame',
  'hint',
  'pieces',
  'reserved',
  'attendeeIds',
  'ambiguous',
  'unknown',
  'selected',
  'title',
  'dayValue',
  'start',
  'minutes',
  'part',
  'repeats',
  'chosen',
  'place',
  'time',
  'table',
  'terms',
  'singles',
]
const sentenceNames = Object.fromEntries(
  sentenceFields.map((name, index) => [
    `_sentence_${name}`,
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ$_cdefghijklmnopqrstuvwxyz'[index],
  ]),
)
export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages serves the app from /guru/. Builds and `npm run preview`
  // use it so preview behaves exactly like the live site; dev stays at /.
  esbuild: { mangleProps: /^_sentence_/, mangleCache: sentenceNames },
  base: command === 'build' || isPreview ? '/guru/' : '/',
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __BUILD_ID__: JSON.stringify(buildId()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  plugins: [
    react(),
    VitePWA({
      // A new version waits until the user agrees to reload: an automatic
      // reload could wipe a half-filled form. Registration happens in
      // src/pwa/updates.ts through registerSW.
      registerType: 'prompt',
      injectRegister: false,
      workbox: {
        // Everything the app needs is precached, fonts included, so it opens
        // fully offline from the second visit on.
        globPatterns: ['**/*.{html,js,css,woff2,svg,png,ico}'],
        // Routes live in the hash, so this mainly covers reloads offline.
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Phone alert handlers (public/push-sw.js) run inside this worker.
        // The file is loaded by the worker itself, so it is not precached.
        importScripts: ['push-sw.js'],
        globIgnores: ['push-sw.js'],
        runtimeCaching: [
          {
            urlPattern: /\/data\//,
            handler: 'CacheFirst',
            options: { cacheName: 'guru-city-data', cacheableResponse: { statuses: [200] } },
          },
        ],
      },
      includeManifestIcons: false,
      manifest: {
        id: './',
        name: 'GURU',
        short_name: 'GURU',
        description:
          'Your day, your people, your timing. Plain-English timing for meetings, goals and the people around you.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#f1f1ee',
        background_color: '#f1f1ee',
        categories: ['productivity', 'lifestyle'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // The build machine is shared: keep the test run small.
    maxWorkers: 2,
    minWorkers: 1,
  },
}))
