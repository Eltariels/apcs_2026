import { fileURLToPath } from 'node:url'
import { reactRouter } from '@react-router/dev/vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Données locales (base D1 + photos R2 simulées) : .wrangler/state par défaut.
// APCS_STATE_DIR permet de lancer le site sur une base séparée (tests automatiques),
// sans toucher aux données de développement :
//   $env:APCS_STATE_DIR = '.wrangler/test-state'; npx react-router dev
const stateDir = process.env.APCS_STATE_DIR

export default defineConfig({
  // Identifiant de cette version du site : il fait partie de la clé du cache des pages,
  // pour qu'une mise en ligne ne serve jamais d'anciennes pages avec le nouveau code.
  define: { __APCS_BUILD__: JSON.stringify(Date.now().toString(36)) },
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' }, persistState: stateDir ? { path: stateDir } : true }),
    tailwindcss(),
    reactRouter(),
  ],
  resolve: {
    alias: { '~': fileURLToPath(new URL('./app', import.meta.url)) },
  },
})
