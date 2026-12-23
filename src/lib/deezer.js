/* Recherche sur l'API publique Deezer. Elle refuse les appels directs d'un navigateur (pas de CORS) mais répond en JSONP, donc
   par un script à exécuter. Ce script ne tourne jamais dans la page : il est chargé dans une iframe invisible, `sandbox` sans
   `allow-same-origin` (origine opaque : ni DOM de Verso, ni stockage, ni session Supabase), dont la CSP n'autorise que
   api.deezer.com. La page ne reçoit que du texte, relu comme toute donnée extérieure (lib/preview.js). */

const FRAME = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://api.deezer.com"><meta name="referrer" content="no-referrer"><script>
addEventListener('message', function (e) {
  if (e.source !== parent) return;
  var id = Number(e.data.id), cb = 'cb' + id, s = document.createElement('script');
  function end(m) { delete window[cb]; s.remove(); m.id = id; parent.postMessage(m, '*'); }
  window[cb] = function (r) { end({ json: JSON.stringify(r) }); };
  s.onerror = function () { end({ fail: true }); };
  s.src = 'https://api.deezer.com/' + (e.data.t ? 'track/' + Number(e.data.t) + '?' : 'search?limit=25&q=' + encodeURIComponent(String(e.data.q)) + '&') + 'output=jsonp&callback=' + cb;
  document.head.appendChild(s);
});
parent.postMessage({ ready: true }, '*');
</script>`;

let frame = null; // Promise<Window> : une seule iframe, créée à la première recherche
let last = 0;
const waiting = new Map(); // n° de la demande → [ok, échec]

function open() {
  return (frame ||= new Promise(ready => {
    const el = document.createElement('iframe');
    el.setAttribute('sandbox', 'allow-scripts');
    el.hidden = true;
    el.title = 'Recherche Deezer';
    el.srcdoc = FRAME;
    window.addEventListener('message', e => {
      if (e.source !== el.contentWindow || !e.data) return;
      if (e.data.ready) return ready(el.contentWindow);
      const w = waiting.get(e.data.id);
      if (!w) return;
      waiting.delete(e.data.id);
      try {
        const r = typeof e.data.json === 'string' ? JSON.parse(e.data.json) : null;
        if (!r || r.error) throw new Error(r?.error?.message || 'Deezer injoignable'); // quota dépassé, par exemple
        w[0](r);
      } catch (err) {
        w[1](err);
      }
    });
    document.body.append(el);
  }));
}

/** Une demande à Deezer. Rejette s'il ne répond pas en 6 s ou refuse. */
function ask(what) {
  const id = ++last;
  return new Promise((ok, ko) => {
    waiting.set(id, [ok, ko]);
    setTimeout(() => waiting.delete(id) && ko(new Error('Deezer ne répond pas')), 6000);
    open().then(w => w.postMessage({ id, ...what }, '*')); // origine opaque : pas d'adresse à viser, et rien de privé dans la demande
  });
}

/** Titres trouvés par Deezer (25 au plus), bruts. */
export async function searchDeezer(q) {
  const r = await ask({ q });
  if (!Array.isArray(r.data)) throw new Error('Deezer injoignable');
  return r.data;
}

/** Un titre par son identifiant, brut (`preview` = adresse de l'extrait, signée pour un quart d'heure). */
export const trackDeezer = t => ask({ t });
