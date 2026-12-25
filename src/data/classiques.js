/* Le raccourci « Classiques » de Découvrir : un choix fait à la main (les disques et les sons que le public tient pour
   cultes), parmi ce qui est au catalogue. Rangé par époque : l'affichage en prend un de chacune, tour à tour, dans
   l'ordre écrit ici (`albumsOf` et `songsOf`, store/selection.js) ; les premiers disques sont ceux du carrousel.
   Chaque ligne : l'identifiant, puis le titre tel qu'il est au catalogue (`npm run verifier` les compare). Un son vient
   toujours d'un disque de la liste. */
export const CLASSIQUES = {
  albums: [
    // années 90
    [
      ['ra475a63d', 'L’École du micro d’argent'], // IAM, 1997
      ['rb199910b', 'Prose Combat'], // MC Solaar, 1994
      ['ra7fcbe99', 'Si Dieu veut…'], // Fonky Family, 1998
      ['r8935869b', 'Suprême NTM'], // Suprême NTM, 1998
      ['rb5110151', 'Opéra Puccino'], // Oxmo Puccino, 1998
      ['r3a99d115', 'Paris sous les bombes'], // Suprême NTM, 1995
      ['rfe3bb3f5', 'Ombre est lumière'], // IAM, 1993
      ['r424d0675', 'Qui sème le vent récolte le tempo'], // MC Solaar, 1991
    ],
    // années 2000
    [
      ['r1d23a921', 'Mauvais Œil'], // Lunatic, 2000
      ['r1bd0767d', 'Temps mort'], // Booba, 2002
      ['rd1849b65', 'La Fierté des nôtres'], // Rohff, 2004
      ['rae4cb316', 'Ouest Side'], // Booba, 2006
      ['r5b1c37e3', 'À l’ombre du show business'], // Kery James, 2008
      ['r232142b9', 'Art de rue'], // Fonky Family, 2001
      ['r961908c1', 'La Vie avant la mort'], // Rohff, 2001
      ['r4198220c', 'Si c’était à refaire…'], // Kery James, 2001
      ['r5546f504', 'Perdu d’avance'], // Orelsan, 2009
    ],
    // depuis 2010
    [
      ['rd9390962', 'Deux frères'], // PNL, 2019
      ['r3448c75c', 'Feu'], // Nekfeu, 2015
      ['r8324a2f1', 'Le Chant des sirènes'], // Orelsan, 2011
      ['r78589cd8', 'QALF'], // Damso, 2020
      ['r4939e393', 'Dans la légende'], // PNL, 2016
      ['r0aff7021', 'Or noir'], // Kaaris, 2013
      ['rfb0e1291', 'Le Monde Chico'], // PNL, 2015
      ['r72371166', 'A7'], // SCH, 2015
      ['rb61b58cb', 'Ipséité'], // Damso, 2017
      ['r38cae64d', 'My World'], // Jul, 2015
    ],
  ],
  sons: [
    // années 90
    [
      ['ra475a63d-f1e5c309', 'Demain, c’est loin'], // IAM · L’École du micro d’argent
      ['r8935869b-29703c75', 'Laisse pas traîner ton fils'], // Suprême NTM · Suprême NTM
      ['rb5110151-86a8b4ef', 'L’Enfant seul'], // Oxmo Puccino · Opéra Puccino
      ['ra475a63d-03dde3c2', 'Petit Frère'], // IAM · L’École du micro d’argent
      ['rfe3bb3f5-ec109888', 'Je danse le mia'], // IAM · Ombre est lumière
      ['r424d0675-1620f6f9', 'Caroline'], // MC Solaar · Qui sème le vent récolte le tempo
      ['ra475a63d-c6e6f9dc', 'Nés sous la même étoile'], // IAM · L’École du micro d’argent
      ['r8935869b-768b5574', 'That’s My People'], // Suprême NTM · Suprême NTM
      ['r3a99d115-4a593fe8', 'La Fièvre'], // Suprême NTM · Paris sous les bombes
      ['r424d0675-fab192ec', 'Bouge de là, Part 1'], // MC Solaar · Qui sème le vent récolte le tempo
      ['r8935869b-f89aac8a', 'Seine-Saint-Denis Style'], // Suprême NTM · Suprême NTM
      ['r8935869b-b023c26d', 'Ma Benz'], // Suprême NTM · Suprême NTM
      ['ra475a63d-dab83fc3', 'L’Empire du côté obscur'], // IAM · L’École du micro d’argent
      ['rb199910b-cdc63eef', 'Nouveau western'], // MC Solaar · Prose Combat
      ['ra7fcbe99-6a659f23', 'Sans rémission'], // Fonky Family · Si Dieu veut…
      ['r3a99d115-d73f3124', 'Qu’est‐ce qu’on attend'], // Suprême NTM · Paris sous les bombes
    ],
    // années 2000
    [
      ['rae4cb316-29d6a311', 'Pittbull'], // Booba · Ouest Side
      ['r5b1c37e3-29d151b6', 'Banlieusards'], // Kery James · À l’ombre du show business
      ['r1d23a921-1551a2d5', 'Pas l’temps pour les regrets'], // Lunatic · Mauvais Œil
      ['rae4cb316-7c83fd35', 'Boulbi'], // Booba · Ouest Side
      ['r961908c1-38630ee4', 'Qui est l’exemple ?'], // Rohff · La Vie avant la mort
      ['r1bd0767d-fc6ea586', 'Repose en paix'], // Booba · Temps mort
      ['r232142b9-636083b3', 'Art de rue'], // Fonky Family · Art de rue
      ['r1d23a921-1fac41e7', 'La Lettre'], // Lunatic · Mauvais Œil
      ['r4198220c-99093277', 'Si c’était à refaire'], // Kery James · Si c’était à refaire…
      ['r5546f504-b6ff5e0b', 'Changement'], // Orelsan · Perdu d’avance
    ],
    // depuis 2010
    [
      ['r8324a2f1-d5081ed2', 'La Terre est ronde'], // Orelsan · Le Chant des sirènes
      ['r4939e393-2f880dca', 'DA'], // PNL · Dans la légende
      ['r3448c75c-b732e86a', 'On verra'], // Nekfeu · Feu
      ['r0aff7021-0c9bbef3', 'Zoo'], // Kaaris · Or noir
      ['rd9390962-b2e7d44d', 'Au DD'], // PNL · Deux frères
      ['rb61b58cb-f850c77a', 'Θ. Macarena'], // Damso · Ipséité
      ['rfb0e1291-9f511e90', 'Le monde ou rien'], // PNL · Le Monde Chico
      ['r72371166-d932ff9e', 'Champs-Élysées'], // SCH · A7
      ['r38cae64d-b3eeb132', 'Wesh alors'], // Jul · My World
      ['r8324a2f1-962f1cd3', 'Suicide social'], // Orelsan · Le Chant des sirènes
    ],
  ],
};
