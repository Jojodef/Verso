import assert from 'node:assert/strict';
import test from 'node:test';
import { droppedPhotos, facePosition, photoOf } from './artist-photo.js';

test('un fichier nommé comme un artiste est pris en compte, les autres sont ignorés', () => {
  const d = droppedPhotos(['13-block.jpg', 'diam-s.png', 'diam-s.webp', 'Luther.jpg', 'note.txt', '.DS_Store']);
  assert.deepEqual(Object.keys(d).sort(), ['13-block', 'diam-s']);
  assert.equal(d['13-block'].img, '/artistes/13-block.jpg');
  assert.equal(d['diam-s'].img, '/artistes/diam-s.webp');
});

test('la photo fournie passe avant la photo libre, qui est toujours créditée', () => {
  assert.equal(photoOf('jolagreen23').own, true);
  assert.match(photoOf('booba').credit, /^Photo : .+, .+, recadrée et retouchée$/);
  assert.equal(photoOf('artiste-inconnu'), null);
});

test('le cadrage garde le visage dans le cadre, sans jamais dépasser les bords de la photo', () => {
  // portrait dans un cadre large : on descend jusqu'au visage
  assert.equal(facePosition([0.5, 0.5], [600, 800], [600, 400]), '50% 60%');
  // visage tout en haut : calé en haut
  assert.equal(facePosition([0.5, 0.05], [600, 800], [600, 400]), '50% 0%');
  // paysage dans un cadre carré : on glisse vers le visage
  assert.equal(facePosition([0.9, 0.3], [1000, 500], [400, 400]), '100% 50%');
});
