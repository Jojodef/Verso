/* /membre/:pseudo : le profil public d'un membre (notes et avis), et son Disquaire si on est amis. */
import { useEffect, useMemo, useState } from 'react';
import { S } from '../data/index.js';
import { fmt } from '../lib/format.js';
import { canPreview } from '../lib/preview.js';
import { block, endFriend, fetchMember, isOld, unblock } from '../lib/social.js';
import { supabase } from '../lib/supabase.js';
import { useApp } from '../store/AppContext.jsx';
import { usePlayer } from '../store/PlayerContext.jsx';
import { useNav } from '../store/useNav.js';
import { useSocial } from '../store/useSocial.js';
import { modalOpen } from '../store/selectors.js';
import { commun, isBlocked, relationWith } from '../store/social.js';
import { albumOf, platterTrack } from '../store/studio.js';
import KeyTile from '../components/cards/KeyTile.jsx';
import { NoteRow } from '../components/cards/SongRow.jsx';
import ScrollTabs from '../components/ScrollTabs.jsx';
import Trophy from '../components/Trophy.jsx';
import StudioStage from '../components/studio/StudioStage.jsx';
import ReviewCard from '../components/social/ReviewCard.jsx';
import Compat from '../components/social/Compat.jsx';
import Lists from '../components/social/Lists.jsx';
import { Confirm, FriendButton, tierOf } from '../components/social/parts.jsx';
import { Empty } from '../components/ui/Media.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Jour } from '../components/ui/NoteDate.jsx';
import { Vin } from '../components/ui/Vinyl.jsx';

/** La date d'une note d'un membre : celle de l'écoute s'il l'a donnée, sinon celle de la note. */
const Vue = ({ r }) => <Jour mot={r.ecoute ? 'Écouté' : 'Noté'} iso={r.ecoute || r.noted} />;

/** Le Disquaire d'un ami : la même pièce que la mienne, qu'on visite sans rien y changer. */
function Room({ who, studio }) {
  const { st, dispatch } = useApp();
  const { p, toggle, release } = usePlayer();
  const { theme, slots } = studio,
    tier = tierOf(who.xp),
    track = platterTrack(st, slots[0], p.s),
    heard = !!track && canPreview(track),
    mine = !!track && p.s === track;
  useEffect(() => (track ? () => release(track, 'mb') : undefined), [track, release]);
  return (
    <div className="so-room">
      <div className="st-view">
        <StudioStage
          theme={theme}
          slots={slots}
          on={mine && p.on}
          tier={tier[1]}
          tierLabel={`${tier[2]} au mur`}
          tv={{ kind: 'off', label: 'Télé éteinte' }}
          osd={'@' + who.u.slice(0, 5)}
          deckLabel={
            !track
              ? 'Platine vide'
              : heard
                ? `${mine && p.on ? 'Mettre en pause' : 'Écouter l’extrait de'} « ${S[track].t} »`
                : 'Extrait indisponible'
          }
          onCover={i => {
            const k = slots[i];
            if (k) dispatch({ type: 'vio', al: albumOf(k), s: k[0] === 's' ? k.slice(2) : null, keep: track });
          }}
          inspecting={!!st.vi}
          onDeck={() => heard && toggle(track)}
          deckOff={!heard}
          onTv={() => {}}
          onFill={null}
          paused={modalOpen(st)}
        />
      </div>
      <p className="mut mt-2 text-xs">
        {track
          ? `Sur la platine : « ${S[track].t} ». Touche-la pour écouter l’extrait, ou une pochette pour la voir en 3D.`
          : 'Touche une pochette pour la voir en 3D.'}
      </p>
    </div>
  );
}

function Page({ d }) {
  const { st } = useApp();
  const { act, busy } = useSocial();
  const { who, studio } = d,
    { sig } = st.so,
    reviews = useMemo(() => d.reviews.filter(r => !sig.includes(r.id)), [d, sig]); // sans ce que j'ai signalé
  const rel = relationWith(st, who.id),
    me = who.id === st.user?.id,
    friend = me || rel?.st === 'ami',
    blocked = isBlocked(st, who.id),
    tier = tierOf(who.xp);
  const avis = reviews.filter(r => r.text),
    notes = reviews.filter(r => r.v),
    top = useMemo(
      () =>
        [...reviews]
          .filter(r => r.v >= 4)
          .sort((a, b) => b.v - a.v)
          .slice(0, 6),
      [reviews]
    ),
    ens = commun(st.r, reviews);
  const [tab, setTab] = useState(st.mbv && friend ? 'd' : avis.length || !notes.length ? 'v' : 'r'),
    [all, setAll] = useState(false);
  const s = n => (n > 1 ? 's' : '');
  const list = tab === 'r' ? notes : avis,
    shown = all ? list : list.slice(0, 20);
  return (
    <>
      <section className="pn pf-h mb" aria-label={'Profil de @' + who.u}>
        <div className="pf-tr">
          <Trophy tier={tier} name={'@' + who.u} />
          <div className="min-w-0 flex-1">
            <h1 className="pf-me">
              <span>@{who.u}</span>
            </h1>
            <p className="text-sm">
              {tier[2]} <span className="mut">· {who.xp} XP</span>
            </p>
            {ens && !(friend && !me) ? (
              <p className="mut mt-1 text-sm">
                {ens.n} titre{s(ens.n)} noté{s(ens.n)} en commun, {fmt(ens.ecart)} d’écart en moyenne
              </p>
            ) : null}
            <div className="so-go">
              {blocked ? (
                <button
                  className="btn o s"
                  disabled={busy}
                  onClick={() => act(uid => unblock(uid, who.id), { done: `@${who.u} est débloqué`, again: true })}
                >
                  Débloquer
                </button>
              ) : me ? (
                <span className="so-ami">C’est toi, vu par les autres</span>
              ) : (
                <FriendButton who={who} />
              )}
            </div>
          </div>
        </div>
        <ul className="pf-st trois">
          {[
            ['n', notes.length, 'note' + s(notes.length)],
            ['v', avis.length, 'avis'],
            [
              'm',
              notes.length ? fmt(Math.round((notes.reduce((t, r) => t + r.v, 0) / notes.length) * 10) / 10) : '–',
              'moyenne',
            ],
          ].map(([k, n, t]) => (
            <li key={k}>
              <div>
                <b className="num">{n}</b>
                <span>{t}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {friend && !me && !blocked ? <Compat who={who} reviews={reviews} /> : null}

      {blocked ? (
        <Empty title="Tu as bloqué ce membre">
          Vous ne pouvez plus vous demander en ami, ni commenter les avis l’un de l’autre.
        </Empty>
      ) : (
        <>
          <ScrollTabs
            label={'Rubriques de @' + who.u}
            tabs={[
              ['v', 'Avis'],
              ['r', 'Notes'],
              ['t', 'Son top'],
              ['m', 'Listes'],
              ['d', 'Disquaire'],
            ]}
            current={tab}
            onPick={t => {
              setTab(t);
              setAll(false);
            }}
          />
          {tab === 'm' ? (
            friend ? (
              <Lists uid={who.id} pseudo={who.u} />
            ) : (
              <Empty title="Réservé à ses amis" action={<FriendButton who={who} />}>
                Deviens ami avec @{who.u} pour voir ses listes.
              </Empty>
            )
          ) : tab === 'd' ? (
            !friend ? (
              <Empty title="Réservé à ses amis" action={<FriendButton who={who} />}>
                Deviens ami avec @{who.u} pour visiter sa pièce.
              </Empty>
            ) : studio?.slots ? (
              <Room who={who} studio={studio} />
            ) : (
              <Empty title="Porte fermée">
                {me ? 'Tu n’as pas partagé ton Disquaire.' : `@${who.u} n’a pas encore partagé son Disquaire.`}
              </Empty>
            )
          ) : tab === 't' ? (
            top.length ? (
              <div className="grid max-w-3xl grid-cols-3 gap-x-4 gap-y-6">
                {top.map(r => (
                  <div key={r.k} className="min-w-0">
                    <KeyTile k={r.k} />
                    <Vin v={r.v} z=".85rem" />
                    <p>
                      <Vue r={r} />
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="Pas encore de top">Aucun titre noté 4 ou plus.</Empty>
            )
          ) : shown.length ? (
            <>
              <ul className={tab === 'v' ? 'so-feed max-w-2xl' : 'slist un max-w-3xl'}>
                {shown.map(r =>
                  tab === 'v' ? (
                    <ReviewCard key={r.id} review={r} subject flat />
                  ) : (
                    <NoteRow key={r.id} k={r.k}>
                      <p className="so-line mt-1">
                        <Vin v={r.v} z=".9rem" />
                        <Vue r={r} />
                      </p>
                    </NoteRow>
                  )
                )}
              </ul>
              {list.length > shown.length ? (
                <p className="mt-4 text-center">
                  <button className="btn o s" onClick={() => setAll(true)}>
                    Voir les {list.length}
                  </button>
                </p>
              ) : null}
            </>
          ) : (
            <Empty title={tab === 'v' ? 'Aucun avis' : 'Aucune note'}>@{who.u} n’a encore rien publié ici.</Empty>
          )}
          {st.user && st.so.rel && !me ? (
            <p className="so-acts mt-10">
              {friend ? (
                <Confirm
                  ask={`Retirer @${who.u} de tes amis ?`}
                  disabled={busy}
                  onDo={() => act(() => endFriend(rel.id), { done: 'Ami retiré', again: true })}
                >
                  Retirer de mes amis
                </Confirm>
              ) : null}
              <Confirm
                ask={`Bloquer @${who.u} ? Ses commentaires sous tes avis seront effacés`}
                disabled={busy}
                onDo={() => act(uid => block(uid, who.id), { done: `@${who.u} est bloqué`, again: true })}
              >
                Bloquer
              </Confirm>
            </p>
          ) : null}
        </>
      )}
    </>
  );
}

export default function Member() {
  const { st } = useApp();
  const nav = useNav();
  const uid = st.user?.id,
    mb = st.mb,
    // une amitié acceptée ouvre son Disquaire : on relit
    friend = (st.so.rel || []).some(r => r.who.u === mb && r.st === 'ami');
  const [got, setGot] = useState(null);
  const wait = st.cpt === 'lecture' || (!!uid && !st.so.rel && !st.so.err); // sinon tout serait lu deux fois
  useEffect(() => {
    if (!supabase || wait) return;
    let here = true;
    fetchMember(mb, uid).then(
      d => here && setGot({ d }),
      e =>
        here && setGot({ err: isOld(e) ? 'La base doit être mise à jour : relance supabase-schema.sql.' : e.message })
    );
    return () => {
      here = false;
    };
  }, [mb, uid, friend, wait]);
  const back = (
    <button type="button" className="so-act mb-3" onClick={() => nav({ v: 'am', am: 'amis' })}>
      <Icon n="l" size={16} />
      Amis
    </button>
  );
  if (!supabase) return <Empty title="Comptes indisponibles">Cette version de Verso tourne sans comptes.</Empty>;
  return (
    <>
      {back}
      {!got || wait ? (
        <p className="mut text-sm" role="status">
          Lecture du profil…
        </p>
      ) : got.err ? (
        <Empty title="Profil illisible">{got.err}</Empty>
      ) : got.d ? (
        <Page d={got.d} />
      ) : (
        <Empty title="Personne ici">Aucun membre ne s’appelle @{mb}.</Empty>
      )}
    </>
  );
}
