import { Card, PageHeader } from '~/components/ui.jsx'

// Page « Comment faire ? » pour les bénévoles.

export const meta = () => [{ title: 'Aide · APCS' }]

const FICHES = [
  {
    titre: 'Ajouter un chien à l’adoption',
    etapes: [
      'Menu « Chiens », puis le bouton « + Nouveau chien ».',
      'Donnez son nom et choisissez sa situation : « À l’adoption », « S.O.S – urgent » ou « Panier retraite ».',
      'Remplissez ce que vous savez : race, sexe, date de naissance (même approximative), santé, caractère.',
      'Dans « Photos », choisissez la photo principale, puis ajoutez d’autres photos.',
      'Racontez son histoire, puis « Publier maintenant ». Il apparaît sur la page « Adopter » du site.',
    ],
    note: 'L’âge se calcule tout seul à partir de la date de naissance : pas besoin de le mettre à jour.',
  },
  {
    titre: 'Un chien a été adopté',
    etapes: [
      'Menu « Chiens » : dans la colonne « Situation », choisissez « Adopté » directement dans la liste.',
      'C’est enregistré tout de suite : il quitte la page « Adopter » et rejoint « Nos adoptés ».',
      'La date d’adoption est notée automatiquement.',
    ],
    note: 'Même chose pour « Réservé » ou « Nous a quittés ». Rien n’est supprimé : sa fiche et ses photos restent.',
  },
  {
    titre: 'Publier une actualité',
    etapes: [
      'Menu « Actualités », puis le bouton « + Nouvelle actualité ».',
      'Donnez un titre, choisissez une catégorie et une image principale.',
      'Écrivez le texte. Utilisez « Titre » et « Sous-titre » pour découper les longs textes.',
      'Cliquez sur « Enregistrer et voir l’aperçu » pour vérifier.',
      'Cliquez sur « Publier maintenant ». C’est en ligne !',
    ],
    note: 'Si vous n’avez pas le droit de publier, le bouton s’appelle « Envoyer en relecture » : un éditeur vérifiera et publiera.',
  },
  {
    titre: 'Programmer une publication',
    etapes: [
      'Dans l’actualité, cliquez sur « Programmer la publication… ».',
      'Choisissez le jour et l’heure.',
      'Cliquez sur « Programmer ». L’actualité se mettra en ligne toute seule.',
    ],
  },
  {
    titre: 'Créer une page (Qui sommes-nous, Adopter…)',
    etapes: [
      'Menu « Pages », puis « + Nouvelle page ». Donnez-lui un titre.',
      'Construisez la page avec des blocs : « + Ajouter un bloc » propose titre, texte, photo, bouton, questions fréquentes, vidéo, coordonnées, liste des chiens…',
      'Les flèches ↑ ↓ changent l’ordre des blocs. « Dupliquer » copie un bloc, « Supprimer » le retire.',
      '« Enregistrer et voir l’aperçu » pour vérifier, puis « Publier maintenant ».',
      'Pour qu’elle apparaisse dans le menu du site : voir « Modifier les menus du site ».',
    ],
    note: 'Le bouton « En faire la page d’accueil » affiche cette page quand on arrive sur le site.',
  },
  {
    titre: 'Modifier les menus du site',
    etapes: [
      'Menu « Menus ». En haut, le menu principal (6 liens au plus) ; en dessous, le pied de page.',
      '« + Ajouter un lien », puis choisissez la page dans la liste : le texte du lien se remplit tout seul.',
      'Les flèches ↑ ↓ changent l’ordre ; « Retirer » enlève un lien (la page, elle, n’est pas supprimée).',
      '« Enregistrer les menus » : c’est en ligne tout de suite.',
    ],
  },
  {
    titre: 'Changer le téléphone, l’email ou le logo',
    etapes: [
      'Menu « Réglages ».',
      'Modifiez ce qu’il faut : nom, logo, téléphones et leur légende, email, horaires, adresse, texte « Faire un don », réseaux sociaux.',
      '« Enregistrer les réglages » : le site est mis à jour partout (en-tête, pied de page, blocs « Coordonnées »).',
    ],
    note: 'Le RIB n’est jamais affiché sur le site : il est communiqué par téléphone ou par email.',
  },
  {
    titre: 'Un ancien lien ne marche plus',
    etapes: [
      'Menu « Adresses (URL) », onglet « Adresses introuvables » : la liste des adresses demandées qui n’existent pas.',
      'Cliquez sur « Rediriger » à côté de l’adresse, choisissez la page qui la remplace, puis « Ajouter la redirection ».',
      'Les visiteurs qui utilisent l’ancien lien arrivent maintenant sur la bonne page.',
    ],
    note: 'Quand vous changez l’adresse d’une page en ligne, la redirection est créée toute seule.',
  },
  {
    titre: 'Afficher une annonce en haut du site',
    etapes: [
      'Menu « Extensions et plugins », puis « Activer » sur « Bandeau d’annonce ».',
      'Dans « Réglages de l’extension » : écrivez le message, choisissez la couleur et, si besoin, un lien et une date de fin.',
      '« Enregistrer les réglages » : le bandeau apparaît en haut de toutes les pages.',
    ],
    note: 'Il disparaît tout seul après la date de fin. Sinon, cliquez sur « Désactiver ».',
  },
  {
    titre: 'Ajouter des photos',
    etapes: [
      'Menu « Médiathèque », puis « Choisir des photos » (ou glissez-les dans le cadre).',
      'Sur téléphone, « Prendre une photo » ouvre directement l’appareil photo.',
      'Cliquez sur une photo pour lui donner un texte alternatif (une phrase qui la décrit).',
      'Cliquez sur la tête du chien dans la photo : elle restera toujours visible quand la photo est recadrée.',
    ],
    note: 'Les photos sont automatiquement réduites : pas besoin de les retoucher avant.',
  },
  {
    titre: 'Archiver une vieille actualité',
    etapes: [
      'Ouvrez l’actualité, puis « Archiver » dans le cadre « Publication ».',
      'Elle disparaît des listes du site mais reste accessible dans la page « Archives ».',
      'Pour la remettre : « Désarchiver ».',
    ],
  },
  {
    titre: 'Corriger une erreur ou revenir en arrière',
    etapes: [
      'Ouvrez le contenu : à droite, le cadre « Historique des versions » liste les enregistrements.',
      'Cliquez sur « Rétablir » à côté de la bonne version : elle revient dans le brouillon.',
      'Vérifiez, puis « Mettre à jour le site ».',
    ],
    note: 'Rien n’est jamais perdu : le texte est aussi enregistré automatiquement toutes les 30 secondes.',
  },
  {
    titre: 'J’ai supprimé quelque chose par erreur',
    etapes: [
      'Les éléments supprimés vont dans la « Corbeille » (actualités et médiathèque).',
      'Ouvrez la corbeille, cochez l’élément, puis « Restaurer ».',
    ],
    note: 'La corbeille est vidée automatiquement après 30 jours.',
  },
  {
    titre: 'J’ai oublié mon mot de passe',
    etapes: [
      'Demandez à un administrateur : dans « Comptes », il crée un lien de réinitialisation.',
      'Ouvrez ce lien et choisissez un nouveau mot de passe.',
    ],
  },
]

export default function Aide() {
  return (
    <>
      <PageHeader title="Comment faire ?" description="Les gestes du quotidien, étape par étape." />
      <div className="grid gap-6 md:grid-cols-2">
        {FICHES.map((f) => (
          <Card key={f.titre}>
            <h2 className="mb-3 text-xl font-extrabold text-marine">{f.titre}</h2>
            <ol className="flex list-decimal flex-col gap-2 pl-6">
              {f.etapes.map((e) => <li key={e}>{e}</li>)}
            </ol>
            {f.note && <p className="mt-3 rounded-lg bg-ciel px-4 py-3 text-sm font-semibold text-marine">{f.note}</p>}
          </Card>
        ))}
      </div>
    </>
  )
}
