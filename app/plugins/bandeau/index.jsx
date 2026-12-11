// Extension « Bandeau d'annonce » : un message en haut de toutes les pages du site
// (portes ouvertes, appel aux familles d'accueil, fermeture pour les vacances…).
// C'est l'exemple de référence pour écrire une extension : réglages + affichage sur le site.

import { todayParis } from '../../content/dogs.js'

const TONS = {
  info: 'bg-ciel text-marine',
  urgent: 'bg-danger text-white',
  joyeux: 'bg-succes text-white',
  important: 'bg-[#F5B83D] text-marine',
}

/** Le bandeau est-il à afficher aujourd'hui ? */
export function bandeauVisible(config, aujourdhui = todayParis()) {
  return !!config?.message && (!config.until || aujourdhui <= config.until)
}

/** Composant ajouté en haut du site. Reçoit les réglages de l'extension (`config`). */
function Bandeau({ config }) {
  if (!bandeauVisible(config)) return null
  return (
    <div role="region" aria-label="Annonce" className={TONS[config.tone] ?? TONS.info}>
      <p className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-5 py-3 text-center text-lg font-semibold">
        <span>{config.message}</span>
        {config.link && (
          <a href={config.link} className="font-extrabold text-inherit underline underline-offset-4">{config.linkLabel || 'En savoir plus'}</a>
        )}
      </p>
    </div>
  )
}

/** @type {import('../registry.js').Plugin} */
export default {
  id: 'bandeau',
  nom: 'Bandeau d’annonce',
  description: 'Affiche un message en haut de toutes les pages du site : portes ouvertes, appel urgent, fermeture… Il disparaît tout seul à la date choisie.',
  version: '1.0.0',
  auteur: 'APCS',
  settings: [
    { name: 'message', type: 'textarea', label: 'Message', required: true, max: 200, placeholder: 'Ex. : Portes ouvertes le dimanche 14 juin à Lille !' },
    { name: 'tone', type: 'select', label: 'Couleur', options: [
      { value: 'info', label: 'Bleu clair (information)' }, { value: 'important', label: 'Jaune (important)' },
      { value: 'urgent', label: 'Rouge (urgent)' }, { value: 'joyeux', label: 'Vert (bonne nouvelle)' }] },
    { name: 'link', type: 'link', label: 'Lien (facultatif)', placeholder: '/qui-sommes-nous ou https://…' },
    { name: 'linkLabel', type: 'text', label: 'Texte du lien', max: 40, placeholder: 'En savoir plus' },
    { name: 'until', type: 'date', label: 'Afficher jusqu’au (inclus)', hint: 'Laissez vide pour l’afficher jusqu’à ce que vous désactiviez l’extension.' },
  ],
  site: { avantEntete: Bandeau },
}
