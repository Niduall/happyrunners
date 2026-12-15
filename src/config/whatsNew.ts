export interface WhatsNewEntry {
  /** Identifiant stable, jamais réutilisé. */
  id: string
  /** Date affichée, déjà formatée en français. */
  date: string
  title: string
  description: string
}

/**
 * Version courante des nouveautés. La changer (date du déploiement) fait
 * réapparaître la pastille une fois par appareil. Ajouter une entrée sans
 * changer la version ne notifie personne : c'est volontaire, la version est
 * le signal de déploiement, pas la liste elle-même.
 */
export const WHATS_NEW_VERSION = '2026-12-09'

/**
 * Les changements visibles, du plus récent au plus ancien. On écrit ce que la
 * personne peut faire, pas l'implémentation : « une ligne se sélectionne »
 * plutôt que « composant ParcoursVoteRow ».
 */
export const WHATS_NEW: WhatsNewEntry[] = [
  {
    id: '2026-12-09-temps-et-allure',
    date: '9 décembre 2026',
    title: 'Ton temps, ton allure et ta vitesse',
    description:
      'Indique la durée de ta sortie — ou joins un GPX horodaté — et retrouve ton allure et ta vitesse dans l’historique, avec tes moyennes.',
  },
  {
    id: '2026-12-08-gif',
    date: '8 décembre 2026',
    title: 'Des GIF dans les messages',
    description:
      'Le bouton GIF ouvre un sélecteur : cherche ou pioche dans les tendances, et le GIF part directement dans le fil.',
  },
  {
    id: '2026-12-07-navigation',
    date: '7 décembre 2026',
    title: 'Une barre pour naviguer',
    description:
      'Accueil, Historique, Ligue et Messages sont maintenant accessibles en bas de l’écran, en un seul tap.',
  },
  {
    id: '2026-12-07-parcours',
    date: '7 décembre 2026',
    title: 'Les parcours en une ligne',
    description:
      'Les cinq parcours tiennent dans une liste compacte : la ligne entière se sélectionne, et le tracé reste consultable.',
  },
  {
    id: '2026-12-07-meteo',
    date: '7 décembre 2026',
    title: 'Une météo plus discrète',
    description:
      'La température et la pluie restent visibles ; les heures, le vent et l’humidité se déplient à la demande.',
  },
]
