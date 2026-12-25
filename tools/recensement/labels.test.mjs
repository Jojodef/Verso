import test from 'node:test';
import assert from 'node:assert/strict';
import { choisirLabel, ecrire } from './labels.mjs';

const ed = (id, date, ...labels) => ({ id, date, 'label-info': labels.map(name => ({ label: { id: name, name } })) });

test('labels : l’édition de la tracklist passe devant, sinon la plus ancienne qui en nomme un', () => {
  const editions = [ed('b', '2004', 'Réédition'), ed('a', '1997-03-18', 'Delabel', 'Delabel'), ed('c', '2017')];
  assert.equal(choisirLabel(editions, 'b'), 'Réédition');
  assert.equal(choisirLabel(editions), 'Delabel');
  assert.equal(choisirLabel(editions, 'c'), 'Delabel');
});

test('labels : « [no label] » et les éditions muettes ne donnent rien ; deux labels au plus', () => {
  const sans = {
    id: 'a',
    'label-info': [{ label: { id: '157afde4-4bf5-4039-8ad2-5a15acc85176', name: '[no label]' } }],
  };
  assert.equal(choisirLabel([sans, ed('b', '2000'), { id: 'c' }]), null);
  assert.equal(choisirLabel([ed('a', '2000', 'A', 'B', 'C')]), 'A · B');
});

test('labels : le fichier écrit est trié et les noms sont échappés', () => {
  const src = ecrire({ rb: 'L’Usine', d12: 'A "B"' });
  assert.ok(src.indexOf('d12') < src.indexOf('rb'));
  assert.ok(src.includes('d12: "A \\"B\\"",'));
});
