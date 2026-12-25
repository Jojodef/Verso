/* /amis : le fil de mes amis, la recherche de membres et ma liste, les demandes reçues et envoyées (`st.am`). */
import { useEffect, useState } from 'react';
import { acceptFriend, endFriend, searchMembers, unblock } from '../lib/social.js';
import { supabase } from '../lib/supabase.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { friendsOf, isBlocked, likePattern, receivedOf, sentOf } from '../store/social.js';
import { useSocial } from '../store/useSocial.js';
import ScrollTabs from '../components/ScrollTabs.jsx';
import Feed from '../components/social/Feed.jsx';
import { Confirm, FriendButton, MemberRow } from '../components/social/parts.jsx';
import { Empty } from '../components/ui/Media.jsx';

function Search() {
  const { st } = useApp();
  const uid = st.user.id;
  const [q, setQ] = useState(''),
    [got, setGot] = useState(null); // { q, list } ou { q, err }
  useEffect(() => {
    if (!likePattern(q)) return;
    let here = true;
    const t = setTimeout(
      () =>
        searchMembers(q, uid).then(
          list => here && setGot({ q, list }),
          e => here && setGot({ q, err: e.message })
        ),
      300
    );
    return () => {
      here = false;
      clearTimeout(t);
    };
  }, [q, uid]);
  const on = !!likePattern(q),
    list = (on && got?.list?.filter(x => !isBlocked(st, x.id))) || [];
  return (
    <section>
      <label htmlFor="so-q" className="text-sm font-semibold">
        Chercher un membre
      </label>
      <input
        id="so-q"
        type="search"
        className="fi mt-1"
        placeholder="Son pseudo"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="search"
        maxLength={21}
        value={q}
        onChange={e => setQ(e.target.value)}
      />
      <div aria-live="polite">
        {!q ? null : !on ? (
          <p className="mut mt-2 text-sm">Encore une lettre…</p>
        ) : got?.q !== q && !list.length ? (
          <p className="mut mt-2 text-sm">Recherche…</p>
        ) : got?.err ? (
          <p className="mt-2 text-sm">{got.err}</p>
        ) : !list.length ? (
          <p className="mut mt-2 text-sm">Personne à ce pseudo.</p>
        ) : null}
      </div>
      {list.length ? (
        <ul className="so-list">
          {list.map(x => (
            <MemberRow key={x.id} who={x}>
              <FriendButton who={x} />
            </MemberRow>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function People() {
  const { st } = useApp();
  const { act, busy } = useSocial();
  const nav = useNav();
  const F = friendsOf(st);
  return (
    <div className="max-w-2xl space-y-8">
      <Search />
      <section>
        <h2 className="sec-h">
          Mes amis <span className="mut meta text-sm">{F.length}</span>
        </h2>
        {F.length ? (
          <ul className="so-list">
            {F.map(r => (
              <MemberRow key={r.id} who={r.who}>
                <button className="btn o s" onClick={() => nav({ v: 'mb', mb: r.who.u, visit: true })}>
                  Disquaire
                </button>
              </MemberRow>
            ))}
          </ul>
        ) : (
          <p className="mut text-sm">Cherche le pseudo d’un pote au-dessus et envoie-lui une demande.</p>
        )}
      </section>
      {st.so.bl.length ? (
        <section>
          <h2 className="sec-h">Bloqués</h2>
          <ul className="so-list">
            {st.so.bl.map(x => (
              <MemberRow key={x.id} who={x}>
                <button
                  className="btn o s"
                  disabled={busy}
                  onClick={() => act(uid => unblock(uid, x.id), { done: `@${x.u} est débloqué`, again: true })}
                >
                  Débloquer
                </button>
              </MemberRow>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Asks() {
  const { st } = useApp();
  const { act, busy } = useSocial();
  const R = receivedOf(st),
    E = sentOf(st);
  if (!R.length && !E.length)
    return <Empty title="Aucune demande">Celles que tu reçois et celles que tu envoies s’affichent ici.</Empty>;
  return (
    <div className="max-w-2xl space-y-8">
      {R.length ? (
        <section>
          <h2 className="sec-h">Reçues</h2>
          <ul className="so-list">
            {R.map(r => (
              <MemberRow key={r.id} who={r.who}>
                <button
                  className="btn s"
                  disabled={busy}
                  onClick={() => act(() => acceptFriend(r.id), { done: `Tu es ami avec @${r.who.u}`, again: true })}
                >
                  Accepter
                </button>
                <button
                  className="btn o s"
                  disabled={busy}
                  onClick={() => act(() => endFriend(r.id), { done: 'Demande refusée', again: true })}
                >
                  Refuser
                </button>
              </MemberRow>
            ))}
          </ul>
        </section>
      ) : null}
      {E.length ? (
        <section>
          <h2 className="sec-h">Envoyées</h2>
          <ul className="so-list">
            {E.map(r => (
              <MemberRow key={r.id} who={r.who}>
                <Confirm
                  className="btn o s"
                  ask="Annuler ?"
                  disabled={busy}
                  onDo={() => act(() => endFriend(r.id), { done: 'Demande annulée', again: true })}
                >
                  En attente
                </Confirm>
              </MemberRow>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** Ce qui empêche de montrer la page (pas de compte, base pas prête), ou null. */
function Gate({ st, dispatch, refresh }) {
  if (!supabase) return <Empty title="Comptes indisponibles">Cette version de Verso tourne sans comptes.</Empty>;
  if (st.cpt === 'lecture')
    return (
      <p className="mut text-sm" role="status">
        Lecture de ton compte…
      </p>
    );
  if (!st.user)
    return (
      <Empty
        title="Retrouve tes potes"
        action={
          <button className="btn" onClick={() => dispatch({ type: 'auo' })}>
            Se connecter
          </button>
        }
      >
        Avec un compte, tu suis leurs notes, tu commentes leurs avis et tu visites leur Disquaire.
      </Empty>
    );
  if (st.so.err === 'maj')
    return (
      <Empty title="Bientôt prêt">
        Les amis ont besoin de la dernière version de la base : relance supabase-schema.sql dans Supabase.
      </Empty>
    );
  if (st.so.err && !st.so.rel)
    return (
      <Empty
        title="Impossible de lire tes amis"
        action={
          <button className="btn s" onClick={refresh}>
            Réessayer
          </button>
        }
      >
        {st.so.err}
      </Empty>
    );
  if (!st.so.rel)
    return (
      <p className="mut text-sm" role="status">
        Lecture de tes amis…
      </p>
    );
  return null;
}

export default function Friends() {
  const { st, dispatch } = useApp();
  const { refresh } = useSocial();
  // une demande a pu arriver depuis : on relit en ouvrant la page
  useEffect(() => {
    if (st.so.rel || st.so.err) refresh(); // sinon la connexion est déjà en train de les lire
  }, [refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = receivedOf(st).length;
  const go = am => dispatch({ type: 'set', patch: { am } });
  const gate = Gate({ st, dispatch, refresh });
  return (
    <>
      <h1 className="dp text-3xl sm:text-5xl">Amis</h1>
      {gate || (
        <>
          <ScrollTabs
            label="Rubriques des amis"
            tabs={[
              ['fil', 'Fil'],
              ['amis', 'Mes amis'],
              ['demandes', n ? `Demandes (${n})` : 'Demandes'],
            ]}
            current={st.am}
            onPick={go}
          />
          {st.am === 'amis' ? (
            <People />
          ) : st.am === 'demandes' ? (
            <Asks />
          ) : (
            <div className="max-w-2xl">
              <Feed
                none={
                  <Empty
                    title="Ton fil est vide"
                    action={
                      <button className="btn" onClick={() => go('amis')}>
                        Chercher un membre
                      </button>
                    }
                  >
                    Ajoute des amis : leurs notes, leurs avis et leurs disques arrivent ici.
                  </Empty>
                }
              />
            </div>
          )}
        </>
      )}
    </>
  );
}
