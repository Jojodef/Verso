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
import { CERTIFS, CERT_HUE, certOf } from '../lib/certif.js';
import { leDisque, titres } from '../lib/kind.js';
import { Cover } from './ui/Media.jsx';
import { Mini } from './ui/Vinyl.jsx';

const RATIO = 1.25; // pixels de page défilés pour 1 pixel de frise : un peu plus lent que 1 pour garder la main
const LONG = 12; // au-delà, la frise avance plus vite (1 pour 1) et on peut la passer d'un bouton
const PIN_REM = 3; // ce que le bloc gagne en hauteur une fois collé (barre de progression, bouton « Passer la frise »)
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
// bas de l'en-tête collé : app installée, il commence sous la barre d'état
const headerH = () => {
  const h = document.querySelector('.hd');
  return h ? h.offsetHeight + (parseFloat(getComputedStyle(h).top) || 0) : 70;
};
const tabbarH = () => document.querySelector('.tabbar')?.offsetHeight || 0; // barre d'onglets du téléphone

/** « 2018-12-06 » → « 6 décembre 2018 », « 2012-03 » → « mars 2012 » ; rien pour une année seule (déjà affichée en grand). */
function jour(date) {
  const [y, m, d] = date.split('-').map(Number);
  if (!m) return '';
  return new Date(y, m - 1, d || 1).toLocaleDateString('fr-FR', {
    day: d ? 'numeric' : undefined,
    month: 'long',
    year: 'numeric',
  });
}
/** Hauteur d'écran stable : `innerHeight` change quand la barre d'adresse du téléphone se replie, et la frise passait alors
 *  de la bande au mode collé en pleine lecture (la page sautait). 100lvh, la hauteur barre repliée, ne bouge pas. */
function hauteurStable() {
  const sonde = document.createElement('div');
  sonde.style.cssText = 'position:fixed;top:0;height:100lvh;visibility:hidden;pointer-events:none';
  document.body.appendChild(sonde);
  const h = sonde.offsetHeight;
  sonde.remove();
  return h || window.innerHeight; // navigateur sans lvh
}
const site = url => new URL(url).hostname.replace(/^(www|fr|en|leclaireur)\./, '');

/** Petit disque de certification, à la couleur du métal. Décoratif : le niveau est écrit à côté. */
const Disque = ({ c }) => (
  <svg viewBox="0 0 20 20" className="hz-d" style={{ '--c': CERT_HUE[c] }} aria-hidden="true">
    <circle cx="10" cy="10" r="9" />
    <circle cx="10" cy="10" r="6" />
    <circle cx="10" cy="10" r="1.6" />
  </svg>
);

export default function ArtistTimeline({ items }) {
  const { st } = useApp();
  const nav = useNav();
  const wrap = useRef(null);
  const sticky = useRef(null);
  const stage = useRef(null);
  const track = useRef(null);
  const bar = useRef(null);
  const end = useRef(null);
  const geo = useRef({ len: 0, top: 0, dist: 0 });
  const [pin, setPin] = useState(false);
  const [court, setCourt] = useState(false); // toute la frise tient à l'écran : rien à faire défiler
  const long = items.length > LONG;

  // une carte doit tenir dans une demi-hauteur : la frise grandit si la plus haute en demande plus (avant de choisir le mode)
  useLayoutEffect(() => {
    const w = wrap.current,
      g = stage.current,
      t = track.current;
    const cartes = [...t.querySelectorAll('.hz-c')];
    const ajuster = () => {
      const haute = Math.max(0, ...cartes.map(c => c.offsetHeight));
      w.style.setProperty('--hz-h', `max(30rem, ${2 * Math.ceil(haute + 1.6 * rem())}px)`); // 1.6rem : écart au rail
      setCourt(t.offsetWidth <= g.clientWidth);
    };
    ajuster();
    const ro = new ResizeObserver(ajuster); // polices chargées, largeur d'écran changée
    [t, g, ...cartes].forEach(e => ro.observe(e));
    return () => ro.disconnect();
  }, [items]);

  // mode : collé si l'écran est assez haut et que les animations sont permises
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const decide = () => {
      const pinned = wrap.current.classList.contains('pin');
      const aide = sticky.current.querySelector('.hz-aide')?.offsetHeight || 0; // présente seulement en bande
      const need = sticky.current.offsetHeight - aide + (pinned ? 0 : PIN_REM * rem()) + headerH() + 12 + tabbarH();
      setPin(!mq.matches && hauteurStable() >= need);
    };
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
      const dist = len * (long ? 1 : RATIO);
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
  }, [pin, items, long, court]);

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

  // la page saute juste après la frise ; le focus suit, pour le clavier
  const passer = () => {
    const w = wrap.current;
    window.scrollTo({ top: w.getBoundingClientRect().bottom + window.scrollY - headerH() - 12 });
    end.current.focus({ preventScroll: true });
  };

  return (
    <div ref={wrap} className={'hz' + (pin ? ' pin' : '') + (court ? ' court' : '')}>
      <div ref={sticky} className="hz-s">
        <div className="hz-h">
          <h2 className="sec-t" id="ar-frise">
            Sa frise
          </h2>
          <span className="mut pb-1 text-sm">
            Albums, projets et moments clés
            {pin && !court ? <span className="max-sm:hidden"> · défile la page pour avancer dans le temps</span> : null}
          </span>
          {pin && long ? (
            <button className="lnk hz-hit pb-1 text-sm" onClick={passer}>
              Passer la frise
            </button>
          ) : null}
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
              const cert = certOf(it.certification);
              const quand = [it.lieu, a ? '' : jour(it.date)].filter(Boolean).join(' · ');
              const titre = it.titre.replaceAll('&', '&\u200B'); // « A&B » très long : retour à la ligne permis après le &
              return (
                <li key={it.key} className={'hz-i ' + it.type + (i % 2 ? ' dn' : ' up')}>
                  <span className="hz-n" style={a ? { '--lab': a.lab } : undefined} aria-hidden="true">
                    {a ? (
                      <svg viewBox="0 0 100 100">
                        <use href="#vn" />
                      </svg>
                    ) : cert ? (
                      <Disque c={cert} />
                    ) : null}
                  </span>
                  <div className="hz-c pn">
                    <p className="hz-y">
                      <b className="dp">{it.y}</b>
                      <span className="bdg">{it.kind}</span>
                      {cert ? <span className="hz-m">{CERTIFS[cert].toLowerCase()}</span> : null}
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
                            <button
                              className="hz-hit text-left hover:underline"
                              onClick={() => nav({ v: 'al', al: it.al })}
                            >
                              {titre}
                            </button>
                          </h3>
                          <p className="mut meta text-xs">{titres(a.tr.length)}</p>
                          <p className="mt-1">
                            <Mini v={avg(st, a, k)} />
                          </p>
                        </div>
                      </div>
                    ) : (
                      <h3 className="mt-2 font-semibold">{titre}</h3>
                    )}
                    {quand || it.src ? (
                      <p className="mut mt-1 text-xs">
                        {quand}
                        {quand && it.src ? ' · ' : ''}
                        {it.src ? (
                          <a
                            className="hz-src hz-hit"
                            href={it.src}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={site(it.src)}
                            aria-label={`Source : ${site(it.src)} (nouvel onglet)`}
                          >
                            Source
                          </a>
                        ) : null}
                      </p>
                    ) : null}
                    {it.texte ? <p className="hz-t">{it.texte}</p> : null}
                    {a ? (
                      <button className="lnk hz-hit hz-voir mt-1 text-sm" onClick={() => nav({ v: 'al', al: it.al })}>
                        Voir {leDisque(a.kd)} →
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
        {pin || court ? null : <p className="hz-aide mut">Glisse sur le côté pour avancer dans le temps →</p>}
      </div>
      <span ref={end} tabIndex={-1} className="hz-end" />
    </div>
  );
}
