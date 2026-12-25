/* Recherche de sons, d'albums et de punchlines : champ de l'en-tête et grand champ de l'accueil. */
import { useEffect, useRef, useState } from 'react';
import { AL, S, P, O, artistLine, typeOf } from '../data/index.js';
import { nz } from '../lib/format.js';
import { pick } from '../lib/find.js';
import { allArtists } from '../store/artists.js';
import { useNav } from '../store/useNav.js';
import { Cover } from './ui/Media.jsx';

const SUGGEST = ['Kaaris', 'Or noir', 'Booba', 'Deux frères'];

/** Résultats pour une requête déjà normalisée (sans accents, en minuscules). */
function find(q) {
  const so = pick(Object.keys(S), i => nz(S[i].t + ' ' + artistLine(i) + ' ' + AL[S[i].al].t), q),
    al = Object.keys(AL)
      .filter(i => nz(AL[i].t + ' ' + artistLine(i)).includes(q))
      .slice(0, 4),
    pl = Object.keys(P)
      .filter(k => nz(P[k]).includes(q))
      .slice(0, 4);
  const ar = allArtists()
    .filter(x => nz(x.nom).includes(q))
    .slice(0, 3);
  return [
    ...ar.map(x => ({
      g: 'Artistes',
      cover: x.albums[x.albums.length - 1],
      t: x.nom,
      s: `Artiste · ${x.albums.length} ${x.albums.length > 1 ? 'albums' : 'album'}`,
      go: { v: 'ar', ar: x.id },
    })),
    ...so.map(i => ({
      g: 'Sons',
      cover: S[i].al,
      t: S[i].t,
      s: `Son · ${artistLine(i)} · ${AL[S[i].al].t}`,
      go: { v: 'tr', s: i },
    })),
    ...al.map(i => ({
      g: 'Albums',
      cover: i,
      t: AL[i].t,
      s: `${typeOf(i)} de ${artistLine(i)}`,
      go: { v: 'al', al: i },
    })),
    ...pl.map(k => ({ g: 'Punchlines', cover: S[O[k]].al, t: P[k], s: S[O[k]].t, go: { v: 'tr', s: O[k], k } })),
  ];
}

/** variant : « header » (petit champ, avec suggestions à vide) ou « hero » (grand champ de l'accueil). */
export default function Search({ variant }) {
  const hero = variant === 'hero';
  const nav = useNav();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState(-1);
  const box = useRef(null);
  const input = useRef(null);
  const nq = nz(q.trim());
  const res = nq ? find(nq) : [];
  const show = open && (nq || !hero);

  // un clic en dehors referme la liste
  useEffect(() => {
    const away = e => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('click', away);
    return () => document.removeEventListener('click', away);
  }, []);

  const pick = r => nav(r.go);
  const onKeyDown = e => {
    if (e.key === 'Escape') setOpen(false);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!res.length) return;
      setOpen(true);
      setCur(e.key === 'ArrowDown' ? (cur + 1) % res.length : cur <= 0 ? res.length - 1 : cur - 1);
    }
    if (e.key === 'Enter' && res.length) pick(res[Math.max(0, cur)]);
  };

  const list = (
    <>
      {!nq ? (
        <>
          <p className="rsh">Essaie</p>
          <div className="flex flex-wrap gap-2 p-3 pt-1">
            {SUGGEST.map(t => (
              <button
                key={t}
                className="chip"
                onClick={() => {
                  setQ(t);
                  setCur(-1);
                  input.current?.focus();
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </>
      ) : res.length ? (
        res.map((r, i) => (
          <div key={r.g + r.t + i}>
            {i === 0 || res[i - 1].g !== r.g ? <p className="rsh">{r.g}</p> : null}
            <button className={'rs' + (i === cur ? ' cur' : '')} onClick={() => pick(r)}>
              <Cover a={r.cover} className="w-10 shrink-0" alt={false} />
              <span className="min-w-0">
                <span className="block truncate">{r.t}</span>
                <small className="mut block truncate">{r.s}</small>
              </span>
            </button>
          </div>
        ))
      ) : (
        <p className="mut p-4 text-sm">Aucun résultat. Essaie « Kaaris » ou « Deux frères ».</p>
      )}
    </>
  );

  const loupe = (size, cls) => (
    <svg
      className={cls}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
  const common = {
    ref: input,
    type: 'search',
    autoComplete: 'off',
    value: q,
    onChange: e => {
      setQ(e.target.value);
      setCur(-1);
      setOpen(true);
    },
    onFocus: () => setOpen(true),
    onKeyDown,
  };

  if (hero)
    return (
      <div className="hq" ref={box}>
        {loupe(26)}
        <input
          id="hq"
          placeholder={
            window.innerWidth < 360
              ? 'Son, album, artiste…'
              : window.innerWidth < 520
                ? 'Un son, un album, un artiste…'
                : 'Cherche un son, un album ou un artiste…'
          }
          aria-label="Rechercher un son, un album ou un artiste"
          {...common}
        />
        <div id="hres" className={'pn' + (show ? '' : ' hidden')}>
          {show ? list : null}
        </div>
      </div>
    );
  return (
    <div className="srchw relative order-3 w-full sm:order-2 sm:w-auto sm:max-w-lg sm:flex-1" ref={box}>
      {loupe(18, 'mut pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2')}
      <input
        id="q"
        className="srch"
        placeholder="Son, artiste, punchline…"
        aria-label="Rechercher un son, un artiste ou une punchline"
        {...common}
      />
      <div
        id="res"
        className={
          'pn absolute top-full right-0 left-0 z-50 mt-2 max-h-[70vh] overflow-y-auto' + (show ? '' : ' hidden')
        }
      >
        {show ? list : null}
      </div>
    </div>
  );
}
