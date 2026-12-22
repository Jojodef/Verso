/* Fiches des artistes FICTIFS (pages de profil). Clé = identifiant d'artiste (src/lib/slug.js : « Sélim Vaux » → 'selim-vaux').
   Tout est inventé, comme le reste du catalogue : personnes, villes de départ, projets, chiffres.
   Les vrais artistes recensés (recense.js) n'ont pas de fiche ici : leur page n'utilise que ce qui vient de MusicBrainz et de Wikipedia.

   - ville, depuis : lieu et année de départ de la carrière
   - bio : 2 à 3 phrases
   - themes : [libellé, poids en %] (la somme fait ~100) ; mots : mots-clés qui reviennent dans ses textes
   - jalons : projets et moments clés HORS albums du catalogue : { y: année, k: genre du jalon, t: titre, d: texte }
     (certification facultative sur un single : none, or, platine, double-platine, diamant, double-diamant, triple-diamant, quadruple-diamant ; k : Débuts, Mixtape, EP, Single, Album, Scène, Collab, Livre). Les albums de Verso (AL) s'ajoutent tout seuls à la frise.
   - albums : petit texte sur chaque album du catalogue, affiché dans la frise (clé = id de l'album) */
export const ART = {
  'selim-vaux': {
    ville: 'Montreuil',
    depuis: 2016,
    bio: 'Ancien intérimaire sur les chantiers de la petite couronne, Sélim Vaux écrit comme on coule du béton : lentement, par couches, sans fioritures. Révélé par une mixtape autoproduite en 2018, il signe avec « Asphalte & Or » son projet le plus abouti : huit titres de boom bap sec, entre loyers, dettes et fierté ouvrière.',
    themes: [
      ['Travail & transports', 31],
      ['Argent & dignité', 24],
      ['Mémoire familiale', 19],
      ['Villes de banlieue', 16],
      ['Écriture & métier', 10],
    ],
    mots: ['loyer', 'béton', 'héritage', 'RER', 'propriétaire'],
    jalons: [
      {
        y: 2016,
        k: 'Débuts',
        t: 'Premiers freestyles',
        d: 'Enregistrés sur un vieux micro dans un atelier de MAO de quartier.',
      },
      {
        y: 2018,
        k: 'Mixtape',
        t: 'Loyer en retard',
        d: 'Neuf titres autoproduits, pressés à 300 exemplaires et écoulés en deux mois.',
      },
      {
        y: 2020,
        k: 'Scène',
        t: 'Première tournée',
        d: 'Huit dates en première partie, dans des salles de 300 places.',
      },
      {
        y: 2022,
        k: 'EP',
        t: 'Chantier ouvert',
        d: 'Cinq titres où la voix passe devant les samples. Le morceau « Intérim » devient son premier titre repris en freestyle par d’autres.',
      },
    ],
    albums: {
      al1: 'Huit titres écrits en onze jours après une année sans sortie. Le disque le mieux noté de sa discographie.',
    },
  },
  'dame-okapi': {
    ville: 'Lyon',
    depuis: 2017,
    bio: 'Passée par une chorale de quartier avant de rapper, Dame Okapi mélange voix chantée, synthés froids et écriture à fleur de peau. Ses nuits blanches font son style : « Néon Mélancolie » (2023) a fait d’elle l’une des voix les plus écoutées de la scène rap-pop sombre.',
    themes: [
      ['Nuits & solitude', 33],
      ['Amours défaites', 25],
      ['Ville électrique', 17],
      ['Santé mentale', 15],
      ['Ambition', 10],
    ],
    mots: ['néon', 'insomnie', 'sillage', 'écran', 'veilleuse'],
    jalons: [
      {
        y: 2017,
        k: 'Débuts',
        t: 'De la chorale au micro',
        d: 'Elle pose ses premiers couplets sur des instrus trouvés en ligne.',
      },
      {
        y: 2019,
        k: 'Single',
        certification: 'triple-diamant',
        t: 'Sillage',
        d: 'Son premier titre à dépasser les 100 000 écoutes, sans aucun relais radio.',
      },
      { y: 2021, k: 'EP', t: 'Veilleuse', d: 'Quatre titres enregistrés la nuit, dans une chambre d’étudiante.' },
      {
        y: 2022,
        k: 'Scène',
        t: 'Concerts à guichets fermés',
        d: 'Trois soirs complets dans sa ville, dans une salle de 500 places.',
      },
    ],
    albums: {
      al2: 'Un album de nuit : sept titres, des synthés froids et des refrains soufflés. Disque de l’année pour une partie de la communauté.',
    },
  },
  'kenzo-maree': {
    ville: 'Saint-Denis',
    depuis: 2020,
    bio: 'Kenzo Marée rappe pour ceux qui rentrent tard. Sorti d’une scène ouverte hebdomadaire dans un bar de Saint-Denis, il raconte le dernier train, la fatigue et l’humour noir qui permet de tenir. « Dernier RER » (2026), cinq titres, est son premier projet à sortir sur les plateformes.',
    themes: [
      ['Transports de nuit', 36],
      ['Solitude urbaine', 22],
      ['Insomnie', 16],
      ['Famille', 14],
      ['Humour noir', 12],
    ],
    mots: ['terminus', 'dernier', 'quai', 'minuit', 'correspondance'],
    jalons: [
      {
        y: 2020,
        k: 'Débuts',
        t: 'Les mardis du bar',
        d: 'Une scène ouverte chaque semaine : il y teste ses textes devant dix personnes, puis cinquante.',
      },
      {
        y: 2022,
        k: 'Mixtape',
        t: 'Terminus',
        d: 'Mixtape gratuite de dix titres, enregistrée entre deux services de nuit.',
      },
      {
        y: 2024,
        k: 'Scène',
        t: 'Résidence de six mois',
        d: 'Une salle de Seine-Saint-Denis l’accueille pour roder son futur EP.',
      },
      {
        y: 2025,
        k: 'Single',
        certification: 'diamant',
        t: 'Dernier métro',
        d: 'Le titre qui annonce l’EP. Il passe en boucle dans les playlists de nuit.',
      },
    ],
    albums: { al3: 'Cinq titres pour une seule nuit : de la sortie du travail au premier train du matin.' },
  },
  'ines-carbone': {
    ville: 'Toulouse',
    depuis: 2015,
    bio: 'Inès Carbone écrit des étés qui pèsent. Animatrice d’ateliers d’écriture dans les collèges avant de se lancer, elle cultive un rap lumineux et frontal : soleil de plomb, mémoire du quartier, dérision comme politesse du désespoir. Son EP « Soleil de Plomb » (2021) a tourné tout l’été suivant.',
    themes: [
      ['Été & chaleur', 30],
      ['Mémoire du quartier', 22],
      ['Féminisme', 20],
      ['Voyage', 16],
      ['Dérision', 12],
    ],
    mots: ['soleil', 'bitume chaud', 'cahier', 'balcon', 'été'],
    jalons: [
      {
        y: 2015,
        k: 'Débuts',
        t: 'Ateliers d’écriture',
        d: 'Elle fait rapper ses élèves de troisième avant de rapper elle-même.',
      },
      {
        y: 2017,
        k: 'Mixtape',
        t: 'Ciel bas',
        d: 'Une mixtape de huit titres, sombre malgré son nom, enregistrée entre deux cours.',
      },
      {
        y: 2019,
        k: 'Collab',
        t: 'Invitée sur un projet collectif',
        d: 'Elle y pose un couplet qui lui vaut ses premiers messages de rappeuses plus anciennes.',
      },
      { y: 2023, k: 'Scène', t: 'Tournée d’été', d: 'Quatorze dates en plein air, dans les festivals du Sud-Ouest.' },
    ],
    albums: { al4: 'Cinq titres écrits à la fin du confinement : la chaleur comme décor, le manque comme moteur.' },
  },
  'yaya-brume': {
    ville: 'Lille',
    depuis: 2010,
    bio: 'Doyen de cette sélection, Yaya Brume écrit depuis les terrils et les briques du Nord. Boom bap rugueux, textes denses, un sens aigu de la transmission : « Zone Grise » (2019), cinq mille notes et une moyenne qui ne baisse pas, est devenu le classique qu’on cite quand on parle de rap sombre.',
    themes: [
      ['Zone grise & morale', 29],
      ['Industrie & héritage', 23],
      ['Pères & transmission', 19],
      ['Écriture à l’ancienne', 17],
      ['Violence & remords', 12],
    ],
    mots: ['cendre', 'brique', 'compteur', 'transmission', 'terril'],
    jalons: [
      {
        y: 2010,
        k: 'Débuts',
        t: 'Premier cahier',
        d: 'Il rappe d’abord dans un groupe de quatre, puis seul à partir de 2012.',
      },
      { y: 2012, k: 'Mixtape', t: 'Brique rouge', d: 'Sa première mixtape, gravée par un copain sur des CD vierges.' },
      { y: 2014, k: 'EP', t: 'Terrils', d: 'Six titres où le paysage minier devient un personnage à part entière.' },
      {
        y: 2016,
        k: 'Album',
        t: 'Hauts-fourneaux',
        d: 'Un premier album salué par la presse spécialisée, aujourd’hui épuisé et absent de Verso.',
      },
      { y: 2022, k: 'Livre', t: 'Compteur', d: 'Un recueil de textes inédits publié chez un petit éditeur lillois.' },
    ],
    albums: {
      al5: 'Six titres, trois ans d’écriture. Il ne comptait pas le sortir : c’est son album le plus noté, de loin.',
    },
  },
  'soraya-bleu': {
    ville: 'Nantes',
    depuis: 2022,
    bio: 'La plus jeune de la sélection. Soraya Bleu a commencé en filmant des couplets sur le toit de son lycée. Son rap pop et solaire parle de quartiers qui verdissent, de premiers amours et de réseaux qui déforment tout. « Cité Verte » (2026) est son premier EP.',
    themes: [
      ['Quartier & verdure', 28],
      ['Premiers amours', 24],
      ['Jeunesse & espoirs', 20],
      ['Réseaux & image', 16],
      ['Famille', 12],
    ],
    mots: ['balcon', 'feuillage', 'abonnés', 'vingt ans', 'tram'],
    jalons: [
      {
        y: 2022,
        k: 'Débuts',
        t: 'Les vidéos du toit',
        d: 'Elle filme ses couplets au téléphone, debout sur le toit de son lycée.',
      },
      {
        y: 2023,
        k: 'Single',
        certification: 'or',
        t: 'Balcon',
        d: 'Un titre court qui se répand sur les réseaux : plus de 500 000 vues en un mois.',
      },
      { y: 2024, k: 'Mixtape', t: 'Ciel dégagé', d: 'Sept titres enregistrés chez une amie, sans aucun budget.' },
      {
        y: 2025,
        k: 'Scène',
        t: 'Premières parties',
        d: 'Elle ouvre pour des noms plus installés, devant des salles de 800 personnes.',
      },
    ],
    albums: { al6: 'Cinq titres solaires, une pochette végétale, et un refrain qui ne quitte plus la tête.' },
  },
};
