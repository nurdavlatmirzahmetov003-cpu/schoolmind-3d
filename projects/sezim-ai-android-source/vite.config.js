import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import routePreload from './vite-plugins/route-preload.js'

export default defineConfig({
  plugins: [react(), tailwindcss(), routePreload()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8787' },
  },
  build: {
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        // v3, 7-кезең: lucide белгішелері бір бөлікте. Әйтпесе әр белгіше жеке ұсақ файл болып, сабақ ашылғанда
        // ~25 сұрау кезекке тұратын (баяу желіде әр сұрау 150 мс-тен)
        codeSplitting: { groups: [{ name: 'icons', test: /node_modules[\\/]lucide-react/ }] },
      },
    },
  },
})
