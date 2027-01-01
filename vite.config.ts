/// <reference types="vitest/config" />
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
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
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version.replace(/\.0$/, '')

export default defineConfig(({ command, isPreview }) => ({
  // Vite 6 does not resolve chrono's nested wildcard export on Windows.
  resolve: { alias: { 'chrono-node/en': fileURLToPath(new URL('./node_modules/chrono-node/dist/esm/locales/en/index.js', import.meta.url)) } },
  // GitHub Pages serves the app from /guru/. Builds and `npm run preview`
  // use it so preview behaves exactly like the live site; dev stays at /.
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
        // Pictures that only the system reads (install, home screen, notification, shortcuts) stay out of the offline store too.
        importScripts: ['push-sw.js'],
        globIgnores: ['push-sw.js', 'pwa-512x512.png', 'maskable-icon-512x512.png', 'apple-touch-icon.png', 'badge-96x96.png', 'shortcut-*.png'],
        runtimeCaching: [{ urlPattern: /\/data\//, handler: 'CacheFirst', options: { cacheName: 'guru-city-data', cacheableResponse: { statuses: [200] } } }],
      },
      includeManifestIcons: false,
      manifest: {
        id: './',
        name: 'GURU',
        short_name: 'GURU',
        description: 'Your day, your people, your timing. Plain-English timing for meetings, goals and the people around you.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        // No orientation: a tablet that stands on a keyboard would be locked.
        theme_color: '#f6f7f8',
        background_color: '#f6f7f8',
        // An opened GURU takes a link to one of its screens instead of starting a second window.
        launch_handler: { client_mode: ['navigate-existing', 'auto'] },
        shortcuts: [
          { name: 'Add a meeting', url: './#/today?sheet=meeting', icons: [{ src: 'shortcut-meeting.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'Ask GURU', url: './#/ask', icons: [{ src: 'shortcut-ask.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'People', url: './#/people', icons: [{ src: 'shortcut-people.png', sizes: '96x96', type: 'image/png' }] },
        ],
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
