import { useEffect, useRef } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { rk } from '../store/selectors.js';
import Search from './Search.jsx';
import { ModeToggle } from './ThemeControls.jsx';
import { Avatar } from './ui/Media.jsx';

/* Le profil (avec les favoris) n'est plus un onglet : c'est la bulle d'avatar en haut à droite */
const NAV = [
  ['home', 'Découvrir', 'home'],
  ['pl', 'Punchlines', 'pl'],
  ['ed', 'Edits', 'ed'],
];
const navOn = (st, n) => (n === 'home' ? ['home', 'al', 'tr', 'ar'].includes(st.v) : st.v === n);

export default function Header({ theme }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const tabs = useRef(null);

  // sur petit écran, l'onglet actif est ramené au centre de la barre
  useEffect(() => {
    const nv = tabs.current,
      o = nv && nv.querySelector('.on');
    if (nv && o && nv.scrollWidth > nv.clientWidth)
      nv.scrollLeft = Math.max(
        0,
        o.getBoundingClientRect().left -
          nv.getBoundingClientRect().left +
          nv.scrollLeft +
          o.offsetWidth / 2 -
          nv.clientWidth / 2
      );
  }, [st.v, st.tab]);

  return (
    <header className="hd">
      <div className="wrap flex flex-wrap items-center gap-x-2 gap-y-2 py-3 sm:gap-x-4">
        <button
          className="dp order-1 text-2xl sm:text-3xl"
          onClick={() => nav({ v: 'home' })}
          aria-label="Verso, accueil"
        >
          Verso<span style={{ color: 'var(--or)' }}>/</span>
        </button>
        <button
          key={'xp' + st.xpBump}
          id="xp"
          className={'xpp order-2 ml-auto sm:order-3 lg:order-4 lg:ml-0' + (st.xpBump ? ' bump' : '')}
          onClick={() => nav({ v: 'prof', tab: 'x' })}
          aria-label="Mes références et mes XP"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
            <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
          </svg>
          <b id="xpn">{st.xp}</b>
          <span className="max-sm:hidden">XP</span>
          <span id="xpr" className="hidden xl:inline">
            {' · ' + rk(st.xp)[1]}
          </span>
        </button>
        <div className="order-2 flex items-center gap-2 sm:order-3 sm:gap-3 lg:order-4">
          <ModeToggle mode={theme.mode} onToggle={theme.toggleMode} />
        </div>
        <button
          className={'pfb order-2 sm:order-3 lg:order-4' + (st.v === 'prof' ? ' on' : '')}
          onClick={() => dispatch({ type: 'auo' })}
          aria-haspopup="dialog"
          aria-label={st.user ? 'Mon compte, @' + st.me : 'Se connecter ou créer un compte'}
          aria-current={st.v === 'prof' ? 'page' : undefined}
          title={st.user ? '@' + st.me : 'Se connecter'}
        >
          <Avatar u={st.me} z="1.9rem" />
        </button>
        <Search key={'search' + st.nav} variant="header" />
        <nav
          ref={tabs}
          id="nav"
          className="order-4 flex w-full overflow-x-auto text-[.95rem] lg:order-3 lg:ml-auto lg:w-auto"
          aria-label="Navigation principale"
        >
          {NAV.map(([n, label, v, tab]) => {
            const on = navOn(st, n);
            return (
              <button
                key={n}
                className={'tab' + (on ? ' on' : '')}
                aria-current={on ? 'page' : undefined}
                onClick={() => nav({ v, tab })}
              >
                {label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
