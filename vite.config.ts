import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/visionboard/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Visionboard 2027',
        short_name: 'Visionboard',
        description: 'Ziele als Mindmap mit Fortschritt',
        lang: 'de',
        start_url: '/visionboard/',
        scope: '/visionboard/',
        display: 'standalone',
        background_color: '#f3f5f4',
        theme_color: '#33597f',
        icons: [
          { src: 'icons/logo-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/logo-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'] },
    }),
  ],
})
