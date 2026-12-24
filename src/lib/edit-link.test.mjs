import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editLink, shortCode, tiktokAuthor } from './edit-link.js';
import { playerEvent } from './tiktok.js';
import handler from '../../api/tiktok-lien.js';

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

test('lien court : code lu, et lui seul', () => {
  assert.equal(shortCode('https://vm.tiktok.com/ZN8VcS8AQ/'), 'ZN8VcS8AQ');
  assert.equal(shortCode('https://vt.tiktok.com/ZSabc12'), 'ZSabc12');
  assert.equal(shortCode('https://www.tiktok.com/t/ZTabc12/'), 'ZTabc12');
  assert.equal(shortCode(`https://www.tiktok.com/@a/video/${ID}`), null);
  assert.equal(shortCode('https://vm.tiktok.com/..%2F..%2Fx'), null);
  assert.equal(shortCode(null), null);
});

test('auteur lu dans l’adresse de la vidéo', () => {
  assert.equal(tiktokAuthor(`https://www.tiktok.com/@scout2015/video/${ID}`), 'scout2015');
  assert.equal(tiktokAuthor('https://vm.tiktok.com/ZN8VcS8AQ/'), '');
});

test('lecteur : prêt, vidéo refusée, le reste ignoré', () => {
  const m = (type, value) => ({ 'x-tiktok-player': true, type, value });
  assert.equal(playerEvent(m('onPlayerReady')), 'ready');
  assert.equal(playerEvent(m('onPlayerError', { errorCode: 1001, errorType: 'INVALID_VIDEO' })), 'refused');
  assert.equal(playerEvent(m('onPlayerError', { errorCode: 3002, errorType: 'AUTOPLAY_ERROR' })), null);
  assert.equal(playerEvent({ type: 'onPlayerReady' }), null);
  assert.equal(playerEvent('[tea-sdk]ready'), null);
});

/** La fonction Vercel, avec une redirection de TikTok imitée. */
async function short(code, location, status = 302) {
  const real = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async url => {
    asked.push(url);
    return new Response(null, { status, headers: location ? { location } : {} });
  };
  const out = { status: 0, body: null };
  const res = {
    setHeader() {},
    status(n) {
      out.status = n;
      return this;
    },
    json(j) {
      out.body = j;
      return this;
    },
  };
  try {
    await handler({ query: { code } }, res);
  } finally {
    globalThis.fetch = real;
  }
  return { ...out, asked };
}

test('fonction des liens courts : suit la redirection de TikTok vers une vidéo, et rien d’autre', async () => {
  const ok = await short('ZN8VcS8AQ', `https://www.tiktok.com/@a/video/${ID}?_r=1`);
  assert.deepEqual([ok.status, ok.body], [200, { url: `https://www.tiktok.com/@a/video/${ID}`, vid: ID }]);
  assert.deepEqual(ok.asked, ['https://www.tiktok.com/t/ZN8VcS8AQ/']);
  assert.equal((await short('ZN8VcS8AQ', 'https://www.tiktok.com/?_r=1')).status, 404);
  assert.equal((await short('ZN8VcS8AQ', 'https://www.tiktok.com/login')).status, 502);
  assert.equal((await short('ZN8VcS8AQ', `https://exemple.fr/@a/video/${ID}`)).status, 502);
  assert.equal((await short('ZN8VcS8AQ', null, 200)).status, 502);
  const bad = await short('../../etc', null);
  assert.deepEqual([bad.status, bad.asked], [400, []]);
});
