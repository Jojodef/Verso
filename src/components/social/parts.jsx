/* Petites pièces du volet social : pseudo cliquable, palier, bouton à confirmer, bouton d'amitié, lignes de membres. */
import { useEffect, useState } from 'react';
import { TIERS } from '../../store/prestige.js';
import { acceptFriend, askFriend, endFriend } from '../../lib/social.js';
import { isBlocked, relationWith } from '../../store/social.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { useSocial } from '../../store/useSocial.js';
import Icon from '../ui/Icon.jsx';
import { Avatar } from '../ui/Media.jsx';

export const tierOf = xp => TIERS.findLast(t => xp >= t[0]);

/** Le palier d'un membre, en toutes lettres avec son petit disque. */
export function Tier({ xp }) {
  const t = tierOf(xp);
  return (
    <span className="so-tier">
      <i className={'so-disc c-' + t[1]} aria-hidden="true" />
      {t[2]}
    </span>
  );
}

/** « @pseudo », qui mène à sa page (à mon profil si c'est moi). */
export function MemberLink({ u, className = '' }) {
  const { st } = useApp();
  const nav = useNav();
  const me = !!st.user && u === st.me;
  return (
    <button
      type="button"
      className={'so-u ' + className}
      onClick={() => nav(me ? { v: 'prof', tab: 'a' } : { v: 'mb', mb: u })}
    >
      @{u}
    </button>
  );
}

/** Une action qu'on ne reprend pas : le premier appui demande, le second fait. */
export function Confirm({ className = 'so-act', children, ask, onDo, disabled }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <button
      type="button"
      className={className + (sure ? ' sure' : '')}
      disabled={disabled}
      onClick={() => {
        setSure(!sure);
        if (sure) onDo();
      }}
    >
      {sure ? ask : children}
    </button>
  );
}

/** Demander, accepter, annuler : le bouton dit où on en est avec cette personne. */
export function FriendButton({ who }) {
  const { st } = useApp();
  const { act, busy } = useSocial();
  const r = relationWith(st, who.id);
  if (st.user?.id === who.id || isBlocked(st, who.id) || (st.user && !st.so.rel)) return null;
  if (r?.st === 'ami')
    return (
      <span className="so-ami">
        <Icon n="ck" size={15} />
        Ami
      </span>
    );
  if (r?.st === 'envoyee')
    return (
      <Confirm
        className="btn o s"
        ask="Annuler la demande ?"
        disabled={busy}
        onDo={() => act(() => endFriend(r.id), { done: 'Demande annulée', again: true })}
      >
        Demande envoyée
      </Confirm>
    );
  return (
    <button
      type="button"
      className="btn s"
      disabled={busy}
      onClick={() =>
        r
          ? act(() => acceptFriend(r.id), { done: `Tu es ami avec @${who.u}`, again: true })
          : act(uid => askFriend(uid, who.id), { done: `Demande envoyée à @${who.u}`, again: true })
      }
    >
      {r ? 'Accepter' : 'Demander en ami'}
    </button>
  );
}

/** Une personne en ligne : avatar, pseudo, palier, puis les boutons donnés. */
export function MemberRow({ who, children }) {
  return (
    <li className="so-row">
      <Avatar u={who.u} z="2.5rem" />
      <div className="min-w-0">
        <MemberLink u={who.u} className="block" />
        <Tier xp={who.xp} />
      </div>
      <div className="so-row-a">{children}</div>
    </li>
  );
}
