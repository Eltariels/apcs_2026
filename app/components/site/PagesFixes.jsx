import { telHref } from '~/content/fields.js'
import { CartesContact } from './Blocks.jsx'
import { EntetePage } from './Page.jsx'
import { elision, useSite } from './SiteLayout.jsx'
import { Bouton, CONTENEUR, EnteteSection, Icone, IconeTelephone, LienFleche } from './ui.jsx'

// Pages toutes prêtes « Contact » et « Faire un don », remplies avec les Réglages.
// Si l'association crée une page à la même adresse (/contact, /faire-un-don), c'est la sienne qui s'affiche.

export const PAGES_PAR_DEFAUT = {
  contact: {
    titre: 'Nous contacter',
    description: 'Une question sur un chien, l’adoption ou les familles d’accueil ? Appelez-nous ou écrivez-nous.',
  },
  'faire-un-don': {
    titre: 'Faire un don',
    description: 'Chaque don aide à soigner et accompagner nos Colleys et Shetland jusqu’à leur nouvelle famille.',
  },
  'mentions-legales': {
    titre: 'Mentions légales',
    description: 'Éditeur du site, hébergement et données personnelles.',
  },
}

const ESPACE = 'py-12 tab:py-16 ordi:py-[88px]'

function Contact() {
  const { site } = useSite()
  return (
    <>
      <EntetePage surtitre="Restons en contact" titre={PAGES_PAR_DEFAUT.contact.titre}
        intro={`Une question sur un chien, l’adoption, une famille d’accueil ? Le plus simple est de nous appeler : un bénévole de ${elision(site.siteName)} vous répondra.`} />
      <section className={`${CONTENEUR} ${ESPACE}`}>
        <h2 className="sr-only">Nos coordonnées</h2>
        <CartesContact withDon />
      </section>
      <section className="bg-pale">
        <div className={`${CONTENEUR} ${ESPACE} flex flex-col gap-8`}>
          <EnteteSection surtitre="Avant d’appeler" titre="Vous pensez à adopter ?" />
          <p className="m-0 max-w-[760px] text-[20px]">Regardez les chiens qui attendent une famille : vous pourrez nous dire lequel vous a touché.</p>
          <div className="flex flex-wrap gap-4">
            <Bouton href="/adopter">Voir les chiens à l’adoption</Bouton>
            <Bouton href="/faire-un-don" variante="contour">Nous soutenir</Bouton>
          </div>
        </div>
      </section>
    </>
  )
}

function Don() {
  const { site } = useSite()
  const carte = 'flex flex-col gap-3.5 rounded-[22px] p-[26px] tab:p-9'
  return (
    <>
      <EntetePage surtitre="Nous soutenir" titre={PAGES_PAR_DEFAUT['faire-un-don'].titre}
        intro="Chaque don aide à soigner, nourrir et accompagner nos protégés jusqu’à leur nouvelle famille. Merci !" />
      <section className={`${CONTENEUR} ${ESPACE} flex flex-col gap-9`}>
        <EnteteSection surtitre="Comment donner" titre="Trois façons de nous aider." />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-6 tab:max-ordi:[&>:last-child:nth-child(odd)]:col-span-full">
          <div className={`${carte} bg-marine text-white`}>
            <div className="flex items-center justify-between"><Icone nom="coeur" taille={32} epaisseur={1.8} /><span className="text-[18px] font-extrabold" aria-hidden="true">01</span></div>
            <h3 className="m-0 text-[28px] leading-tight font-extrabold">Par virement</h3>
            <p className="m-0 whitespace-pre-line">{site.donText || 'Appelez-nous ou écrivez-nous : nous vous transmettrons notre RIB.'}</p>
            {site.phone1 && (
              <Bouton href={telHref(site.phone1)} variante="blanc" fleche={false} icone={<IconeTelephone />} className="mt-auto self-start !min-h-[58px] !px-7 !py-4">
                Demander notre RIB
              </Bouton>
            )}
          </div>
          <div className={`${carte} bg-ciel`}>
            <div className="flex items-center justify-between text-bleu"><Icone nom="mail" taille={32} epaisseur={1.8} /><span className="text-[18px] font-extrabold text-marine" aria-hidden="true">02</span></div>
            <h3 className="m-0 text-[28px] leading-tight font-extrabold text-marine">Par chèque</h3>
            <p className="m-0">À l’ordre de l’association {site.siteName}.</p>
            {site.address
              ? <p className="m-0 whitespace-pre-line"><strong>À envoyer à :</strong><br />{site.address}</p>
              : <p className="m-0">Appelez-nous pour connaître l’adresse d’envoi.</p>}
          </div>
          <div className={`${carte} bg-ciel`}>
            <div className="flex items-center justify-between text-bleu"><Icone nom="maison" taille={32} epaisseur={1.8} /><span className="text-[18px] font-extrabold text-marine" aria-hidden="true">03</span></div>
            <h3 className="m-0 text-[28px] leading-tight font-extrabold text-marine">En donnant de son temps</h3>
            <p className="m-0">Famille d’accueil, bénévole, adhérent : chaque coup de main compte. Parlons-en !</p>
            <LienFleche href="/contact" etire className="mt-auto">Nous contacter</LienFleche>
          </div>
        </div>
        <p className="m-0 max-w-[760px] text-[18px]">Pour votre sécurité, notre RIB n’est jamais affiché sur le site : il vous est communiqué directement par un bénévole.</p>
      </section>
      <section className="bg-pale">
        <div className={`${CONTENEUR} ${ESPACE} flex flex-col gap-9`}>
          <EnteteSection surtitre="Une question ?" titre="Appelez-nous." />
          <CartesContact withDon={false} fond="pale" />
        </div>
      </section>
    </>
  )
}

/** Un paragraphe de titre + texte des mentions légales. */
function Rubrique({ titre, children }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 text-[28px] leading-tight font-extrabold text-marine">{titre}</h2>
      {children}
    </section>
  )
}

function MentionsLegales() {
  const { site } = useSite()
  const tels = [site.phone1, site.phone2].filter(Boolean)
  return (
    <>
      <EntetePage titre={PAGES_PAR_DEFAUT['mentions-legales'].titre} />
      <div className={`${CONTENEUR} ${ESPACE}`}>
        <div className="texte-riche mx-auto flex max-w-[820px] flex-col gap-10">
          <Rubrique titre="Éditeur du site">
            <p className="m-0">{site.siteFullName || site.siteName} ({site.siteName}), association loi 1901.</p>
            {site.address && <p className="m-0 whitespace-pre-line">{site.address}</p>}
            {tels.length > 0 && <p className="m-0">Téléphone : {tels.map((t, i) => <span key={t}>{i > 0 && ' ou '}<a href={telHref(t)} className="whitespace-nowrap">{t}</a></span>)}</p>}
            {site.email && <p className="m-0">Email : <a href={`mailto:${site.email}`}>{site.email}</a></p>}
            <p className="m-0">Responsable de la publication : le bureau de l’association.</p>
          </Rubrique>
          <Rubrique titre="Hébergement">
            <p className="m-0">Cloudflare, Inc. – 101 Townsend Street, San Francisco, CA 94107, États-Unis – cloudflare.com</p>
          </Rubrique>
          <Rubrique titre="Données personnelles">
            <p className="m-0">Ce site ne contient ni formulaire, ni outil de mesure d’audience, ni publicité : il ne collecte aucune donnée personnelle sur ses visiteurs et ne dépose aucun cookie de suivi.</p>
            <p className="m-0">Les vidéos YouTube ne sont chargées que si vous cliquez sur « Regarder la vidéo » ; elles passent alors par le service « youtube-nocookie.com » de Google.</p>
            <p className="m-0">Si vous nous écrivez ou nous appelez, vos coordonnées servent uniquement à vous répondre. Vous pouvez demander à tout moment qu’elles soient effacées en nous contactant.</p>
          </Rubrique>
          <Rubrique titre="Photos et textes">
            <p className="m-0">Les photos et les textes de ce site appartiennent à l’association ou à leurs auteurs. Merci de nous demander l’autorisation avant de les réutiliser.</p>
          </Rubrique>
        </div>
      </div>
    </>
  )
}

/** @param {{ slug: string }} p */
export function PageParDefaut({ slug }) {
  if (slug === 'faire-un-don') return <Don />
  if (slug === 'mentions-legales') return <MentionsLegales />
  return <Contact />
}
