import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Tests unitaires (logique pure : cycle de vie, sécurité, dates…).
// Lancer : npm test   ·   Tout vérifier (tests + build) : npm run check
export default defineConfig({
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./app', import.meta.url)),
      // Le module Cloudflare n'existe pas hors de Cloudflare : on le simule.
      'cloudflare:workers': fileURLToPath(new URL('./tests/stubs/cloudflare-workers.js', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
})
