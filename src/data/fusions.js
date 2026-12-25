/* Disques entrés deux fois au catalogue (une réédition prise pour un nouveau disque) : on n'en garde qu'un. `sons` relie
   chaque titre en double à celui qui reste ; les titres propres à la réédition rejoignent le disque gardé en gardant leur
   identifiant. Les notes, avis, favoris, écoutes, punchlines et edits enregistrés sous un ancien identifiant sont relus
   sous le nouveau (`actuel`) : ne retire jamais une ligne d'ici. Les fichiers générés ne changent pas. */
export const FUSIONS = [
  {
    // Hamza, « Zombie Life » : l'édition des 10 ans (Deezer, 2026) reprend les 20 titres de 2016 et en ajoute 9
    retire: 'd1136878371',
    garde: 'rea859f86',
    sons: {
      'd1136878371-4386555081': 'rea859f86-c3957550', // Lever du Soleil
      'd1136878371-4386555091': 'rea859f86-ba26cd68', // Zombie Life
      'd1136878371-4386555101': 'rea859f86-9fce6cf0', // La Clef
      'd1136878371-4386555111': 'rea859f86-5890ee78', // Tu me donnes des idées
      'd1136878371-4386555121': 'rea859f86-bd335436', // Rari
      'd1136878371-4386555131': 'rea859f86-e035ea13', // Mes Entrailles
      'd1136878371-4386555141': 'rea859f86-aed8fe0a', // Mercedes
      'd1136878371-4386555151': 'rea859f86-5d21ba28', // Pardonne-moi
      'd1136878371-4386555161': 'rea859f86-c82485a7', // Rendez-vous
      'd1136878371-4386555171': 'rea859f86-6c044103', // Slowdown
      'd1136878371-4386555181': 'rea859f86-0fd63d1f', // House
      'd1136878371-4386555191': 'rea859f86-3a98036a', // Cuba
      'd1136878371-4386555201': 'rea859f86-16ea5367', // Zeus
      'd1136878371-4386555211': 'rea859f86-1b5b86f4', // Jamais trop jeune
      'd1136878371-4386555221': 'rea859f86-cd61f525', // Hennessy
      'd1136878371-4386555231': 'rea859f86-82e899eb', // Slow
      'd1136878371-4386555241': 'rea859f86-1d6a93a9', // Au top
      'd1136878371-4386555251': 'rea859f86-86c36ee9', // Marley
      'd1136878371-4386555261': 'rea859f86-90b05d9d', // Rolling Stone
      'd1136878371-4386555271': 'rea859f86-c86b6c9d', // Nuit de folie
    },
  },
];

const ANCIENS = Object.fromEntries(FUSIONS.flatMap(f => [[f.retire, f.garde], ...Object.entries(f.sons)]));

/** L'identifiant d'aujourd'hui d'un disque ou d'un son (lui-même s'il n'a pas changé). */
export const actuel = id => (Object.hasOwn(ANCIENS, id) ? ANCIENS[id] : id);
/** Les identifiants retirés qui désignaient ce disque ou ce son (aucun, le plus souvent). */
export const anciensDe = id => Object.keys(ANCIENS).filter(k => ANCIENS[k] === id);
