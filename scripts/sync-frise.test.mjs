/* Tests hors ligne de scripts/sync-frise.mjs : npm run test:sync */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  base,
  carteCertif,
  choisirSon,
  estInterprete,
  extraitDe,
  lireSnep,
  niveau,
  texte,
  trierParutions,
} from './sync-frise.mjs';

const bloc = (o = {}) => {
  const x = {
    cat: 'Singles',
    titre: 'L&#8217;EXEMPLE',
    artiste: 'SCH FEAT. JUL',
    certif: 'Double Diamant',
    sortie: '05/04/2019',
    constat: '11/12/2026',
    ...o,
  };
  return `<div class="certification" data-aos="fade-up"><div class="description"><div class="categorie">${x.cat}</div>
    <div class="titre">${x.titre}</div><div class="artiste">${x.artiste}</div><div class="editeur">LABEL</div></div>
    <div class="certif icon-diamant">${x.certif}</div><div class="block_dates">
    <div class="date"><span>Date de sortie</span>${x.sortie}</div><div class="date"><span>Date de constat</span>${x.constat}</div></div></div>`;
};

test('SNEP : une page normale est lue', () => {
  const [l] = lireSnep(bloc());
  assert.deepEqual(
    [l.type, l.titre, l.artiste, l.niveau, l.sortie, l.constat],
    ['single', 'L’EXEMPLE', 'SCH FEAT. JUL', 'double-diamant', '2019-04-05', '2026-12-11']
  );
});
test('SNEP : page vide, refaite ou aux dates illisibles = erreur, donc rien d’ajouté', () => {
  assert.throws(() => lireSnep('<html><body>Maintenance</body></html>'));
  assert.throws(() => lireSnep(bloc().replaceAll('class="titre"', 'class="title"')));
  assert.throws(() => lireSnep(bloc({ constat: '31/02/2026' })));
});
test('SNEP : un niveau inconnu est signalé, pas deviné', () => {
  assert.equal(lireSnep(bloc({ certif: 'Quintuple Diamant' }))[0].niveau, null);
  assert.equal(niveau('Triple Platine'), 'triple-platine');
});
test('les homonymes et les simples invités sont écartés', () => {
  assert.ok(estInterprete('SCH FEAT. JUL', ['SCH']));
  assert.ok(estInterprete('JUL, SCH', ['SCH']));
  assert.ok(!estInterprete('SCH FEAT. JUL', ['JUL']));
  assert.ok(!estInterprete('ROBIN SCHULZ', ['SCH']));
  assert.ok(estInterprete('SUPREME NTM', ['NTM', 'SUPREME NTM']));
});
test('les éditions d’un disque ont la même base', () => {
  assert.equal(base('Extraterrestre (Édition Vélodrome)'), base('Extraterrestre'));
  assert.equal(base('Rien (feat. Untel)'), 'rien');
  assert.notEqual(base('M.I.L.S 2.0'), base('M.I.L.S 3.0'));
});
test('parutions : fenêtre, doublons, rééditions et versions dérivées', () => {
  const p = (id, title, release_date, record_type = 'album') => ({ id, title, release_date, record_type });
  const { gardees } = trierParutions(
    [
      p(1, 'Neuf', '2026-12-04'),
      p(2, 'Neuf (Deluxe)', '2026-12-04'),
      p(3, 'Vieux', '2026-12-05'),
      p(4, 'Vieux', '2015-01-01'),
      p(5, 'Neuf (Live)', '2026-12-06'),
      p(6, 'Futur', '2027-01-01'),
      p(7, 'Connu', '2026-12-07'),
      p(8, 'Neuf', '2026-12-01', 'single'),
      p(9, 'Déjà vu', '2026-12-08'),
      p(10, 'Compil', '2026-12-08', 'compile'),
    ],
    { depuis: '2026-11-01', jusqua: '2026-12-23', connus: new Set(['album|connu']), vus: new Set(['deezer:9']) }
  );
  assert.deepEqual(
    gardees.map(x => x.id),
    [8, 1]
  );
});
test('une carte tient toujours dans les limites de verifier', () => {
  for (const type of ['album', 'single'])
    for (const n of ['or', 'double-or', 'triple-platine', 'quadruple-diamant'])
      for (const titre of ['A', 'Titre moyen de vingt', 'x'.repeat(200)]) {
        const c = carteCertif(
          { type, titre, niveau: n, constat: '2026-12-11', sortie: '2019-04-05' },
          'https://x.fr',
          'c'
        );
        assert.ok(c.t.length <= 45 && c.d.length <= 140, c.t);
      }
});
test('le texte extérieur est nettoyé', () => assert.equal(texte(' a\n\u0000b\u202e c '), 'a b c'));
test('un single sorti avec son album est reconnu, pas un vrai single d’avance', () => {
  const album = { sortie: '2026-12-04', tr: ['d1-1'] },
    sons = { 'd1-1': { t: 'Medellín (feat. Untel)' } };
  assert.ok(extraitDe('Medellín', '2026-12-03', album, sons));
  assert.ok(!extraitDe('Medellín', '2026-11-20', album, sons));
  assert.ok(!extraitDe('Autre', '2026-12-04', album, sons));
});
test('deux sons du même titre : la date tranche, sinon aucun badge', () => {
  const a = { id: 'a', sortie: '2019-03-22' },
    b = { id: 'b', sortie: '2021-12-03' };
  assert.equal(choisirSon([a, b], '2021-12-03'), b);
  assert.equal(choisirSon([a, b], '2020-06-01'), undefined);
  assert.equal(choisirSon([a, b], null), undefined);
  assert.equal(choisirSon([a], null), a);
  assert.equal(choisirSon([], null), undefined);
});
