// Faux module « cloudflare:workers » pour les tests (hors Cloudflare).
export const env = {
  PASSWORD_ITERATIONS: '10000',
  DB: null,
  MEDIA: null,
}
