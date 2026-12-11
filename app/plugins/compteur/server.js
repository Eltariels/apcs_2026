// Partie serveur de l'extension « Nos chiffres » : calcule les chiffres du bloc.
import { countDogsBySituation } from '../../lib/public.server.js'

const entier = (v) => { const n = Number.parseInt(String(v ?? '').replace(/\s/g, ''), 10); return Number.isFinite(n) && n >= 0 ? n : 0 }

export default {
  loadBlock: {
    /** @param {any} bloc @param {{ config: any }} ctx */
    async 'compteur-chiffres'(bloc, { config }) {
      const parSituation = await countDogsBySituation()
      const chiffres = []
      if (bloc.adoptes) chiffres.push({ label: 'chiens adoptés', valeur: (parSituation.adopte ?? 0) + entier(config?.adoptionsAvant) })
      if (bloc.attente) {
        const n = ['adoption', 'sos', 'retraite', 'reserve'].reduce((s, k) => s + (parSituation[k] ?? 0), 0)
        chiffres.push({ label: n > 1 ? 'chiens attendent une famille' : 'chien attend une famille', valeur: n })
      }
      const annee = entier(config?.foundedYear)
      if (bloc.annees && annee > 1900) chiffres.push({ label: 'années à leurs côtés', valeur: new Date().getFullYear() - annee })
      return { chiffres }
    },
  },
}
