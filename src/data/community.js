/* Avis, utilisateurs, commentaires, légendes de notes, rangs et barème XP (tout est fictif). */
/* avis de la communauté sur les albums : [pseudo, note, texte, likes, date] */
export const RV = {
  al1: [
    [
      'beat_archeologue',
      4.5,
      'Production dense et vrai fil rouge sur le logement. « Minuit Béton » et « Péage » tiennent tout l’album.',
      42,
      '12 déc.',
    ],
    [
      'nuit_blanche',
      4,
      'Un cran sous son premier projet, mais les punchlines sont là. À écouter le soir, casque sur les oreilles.',
      17,
      '9 déc.',
    ],
    [
      'flowdocteur',
      4,
      '« Cendres d’été » est le morceau qui reste en tête. Mention spéciale pour la borne à incendie.',
      9,
      '6 déc.',
    ],
  ],
  al2: [
    [
      'okapi_fan',
      5,
      'Le meilleur disque de 2023 sur la mélancolie des réseaux. « Face B » m’a retourné.',
      63,
      '14 déc.',
    ],
    [
      'lyricist_ng',
      4.5,
      'Production néon impeccable, écriture lucide. Le x1,5 est devenu un mème pour de bonnes raisons.',
      28,
      '11 déc.',
    ],
    ['clip_addict', 4, 'Visuellement magnifique, les clips collent parfaitement aux sons.', 11, '3 déc.'],
  ],
  al3: [
    ['beat_archeologue', 4, 'Cinq titres, zéro déchet. Le dernier RER n’a jamais sonné aussi juste.', 14, '10 déc.'],
    ['maman_de_rimeur', 4, 'Court, sombre, efficace. « Terminus » en boucle depuis une semaine.', 6, '8 déc.'],
  ],
  al4: [
    ['maman_de_rimeur', 3.5, 'Un EP chaleureux, un peu inégal. « Canicule » rattrape tout.', 8, '2 déc.'],
    ['flowdocteur', 4, 'Ambiance de fin d’été, on y est. L’écriture sur les loyers est fine.', 5, '28 nov.'],
  ],
  al5: [
    [
      'lyricist_ng',
      5,
      'Un classique du rap sombre. « Brume » reste une leçon d’écriture sept ans après.',
      71,
      '13 déc.',
    ],
    ['nuit_blanche', 5, 'Chaque écoute révèle une nouvelle ligne. Le brouillard avocat, quelle idée.', 39, '7 déc.'],
    ['okapi_fan', 4.5, 'Dense, grave, jamais pesant. Un disque pour les nuits grises.', 22, '1 déc.'],
  ],
  al6: [
    [
      'okapi_fan',
      4.5,
      'Du rap solaire avec des images de ville végétale. « Chlorophylle » est une claque.',
      19,
      '12 déc.',
    ],
    ['clip_addict', 4, 'Le premier EP de Soraya Bleu est très prometteur, très cinéma.', 7, '5 déc.'],
  ],
};
export const U = {
  beat_archeologue: { x: 620, b: 'Expert Sélim Vaux' },
  lyricist_ng: { x: 910, b: 'Top annotateur · Asphalte & Or' },
  flowdocteur: { x: 340, b: 'Expert Sélim Vaux' },
  okapi_fan: { x: 420, b: 'Expert Dame Okapi' },
  nuit_blanche: { x: 150, b: '' },
  clip_addict: { x: 260, b: 'Vidéaste' },
  maman_de_rimeur: { x: 90, b: '' },
};
export const C0 = {
  a1: [
    ['beat_archeologue', 'Le double sens location et propriété, énorme.', 24],
    ['nuit_blanche', 'Tout l’album tourne autour de cette idée.', 9],
  ],
  a2: [['lyricist_ng', 'Sisyphe et le RER : on se reconnaît tous là-dedans.', 41]],
  c2: [['okapi_fan', 'Le x1,5, c’est la punchline de l’année.', 57]],
  i3: [['lyricist_ng', 'Le cachet et l’agent, la meilleure chute de l’album.', 31]],
  f1: [['beat_archeologue', 'Le brouillard comme avocat : propre.', 18]],
};
export const CAP = {
  0.5: 'Pas pour moi',
  1: 'Bof',
  1.5: 'Passable',
  2: 'Moyen',
  2.5: 'Correct',
  3: 'Bien',
  3.5: 'Très bien',
  4: 'Excellent',
  4.5: 'Banger',
  5: 'Classique',
};
export const RK = [
  [0, 'Curieux'],
  [100, 'Chasseur de refs'],
  [300, 'Archive vivante'],
  [500, 'Certifié'],
];
export const XP = { txt: 20, vid: 40, bty: 10, val: 5, req: 2, me2: 1, ed: 15, rv: 10 };
