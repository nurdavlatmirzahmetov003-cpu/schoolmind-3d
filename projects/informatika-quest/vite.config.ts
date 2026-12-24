import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['quest-logo.svg'],
    manifest: {
      name: 'Informatika Quest — Цифрлық жетістік картасы', short_name: 'IQ Quest',
      description: 'Информатика пәніне арналған бағалау платформасы', theme_color: '#f3f9ff', background_color: '#f3f9ff',
      display: 'standalone', start_url: '.', icons: [
        { src: 'quest-logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        { src: 'quest-logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' }
      ]
    }, workbox: {
      skipWaiting: true,
      clientsClaim: true,
      navigateFallback: undefined,
      globPatterns: ['**/*.{js,mjs,css,html,svg,png,webp,jpg,json,woff2,ttf,traineddata,wasm}'],
      globIgnores: ['unity/build/**','study/tts/**'],
      maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      runtimeCaching: [{urlPattern: /\/study\/tts\//,handler:'CacheFirst',options:{cacheName:'iq-study-voice-7.1',expiration:{maxEntries:32,maxAgeSeconds:30*24*60*60},cacheableResponse:{statuses:[200]}}},{
        urlPattern: ({request}) => request.mode === 'navigate',
        handler: 'NetworkFirst',
        options: { cacheName: 'iq-pages-5.0', networkTimeoutSeconds: 4, cacheableResponse: { statuses: [200] } }
      }, {
        urlPattern: /\/unity\/build\/manifest\.json$/,
        handler: 'NetworkFirst',
        options: { cacheName: 'iq-unity-manifest-6.0', networkTimeoutSeconds: 4, cacheableResponse: { statuses: [200] } }
      }, {
        urlPattern: /\/unity\/build\/Build\//,
        handler: 'CacheFirst',
        options: { cacheName: 'iq-unity-assets-6.0', expiration: { maxEntries: 64, maxAgeSeconds: 30 * 24 * 60 * 60 }, cacheableResponse: { statuses: [200] } }
      }]
    }
  })],
  base: './',
  optimizeDeps: { entries: ['index.html'] },
  server: { host: true, watch: { ignored: ['**/android/**', '**/verification/**', '**/web-release/**', '**/delivery/**', '**/design/**', '**/unity/**'] } }
})

