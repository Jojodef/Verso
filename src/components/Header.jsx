import { useEffect, useRef } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { badge } from '../store/lists.js';
import { rk } from '../store/selectors.js';
import AccountMenu from './AccountMenu.jsx';
import { NAV, navOn } from './nav.js';
import Search from './Search.jsx';
import Icon from './ui/Icon.jsx';

export default function Header() {
  const { st } = useApp();
  const nav = useNav();
  const tabs = useRef(null),
    hd = useRef(null);

  // sa hauteur change avec la largeur : ce qui se colle dessous (rubriques du profil, artiste déplié) lit --hd
  useEffect(() => {
    const el = hd.current;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--hd', el.offsetHeight + 'px'));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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
  }, [st.v]);

  return (
    <header ref={hd} className="hd">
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
        {st.user ? (
          <button
            type="button"
            className={'cloche order-2 sm:order-3 lg:order-4' + (st.v === 'notif' ? ' on' : '')}
            onClick={() => nav({ v: 'notif' })}
            aria-current={st.v === 'notif' ? 'page' : undefined}
            aria-label={st.so.nb ? `Notifications : ${st.so.nb} non lue${st.so.nb > 1 ? 's' : ''}` : 'Notifications'}
            title="Notifications"
          >
            <Icon n="be" size={20} />
            {st.so.nb ? <i aria-hidden="true">{badge(st.so.nb)}</i> : null}
          </button>
        ) : null}
        <AccountMenu />
        <Search key={'search' + st.nav} variant="header" />
        <nav
          ref={tabs}
          id="nav"
          className="order-4 flex w-full overflow-x-auto text-[.95rem] max-sm:hidden lg:order-3 lg:ml-auto lg:w-auto"
          aria-label="Navigation principale"
        >
          {NAV.map(([v, label]) => {
            const on = navOn(st, v);
            return (
              <button
                key={v}
                className={'tab' + (on ? ' on' : '')}
                aria-current={on ? 'page' : undefined}
                onClick={() => nav({ v })}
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
