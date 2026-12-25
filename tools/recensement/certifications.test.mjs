/* Tests hors ligne de tools/recensement/certifications.mjs : npm run test:sync */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  depuisFrise,
  depuisSnep,
  estSourceSnep,
  fusionner,
  historique,
  titreAlbum,
  trouverAlbum,
} from './certifications.mjs';

const albums = [
  ['r1', { t: 'Nero Nemesis', y: 2015 }],
  ['r2', { t: 'L’École du micro d’argent', y: 1997 }],
  ['r3', { t: 'Lacrim', y: 2019 }],
  ['r4', { t: 'Lacrim', y: 2012 }],
];
const SNEP = 'https://snepmusique.com/les-certifications/?interprete=x';
const carte = (o = {}) => ({
  k: 'certif',
  certification: 'platine',
  date: '2016-12-02',
  t: '« Nero Nemesis » disque de platine',
  d: 'Un an après.',
  src: SNEP,
  ...o,
});

test('source : le SNEP et sa copie archivée, rien d’autre', () => {
  assert.ok(estSourceSnep(SNEP));
  assert.ok(
    estSourceSnep('https://web.archive.org/web/20210409210405/https://snepmusique.com/les-certifications/?a=1')
  );
  assert.ok(!estSourceSnep('https://fr.wikipedia.org/wiki/SNEP'));
  assert.ok(!estSourceSnep('https://snepmusique.com.exemple.fr/'));
  assert.ok(!estSourceSnep('https://web.archive.org/web/2021/https://exemple.fr/snepmusique.com/'));
  assert.ok(!estSourceSnep(undefined));
});
test('album : accents et apostrophes ignorés, homonymes départagés par l’année, sinon rien', () => {
  assert.equal(trouverAlbum(albums, "L'ECOLE DU MICRO D'ARGENT"), 'r2');
  assert.equal(trouverAlbum(albums, 'NERO NEMESIS (ÉDITION DELUXE)'), 'r1');
  assert.equal(trouverAlbum(albums, 'LACRIM', '2019-06-01'), 'r3');
  assert.equal(trouverAlbum(albums, 'LACRIM'), null);
  assert.equal(trouverAlbum(albums, 'Trône'), null);
});
test('album : ponctuation à part et rééditions déclarées, jamais une suite', () => {
  const d = [
    ['m1', { t: 'M.I.L.S.', y: 2016 }],
    ['m2', { t: 'M.I.L.S 2.0', y: 2018 }],
    ['f1', { t: 'Futur', y: 2012 }],
    ['t1', { t: 'Telegram', y: 2022 }],
  ];
  const r = { f1: ['FUTUR 2.0'] };
  assert.equal(trouverAlbum(d, 'MILS', undefined, r), 'm1');
  assert.equal(trouverAlbum(d, 'MILS 2.0', undefined, r), 'm2');
  assert.equal(trouverAlbum(d, 'M.I.L.S. 3', undefined, r), null);
  assert.equal(trouverAlbum(d, 'FUTUR 2.0', '2013-11-25', r), 'f1');
  assert.equal(trouverAlbum(d, 'FUTUR 2.0'), null);
  assert.equal(trouverAlbum(d, 'TELEGRAM 2', undefined, r), null);
});
test('album : le zéro devant un numéro ne compte pas, les autres chiffres si', () => {
  const d = [
    ['v1', { t: 'Bitume Caviar, Vol. 01', y: 2023 }],
    ['v2', { t: 'Bitume Caviar, Vol. 2', y: 2025 }],
    ['z', { t: '0.9', y: 2008 }],
  ];
  assert.equal(trouverAlbum(d, 'BITUME CAVIAR, VOL.1'), 'v1');
  assert.equal(trouverAlbum(d, 'BITUME CAVIAR, VOL.02'), 'v2');
  assert.equal(trouverAlbum(d, 'BITUME CAVIAR, VOL.10'), null);
  assert.equal(trouverAlbum(d, '0.9'), 'z');
  assert.equal(trouverAlbum(d, '9'), null);
});
test('réglages : chaque réédition déclarée vise un album du catalogue', async () => {
  const { AL } = await import('../../src/data/index.js');
  const cfg = JSON.parse(readFileSync(new URL('../../scripts/sync-frise.config.json', import.meta.url), 'utf8'));
  for (const [id, titres] of Object.entries(cfg.reeditions)) {
    assert.ok(AL[id], `album inconnu : ${id}`);
    assert.ok(titres.length && titres.every(t => typeof t === 'string' && t.trim()), id);
  }
});
test('frise : un single n’est jamais pris pour un album', () => {
  assert.equal(titreAlbum(carte()), 'Nero Nemesis');
  assert.equal(titreAlbum(carte({ d: 'Le même jour, « X » devient single d’or.' })), 'Nero Nemesis');
  assert.equal(titreAlbum(carte({ t: '« Nero Nemesis » single de platine' })), null);
  assert.equal(
    titreAlbum(carte({ t: '« Nero Nemesis » platine', cle: 'snep:booba:single:nero-nemesis:platine' })),
    null
  );
  assert.equal(titreAlbum(carte({ k: 'moment' })), null);
});
test('frise : seule la source SNEP est recopiée', () => {
  const r = depuisFrise(
    [carte(), carte({ certification: 'diamant', src: 'https://fr.wikipedia.org/wiki/Booba' })],
    albums
  );
  assert.deepEqual(r.snep, [{ id: 'r1', certification: 'platine', constat: '2016-12-02', src: SNEP }]);
  assert.equal(r.ailleurs.length, 1);
});
test('SNEP : albums de l’artiste seulement, le reste est signalé', () => {
  const l = (o = {}) => ({
    type: 'album',
    titre: 'NERO NEMESIS',
    artiste: 'BOOBA',
    niveau: 'platine',
    brut: 'Platine',
    sortie: '2015-12-04',
    constat: '2016-12-02',
    ...o,
  });
  const r = depuisSnep(
    [l(), l({ type: 'single' }), l({ artiste: 'BOOBAKA' }), l({ titre: 'AUTRE' }), l({ niveau: null })],
    albums,
    ['BOOBA']
  );
  assert.deepEqual(
    r.trouves.map(x => x.id),
    ['r1']
  );
  assert.equal(r.orphelines.length, 2);
});
test('fusion : un niveau ne peut que monter', () => {
  const c = (certification, id = 'r1') => ({ id, certification, constat: '2020-01-01', src: SNEP });
  const avant = fusionner({}, [c('platine')]);
  assert.equal(fusionner(avant, [c('or')]).r1.certification, 'platine');
  assert.equal(fusionner(avant, [c('diamant')]).r1.certification, 'diamant');
  assert.deepEqual(fusionner({}, [c('quintuple-diamant')]), {});
});
test('SNEP en ligne : toutes les pages jusqu’à la fin de la liste (fausses pages, sans réseau)', async t => {
  const vrai = globalThis.fetch;
  t.after(() => (globalThis.fetch = vrai));
  const bloc = titre =>
    `<div class="certification"><div class="categorie">Albums</div><div class="titre">${titre}</div>
     <div class="artiste">BOOBA</div><div class="certif icon-or">Or</div><div class="block_dates">
     <div class="date"><span>Date de constat</span>01/02/2020</div></div></div>`;
  const vues = [];
  globalThis.fetch = async url => {
    vues.push(url);
    const n = Number(/page\/(\d+)/.exec(url)?.[1] || 1);
    return n <= 3 ? new Response(bloc('TITRE ' + n)) : new Response('', { status: 404 });
  };
  const alertes = [];
  const lignes = await historique('BOOBA', m => alertes.push(m), 0);
  assert.deepEqual(
    lignes.map(l => l.titre),
    ['TITRE 1', 'TITRE 2', 'TITRE 3']
  );
  assert.equal(vues.length, 4);
  assert.deepEqual(alertes, []);
  // la première page illisible est une panne, pas une liste vide
  globalThis.fetch = async () => new Response('<html>Maintenance</html>');
  await assert.rejects(historique('BOOBA', () => {}, 0));
});
