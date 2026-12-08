import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['fonts/*.ttf', 'pyodide/*', 'icons/*.png'],
      workbox: {
        // La app debe funcionar 100% offline: precachear TODO, incluido el runtime de Python
        maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,ttf,woff2,png,svg,wasm,zip,json,mjs}'],
        navigateFallback: 'index.html',
      },
      manifest: {
        name: 'Códice — Aprende programación',
        short_name: 'Códice',
        description: 'Plataforma RPG de aprendizaje de programación. 100% offline.',
        theme_color: '#2A2520',
        background_color: '#2A2520',
        display: 'standalone',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  worker: {
    format: 'es',
  },
});
