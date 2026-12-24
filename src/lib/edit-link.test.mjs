import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editLink } from './edit-link.js';
import { readOembed } from './tiktok.js';

const ID = '6718335390845095173';

test('lien TikTok : vidéo, sans les paramètres de suivi, identifiant lu', () => {
  assert.deepEqual(editLink(`https://www.tiktok.com/@scout2015/video/${ID}?is_from_webapp=1&sender=pc`), {
    p: 'TikTok',
    url: `https://www.tiktok.com/@scout2015/video/${ID}`,
    vid: ID,
  });
  assert.equal(editLink(`http://m.tiktok.com/v/${ID}.html`).vid, ID);
});

test('lien TikTok court : gardé tel quel, identifiant donné plus tard par TikTok', () => {
  for (const u of [
    'https://vm.tiktok.com/ZMabc123/',
    'https://vt.tiktok.com/ZSabc/',
    'https://www.tiktok.com/t/ZTabc/',
  ])
    assert.deepEqual(editLink(u), { p: 'TikTok', url: u, vid: null });
  assert.equal(editLink('  https://vm.tiktok.com/ZMabc123/ regarde ça').url, 'https://vm.tiktok.com/ZMabc123/');
});

test('lien TikTok qui n’est pas une vidéo : refusé avec sa propre raison', () => {
  for (const u of ['https://www.tiktok.com/@scout2015', 'https://www.tiktok.com/', 'https://vm.tiktok.com/'])
    assert.deepEqual(editLink(u), { p: 'TikTok', url: null, vid: null });
});

test('liens refusés : autre site, faux domaine, autre protocole', () => {
  for (const u of [
    '',
    'bonjour',
    'https://exemple.fr/video/' + ID,
    'https://tiktok.com.exemple.fr/@a/video/' + ID,
    'https://faux-tiktok.com/@a/video/' + ID,
    'https://moi@www.tiktok.com/@a/video/' + ID,
    'javascript:alert(1)',
  ])
    assert.equal(editLink(u), null, u);
});

test('Reels et Shorts restent reconnus', () => {
  assert.equal(editLink('https://www.instagram.com/reel/abc/').p, 'Reels');
  assert.equal(editLink('https://youtu.be/dQw4w9WgXcQ').url, 'https://www.youtube.com/shorts/dQw4w9WgXcQ');
});

test('oEmbed : miniature d’un serveur TikTok seulement, identifiant vérifié', () => {
  const o = readOembed({
    thumbnail_url: 'https://p16-sign-va.tiktokcdn.com/obj/abc?x-expires=1',
    author_unique_id: 'scout2015',
    embed_product_id: ID,
  });
  assert.deepEqual(o, { thumb: 'https://p16-sign-va.tiktokcdn.com/obj/abc?x-expires=1', vid: ID, author: 'scout2015' });
  assert.equal(readOembed({ thumbnail_url: 'https://exemple.fr/a.jpg' }).thumb, null);
  assert.equal(readOembed({ thumbnail_url: 'http://p16.tiktokcdn.com/a.jpg' }).thumb, null);
  assert.equal(readOembed({ html: `<blockquote data-video-id="${ID}">` }).vid, ID);
  assert.equal(readOembed({ embed_product_id: '1"><script>' }).vid, null);
  assert.equal(readOembed(null), null);
});
