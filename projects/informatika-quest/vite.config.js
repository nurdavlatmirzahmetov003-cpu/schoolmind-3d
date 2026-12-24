import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
    plugins: [react(), VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['quest-logo.svg'],
            manifest: {
                name: 'Informatika Quest — Цифрлық жетістік картасы', short_name: 'IQ Quest',
                description: 'Информатика пәніне арналған бағалау платформасы', theme_color: '#081126', background_color: '#081126',
                display: 'standalone', start_url: '.', icons: [
                    { src: 'quest-logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
                    { src: 'quest-logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' }
                ]
            }, workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] }
        })],
    base: './', server: { host: true }
});
