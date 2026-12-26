import assert from 'node:assert/strict';
import test from 'node:test';
import { droppedPhotos, photoOf } from './artist-photo.js';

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
