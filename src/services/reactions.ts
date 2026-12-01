/**
 * Catalogue des réactions du chat.
 *
 * On stocke une **clé stable** (`like`, `tada`…), jamais l'emoji : changer un
 * emoji ou en ajouter un ne demande aucune migration. La base vérifie seulement
 * le format de la clé (`^[a-z][a-z0-9_]{0,23}$`) ; ce fichier décide de ce que
 * l'interface propose.
 *
 * La palette rapide garde les cinq réactions historiques : c'est le geste
 * courant, il ne doit pas coûter un écran supplémentaire. Les autres passent
 * par le sélecteur complet (`ReactionPicker`).
 */

export const REACTION_CATEGORIES = [
  { id: 'visage', label: 'Visages' },
  { id: 'coeur', label: 'Cœurs' },
  { id: 'geste', label: 'Gestes' },
  { id: 'course', label: 'Course' },
  { id: 'divers', label: 'Divers' },
] as const

export type ReactionCategory = (typeof REACTION_CATEGORIES)[number]['id']

interface ReactionEntry {
  key: string
  emoji: string
  /** Libellé lu par les lecteurs d'écran (l'emoji seul est ambigu). */
  label: string
  category: ReactionCategory
  /** Mots supplémentaires pour la recherche (sans accents). */
  keywords: string[]
}

export const REACTION_CATALOG = [
  // Visages
  { key: 'smile', emoji: '😊', label: 'Sourire', category: 'visage', keywords: ['sourire', 'content', 'joyeux'] },
  { key: 'laugh', emoji: '😂', label: 'Ça me fait rire', category: 'visage', keywords: ['rire', 'drole', 'mdr'] },
  { key: 'heart_eyes', emoji: '😍', label: 'Yeux en cœur', category: 'visage', keywords: ['amour', 'adore', 'beaute'] },
  { key: 'wink', emoji: '😉', label: 'Clin d’œil', category: 'visage', keywords: ['clin', 'oeillade', 'complicite'] },
  { key: 'thinking', emoji: '🤔', label: 'Je réfléchis', category: 'visage', keywords: ['reflechir', 'penser', 'doute'] },
  { key: 'cry', emoji: '😢', label: 'Triste', category: 'visage', keywords: ['triste', 'pleurer', 'chagrin'] },
  { key: 'sob', emoji: '😭', label: 'Je pleure', category: 'visage', keywords: ['pleurer', 'sanglots', 'triste'] },
  { key: 'angry', emoji: '😠', label: 'En colère', category: 'visage', keywords: ['colere', 'fache', 'rage'] },
  { key: 'scream', emoji: '😱', label: 'Stupéfait', category: 'visage', keywords: ['peur', 'stupeur', 'choque'] },
  { key: 'sleepy', emoji: '😴', label: 'Fatigué', category: 'visage', keywords: ['fatigue', 'dormir', 'sieste'] },
  { key: 'sick', emoji: '🤒', label: 'Malade', category: 'visage', keywords: ['malade', 'fievre', 'grippe'] },
  { key: 'cool', emoji: '😎', label: 'Cool', category: 'visage', keywords: ['cool', 'lunettes', 'detendu'] },
  { key: 'party_face', emoji: '🥳', label: 'Fête', category: 'visage', keywords: ['fete', 'anniversaire', 'celebration'] },
  { key: 'smirk', emoji: '😏', label: 'Sourire en coin', category: 'visage', keywords: ['malin', 'ironie', 'sourire'] },
  { key: 'upside_down', emoji: '🙃', label: 'Sens dessus dessous', category: 'visage', keywords: ['blague', 'inverse', 'folie'] },
  { key: 'shush', emoji: '🤫', label: 'Chut', category: 'visage', keywords: ['silence', 'secret', 'chut'] },
  { key: 'hug', emoji: '🤗', label: 'Câlin', category: 'visage', keywords: ['calin', 'gentil', 'reconfort'] },
  { key: 'mind_blown', emoji: '🤯', label: 'Cerveau qui explose', category: 'visage', keywords: ['waouh', 'choque', 'incroyable'] },
  { key: 'grinning', emoji: '😀', label: 'Grand sourire', category: 'visage', keywords: ['sourire', 'joie', 'content'] },
  { key: 'smile_sweat', emoji: '😅', label: 'Sourire gêné', category: 'visage', keywords: ['gene', 'sueur', 'oups'] },
  { key: 'rofl', emoji: '🤣', label: 'Mort de rire', category: 'visage', keywords: ['rire', 'mdr', 'drole'] },
  { key: 'angel', emoji: '😇', label: 'Ange', category: 'visage', keywords: ['ange', 'innocent', 'sage'] },
  { key: 'nerd', emoji: '🤓', label: 'Intello', category: 'visage', keywords: ['lunettes', 'intello', 'etude'] },
  { key: 'grimace', emoji: '😬', label: 'Grimace', category: 'visage', keywords: ['gene', 'dents', 'oups'] },
  { key: 'pleading', emoji: '🥺', label: 'Suppliant', category: 'visage', keywords: ['triste', 'espoir', 'sos'] },
  { key: 'rage', emoji: '😡', label: 'Furieux', category: 'visage', keywords: ['colere', 'rage', 'furieux'] },
  { key: 'swearing', emoji: '🤬', label: 'Jurons', category: 'visage', keywords: ['colere', 'jure', 'fache'] },
  { key: 'open_mouth', emoji: '😮', label: 'Surpris', category: 'visage', keywords: ['surprise', 'waouh', 'bouche'] },
  { key: 'zipper', emoji: '🤐', label: 'Bouche cousue', category: 'visage', keywords: ['secret', 'silence', 'muet'] },
  { key: 'hand_over_mouth', emoji: '🤭', label: 'Oups', category: 'visage', keywords: ['rire', 'gene', 'chut'] },
  { key: 'peeking', emoji: '🫣', label: 'Je jette un œil', category: 'visage', keywords: ['regard', 'timide', 'cache'] },
  { key: 'woozy', emoji: '🥴', label: 'Étourdi', category: 'visage', keywords: ['ivre', 'etourdi', 'fatigue'] },
  { key: 'nauseous', emoji: '🤢', label: 'Nauséeux', category: 'visage', keywords: ['malade', 'degout', 'envie'] },
  { key: 'cold', emoji: '🥶', label: 'Je gèle', category: 'visage', keywords: ['froid', 'hiver', 'gele'] },
  { key: 'hot', emoji: '🥵', label: 'J’ai chaud', category: 'visage', keywords: ['chaud', 'canicule', 'sueur'] },
  { key: 'cowboy', emoji: '🤠', label: 'Cowboy', category: 'visage', keywords: ['chapeau', 'cool', 'western'] },
  { key: 'clown', emoji: '🤡', label: 'Clown', category: 'visage', keywords: ['blague', 'clown', 'rigolo'] },
  { key: 'monocle', emoji: '🧐', label: 'Je vérifie', category: 'visage', keywords: ['verifier', 'doute', 'expert'] },
  { key: 'melting', emoji: '🫠', label: 'Je fonds', category: 'visage', keywords: ['chaud', 'fonte', 'gene'] },
  { key: 'yawn', emoji: '🥱', label: 'Je bâille', category: 'visage', keywords: ['fatigue', 'ennui', 'sommeil'] },

  // Cœurs
  { key: 'love', emoji: '❤️', label: 'J’adore', category: 'coeur', keywords: ['amour', 'coeur', 'adore'] },
  { key: 'broken_heart', emoji: '💔', label: 'Cœur brisé', category: 'coeur', keywords: ['rupture', 'triste', 'brise'] },
  { key: 'two_hearts', emoji: '💕', label: 'Deux cœurs', category: 'coeur', keywords: ['amour', 'couple', 'bisou'] },
  { key: 'sparkling_heart', emoji: '💖', label: 'Cœur étincelant', category: 'coeur', keywords: ['amour', 'brillant', 'adore'] },
  { key: 'heart_hands', emoji: '🫶', label: 'Mains en cœur', category: 'coeur', keywords: ['merci', 'amour', 'gratitude'] },
  { key: 'kiss', emoji: '😘', label: 'Bisou', category: 'coeur', keywords: ['bisou', 'embrasse', 'amour'] },
  { key: 'smiling_hearts', emoji: '🥰', label: 'Tendre', category: 'coeur', keywords: ['amour', 'tendre', 'adore'] },
  { key: 'star_struck', emoji: '🤩', label: 'Étoiles dans les yeux', category: 'coeur', keywords: ['waouh', 'admiration', 'super'] },
  { key: 'blue_heart', emoji: '💙', label: 'Cœur bleu', category: 'coeur', keywords: ['coeur', 'amitie', 'bleu'] },
  { key: 'green_heart', emoji: '💚', label: 'Cœur vert', category: 'coeur', keywords: ['coeur', 'nature', 'espoir'] },
  { key: 'yellow_heart', emoji: '💛', label: 'Cœur jaune', category: 'coeur', keywords: ['coeur', 'amitie', 'soleil'] },
  { key: 'orange_heart', emoji: '🧡', label: 'Cœur orange', category: 'coeur', keywords: ['coeur', 'amitie', 'chaleur'] },
  { key: 'purple_heart', emoji: '💜', label: 'Cœur violet', category: 'coeur', keywords: ['coeur', 'amitie', 'calme'] },
  { key: 'white_heart', emoji: '🤍', label: 'Cœur blanc', category: 'coeur', keywords: ['coeur', 'pur', 'paix'] },
  { key: 'black_heart', emoji: '🖤', label: 'Cœur noir', category: 'coeur', keywords: ['coeur', 'sombre', 'humour'] },
  { key: 'brown_heart', emoji: '🤎', label: 'Cœur marron', category: 'coeur', keywords: ['coeur', 'terre', 'simple'] },
  { key: 'heart_on_fire', emoji: '❤️‍🔥', label: 'Cœur en feu', category: 'coeur', keywords: ['amour', 'passion', 'feu'] },
  { key: 'heart_ribbon', emoji: '💝', label: 'Cœur cadeau', category: 'coeur', keywords: ['cadeau', 'amour', 'ruban'] },

  // Gestes
  { key: 'like', emoji: '👍', label: 'J’aime', category: 'geste', keywords: ['pouce', 'bien', 'ok'] },
  { key: 'dislike', emoji: '👎', label: 'Je n’aime pas', category: 'geste', keywords: ['pouce', 'bas', 'non'] },
  { key: 'clap', emoji: '👏', label: 'Applaudissements', category: 'geste', keywords: ['bravo', 'applaudir', 'felicitations'] },
  { key: 'muscle', emoji: '💪', label: 'Courage', category: 'geste', keywords: ['force', 'courage', 'muscu'] },
  { key: 'pray', emoji: '🙏', label: 'Merci', category: 'geste', keywords: ['merci', 'priere', 'demande'] },
  { key: 'wave', emoji: '👋', label: 'Bonjour', category: 'geste', keywords: ['salut', 'bonjour', 'au revoir'] },
  { key: 'ok_hand', emoji: '👌', label: 'Parfait', category: 'geste', keywords: ['parfait', 'nickel', 'ok'] },
  { key: 'point_up', emoji: '☝️', label: 'Je signale', category: 'geste', keywords: ['attention', 'signaler', 'doigt'] },
  { key: 'raise_hand', emoji: '🙋', label: 'Je lève la main', category: 'geste', keywords: ['main', 'question', 'present'] },
  { key: 'handshake', emoji: '🤝', label: 'Bien joué', category: 'geste', keywords: ['accord', 'poignee', 'merci'] },
  { key: 'crossed_fingers', emoji: '🤞', label: 'Je croise les doigts', category: 'geste', keywords: ['chance', 'espoir', 'doigts'] },
  { key: 'salute', emoji: '🫡', label: 'Salut', category: 'geste', keywords: ['salut', 'respect', 'militaire'] },
  { key: 'raised_hands', emoji: '🙌', label: 'Hourra', category: 'geste', keywords: ['bravo', 'hourra', 'victoire'] },
  { key: 'peace', emoji: '✌️', label: 'Paix', category: 'geste', keywords: ['paix', 'victoire', 'deux'] },
  { key: 'love_you', emoji: '🤟', label: 'Je t’aime bien', category: 'geste', keywords: ['signe', 'amour', 'rock'] },
  { key: 'rock', emoji: '🤘', label: 'Rock', category: 'geste', keywords: ['rock', 'concert', 'metal'] },
  { key: 'fist', emoji: '👊', label: 'Poing', category: 'geste', keywords: ['poing', 'courage', 'bagarre'] },
  { key: 'raised_fist', emoji: '✊', label: 'Poing levé', category: 'geste', keywords: ['poing', 'force', 'solidarite'] },
  { key: 'shrug', emoji: '🤷', label: 'Je ne sais pas', category: 'geste', keywords: ['sais', 'epaule', 'doute'] },
  { key: 'facepalm', emoji: '🤦', label: 'Je me tape le front', category: 'geste', keywords: ['erreur', 'oups', 'facepalm'] },
  { key: 'no_gesture', emoji: '🙅', label: 'Non', category: 'geste', keywords: ['non', 'refus', 'stop'] },
  { key: 'meditation', emoji: '🧘', label: 'Zénitude', category: 'geste', keywords: ['zen', 'calme', 'relax'] },

  // Course
  { key: 'run', emoji: '🏃', label: 'On court', category: 'course', keywords: ['courir', 'course', 'running'] },
  { key: 'sneaker', emoji: '👟', label: 'Baskets', category: 'course', keywords: ['chaussure', 'basket', 'run'] },
  { key: 'stopwatch', emoji: '⏱️', label: 'Chrono', category: 'course', keywords: ['temps', 'chrono', 'montre'] },
  { key: 'trophy', emoji: '🏆', label: 'Victoire', category: 'course', keywords: ['gagne', 'coupe', 'champion'] },
  { key: 'medal', emoji: '🥇', label: 'Médaille', category: 'course', keywords: ['or', 'podium', 'recompense'] },
  { key: 'mountain', emoji: '⛰️', label: 'Dénivelé', category: 'course', keywords: ['montagne', 'denivele', 'cote'] },
  { key: 'map', emoji: '🗺️', label: 'Parcours', category: 'course', keywords: ['carte', 'trace', 'itineraire'] },
  { key: 'bike', emoji: '🚴', label: 'Vélo', category: 'course', keywords: ['velo', 'cyclisme', 'sortie'] },
  { key: 'finish', emoji: '🏁', label: 'Arrivée', category: 'course', keywords: ['arrivee', 'ligne', 'drapeau'] },
  { key: 'sweat', emoji: '💦', label: 'Transpiration', category: 'course', keywords: ['sueur', 'effort', 'chaud'] },
  { key: 'sun', emoji: '☀️', label: 'Beau temps', category: 'course', keywords: ['soleil', 'beau', 'meteo'] },
  { key: 'rain', emoji: '🌧️', label: 'Pluie', category: 'course', keywords: ['pluie', 'averse', 'meteo'] },
  { key: 'running_shirt', emoji: '🎽', label: 'Maillot', category: 'course', keywords: ['maillot', 'dossard', 'course'] },
  { key: 'shorts', emoji: '🩳', label: 'Short', category: 'course', keywords: ['short', 'tenue', 'vetement'] },
  { key: 'cap', emoji: '🧢', label: 'Casquette', category: 'course', keywords: ['casquette', 'soleil', 'tenue'] },
  { key: 'hiking_boot', emoji: '🥾', label: 'Chaussure de trail', category: 'course', keywords: ['trail', 'randonnee', 'chaussure'] },
  { key: 'snowflake', emoji: '❄️', label: 'Neige', category: 'course', keywords: ['neige', 'froid', 'hiver'] },
  { key: 'wind', emoji: '💨', label: 'Vent', category: 'course', keywords: ['vent', 'souffle', 'rapide'] },
  { key: 'banana', emoji: '🍌', label: 'Banane', category: 'course', keywords: ['banane', 'ravitaillement', 'energie'] },
  { key: 'drink', emoji: '🥤', label: 'Boisson', category: 'course', keywords: ['boisson', 'hydratation', 'gourde'] },
  { key: 'water', emoji: '🚰', label: 'Eau', category: 'course', keywords: ['eau', 'fontaine', 'hydratation'] },
  { key: 'second_place', emoji: '🥈', label: 'Deuxième', category: 'course', keywords: ['argent', 'podium', 'second'] },
  { key: 'third_place', emoji: '🥉', label: 'Troisième', category: 'course', keywords: ['bronze', 'podium', 'troisieme'] },
  { key: 'stadium', emoji: '🏟️', label: 'Stade', category: 'course', keywords: ['stade', 'piste', 'competition'] },

  // Divers
  { key: 'fire', emoji: '🔥', label: 'Bravo', category: 'divers', keywords: ['feu', 'chaud', 'bravo'] },
  { key: 'tada', emoji: '🎉', label: 'Youpi', category: 'divers', keywords: ['fete', 'youpi', 'bravo'] },
  { key: 'rocket', emoji: '🚀', label: 'C’est parti', category: 'divers', keywords: ['fusee', 'depart', 'vite'] },
  { key: 'hundred', emoji: '💯', label: 'Cent pour cent', category: 'divers', keywords: ['parfait', 'cent', 'top'] },
  { key: 'eyes', emoji: '👀', label: 'Je regarde', category: 'divers', keywords: ['regard', 'vu', 'surveille'] },
  { key: 'coffee', emoji: '☕', label: 'Café', category: 'divers', keywords: ['cafe', 'pause', 'matin'] },
  { key: 'beer', emoji: '🍺', label: 'Bière', category: 'divers', keywords: ['biere', 'apero', 'detente'] },
  { key: 'pizza', emoji: '🍕', label: 'Pizza', category: 'divers', keywords: ['pizza', 'repas', 'manger'] },
  { key: 'cake', emoji: '🎂', label: 'Gâteau', category: 'divers', keywords: ['gateau', 'anniversaire', 'dessert'] },
  { key: 'check', emoji: '✅', label: 'C’est fait', category: 'divers', keywords: ['fait', 'valide', 'ok'] },
  { key: 'warning', emoji: '⚠️', label: 'Attention', category: 'divers', keywords: ['attention', 'danger', 'prudence'] },
  { key: 'bell', emoji: '🔔', label: 'Rappel', category: 'divers', keywords: ['rappel', 'notification', 'alerte'] },
  { key: 'star', emoji: '⭐', label: 'Étoile', category: 'divers', keywords: ['etoile', 'favori', 'top'] },
  { key: 'sparkles', emoji: '✨', label: 'Étincelles', category: 'divers', keywords: ['brillant', 'magie', 'neuf'] },
  { key: 'confetti', emoji: '🎊', label: 'Confettis', category: 'divers', keywords: ['fete', 'bravo', 'celebration'] },
  { key: 'balloon', emoji: '🎈', label: 'Ballon', category: 'divers', keywords: ['fete', 'anniversaire', 'ballon'] },
  { key: 'gift', emoji: '🎁', label: 'Cadeau', category: 'divers', keywords: ['cadeau', 'surprise', 'anniversaire'] },
  { key: 'clover', emoji: '🍀', label: 'Bonne chance', category: 'divers', keywords: ['chance', 'trefle', 'espoir'] },
  { key: 'rainbow', emoji: '🌈', label: 'Arc-en-ciel', category: 'divers', keywords: ['arc', 'couleurs', 'beau'] },
  { key: 'umbrella', emoji: '☔', label: 'Parapluie', category: 'divers', keywords: ['pluie', 'parapluie', 'meteo'] },
  { key: 'moon', emoji: '🌙', label: 'Bonne nuit', category: 'divers', keywords: ['nuit', 'lune', 'dormir'] },
  { key: 'crown', emoji: '👑', label: 'Roi', category: 'divers', keywords: ['roi', 'reine', 'champion'] },
  { key: 'zzz', emoji: '💤', label: 'Sommeil', category: 'divers', keywords: ['dormir', 'fatigue', 'nuit'] },
  { key: 'bulb', emoji: '💡', label: 'Idée', category: 'divers', keywords: ['idee', 'lumiere', 'astuce'] },
  { key: 'pin', emoji: '📍', label: 'Point de rendez-vous', category: 'divers', keywords: ['lieu', 'rdv', 'carte'] },
  { key: 'dart', emoji: '🎯', label: 'Dans le mille', category: 'divers', keywords: ['cible', 'juste', 'precis'] },
  { key: 'megaphone', emoji: '📣', label: 'Annonce', category: 'divers', keywords: ['annonce', 'info', 'crier'] },
  { key: 'see_no_evil', emoji: '🙈', label: 'Je ne regarde pas', category: 'divers', keywords: ['singe', 'cache', 'oups'] },
  { key: 'hear_no_evil', emoji: '🙉', label: 'Je n’écoute pas', category: 'divers', keywords: ['singe', 'oreilles', 'oups'] },
  { key: 'speak_no_evil', emoji: '🙊', label: 'Je ne dis rien', category: 'divers', keywords: ['singe', 'secret', 'silence'] },
  { key: 'beers', emoji: '🍻', label: 'Santé', category: 'divers', keywords: ['biere', 'sante', 'apero'] },
  { key: 'clinking', emoji: '🥂', label: 'Trinquons', category: 'divers', keywords: ['champagne', 'sante', 'fete'] },
] as const satisfies readonly ReactionEntry[]

export type ReactionKey = (typeof REACTION_CATALOG)[number]['key']

/** Les cinq réactions du geste rapide, dans l'ordre de la palette compacte. */
export const QUICK_REACTION_KEYS = ['like', 'love', 'laugh', 'run', 'fire'] as const

export type QuickReactionKey = (typeof QUICK_REACTION_KEYS)[number]

const BY_KEY = new Map<string, (typeof REACTION_CATALOG)[number]>(
  REACTION_CATALOG.map((entry) => [entry.key, entry])
)

const CATALOG_ORDER = new Map<string, number>(
  REACTION_CATALOG.map((entry, index) => [entry.key, index])
)

export function reactionByKey(key: string) {
  return BY_KEY.get(key)
}

/** Une clé que ce client sait afficher (une clé inconnue vient d'une autre version). */
export function isKnownReaction(key: string): key is ReactionKey {
  return BY_KEY.has(key)
}

export function reactionsInCategory(category: ReactionCategory) {
  return REACTION_CATALOG.filter((entry) => entry.category === category)
}

/** Sans accents ni casse : « coeur » doit trouver « Cœur brisé ». */
function normalize(value: string): string {
  return value
    // `œ` et `æ` n'ont pas de décomposition Unicode : un clavier français les
    // tape rarement, on les ramène à « oe » / « ae ».
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/**
 * Recherche par libellé, mot-clé ou clé. Une requête vide renvoie tout le
 * catalogue, dans l'ordre des catégories.
 */
export function searchReactions(query: string) {
  const needle = normalize(query)
  if (!needle) return [...REACTION_CATALOG]

  return REACTION_CATALOG.filter((entry) => {
    if (normalize(entry.label).includes(needle)) return true
    if (entry.key.includes(needle)) return true
    return entry.keywords.some((word) => normalize(word).includes(needle))
  })
}

/** Ordre du catalogue, pour un tri stable entre deux pollings. */
export function reactionOrder(key: string): number {
  return CATALOG_ORDER.get(key) ?? Number.MAX_SAFE_INTEGER
}

/** Emoji par clé, pour l'affichage des pastilles. */
export const REACTION_EMOJI: Record<ReactionKey, string> = Object.fromEntries(
  REACTION_CATALOG.map((entry) => [entry.key, entry.emoji])
) as Record<ReactionKey, string>

export const REACTION_LABELS: Record<ReactionKey, string> = Object.fromEntries(
  REACTION_CATALOG.map((entry) => [entry.key, entry.label])
) as Record<ReactionKey, string>
