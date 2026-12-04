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
 *
 * ⚠️ Les clés sont immuables : renommer une clé fait disparaître les réactions
 * déjà enregistrées (`summarizeReactions` ignore une clé inconnue). On peut
 * changer un emoji ou un libellé, jamais une clé.
 */

export const REACTION_CATEGORIES = [
  { id: 'visage', label: 'Visages' },
  { id: 'coeur', label: 'Cœurs' },
  { id: 'geste', label: 'Gestes' },
  { id: 'course', label: 'Course' },
  { id: 'nourriture', label: 'Manger & boire' },
  { id: 'nature', label: 'Animaux & nature' },
  { id: 'objet', label: 'Objets & sorties' },
  { id: 'fete', label: 'Fêtes & symboles' },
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
  { key: 'relieved', emoji: '😌', label: 'Soulagé', category: 'visage', keywords: ['soulage', 'calme', 'respire'] },
  { key: 'blush', emoji: '😳', label: 'Rouge de honte', category: 'visage', keywords: ['honte', 'gene', 'timide'] },
  { key: 'tongue', emoji: '😛', label: 'Langue tirée', category: 'visage', keywords: ['langue', 'blague', 'taquin'] },
  { key: 'zany', emoji: '😜', label: 'Blagueur', category: 'visage', keywords: ['blague', 'fou', 'clin'] },
  { key: 'money_mouth', emoji: '🤑', label: 'Argent', category: 'visage', keywords: ['argent', 'dollar', 'riche'] },
  { key: 'lying', emoji: '🤥', label: 'Menteur', category: 'visage', keywords: ['mensonge', 'nez', 'pinocchio'] },
  { key: 'dizzy', emoji: '😵', label: 'Tête qui tourne', category: 'visage', keywords: ['etourdi', 'vertige', 'choc'] },
  { key: 'pensive', emoji: '😔', label: 'Pensif', category: 'visage', keywords: ['pensif', 'triste', 'regret'] },
  { key: 'disappointed', emoji: '😞', label: 'Déçu', category: 'visage', keywords: ['decu', 'triste', 'dommage'] },
  { key: 'worried', emoji: '😟', label: 'Inquiet', category: 'visage', keywords: ['inquiet', 'souci', 'stress'] },
  { key: 'astonished', emoji: '😲', label: 'Ébahi', category: 'visage', keywords: ['surprise', 'choc', 'wow'] },
  { key: 'devil', emoji: '😈', label: 'Malicieux', category: 'visage', keywords: ['diable', 'malin', 'coquin'] },
  { key: 'skull', emoji: '💀', label: 'Squelette', category: 'visage', keywords: ['mort', 'rire', 'os'] },
  { key: 'ghost', emoji: '👻', label: 'Fantôme', category: 'visage', keywords: ['fantome', 'halloween', 'peur'] },
  { key: 'alien', emoji: '👽', label: 'Extraterrestre', category: 'visage', keywords: ['alien', 'espace', 'ovni'] },
  { key: 'robot', emoji: '🤖', label: 'Robot', category: 'visage', keywords: ['robot', 'machine', 'ia'] },
  { key: 'neutral', emoji: '😐', label: 'Neutre', category: 'visage', keywords: ['neutre', 'bof', 'indifferent'] },
  { key: 'unamused', emoji: '😒', label: 'Peu convaincu', category: 'visage', keywords: ['bof', 'doute', 'agace'] },
  { key: 'roll_eyes', emoji: '🙄', label: 'Yeux au ciel', category: 'visage', keywords: ['agace', 'las', 'doute'] },
  { key: 'yum', emoji: '😋', label: 'Miam', category: 'visage', keywords: ['miam', 'delicieux', 'gourmand'] },
  { key: 'drooling', emoji: '🤤', label: 'Je bave', category: 'visage', keywords: ['bave', 'faim', 'envie'] },
  { key: 'raised_eyebrow', emoji: '🤨', label: 'Sourcil levé', category: 'visage', keywords: ['sourcil', 'doute', 'sceptique'] },
  { key: 'mask', emoji: '😷', label: 'Masque', category: 'visage', keywords: ['masque', 'malade', 'sante'] },
  { key: 'poop', emoji: '💩', label: 'Caca', category: 'visage', keywords: ['caca', 'blague', 'pipi'] },
  { key: 'eyes', emoji: '👀', label: 'Je regarde', category: 'visage', keywords: ['regard', 'vu', 'surveille'] },
  { key: 'see_no_evil', emoji: '🙈', label: 'Je ne regarde pas', category: 'visage', keywords: ['singe', 'cache', 'oups'] },
  { key: 'hear_no_evil', emoji: '🙉', label: 'Je n’écoute pas', category: 'visage', keywords: ['singe', 'oreilles', 'oups'] },
  { key: 'speak_no_evil', emoji: '🙊', label: 'Je ne dis rien', category: 'visage', keywords: ['singe', 'secret', 'silence'] },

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
  { key: 'heart_growing', emoji: '💗', label: 'Cœur qui grandit', category: 'coeur', keywords: ['coeur', 'amour', 'grandit'] },
  { key: 'revolving_hearts', emoji: '💞', label: 'Cœurs qui tournent', category: 'coeur', keywords: ['coeur', 'amour', 'cycle'] },
  { key: 'heartbeat', emoji: '💓', label: 'Cœur qui bat', category: 'coeur', keywords: ['coeur', 'battement', 'amour'] },
  { key: 'cupid', emoji: '💘', label: 'Cœur transpercé', category: 'coeur', keywords: ['coeur', 'fleche', 'amour'] },
  { key: 'love_letter', emoji: '💌', label: 'Lettre d’amour', category: 'coeur', keywords: ['lettre', 'amour', 'message'] },
  { key: 'kiss_mark', emoji: '💋', label: 'Empreinte de bisou', category: 'coeur', keywords: ['bisou', 'levres', 'amour'] },
  { key: 'heart_exclamation', emoji: '❣️', label: 'Cœur exclamation', category: 'coeur', keywords: ['coeur', 'amour', 'ponctuation'] },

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
  { key: 'writing', emoji: '✍️', label: 'J’écris', category: 'geste', keywords: ['ecrire', 'stylo', 'texte'] },
  { key: 'nail_care', emoji: '💅', label: 'Manucure', category: 'geste', keywords: ['ongles', 'beaute', 'soin'] },
  { key: 'selfie', emoji: '🤳', label: 'Selfie', category: 'geste', keywords: ['photo', 'telephone', 'portrait'] },
  { key: 'call_me', emoji: '🤙', label: 'Appelle-moi', category: 'geste', keywords: ['telephone', 'appel', 'contact'] },
  { key: 'point_down', emoji: '👇', label: 'Ci-dessous', category: 'geste', keywords: ['bas', 'fleche', 'dessous'] },
  { key: 'point_left', emoji: '👈', label: 'À gauche', category: 'geste', keywords: ['gauche', 'fleche', 'direction'] },
  { key: 'point_right', emoji: '👉', label: 'À droite', category: 'geste', keywords: ['droite', 'fleche', 'direction'] },
  { key: 'palm_up', emoji: '🤲', label: 'Je tends la main', category: 'geste', keywords: ['main', 'donne', 'aide'] },
  { key: 'open_hands', emoji: '👐', label: 'Mains ouvertes', category: 'geste', keywords: ['mains', 'accueil', 'ouvert'] },
  { key: 'raised_back_hand', emoji: '🤚', label: 'Main levée', category: 'geste', keywords: ['main', 'stop', 'present'] },
  { key: 'hand_splayed', emoji: '🖐️', label: 'Paume', category: 'geste', keywords: ['main', 'paume', 'cinq'] },
  { key: 'pinching', emoji: '🤏', label: 'Un petit peu', category: 'geste', keywords: ['peu', 'petit', 'pince'] },
  { key: 'italian_hand', emoji: '🤌', label: 'Bof', category: 'geste', keywords: ['bof', 'italien', 'quoi'] },
  { key: 'bow', emoji: '🙇', label: 'Je m’incline', category: 'geste', keywords: ['incline', 'respect', 'merci'] },
  { key: 'tipping_hand', emoji: '💁', label: 'Voilà', category: 'geste', keywords: ['voila', 'service', 'info'] },
  { key: 'standing', emoji: '🧍', label: 'Debout', category: 'geste', keywords: ['debout', 'attente', 'present'] },
  { key: 'kneel', emoji: '🧎', label: 'À genoux', category: 'geste', keywords: ['genoux', 'priere', 'sol'] },
  { key: 'dancer', emoji: '💃', label: 'Danse', category: 'geste', keywords: ['danse', 'fete', 'musique'] },
  { key: 'man_dancing', emoji: '🕺', label: 'Danse disco', category: 'geste', keywords: ['danse', 'disco', 'fete'] },
  { key: 'vulcan', emoji: '🖖', label: 'Salut vulcain', category: 'geste', keywords: ['vulcain', 'star', 'trek'] },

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
  { key: 'dart', emoji: '🎯', label: 'Dans le mille', category: 'course', keywords: ['cible', 'juste', 'precis'] },
  { key: 'trail', emoji: '🏞️', label: 'Trail', category: 'course', keywords: ['trail', 'nature', 'parc'] },
  { key: 'summit', emoji: '🏔️', label: 'Sommet', category: 'course', keywords: ['sommet', 'montagne', 'neige'] },
  { key: 'gym', emoji: '🏋️', label: 'Muscu', category: 'course', keywords: ['muscu', 'salle', 'force'] },
  { key: 'swim', emoji: '🏊', label: 'Natation', category: 'course', keywords: ['natation', 'piscine', 'nage'] },
  { key: 'stretching', emoji: '🤸', label: 'Étirements', category: 'course', keywords: ['etirement', 'souplesse', 'echauffement'] },
  { key: 'timer', emoji: '⏲️', label: 'Minuteur', category: 'course', keywords: ['minuteur', 'temps', 'chrono'] },
  { key: 'hourglass', emoji: '⏳', label: 'Temps', category: 'course', keywords: ['temps', 'sablier', 'attente'] },
  { key: 'route', emoji: '🛣️', label: 'Route', category: 'course', keywords: ['route', 'bitume', 'parcours'] },
  { key: 'compass', emoji: '🧭', label: 'Boussole', category: 'course', keywords: ['boussole', 'orientation', 'carte'] },
  { key: 'sunrise', emoji: '🌅', label: 'Lever de soleil', category: 'course', keywords: ['lever', 'soleil', 'matin'] },
  { key: 'sunset', emoji: '🌇', label: 'Coucher de soleil', category: 'course', keywords: ['coucher', 'soleil', 'soir'] },
  { key: 'cloud', emoji: '☁️', label: 'Nuage', category: 'course', keywords: ['nuage', 'ciel', 'meteo'] },
  { key: 'storm', emoji: '⛈️', label: 'Orage', category: 'course', keywords: ['orage', 'pluie', 'tonnerre'] },
  { key: 'fog', emoji: '🌫️', label: 'Brouillard', category: 'course', keywords: ['brouillard', 'brume', 'meteo'] },
  { key: 'thermometer', emoji: '🌡️', label: 'Température', category: 'course', keywords: ['temperature', 'chaud', 'froid'] },
  { key: 'droplet', emoji: '💧', label: 'Goutte d’eau', category: 'course', keywords: ['eau', 'goutte', 'pluie'] },
  { key: 'ocean_wave', emoji: '🌊', label: 'Vague', category: 'course', keywords: ['vague', 'mer', 'ocean'] },
  { key: 'beach', emoji: '🏖️', label: 'Plage', category: 'course', keywords: ['plage', 'mer', 'sable'] },
  { key: 'camping', emoji: '🏕️', label: 'Bivouac', category: 'course', keywords: ['camping', 'tente', 'nature'] },
  { key: 'backpack', emoji: '🎒', label: 'Sac à dos', category: 'course', keywords: ['sac', 'dos', 'randonnee'] },
  { key: 'watch', emoji: '⌚', label: 'Montre', category: 'course', keywords: ['montre', 'heure', 'poignet'] },
  { key: 'lungs', emoji: '🫁', label: 'Souffle', category: 'course', keywords: ['souffle', 'respiration', 'poumon'] },
  { key: 'bone', emoji: '🦴', label: 'Os', category: 'course', keywords: ['os', 'blessure', 'squelette'] },
  { key: 'bandage', emoji: '🩹', label: 'Bobologie', category: 'course', keywords: ['blessure', 'pansement', 'soin'] },
  { key: 'pill', emoji: '💊', label: 'Pharmacie', category: 'course', keywords: ['medicament', 'pharmacie', 'soin'] },
  { key: 'massage', emoji: '💆', label: 'Récupération', category: 'course', keywords: ['recuperation', 'massage', 'detente'] },
  { key: 'bath', emoji: '🛁', label: 'Bain', category: 'course', keywords: ['bain', 'froid', 'recuperation'] },
  { key: 'bed', emoji: '🛏️', label: 'Repos', category: 'course', keywords: ['repos', 'lit', 'sommeil'] },
  { key: 'alarm', emoji: '⏰', label: 'Réveil', category: 'course', keywords: ['reveil', 'matin', 'heure'] },
  { key: 'energy', emoji: '⚡', label: 'Énergie', category: 'course', keywords: ['energie', 'eclair', 'boost'] },

  // Manger & boire
  { key: 'coffee', emoji: '☕', label: 'Café', category: 'nourriture', keywords: ['cafe', 'pause', 'matin'] },
  { key: 'beer', emoji: '🍺', label: 'Bière', category: 'nourriture', keywords: ['biere', 'apero', 'detente'] },
  { key: 'pizza', emoji: '🍕', label: 'Pizza', category: 'nourriture', keywords: ['pizza', 'repas', 'manger'] },
  { key: 'cake', emoji: '🎂', label: 'Gâteau', category: 'nourriture', keywords: ['gateau', 'anniversaire', 'dessert'] },
  { key: 'beers', emoji: '🍻', label: 'Santé', category: 'nourriture', keywords: ['biere', 'sante', 'apero'] },
  { key: 'clinking', emoji: '🥂', label: 'Trinquons', category: 'nourriture', keywords: ['champagne', 'sante', 'fete'] },
  { key: 'apple', emoji: '🍎', label: 'Pomme', category: 'nourriture', keywords: ['pomme', 'fruit', 'sain'] },
  { key: 'grapes', emoji: '🍇', label: 'Raisin', category: 'nourriture', keywords: ['raisin', 'fruit', 'vin'] },
  { key: 'strawberry', emoji: '🍓', label: 'Fraise', category: 'nourriture', keywords: ['fraise', 'fruit', 'sucré'] },
  { key: 'watermelon', emoji: '🍉', label: 'Pastèque', category: 'nourriture', keywords: ['pasteque', 'fruit', 'ete'] },
  { key: 'lemon', emoji: '🍋', label: 'Citron', category: 'nourriture', keywords: ['citron', 'acide', 'fruit'] },
  { key: 'avocado', emoji: '🥑', label: 'Avocat', category: 'nourriture', keywords: ['avocat', 'fruit', 'sain'] },
  { key: 'carrot', emoji: '🥕', label: 'Carotte', category: 'nourriture', keywords: ['carotte', 'legume', 'sain'] },
  { key: 'salad', emoji: '🥗', label: 'Salade', category: 'nourriture', keywords: ['salade', 'legume', 'sain'] },
  { key: 'bread', emoji: '🍞', label: 'Pain', category: 'nourriture', keywords: ['pain', 'boulangerie', 'repas'] },
  { key: 'croissant', emoji: '🥐', label: 'Croissant', category: 'nourriture', keywords: ['croissant', 'petit dejeuner', 'viennoiserie'] },
  { key: 'cheese', emoji: '🧀', label: 'Fromage', category: 'nourriture', keywords: ['fromage', 'laitier', 'apero'] },
  { key: 'egg', emoji: '🍳', label: 'Œuf', category: 'nourriture', keywords: ['oeuf', 'petit dejeuner', 'cuisine'] },
  { key: 'pasta', emoji: '🍝', label: 'Pâtes', category: 'nourriture', keywords: ['pates', 'italien', 'repas'] },
  { key: 'rice', emoji: '🍚', label: 'Riz', category: 'nourriture', keywords: ['riz', 'repas', 'asie'] },
  { key: 'soup', emoji: '🍲', label: 'Soupe', category: 'nourriture', keywords: ['soupe', 'chaud', 'hiver'] },
  { key: 'taco', emoji: '🌮', label: 'Taco', category: 'nourriture', keywords: ['taco', 'mexicain', 'repas'] },
  { key: 'sushi', emoji: '🍣', label: 'Sushi', category: 'nourriture', keywords: ['sushi', 'japonais', 'repas'] },
  { key: 'burger', emoji: '🍔', label: 'Burger', category: 'nourriture', keywords: ['burger', 'fast food', 'repas'] },
  { key: 'fries', emoji: '🍟', label: 'Frites', category: 'nourriture', keywords: ['frites', 'fast food', 'repas'] },
  { key: 'chocolate', emoji: '🍫', label: 'Chocolat', category: 'nourriture', keywords: ['chocolat', 'dessert', 'sucre'] },
  { key: 'cookie', emoji: '🍪', label: 'Cookie', category: 'nourriture', keywords: ['cookie', 'dessert', 'sucre'] },
  { key: 'ice_cream', emoji: '🍦', label: 'Glace', category: 'nourriture', keywords: ['glace', 'dessert', 'ete'] },
  { key: 'honey', emoji: '🍯', label: 'Miel', category: 'nourriture', keywords: ['miel', 'sucre', 'petit dejeuner'] },
  { key: 'popcorn', emoji: '🍿', label: 'Pop-corn', category: 'nourriture', keywords: ['popcorn', 'cinema', 'snack'] },
  { key: 'tea', emoji: '🍵', label: 'Thé', category: 'nourriture', keywords: ['the', 'boisson', 'pause'] },
  { key: 'juice', emoji: '🧃', label: 'Jus', category: 'nourriture', keywords: ['jus', 'boisson', 'fruit'] },
  { key: 'milk', emoji: '🥛', label: 'Lait', category: 'nourriture', keywords: ['lait', 'boisson', 'petit dejeuner'] },
  { key: 'wine', emoji: '🍷', label: 'Vin', category: 'nourriture', keywords: ['vin', 'apero', 'repas'] },
  { key: 'cocktail', emoji: '🍸', label: 'Cocktail', category: 'nourriture', keywords: ['cocktail', 'apero', 'soiree'] },
  { key: 'salt', emoji: '🧂', label: 'Sel', category: 'nourriture', keywords: ['sel', 'cuisine', 'assaisonner'] },
  { key: 'pepper', emoji: '🌶️', label: 'Piment', category: 'nourriture', keywords: ['piment', 'epice', 'fort'] },
  { key: 'corn', emoji: '🌽', label: 'Maïs', category: 'nourriture', keywords: ['mais', 'legume', 'agriculture'] },
  { key: 'peanuts', emoji: '🥜', label: 'Cacahuètes', category: 'nourriture', keywords: ['cacahuetes', 'apero', 'snack'] },
  { key: 'pancakes', emoji: '🥞', label: 'Pancakes', category: 'nourriture', keywords: ['pancakes', 'petit dejeuner', 'sucre'] },
  { key: 'baguette', emoji: '🥖', label: 'Baguette', category: 'nourriture', keywords: ['baguette', 'pain', 'france'] },
  { key: 'pretzel', emoji: '🥨', label: 'Bretzel', category: 'nourriture', keywords: ['bretzel', 'apero', 'snack'] },
  { key: 'dumpling', emoji: '🥟', label: 'Raviolis', category: 'nourriture', keywords: ['raviolis', 'asie', 'repas'] },
  { key: 'takeout', emoji: '🥡', label: 'À emporter', category: 'nourriture', keywords: ['emporter', 'livraison', 'repas'] },
  { key: 'restaurant', emoji: '🍽️', label: 'Restaurant', category: 'nourriture', keywords: ['restaurant', 'repas', 'sortie'] },
  { key: 'picnic', emoji: '🧺', label: 'Pique-nique', category: 'nourriture', keywords: ['pique nique', 'panier', 'sortie'] },
  { key: 'mushroom', emoji: '🍄', label: 'Champignon', category: 'nourriture', keywords: ['champignon', 'foret', 'cuisine'] },
  { key: 'olive', emoji: '🫒', label: 'Olive', category: 'nourriture', keywords: ['olive', 'apero', 'mediterranee'] },
  { key: 'coconut', emoji: '🥥', label: 'Noix de coco', category: 'nourriture', keywords: ['coco', 'fruit', 'exotique'] },
  { key: 'kiwi', emoji: '🥝', label: 'Kiwi', category: 'nourriture', keywords: ['kiwi', 'fruit', 'vitamine'] },
  { key: 'peach', emoji: '🍑', label: 'Pêche', category: 'nourriture', keywords: ['peche', 'fruit', 'ete'] },
  { key: 'cherry', emoji: '🍒', label: 'Cerises', category: 'nourriture', keywords: ['cerises', 'fruit', 'ete'] },
  { key: 'pineapple', emoji: '🍍', label: 'Ananas', category: 'nourriture', keywords: ['ananas', 'fruit', 'exotique'] },

  // Animaux & nature
  { key: 'rainbow', emoji: '🌈', label: 'Arc-en-ciel', category: 'nature', keywords: ['arc', 'couleurs', 'beau'] },
  { key: 'umbrella', emoji: '☔', label: 'Parapluie', category: 'nature', keywords: ['pluie', 'parapluie', 'meteo'] },
  { key: 'moon', emoji: '🌙', label: 'Bonne nuit', category: 'nature', keywords: ['nuit', 'lune', 'dormir'] },
  { key: 'zzz', emoji: '💤', label: 'Sommeil', category: 'nature', keywords: ['dormir', 'fatigue', 'nuit'] },
  { key: 'clover', emoji: '🍀', label: 'Bonne chance', category: 'nature', keywords: ['chance', 'trefle', 'espoir'] },
  { key: 'dog', emoji: '🐶', label: 'Chien', category: 'nature', keywords: ['chien', 'animal', 'compagnie'] },
  { key: 'cat', emoji: '🐱', label: 'Chat', category: 'nature', keywords: ['chat', 'animal', 'compagnie'] },
  { key: 'mouse', emoji: '🐭', label: 'Souris', category: 'nature', keywords: ['souris', 'animal', 'petit'] },
  { key: 'hamster', emoji: '🐹', label: 'Hamster', category: 'nature', keywords: ['hamster', 'animal', 'rongeur'] },
  { key: 'rabbit', emoji: '🐰', label: 'Lapin', category: 'nature', keywords: ['lapin', 'animal', 'paques'] },
  { key: 'fox', emoji: '🦊', label: 'Renard', category: 'nature', keywords: ['renard', 'animal', 'malin'] },
  { key: 'bear', emoji: '🐻', label: 'Ours', category: 'nature', keywords: ['ours', 'animal', 'montagne'] },
  { key: 'panda', emoji: '🐼', label: 'Panda', category: 'nature', keywords: ['panda', 'animal', 'chine'] },
  { key: 'koala', emoji: '🐨', label: 'Koala', category: 'nature', keywords: ['koala', 'animal', 'australie'] },
  { key: 'lion', emoji: '🦁', label: 'Lion', category: 'nature', keywords: ['lion', 'animal', 'felin'] },
  { key: 'tiger', emoji: '🐯', label: 'Tigre', category: 'nature', keywords: ['tigre', 'animal', 'felin'] },
  { key: 'horse', emoji: '🐴', label: 'Cheval', category: 'nature', keywords: ['cheval', 'animal', 'galop'] },
  { key: 'cow', emoji: '🐮', label: 'Vache', category: 'nature', keywords: ['vache', 'animal', 'ferme'] },
  { key: 'pig', emoji: '🐷', label: 'Cochon', category: 'nature', keywords: ['cochon', 'animal', 'ferme'] },
  { key: 'chicken', emoji: '🐔', label: 'Poule', category: 'nature', keywords: ['poule', 'animal', 'ferme'] },
  { key: 'penguin', emoji: '🐧', label: 'Pingouin', category: 'nature', keywords: ['pingouin', 'animal', 'froid'] },
  { key: 'bird', emoji: '🐦', label: 'Oiseau', category: 'nature', keywords: ['oiseau', 'animal', 'ciel'] },
  { key: 'eagle', emoji: '🦅', label: 'Aigle', category: 'nature', keywords: ['aigle', 'animal', 'rapide'] },
  { key: 'owl', emoji: '🦉', label: 'Chouette', category: 'nature', keywords: ['chouette', 'animal', 'nuit'] },
  { key: 'butterfly', emoji: '🦋', label: 'Papillon', category: 'nature', keywords: ['papillon', 'insecte', 'printemps'] },
  { key: 'bee', emoji: '🐝', label: 'Abeille', category: 'nature', keywords: ['abeille', 'insecte', 'miel'] },
  { key: 'ladybug', emoji: '🐞', label: 'Coccinelle', category: 'nature', keywords: ['coccinelle', 'insecte', 'chance'] },
  { key: 'fish', emoji: '🐟', label: 'Poisson', category: 'nature', keywords: ['poisson', 'animal', 'eau'] },
  { key: 'dolphin', emoji: '🐬', label: 'Dauphin', category: 'nature', keywords: ['dauphin', 'animal', 'mer'] },
  { key: 'whale', emoji: '🐳', label: 'Baleine', category: 'nature', keywords: ['baleine', 'animal', 'mer'] },
  { key: 'octopus', emoji: '🐙', label: 'Pieuvre', category: 'nature', keywords: ['pieuvre', 'animal', 'mer'] },
  { key: 'turtle', emoji: '🐢', label: 'Tortue', category: 'nature', keywords: ['tortue', 'animal', 'lent'] },
  { key: 'snake', emoji: '🐍', label: 'Serpent', category: 'nature', keywords: ['serpent', 'animal', 'rampe'] },
  { key: 'frog', emoji: '🐸', label: 'Grenouille', category: 'nature', keywords: ['grenouille', 'animal', 'mare'] },
  { key: 'monkey', emoji: '🐵', label: 'Singe', category: 'nature', keywords: ['singe', 'animal', 'grimace'] },
  { key: 'tree', emoji: '🌳', label: 'Arbre', category: 'nature', keywords: ['arbre', 'foret', 'nature'] },
  { key: 'palm', emoji: '🌴', label: 'Palmier', category: 'nature', keywords: ['palmier', 'plage', 'vacances'] },
  { key: 'cactus', emoji: '🌵', label: 'Cactus', category: 'nature', keywords: ['cactus', 'plante', 'desert'] },
  { key: 'flower', emoji: '🌸', label: 'Fleur', category: 'nature', keywords: ['fleur', 'printemps', 'beau'] },
  { key: 'sunflower', emoji: '🌻', label: 'Tournesol', category: 'nature', keywords: ['tournesol', 'fleur', 'soleil'] },
  { key: 'rose', emoji: '🌹', label: 'Rose', category: 'nature', keywords: ['rose', 'fleur', 'amour'] },
  { key: 'tulip', emoji: '🌷', label: 'Tulipe', category: 'nature', keywords: ['tulipe', 'fleur', 'printemps'] },
  { key: 'leaf', emoji: '🍃', label: 'Feuille', category: 'nature', keywords: ['feuille', 'vent', 'nature'] },
  { key: 'maple', emoji: '🍁', label: 'Érable', category: 'nature', keywords: ['erable', 'automne', 'canada'] },
  { key: 'snowman', emoji: '☃️', label: 'Bonhomme de neige', category: 'nature', keywords: ['neige', 'hiver', 'bonhomme'] },
  { key: 'earth', emoji: '🌍', label: 'Terre', category: 'nature', keywords: ['terre', 'planete', 'monde'] },

  // Objets & sorties
  { key: 'pin', emoji: '📍', label: 'Point de rendez-vous', category: 'objet', keywords: ['lieu', 'rdv', 'carte'] },
  { key: 'bulb', emoji: '💡', label: 'Idée', category: 'objet', keywords: ['idee', 'lumiere', 'astuce'] },
  { key: 'megaphone', emoji: '📣', label: 'Annonce', category: 'objet', keywords: ['annonce', 'info', 'crier'] },
  { key: 'bell', emoji: '🔔', label: 'Rappel', category: 'objet', keywords: ['rappel', 'notification', 'alerte'] },
  { key: 'house', emoji: '🏠', label: 'Maison', category: 'objet', keywords: ['maison', 'foyer', 'chez soi'] },
  { key: 'office', emoji: '🏢', label: 'Bureau', category: 'objet', keywords: ['bureau', 'travail', 'entreprise'] },
  { key: 'school', emoji: '🏫', label: 'École', category: 'objet', keywords: ['ecole', 'etude', 'cours'] },
  { key: 'car', emoji: '🚗', label: 'Voiture', category: 'objet', keywords: ['voiture', 'route', 'trajet'] },
  { key: 'bus', emoji: '🚌', label: 'Bus', category: 'objet', keywords: ['bus', 'transport', 'trajet'] },
  { key: 'train', emoji: '🚆', label: 'Train', category: 'objet', keywords: ['train', 'transport', 'gare'] },
  { key: 'plane', emoji: '✈️', label: 'Avion', category: 'objet', keywords: ['avion', 'voyage', 'vacances'] },
  { key: 'boat', emoji: '⛵', label: 'Bateau', category: 'objet', keywords: ['bateau', 'mer', 'voile'] },
  { key: 'scooter', emoji: '🛴', label: 'Trottinette', category: 'objet', keywords: ['trottinette', 'ville', 'trajet'] },
  { key: 'motorcycle', emoji: '🏍️', label: 'Moto', category: 'objet', keywords: ['moto', 'route', 'trajet'] },
  { key: 'fuel', emoji: '⛽', label: 'Essence', category: 'objet', keywords: ['essence', 'carburant', 'station'] },
  { key: 'keys', emoji: '🔑', label: 'Clés', category: 'objet', keywords: ['cles', 'maison', 'voiture'] },
  { key: 'phone', emoji: '📱', label: 'Téléphone', category: 'objet', keywords: ['telephone', 'mobile', 'appel'] },
  { key: 'laptop', emoji: '💻', label: 'Ordinateur', category: 'objet', keywords: ['ordinateur', 'travail', 'code'] },
  { key: 'camera', emoji: '📷', label: 'Appareil photo', category: 'objet', keywords: ['photo', 'appareil', 'souvenir'] },
  { key: 'book', emoji: '📖', label: 'Livre', category: 'objet', keywords: ['livre', 'lecture', 'histoire'] },
  { key: 'notebook', emoji: '📓', label: 'Carnet', category: 'objet', keywords: ['carnet', 'notes', 'ecrire'] },
  { key: 'pencil', emoji: '✏️', label: 'Crayon', category: 'objet', keywords: ['crayon', 'ecrire', 'dessin'] },
  { key: 'scissors', emoji: '✂️', label: 'Ciseaux', category: 'objet', keywords: ['ciseaux', 'couper', 'bricolage'] },
  { key: 'wrench', emoji: '🔧', label: 'Bricolage', category: 'objet', keywords: ['bricolage', 'reparer', 'outil'] },
  { key: 'hammer', emoji: '🔨', label: 'Marteau', category: 'objet', keywords: ['marteau', 'bricolage', 'outil'] },
  { key: 'flashlight', emoji: '🔦', label: 'Lampe torche', category: 'objet', keywords: ['lampe', 'torche', 'nuit'] },
  { key: 'battery', emoji: '🔋', label: 'Batterie', category: 'objet', keywords: ['batterie', 'energie', 'charge'] },
  { key: 'plug', emoji: '🔌', label: 'Prise', category: 'objet', keywords: ['prise', 'electricite', 'charge'] },
  { key: 'clock', emoji: '🕐', label: 'Horloge', category: 'objet', keywords: ['horloge', 'heure', 'temps'] },
  { key: 'calendar', emoji: '📅', label: 'Calendrier', category: 'objet', keywords: ['calendrier', 'date', 'planning'] },
  { key: 'envelope', emoji: '✉️', label: 'Courrier', category: 'objet', keywords: ['courrier', 'lettre', 'message'] },
  { key: 'package', emoji: '📦', label: 'Colis', category: 'objet', keywords: ['colis', 'livraison', 'carton'] },
  { key: 'shopping', emoji: '🛒', label: 'Courses', category: 'objet', keywords: ['courses', 'magasin', 'achat'] },
  { key: 'money', emoji: '💶', label: 'Billets', category: 'objet', keywords: ['argent', 'billets', 'euro'] },
  { key: 'credit_card', emoji: '💳', label: 'Carte bancaire', category: 'objet', keywords: ['carte', 'paiement', 'banque'] },
  { key: 'ticket', emoji: '🎫', label: 'Ticket', category: 'objet', keywords: ['ticket', 'billet', 'entree'] },
  { key: 'glasses', emoji: '👓', label: 'Lunettes', category: 'objet', keywords: ['lunettes', 'vue', 'optique'] },
  { key: 'soap', emoji: '🧼', label: 'Savon', category: 'objet', keywords: ['savon', 'laver', 'hygiene'] },
  { key: 'chair', emoji: '🪑', label: 'Chaise', category: 'objet', keywords: ['chaise', 'asseoir', 'meuble'] },
  { key: 'door', emoji: '🚪', label: 'Porte', category: 'objet', keywords: ['porte', 'entrer', 'sortir'] },
  { key: 'candle', emoji: '🕯️', label: 'Bougie', category: 'objet', keywords: ['bougie', 'lumiere', 'calme'] },

  // Fêtes & symboles
  { key: 'fire', emoji: '🔥', label: 'Bravo', category: 'fete', keywords: ['feu', 'chaud', 'bravo'] },
  { key: 'tada', emoji: '🎉', label: 'Youpi', category: 'fete', keywords: ['fete', 'youpi', 'bravo'] },
  { key: 'rocket', emoji: '🚀', label: 'C’est parti', category: 'fete', keywords: ['fusee', 'depart', 'vite'] },
  { key: 'hundred', emoji: '💯', label: 'Cent pour cent', category: 'fete', keywords: ['parfait', 'cent', 'top'] },
  { key: 'check', emoji: '✅', label: 'C’est fait', category: 'fete', keywords: ['fait', 'valide', 'ok'] },
  { key: 'warning', emoji: '⚠️', label: 'Attention', category: 'fete', keywords: ['attention', 'danger', 'prudence'] },
  { key: 'star', emoji: '⭐', label: 'Étoile', category: 'fete', keywords: ['etoile', 'favori', 'top'] },
  { key: 'sparkles', emoji: '✨', label: 'Étincelles', category: 'fete', keywords: ['brillant', 'magie', 'neuf'] },
  { key: 'confetti', emoji: '🎊', label: 'Confettis', category: 'fete', keywords: ['fete', 'bravo', 'celebration'] },
  { key: 'balloon', emoji: '🎈', label: 'Ballon', category: 'fete', keywords: ['fete', 'anniversaire', 'ballon'] },
  { key: 'gift', emoji: '🎁', label: 'Cadeau', category: 'fete', keywords: ['cadeau', 'surprise', 'anniversaire'] },
  { key: 'crown', emoji: '👑', label: 'Roi', category: 'fete', keywords: ['roi', 'reine', 'champion'] },
  { key: 'fireworks', emoji: '🎆', label: 'Feux d’artifice', category: 'fete', keywords: ['feu', 'fete', 'nuit'] },
  { key: 'sparkler', emoji: '🎇', label: 'Cierge magique', category: 'fete', keywords: ['etincelle', 'fete', 'lumiere'] },
  { key: 'christmas_tree', emoji: '🎄', label: 'Sapin', category: 'fete', keywords: ['noel', 'sapin', 'fete'] },
  { key: 'santa', emoji: '🎅', label: 'Père Noël', category: 'fete', keywords: ['noel', 'cadeau', 'hiver'] },
  { key: 'jack_o_lantern', emoji: '🎃', label: 'Citrouille', category: 'fete', keywords: ['halloween', 'citrouille', 'automne'] },
  { key: 'flag_fr', emoji: '🇫🇷', label: 'Drapeau français', category: 'fete', keywords: ['france', 'drapeau', 'bleu blanc rouge'] },
  { key: 'flag_eu', emoji: '🇪🇺', label: 'Drapeau européen', category: 'fete', keywords: ['europe', 'drapeau', 'union'] },
  { key: 'ring', emoji: '💍', label: 'Alliance', category: 'fete', keywords: ['mariage', 'bague', 'amour'] },
  { key: 'gem', emoji: '💎', label: 'Diamant', category: 'fete', keywords: ['diamant', 'precieux', 'luxe'] },
  { key: 'money_bag', emoji: '💰', label: 'Jackpot', category: 'fete', keywords: ['argent', 'sac', 'gagner'] },
  { key: 'coin', emoji: '🪙', label: 'Pièce', category: 'fete', keywords: ['piece', 'argent', 'monnaie'] },
  { key: 'slot', emoji: '🎰', label: 'Machine à sous', category: 'fete', keywords: ['casino', 'jackpot', 'hasard'] },
  { key: 'music', emoji: '🎵', label: 'Musique', category: 'fete', keywords: ['musique', 'note', 'chanson'] },
  { key: 'guitar', emoji: '🎸', label: 'Guitare', category: 'fete', keywords: ['guitare', 'musique', 'concert'] },
  { key: 'drum', emoji: '🥁', label: 'Tambour', category: 'fete', keywords: ['tambour', 'musique', 'rythme'] },
  { key: 'microphone', emoji: '🎤', label: 'Micro', category: 'fete', keywords: ['micro', 'chant', 'karaoke'] },
  { key: 'headphones', emoji: '🎧', label: 'Casque', category: 'fete', keywords: ['casque', 'musique', 'ecoute'] },
  { key: 'movie', emoji: '🎬', label: 'Cinéma', category: 'fete', keywords: ['cinema', 'film', 'sortie'] },
  { key: 'theater', emoji: '🎭', label: 'Théâtre', category: 'fete', keywords: ['theatre', 'scene', 'spectacle'] },
  { key: 'game', emoji: '🎮', label: 'Jeu vidéo', category: 'fete', keywords: ['jeu', 'console', 'video'] },
  { key: 'dice', emoji: '🎲', label: 'Dé', category: 'fete', keywords: ['de', 'hasard', 'jeu'] },
  { key: 'puzzle', emoji: '🧩', label: 'Puzzle', category: 'fete', keywords: ['puzzle', 'piece', 'jeu'] },
  { key: 'chess', emoji: '♟️', label: 'Échecs', category: 'fete', keywords: ['echecs', 'strategie', 'jeu'] },
  { key: 'cards', emoji: '🃏', label: 'Cartes', category: 'fete', keywords: ['cartes', 'jeu', 'hasard'] },
  { key: 'question', emoji: '❓', label: 'Question', category: 'fete', keywords: ['question', 'interrogation', 'aide'] },
  { key: 'exclamation', emoji: '❗', label: 'Exclamation', category: 'fete', keywords: ['exclamation', 'attention', 'urgence'] },
  { key: 'plus', emoji: '➕', label: 'Plus', category: 'fete', keywords: ['plus', 'ajouter', 'maths'] },
  { key: 'minus', emoji: '➖', label: 'Moins', category: 'fete', keywords: ['moins', 'retirer', 'maths'] },
  { key: 'infinity', emoji: '♾️', label: 'Infini', category: 'fete', keywords: ['infini', 'toujours', 'maths'] },
  { key: 'recycle', emoji: '♻️', label: 'Recyclage', category: 'fete', keywords: ['recyclage', 'ecologie', 'vert'] },
  { key: 'yin_yang', emoji: '☯️', label: 'Équilibre', category: 'fete', keywords: ['equilibre', 'zen', 'tao'] },
  { key: 'atom', emoji: '⚛️', label: 'Science', category: 'fete', keywords: ['science', 'physique', 'atome'] },
  { key: 'dna', emoji: '🧬', label: 'ADN', category: 'fete', keywords: ['adn', 'genetique', 'science'] },
  { key: 'microscope', emoji: '🔬', label: 'Microscope', category: 'fete', keywords: ['microscope', 'science', 'etude'] },
  { key: 'telescope', emoji: '🔭', label: 'Télescope', category: 'fete', keywords: ['telescope', 'espace', 'etoiles'] },
  { key: 'crystal_ball', emoji: '🔮', label: 'Boule de cristal', category: 'fete', keywords: ['magie', 'avenir', 'voyance'] },
  { key: 'abacus', emoji: '🧮', label: 'Calcul', category: 'fete', keywords: ['calcul', 'maths', 'compter'] },
  { key: 'id_card', emoji: '🪪', label: 'Carte d’identité', category: 'fete', keywords: ['identite', 'carte', 'admin'] },
  { key: 'cross', emoji: '❌', label: 'Croix', category: 'fete', keywords: ['croix', 'non', 'erreur'] },
  { key: 'red_circle', emoji: '🔴', label: 'Rouge', category: 'fete', keywords: ['rouge', 'couleur', 'cercle'] },
  { key: 'green_circle', emoji: '🟢', label: 'Vert', category: 'fete', keywords: ['vert', 'couleur', 'cercle'] },
  { key: 'blue_circle', emoji: '🔵', label: 'Bleu', category: 'fete', keywords: ['bleu', 'couleur', 'cercle'] },
  { key: 'yellow_circle', emoji: '🟡', label: 'Jaune', category: 'fete', keywords: ['jaune', 'couleur', 'cercle'] },
  { key: 'orange_circle', emoji: '🟠', label: 'Orange', category: 'fete', keywords: ['orange', 'couleur', 'cercle'] },
  { key: 'purple_circle', emoji: '🟣', label: 'Violet', category: 'fete', keywords: ['violet', 'couleur', 'cercle'] },
  { key: 'brown_circle', emoji: '🟤', label: 'Marron', category: 'fete', keywords: ['marron', 'couleur', 'cercle'] },
  { key: 'black_circle', emoji: '⚫', label: 'Noir', category: 'fete', keywords: ['noir', 'couleur', 'cercle'] },
  { key: 'white_circle', emoji: '⚪', label: 'Blanc', category: 'fete', keywords: ['blanc', 'couleur', 'cercle'] },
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
