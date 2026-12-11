// Parties « serveur » des extensions (accès à la base, tâches de nuit…).
// Jamais envoyées au navigateur. Ajouter ici la partie serveur d'une nouvelle extension.
//
// Une partie serveur peut fournir :
//   loadSite({ config })              → données pour ses composants du site (site.avantEntete…)
//   loadBlock: { [idBloc]: (bloc, { config }) => données }  → données d'un bloc de page
//   daily({ config })                 → tâche lancée chaque nuit (vers 2 h 30)

import bandeau from './bandeau/server.js'
import compteur from './compteur/server.js'

/** @type {Record<string, { loadSite?: Function, loadBlock?: Record<string, Function>, daily?: Function }>} */
export const PLUGINS_SERVER = { bandeau, compteur }
