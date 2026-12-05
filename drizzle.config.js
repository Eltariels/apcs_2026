import { defineConfig } from 'drizzle-kit'

// Génère les migrations SQL (dossier drizzle/) à partir de db/schema.js.
// Elles sont ensuite appliquées par wrangler : npm run db:migrate:local
export default defineConfig({
  dialect: 'sqlite',
  schema: './db/schema.js',
  out: './drizzle',
})
