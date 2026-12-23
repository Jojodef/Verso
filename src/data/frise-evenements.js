/* Moments clés des VRAIS artistes, pour « Sa frise » (page d'un artiste). Saisis à la main, un par un.
   Règle : on n'invente rien. Chaque événement a une source (`src`) qui dit le fait ET la date ; sans source, pas d'entrée.
   Une date qu'on ne connaît pas au jour près s'écrit au mois ('2012-03') ou à l'année ('2007') : on ne la devine jamais.
   La frise fusionne ces événements avec les albums du catalogue et trie le tout : ne répète donc pas la sortie d'un album
   déjà sur Verso. `npm run verifier` contrôle ce fichier (type, date, source, ordre).

   Modèle d'un événement :
   {
     date: '2018-12-06',        // AAAA, AAAA-MM ou AAAA-MM-JJ
     k: 'scene',                // debut · certif · scene · moment (voir EVENEMENTS)
     t: 'Titre court',
     d: 'Une phrase, deux au plus (140 caractères).',
     lieu: 'Accor Arena, Paris', // obligatoire pour « scene »
     certification: 'diamant',  // obligatoire pour « certif » : une clé de CERTIFS (lib/certif.js)
     src: 'https://…',
   } */

/** Types d'événement → badge affiché. */
export const EVENEMENTS = { debut: 'Début', certif: 'Certif', scene: 'Scène', moment: 'Moment' };

/** Date de sortie exacte d'un album du catalogue (facultatif, clé = id de l'album) : elle le place au bon endroit dans
    son année. Sans elle, l'album passe avant les événements de la même année. */
export const SORTIES = {
  r5546f504: '2009-02-16', // Perdu d'avance
  r8324a2f1: '2011-09-26', // Le Chant des sirènes
  r393bb42a: '2017-10-20', // La fête est finie
  r8ffdc8ed: '2021-11-19', // Civilisation
};

const SNEP_ORELSAN = 'https://snepmusique.com/les-certifications/?interprete=orelsan';

/** Identifiant d'artiste (slug) → événements, du plus ancien au plus récent. Une liste vide garde la frise des albums. */
export const FRISE = {
  orelsan: [
    {
      date: '2006-08',
      k: 'debut',
      t: '« Ramen », premier clip',
      d: 'Un clip amateur mis en ligne sur YouTube, le tout premier.',
      src: 'https://fr.wikipedia.org/wiki/Orelsan',
    },
    {
      date: '2007',
      k: 'debut',
      t: '« Saint-Valentin », premier buzz',
      d: 'Sa parodie de la fête des amoureux attire les internautes vers sa page Myspace.',
      src: 'https://fr.wikipedia.org/wiki/Orelsan',
    },
    {
      date: '2011-10',
      k: 'certif',
      certification: 'or',
      t: '« Le Chant des sirènes » disque d’or',
      d: 'Un mois environ après la sortie de l’album.',
      src: 'https://www.booska-p.com/musique/actualites/le-chant-des-sirenes-dorelsan-est-disque-dor/',
    },
    {
      date: '2012-03',
      k: 'moment',
      t: 'Deux Victoires de la musique',
      d: 'Album rap ou musiques urbaines pour « Le Chant des sirènes », et révélation du public.',
      src: 'https://www.lepoint.fr/musique/orelsan-consacre-aux-victoires-de-la-musique-04-03-2012-1437622_38.php',
    },
    {
      date: '2012-05-31',
      k: 'certif',
      certification: 'platine',
      t: '« Le Chant des sirènes » disque de platine',
      d: 'Annoncé le soir de son concert à l’Olympia, à Paris.',
      src: 'https://fr.wikipedia.org/wiki/Orelsan',
    },
    {
      date: '2013-11-18',
      k: 'moment',
      t: 'Casseurs Flowters, avec Gringe',
      d: 'Sortie de « Orelsan et Gringe sont les Casseurs Flowters ».',
      src: 'https://fr.wikipedia.org/wiki/Orelsan_et_Gringe_sont_les_Casseurs_Flowters',
    },
    {
      date: '2015-12-09',
      k: 'moment',
      t: '« Comment c’est loin » au cinéma',
      d: 'Son premier film, coréalisé avec Christophe Offenstein. Il y joue avec Gringe.',
      src: 'https://fr.wikipedia.org/wiki/Comment_c%27est_loin',
    },
    {
      date: '2018-02-09',
      k: 'moment',
      t: 'Trois Victoires de la musique',
      d: 'Artiste masculin, album de musiques urbaines et clip de « Basique ».',
      src: 'https://www.lalibre.be/culture/musique/2018/02/10/des-victoires-dun-mortel-ennui-decouvrez-le-palmares-MLHOV5EK7FG6NCCTRQ3QVI32SI/',
    },
    {
      date: '2018-02-23',
      k: 'certif',
      certification: 'diamant',
      t: '« Basique » single de diamant',
      d: 'Cinq mois après sa sortie.',
      src: SNEP_ORELSAN,
    },
    {
      date: '2018-06-22',
      k: 'certif',
      certification: 'diamant',
      t: '« La fête est finie » disque de diamant',
      d: 'Huit mois après la sortie de l’album.',
      src: 'https://web.archive.org/web/20210409210405/https://snepmusique.com/les-certifications/?interprete=orelsan',
    },
    {
      date: '2018-12-06',
      k: 'scene',
      t: 'Bercy en direct à la télé',
      lieu: 'AccorHotels Arena, Paris',
      d: 'Deuxième soir d’affilée, diffusé sur TMC, avec Gringe, Vald et Damso.',
      src: 'https://www.purebreak.com/news/orelsan-a-mis-le-feu-avec-gringe-vald-et-damso-a-l-accorhotels-arena-de-paris/165907',
    },
    {
      date: '2019-02',
      k: 'moment',
      t: 'Victoire du concert de l’année',
      d: 'Pour la tournée de « La fête est finie ».',
      src: 'https://en.wikipedia.org/wiki/List_of_awards_and_nominations_received_by_Orelsan',
    },
    {
      date: '2021-10-15',
      k: 'moment',
      t: '« Montre jamais ça à personne »',
      d: 'La série documentaire de son frère Clément Cotentin sort sur Prime Video.',
      src: 'https://fr.wikipedia.org/wiki/Montre_jamais_%C3%A7a_%C3%A0_personne',
    },
    {
      date: '2021-11-26',
      k: 'moment',
      t: 'Record de démarrage',
      d: '138 929 équivalents ventes en une semaine pour « Civilisation », devant les 113 000 de PNL.',
      src: 'https://www.bfmtv.com/people/musique/civilisation-d-orelsan-disque-de-platine-en-une-semaine-et-meilleur-demarrage-de-l-annee_AN-202111260337.html',
    },
    {
      date: '2022-02-11',
      k: 'moment',
      t: 'Trois Victoires de plus',
      d: 'Artiste masculin, chanson (« L’Odeur de l’essence ») et création audiovisuelle.',
      src: 'https://www.parismatch.be/culture/musique/2022/02/12/victoires-de-la-musique-2022-triomphe-dorelsan-et-de-clara-luciani-EY4M2WRWQBEAPH556NTKMBLNKM/',
    },
    {
      date: '2022-03',
      k: 'scene',
      t: 'Cinq Bercy d’affilée',
      lieu: 'Accor Arena, Paris',
      d: 'Avec Damso, Gringe et Jonathan Cohen en invités surprises.',
      src: 'https://leclaireur.fnac.com/article/cp53417-orelsan-de-retour-a-la-civilisation-les-moments-les-plus-marquants-de-sa-carriere/',
    },
    {
      date: '2022-04-29',
      k: 'certif',
      certification: 'diamant',
      t: '« Civilisation » disque de diamant',
      d: 'En cinq mois et dix jours : à cette date, le plus rapide du rap français.',
      src: 'https://www.konbini.com/popculture/orelsan-record-civilisation-disque-diamant-plus-rapide-rap-francais',
    },
    {
      date: '2022-12-08',
      k: 'scene',
      t: 'Trois soirs complets à La Défense',
      lieu: 'Paris La Défense Arena, Nanterre',
      d: 'Les 8, 9 et 10 décembre, pendant le « Civilisation Tour ».',
      src: 'https://www.defense-92.fr/musique/orelsan-offre-un-concert-magistral-a-la-paris-la-defense-arena-74741',
    },
    {
      date: '2023-02-10',
      k: 'moment',
      t: 'Douze Victoires au total',
      d: 'Trois de plus : chanson et création audiovisuelle pour « La Quête », et concert de l’année.',
      src: 'https://www.chartsinfrance.net/actualite/news-123927.html',
    },
    {
      date: '2025-10-29',
      k: 'moment',
      t: '« Yoroï » au cinéma',
      d: 'Un film de David Tomaszewski, qu’il a coécrit et dont il tient le premier rôle.',
      src: 'https://fr.wikipedia.org/wiki/Yoro%C3%AF',
    },
    {
      date: '2025-11-07',
      k: 'moment',
      t: '« La Fuite en avant »',
      d: 'Son cinquième album, en partie inspiré de « Yoroï ». Pas encore sur Verso.',
      src: 'https://fr.wikipedia.org/wiki/La_Fuite_en_avant_(album)',
    },
    {
      date: '2026-12-09',
      k: 'scene',
      t: 'Quinze soirs à Bercy',
      lieu: 'Accor Arena, Paris',
      d: 'Une série prévue jusqu’au 28 décembre : un record pour un rappeur dans cette salle.',
      src: 'https://www.purebreak.com/news/orelsan-15-concerts-a-bercy-un-record/263996',
    },
  ],

  // À remplir petit à petit, avec le modèle ci-dessus.
  booba: [],
  damso: [],
  'fonky-family': [],
  iam: [],
  jul: [],
  kaaris: [],
  'kery-james': [],
  lacrim: [],
  lunatic: [],
  'mc-solaar': [],
  nekfeu: [],
  ninho: [],
  'oxmo-puccino': [],
  pnl: [],
  rohff: [],
  sch: [],
  'supreme-ntm': [],
  vald: [],
};
