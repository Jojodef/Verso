/* /notifications : demandes d'ami, commentaires et « feu » reçus. Les ouvrir les marque comme lues ; les nouvelles
   gardent leur repère jusqu'à la visite suivante. */
import { useEffect, useState } from 'react';
import { endFriend, fetchNotifs, isOld, markRead } from '../lib/social.js';
import { supabase } from '../lib/supabase.js';
import { useApp } from '../store/AppContext.jsx';
import { useSocial } from '../store/useSocial.js';
import { ago, relationWith } from '../store/social.js';
import { nm } from '../store/selectors.js';
import ReviewCard from '../components/social/ReviewCard.jsx';
import { Confirm, FriendButton, MemberLink } from '../components/social/parts.jsx';
import { Avatar, Empty } from '../components/ui/Media.jsx';
import Icon from '../components/ui/Icon.jsx';

/** Le texte d'une notification, à droite de l'avatar. */
function Corps({ neuve, children }) {
  return (
    <div className="min-w-0">
      {neuve ? <span className="sr-only">Nouveau : </span> : null}
      {children}
    </div>
  );
}

function Demande({ x, onGone }) {
  const { st } = useApp();
  const { act, busy } = useSocial();
  const r = relationWith(st, x.who.id);
  return (
    <Corps neuve={x.neuve}>
      <p className="so-line">
        <MemberLink u={x.who.u} />
        <span>veut être ton ami</span>
        <time className="mut text-xs">{ago(x.at)}</time>
      </p>
      <p className="so-go">
        <FriendButton who={x.who} />
        {r?.st === 'recue' ? (
          <Confirm
            ask="Refuser la demande ?"
            disabled={busy}
            onDo={async () => {
              if (await act(() => endFriend(r.id), { done: 'Demande refusée', again: true })) onGone();
            }}
          >
            Refuser
          </Confirm>
        ) : null}
      </p>
    </Corps>
  );
}

/** Un commentaire ou un « feu » : la ligne, et à la demande l'avis avec toute sa discussion. */
function Reaction({ x }) {
  const [open, setOpen] = useState(false);
  const r = x.review,
    quoi = r.text ? 'ton avis' : 'ta note';
  return (
    <>
      <Corps neuve={x.neuve}>
        <p className="so-line">
          <MemberLink u={x.who.u} />
          <span>
            {x.kind === 'com' ? `a commenté ${quoi} sur` : `a mis un feu à ${quoi} sur`} « {nm(r.k)} »
          </span>
          <time className="mut text-xs">{ago(x.at)}</time>
        </p>
        {x.texte ? <p className="so-txt nf-q text-sm">{x.texte}</p> : null}
        <button type="button" className="so-act" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon n="c" size={16} />
          {open ? 'Refermer' : x.kind === 'com' ? 'Voir et répondre' : 'Voir'}
        </button>
      </Corps>
      {/* l'avis et sa discussion prennent toute la largeur : à côté de l'avatar, un téléphone est trop étroit */}
      {open ? (
        <ul className="so-feed nf-avis">
          <ReviewCard review={r} subject flat opened={x.kind === 'com'} />
        </ul>
      ) : null}
    </>
  );
}

export default function Notifications() {
  const { st, dispatch } = useApp();
  const { refresh } = useSocial();
  const uid = st.user?.id,
    { me, xp } = st;
  const [got, setGot] = useState(null),
    [gone, setGone] = useState([]);
  useEffect(() => {
    if (!uid) return;
    let here = true;
    refresh(); // les demandes arrivées depuis la connexion
    fetchNotifs({ id: uid, username: me, xp }).then(
      list => {
        if (!here) return;
        setGot({ list });
        if (list.some(x => x.neuve))
          markRead(uid, Math.max(...list.map(x => x.id))).then(
            () => dispatch({ type: 'so', uid, patch: { nb: 0 } }),
            () => {}
          );
        else dispatch({ type: 'so', uid, patch: { nb: 0 } });
      },
      e =>
        here && setGot({ err: isOld(e) ? 'La base doit être mise à jour : relance supabase-schema.sql.' : e.message })
    );
    return () => {
      here = false;
    };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!supabase) return <Empty title="Comptes indisponibles">Cette version de Verso tourne sans comptes.</Empty>;
  const list = (got?.list || []).filter(x => !gone.includes(x.id) && !st.so.bl.some(b => b.id === x.who.id));
  return (
    <div className="max-w-2xl">
      <h1 className="dp mb-4 text-3xl">Notifications</h1>
      {!uid ? (
        st.cpt ? (
          <p className="mut text-sm" role="status">
            Lecture du compte…
          </p>
        ) : (
          <Empty
            title="Rien sans compte"
            action={
              <button type="button" className="btn s" onClick={() => dispatch({ type: 'auo' })}>
                Se connecter
              </button>
            }
          >
            Connecte-toi pour voir tes demandes d’ami et les réactions à tes avis.
          </Empty>
        )
      ) : !got ? (
        <p className="mut text-sm" role="status">
          Lecture des notifications…
        </p>
      ) : got.err ? (
        <Empty title="Notifications illisibles">{got.err}</Empty>
      ) : list.length ? (
        <ul className="nf-list">
          {list.map(x => (
            <li key={x.id} className={'nf pn' + (x.neuve ? ' neuve' : '')}>
              <Avatar u={x.who.u} z="2.4rem" />
              {x.kind === 'ami' ? <Demande x={x} onGone={() => setGone([...gone, x.id])} /> : <Reaction x={x} />}
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="Rien pour l’instant">
          Les demandes d’ami, les commentaires et les « feu » sur tes avis arrivent ici.
        </Empty>
      )}
    </div>
  );
}
