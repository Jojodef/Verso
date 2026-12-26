/* L'avis ou la note d'un membre, avec « feu », commentaires et signalement. `subject` : montre aussi de quel disque il
   s'agit (fil, page d'un membre). Les commentaires ne sont lus qu'à l'ouverture. */
import { useEffect, useId, useState } from 'react';
import { S } from '../../data/index.js';
import { addComment, fetchComments, removeComment, report, setFire } from '../../lib/social.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { nm } from '../../store/selectors.js';
import { MAX_COMMENT, ago, isHidden } from '../../store/social.js';
import { useSocial } from '../../store/useSocial.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import ShareButton from '../ui/ShareButton.jsx';
import { Avatar, Cover } from '../ui/Media.jsx';
import { Jour } from '../ui/NoteDate.jsx';
import { Vin } from '../ui/Vinyl.jsx';
import { Confirm, MemberLink } from './parts.jsx';

const SIGNALE = 'Signalé, merci : tu ne le verras plus';

function Comments({ review, onCount, text, setText }) {
  const { st, dispatch } = useApp();
  const { uid, act, busy } = useSocial();
  const [list, setList] = useState(null),
    [err, setErr] = useState('');
  const field = useId();
  useEffect(() => {
    let here = true;
    fetchComments(review.id)
      .then(l => {
        if (!here) return;
        setList(l);
        onCount(l.length);
      })
      .catch(e => here && setErr(e.message));
    return () => {
      here = false;
    };
  }, [review.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const put = next => {
    setList(next);
    onCount(next.length);
  };
  const send = async e => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    let added = null;
    if (await act(async id => (added = await addComment(id, review.id, t)))) {
      if (added) put([...(list || []), added]);
      setText('');
    }
  };
  const shown = (list || []).filter(c => !isHidden(st, c.who.id, c.id));
  return (
    <div className="so-com">
      {err ? (
        <p className="text-sm" role="alert">
          {err}
        </p>
      ) : !list ? (
        <p className="mut text-sm" role="status">
          Lecture des commentaires…
        </p>
      ) : shown.length ? (
        <ul>
          {shown.map(c => (
            <li key={c.id}>
              <Avatar u={c.who.u} z="1.7rem" />
              <div className="min-w-0">
                <p className="so-line">
                  <MemberLink u={c.who.u} />
                  <time className="mut text-xs">{ago(c.at)}</time>
                </p>
                <p className="so-txt text-sm">{c.text}</p>
                {uid ? (
                  <p className="so-acts">
                    {c.who.id === uid || review.uid === uid ? (
                      <Confirm
                        ask="Supprimer ?"
                        disabled={busy}
                        onDo={async () => {
                          if (await act(() => removeComment(c.id))) put(list.filter(x => x.id !== c.id));
                        }}
                      >
                        Supprimer
                      </Confirm>
                    ) : null}
                    {c.who.id !== uid ? (
                      <Confirm
                        ask="Signaler ce commentaire ?"
                        disabled={busy}
                        onDo={async () => {
                          if (await act(id => report(id, { comment_id: c.id }), { done: SIGNALE }))
                            dispatch({ type: 'so', uid, patch: { sig: [...st.so.sig, c.id] } });
                        }}
                      >
                        Signaler
                      </Confirm>
                    ) : null}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mut text-sm">Pas encore de commentaire.</p>
      )}
      {uid ? (
        <form onSubmit={send} className="so-form">
          <label htmlFor={field} className="sr-only">
            Ton commentaire
          </label>
          <textarea
            id={field}
            className="fi"
            rows={1}
            maxLength={MAX_COMMENT}
            placeholder={review.uid === uid ? 'Répondre…' : `Répondre à @${review.u}…`}
            value={text}
            onChange={e => setText(e.target.value)}
          />
          <button className="btn s" disabled={busy || !text.trim()}>
            Envoyer
          </button>
        </form>
      ) : (
        <button type="button" className="lnk mt-2 text-sm" onClick={() => dispatch({ type: 'auo' })}>
          Connecte-toi pour commenter
        </button>
      )}
    </div>
  );
}

export default function ReviewCard({ review: r, subject = false, flat = false, opened = false }) {
  const { st, dispatch } = useApp();
  const { act, uid, busy } = useSocial();
  const nav = useNav();
  const [on, setOn] = useState(r.on),
    [n, setN] = useState(r.n),
    [open, setOpen] = useState(opened),
    [draft, setDraft] = useState(''); // le commentaire commencé, gardé si on referme
  const mine = r.uid === uid,
    son = r.k[0] === 's',
    id = r.k.slice(2),
    fires = r.fire + (on ? 1 : 0);
  if (isHidden(st, r.uid, r.id)) return null;
  const goTo = () => nav(son ? { v: 'tr', s: id } : { v: 'al', al: id });
  return (
    <li className={flat ? 'so-card' : 'rvw'}>
      <Avatar u={r.u} z="2.4rem" />
      <div className="min-w-0">
        <p className="so-line">
          <MemberLink u={r.u} />
          {subject ? <span className="mut text-sm">a {r.text ? 'donné son avis' : 'noté'}</span> : null}
          {!subject && r.v ? <Vin v={r.v} z=".85rem" /> : null}
          <time className="mut text-xs" dateTime={r.at}>
            {ago(r.at)}
          </time>
          <Jour mot="Écouté" iso={r.ecoute} />
        </p>
        {subject ? (
          <div className="so-sub">
            <button type="button" className="so-cv" onClick={goTo} tabIndex={-1} aria-hidden="true">
              <Cover a={son ? S[id].al : id} alt={false} />
            </button>
            <div className="min-w-0">
              <button type="button" className="srow-t" onClick={goTo}>
                {nm(r.k).replaceAll('&', '&\u200B')}
              </button>
              <p className="mut text-xs">
                {son ? 'Son · ' : ''}
                <ArtistLinks id={id} />
              </p>
              {r.v ? <Vin v={r.v} z=".95rem" /> : null}
            </div>
          </div>
        ) : null}
        {r.text ? <p className="so-txt mt-1.5">{r.text}</p> : null}
        <div className="so-acts">
          <button
            type="button"
            className={'so-act' + (on ? ' on' : '')}
            aria-pressed={on}
            disabled={mine || busy}
            aria-label={`Feu${fires ? ' : ' + fires : ''}`}
            onClick={async () => {
              if (await act(me => setFire(me, r.id, !on))) setOn(!on);
            }}
          >
            <Icon n="fe" fill={on} size={16} />
            <span className="meta">{fires || (mine ? 0 : 'Feu')}</span>
          </button>
          <button type="button" className="so-act" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon n="c" size={16} />
            {n ? <span className="meta">{n}</span> : 'Commenter'}
            {n ? <span className="sr-only">commentaire{n > 1 ? 's' : ''}</span> : null}
          </button>
          <ShareButton avis={{ k: r.k, u: r.u, v: r.v, text: r.text }} />
          {!mine && uid && r.text ? (
            <Confirm
              className="so-act end"
              ask="Signaler cet avis ?"
              disabled={busy}
              onDo={async () => {
                if (await act(me => report(me, { rating_id: r.id }), { done: SIGNALE }))
                  dispatch({ type: 'so', uid, patch: { sig: [...st.so.sig, r.id] } });
              }}
            >
              Signaler
            </Confirm>
          ) : null}
        </div>
        {open ? <Comments review={r} onCount={setN} text={draft} setText={setDraft} /> : null}
      </div>
    </li>
  );
}
