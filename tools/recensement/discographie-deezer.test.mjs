import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choisirArtiste, creditDeezer, fiche, trierDisques } from './discographie-deezer.mjs';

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
