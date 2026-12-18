/* Frise chronologique HORIZONTALE d'un artiste, pilotée par le défilement VERTICAL de la page.
   Principe (« sticky scroll ») : le bloc `.hz-s` reste collé sous l'en-tête pendant que la page défile ; la page n'est
   allongée que de la longueur dont la frise dépasse, et chaque pixel défilé fait avancer la frise d'un pixel (× 1/RATIO).
   Les repères sont des éléments `.hz-i` posés le long d'un rail ; un `translate3d` déplace toute la piste (pas de re-rendu React).
   Repli sans effet : si l'écran est trop bas pour le bloc, ou si l'utilisateur demande moins d'animations, la frise est
   une simple bande qui défile horizontalement (au doigt, à la molette horizontale ou au clavier). */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AL } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { avg } from '../store/selectors.js';
import { Cover } from './ui/Media.jsx';
import { Mini } from './ui/Vinyl.jsx';

const RATIO = 1.25; // pixels de page défilés pour 1 pixel de frise : un peu plus lent que 1 pour garder la main
const BLOCK_REM = 34; // hauteur du bloc collé (titre + frise), voir artist.css
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const headerH = () => document.querySelector('.hd')?.offsetHeight || 70;

export default function ArtistTimeline({ items }) {
  const { st } = useApp();
  const nav = useNav();
  const wrap = useRef(null);
  const sticky = useRef(null);
  const stage = useRef(null);
  const track = useRef(null);
  const bar = useRef(null);
  const geo = useRef({ len: 0, top: 0, dist: 0 });
  const [pin, setPin] = useState(false);

  // mode : collé si l'écran est assez haut et que les animations sont permises
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const decide = () => setPin(!mq.matches && window.innerHeight >= BLOCK_REM * rem() + headerH() + 24);
    decide();
    window.addEventListener('resize', decide);
    mq.addEventListener('change', decide);
    return () => {
      window.removeEventListener('resize', decide);
      mq.removeEventListener('change', decide);
    };
  }, []);

  useLayoutEffect(() => {
    const w = wrap.current,
      s = sticky.current,
      g = stage.current,
      t = track.current,
      b = bar.current;
    const reset = () => {
      w.style.height = '';
      t.style.transform = '';
      b.style.transform = 'scaleX(0)';
    };
    if (!pin) return reset();
    let raf = 0;
    const update = () => {
      raf = 0;
      const { len, top, dist } = geo.current;
      const p = dist ? Math.min(1, Math.max(0, (top - w.getBoundingClientRect().top) / dist)) : 0;
      t.style.transform = `translate3d(${-p * len}px,0,0)`;
      b.style.transform = `scaleX(${p})`;
    };
    const measure = () => {
      const top = headerH() + 12;
      s.style.top = top + 'px';
      const len = Math.max(0, t.offsetWidth - g.clientWidth);
      const dist = len * RATIO;
      geo.current = { len, top, dist };
      w.style.height = s.offsetHeight + dist + 'px';
      update();
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    const ro = new ResizeObserver(measure);
    ro.observe(t);
    ro.observe(g);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      ro.disconnect();
      cancelAnimationFrame(raf);
      reset();
    };
  }, [pin, items]);

  // clavier : quand un lien de la frise prend le focus hors champ, on défile la page jusqu'à lui
  const onFocus = e => {
    if (!pin) return;
    const g = stage.current;
    g.scrollLeft = 0; // le navigateur a pu décaler la fenêtre masquée pour montrer l'élément : on mesure à partir de zéro
    const r = e.target.getBoundingClientRect();
    const gr = g.getBoundingClientRect();
    if (r.left >= gr.left && r.right <= gr.right) return;
    const { len, top, dist } = geo.current;
    const tr = track.current.getBoundingClientRect(); // inclut la translation : r.left - tr.left = position fixe dans la piste
    const want = Math.min(len, Math.max(0, r.left - tr.left - (g.clientWidth - r.width) / 2));
    const wrapTop = wrap.current.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: wrapTop - top + (len ? (want / len) * dist : 0) });
  };

  return (
    <div ref={wrap} className={'hz' + (pin ? ' pin' : '')}>
      <div ref={sticky} className="hz-s">
        <div className="hz-h">
          <h2 className="sec-t" id="ar-frise">
            Sa frise
          </h2>
          <span className="mut pb-1 text-sm">
            Albums, projets et moments clés{pin ? ' · défile la page pour avancer dans le temps' : ''}
          </span>
          <span className="hz-prog" aria-hidden="true">
            <i ref={bar} />
          </span>
        </div>
        <div
          ref={stage}
          className="hz-stage"
          onScroll={e => pin && (e.currentTarget.scrollLeft = 0)}
          {...(pin
            ? {}
            : { tabIndex: 0, role: 'region', 'aria-label': 'Frise chronologique : fais défiler vers la droite' })}
        >
          <ol ref={track} className="hz-track" onFocus={onFocus}>
            {items.map((it, i) => {
              const a = it.al ? AL[it.al] : null;
              const k = a ? 'a:' + it.al : '';
              return (
                <li key={it.key} className={'hz-i ' + it.type + (i % 2 ? ' dn' : ' up')}>
                  <span className="hz-n" style={a ? { '--lab': a.lab } : undefined} aria-hidden="true">
                    {a ? (
                      <svg viewBox="0 0 100 100">
                        <use href="#vn" />
                      </svg>
                    ) : null}
                  </span>
                  <div className="hz-c pn">
                    <p className="hz-y">
                      <b className="dp">{it.y}</b>
                      <span className="bdg">{it.kind}</span>
                    </p>
                    {a ? (
                      <div className="mt-2 flex items-start gap-3">
                        <button
                          className="block w-14 shrink-0"
                          onClick={() => nav({ v: 'al', al: it.al })}
                          aria-label={`Ouvrir ${a.t}`}
                        >
                          <Cover a={it.al} className="lift" alt={false} />
                        </button>
                        <div className="min-w-0">
                          <h3 className="dp text-lg" style={{ lineHeight: 1.2 }}>
                            <button className="text-left hover:underline" onClick={() => nav({ v: 'al', al: it.al })}>
                              {it.titre}
                            </button>
                          </h3>
                          <p className="mut meta text-xs">{a.tr.length} titres</p>
                          <p className="mt-1">
                            <Mini v={avg(st, a, k)} />
                          </p>
                        </div>
                      </div>
                    ) : (
                      <h3 className="mt-2 font-semibold">{it.titre}</h3>
                    )}
                    {it.texte ? <p className="hz-t">{it.texte}</p> : null}
                    {a ? (
                      <button className="lnk mt-1 text-sm" onClick={() => nav({ v: 'al', al: it.al })}>
                        Voir l’album →
                      </button>
                    ) : it.type === 'projet' ? (
                      <p className="mut mt-1 text-xs">Hors catalogue Verso.</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
