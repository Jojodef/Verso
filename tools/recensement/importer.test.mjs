/* Tests hors ligne de tools/recensement/importer.mjs : npm run test:sync */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ajouterReglages, choisirDeezer, noms } from './importer.mjs';

test('noms : arguments libres, virgules et variable, sans doublon', () => {
  assert.deepEqual(noms(['Hamza', '--hors-ligne', '--rapport', 'x.md', 'La Mano 1.9']), ['Hamza', 'La Mano 1.9']);
  assert.deepEqual(noms(['--artistes', 'Dinos, hamza,, '], 'ignoré'), ['Dinos', 'hamza']);
  assert.deepEqual(noms([], 'Tiakola, tiakola'), ['tiakola']);
  assert.deepEqual(noms([], ''), []);
});
test('Deezer : jamais un homonyme sans aucun des albums recensés', () => {
  const homonyme = { id: 1, fans: 9e6, disques: ['Autre chose'] };
  assert.equal(choisirDeezer([homonyme, { id: 2, fans: 5, disques: ['Imany (Deluxe)'] }], ['Imany']), 2);
  assert.equal(choisirDeezer([homonyme], ['Imany']), undefined);
  assert.equal(choisirDeezer([], ['Imany']), undefined);
});
test('réglages : les nouveaux artistes s’ajoutent sans reformater le fichier', () => {
  const avant = '{\n  "a": [1],\n  "artistes": {\n    "x": { "deezer": 1, "snep": ["X"] }\n  }\n}\n';
  const apres = ajouterReglages(avant, [['y', { deezer: 2, snep: ['Y'] }]]);
  assert.equal(apres, avant.replace('["X"] }', '["X"] },\n    "y": { "deezer": 2, "snep": ["Y"] }'));
  assert.throws(() => ajouterReglages('{ "artistes": {}, "z": 1 }', []));
});
