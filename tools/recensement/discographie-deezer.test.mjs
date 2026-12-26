import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ajouter,
  choisirArtiste,
  choisirEditions,
  completer,
  creditDeezer,
  dureeMs,
  estSien,
  fiche,
  trierDisques,
} from './discographie-deezer.mjs';

const disque = (id, record_type, title, release_date, titres = [title], artiste = 7) => ({
  id,
  record_type,
  title,
  release_date,
  artist: { id: artiste },
  pistes: titres.map((t, i) => ({ id: id * 10 + i, title: t, duration: 200, preview: 'x', track_position: i + 1 })),
});

test('artiste : même nom exactement, avec des disques ; le plus suivi d’abord', () => {
  const r = choisirArtiste(
    [
      { id: 1, name: 'Bouzbor', nb_album: 1, nb_fan: 5 },
      { id: 2, name: 'BOUZBOR', nb_album: 5, nb_fan: 800 },
      { id: 3, name: 'Bouzbor Kid', nb_album: 9, nb_fan: 9000 },
      { id: 4, name: 'Bouzbor', nb_album: 0, nb_fan: 9000 },
    ],
    'Bouzbor'
  );
  assert.equal(r.choisi.id, 2);
  assert.deepEqual(
    r.autres.map(x => x.id),
    [1]
  );
  assert.equal(choisirArtiste([], 'Bouzbor').choisi, null);
});

test('disques : singles et compilations gardés, du plus ancien au plus récent', () => {
  const { gardees } = trierDisques(
    [
      disque(3, 'single', 'C', '2026-03-01'),
      disque(1, 'compile', 'Best of', '2026-02-01', ['A', 'B']),
      disque(2, 'single', 'B', '2025-01-01'),
    ],
    7,
    '2026-12-24'
  );
  assert.deepEqual(
    gardees.map(x => x.id),
    [2, 1, 3]
  );
});

test('disques : participations, futurs, versions dérivées et doublons écartés', () => {
  const { gardees, ecartees } = trierDisques(
    [
      disque(1, 'single', 'A', '2026-01-01'),
      disque(2, 'single', 'A (Version Deluxe)', '2026-01-01'),
      disque(3, 'single', 'B', '2026-01-02', ['B'], 99),
      disque(4, 'single', 'C (Sped Up)', '2026-01-03'),
      disque(5, 'single', 'D', '2027-01-01'),
    ],
    7,
    '2026-12-24'
  );
  assert.deepEqual(
    gardees.map(x => x.id),
    [1]
  );
  assert.equal(ecartees.length, 4);
});

test('disques : un single repris sur un EP n’est pas compté deux fois', () => {
  const { gardees } = trierDisques(
    [
      disque(1, 'single', 'A', '2026-01-01'),
      disque(2, 'ep', 'Mon EP', '2026-02-01', ['A', 'B']),
      disque(3, 'single', 'Z', '2026-03-01', ['Z', 'A']),
    ],
    7,
    '2026-12-24'
  );
  assert.deepEqual(
    gardees.map(x => x.id),
    [2, 3]
  );
});

test('fiche : identifiants Deezer, durées, pochette officielle seulement', () => {
  const p = disque(5, 'single', "L'été", '2026-11-13');
  const f = fiche({ ...p, cover_big: 'https://exemple.fr/500x500.jpg' });
  assert.equal(f.type, 'Single');
  assert.equal(f.titre, 'L’été');
  assert.equal(f.annee, 2026);
  assert.deepEqual(f.pochette, { url_500: null, existe: false });
  assert.deepEqual(f.titres[0], {
    disque: undefined,
    n: 1,
    titre: 'L’été',
    duree: '3:20',
    duree_ms: 200000,
    deezer: 50,
    extrait: true,
  });
});

const qui = (id, name, role = 'Main') => ({ id, name, role });

test('projet commun : gardé chez le co-principal, avec son crédit ; un invité reste une participation', () => {
  const commun = {
    ...disque(5, 'single', 'FOXEN', '2026-01-05', ['Tourne', 'Vies'], 99),
    contributors: [qui(99, 'Bouzbor'), qui(7, 'Nala Una')],
  };
  const cite = {
    ...disque(6, 'single', 'Nuit (feat. Nala Una)', '2026-01-06', ['Nuit (feat. Nala Una)'], 99),
    contributors: [qui(99, 'Bouzbor'), qui(7, 'Nala Una')],
  };
  const invite = {
    ...disque(8, 'single', 'Jour', '2026-01-07', ['Jour'], 99),
    contributors: [qui(99, 'Bouzbor'), qui(7, 'Nala Una', 'Featured')],
  };
  const { gardees, ecartees } = trierDisques([commun, cite, invite], 7);
  assert.deepEqual(
    gardees.map(p => p.id),
    [5]
  );
  assert.equal(ecartees.length, 2);
  commun.pistes[1].contributors = [qui(99, 'Bouzbor'), qui(7, 'Nala Una'), qui(12, 'Vzo', 'Featured')];
  const f = fiche(commun);
  assert.deepEqual(f.artistes, [
    { nom: 'Bouzbor', deezer: 99 },
    { nom: 'Nala Una', deezer: 7 },
  ]);
  assert.equal(f.titres[0].artistes, undefined); // rien de plus que le disque
  assert.deepEqual(
    f.titres[1].artistes.map(c => c.nom),
    ['Bouzbor', 'Nala Una', 'Vzo']
  );
  assert.deepEqual(
    creditDeezer(commun.contributors, 7).map(c => c.deezer),
    [7, 99]
  ); // le principal en tête
});

test('complément : la pochette absente et les durées manquantes, rien d’autre', () => {
  const album = {
    titre: 'L’hiver',
    pochette: { existe: false },
    titres: [
      { titre: 'Un', duree: null, mbid: 'a' },
      { titre: 'Deux', duree: '2:00', mbid: 'b' },
    ],
  };
  const cover = 'https://cdn-images.dzcdn.net/images/cover/0123456789abcdef0123456789abcdef/500x500-000000-80-0-0.jpg';
  const pistes = [
    { title: 'Un (feat. X)', duration: 65 },
    { title: 'Deux', duration: 999 },
  ];
  const r = completer(album, { title: 'L’hiver', cover_big: cover, pistes });
  assert.deepEqual(r.titres, [{ titre: 'Un', duree: '1:05', duree_ms: 65000, mbid: 'a' }, album.titres[1]]);
  assert.deepEqual(r.pochette, { url_500: cover, existe: true, source: 'Deezer' });
  const gardee = completer({ ...album, pochette: { existe: true } }, { cover_big: cover, pistes });
  assert.deepEqual(gardee.pochette, { existe: true });
  const rallonge = completer(album, { pistes: [{ title: 'Un - La suite', duration: 30 }, pistes[1]] });
  assert.equal(rallonge.titres[0].duree, '0:30');
  assert.throws(() => completer(album, { title: 'Autre', pistes: [{ title: 'Rien', duration: 1 }] }), /même disque/);
});

test('durée : les secondes arrondies à 60 font avancer la minute', () => {
  assert.equal(dureeMs(239653), '4:00');
  assert.equal(dureeMs(179499), '2:59');
  assert.equal(dureeMs(59600), '1:00');
  assert.equal(dureeMs(228346), '3:48');
  assert.equal(dureeMs(0), null);
});

test('un disque désigné à la main doit être un disque de l’artiste', () => {
  const c = (id, name, role = 'Main') => ({ id, name, role });
  const disque = { artist: { id: 1 }, contributors: [c(1, 'Myth Syzer'), c(2, '8ruki'), c(3, 'Invité', 'Featured')] };
  assert.ok(estSien(disque, '8ruki'));
  assert.ok(estSien(disque, 'Myth Syzer'));
  assert.ok(!estSien(disque, 'Invité'));
  assert.ok(!estSien(disque, 'Jul'));
});

test('éditions : la réédition demandée remplace la première sortie, à sa date', () => {
  const disques = [
    disque(1, 'album', 'Fuga', '2025-12-19', ['A']),
    disque(2, 'album', 'Fuga', '2026-02-09', ['A', 'B']),
    disque(3, 'single', 'B', '2026-01-01'),
  ];
  const r = choisirEditions(disques, [2]);
  assert.deepEqual(
    r.map(p => [p.id, p.release_date]),
    [
      [2, '2025-12-19'],
      [3, '2026-01-01'],
    ]
  );
  // le single dont le titre n'est que sur la réédition ne fait pas un second morceau
  assert.deepEqual(
    trierDisques(r, 7, '2026-12-01').gardees.map(p => p.id),
    [2]
  );
  assert.throws(() => choisirEditions(disques, [9]), /introuvable/);
});

test('ajouts : un titre pris sur une autre parution, à la suite ; absent = erreur', () => {
  const [a, b] = [disque(1, 'ep', 'A', '2026-01-01', ['Un']), disque(2, 'ep', 'B', '2026-02-01', ['Deux', 'Trois'])];
  assert.deepEqual(
    ajouter(a.pistes, b.pistes, ['trois']).map(t => [t.id, t.title, t.track_position]),
    [
      [10, 'Un', 1],
      [21, 'Trois', 2],
    ]
  );
  assert.throws(() => ajouter(a.pistes, b.pistes, ['Quatre']), /introuvable/);
});
