/* Le fil : ce que font mes amis (notes, avis, disques posés dans leur Disquaire, paliers). `max` : un aperçu court. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchFeed } from '../../lib/social.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { nm } from '../../store/selectors.js';
import { ago, friendsOf, toFeed } from '../../store/social.js';
import { albumOf } from '../../store/studio.js';
import { Avatar, Cover, Empty } from '../ui/Media.jsx';
import ReviewCard from './ReviewCard.jsx';
import { MemberLink } from './parts.jsx';

function Item({ x }) {
  const nav = useNav();
  if (x.kind === 'note') return <ReviewCard review={x.review} subject flat />;
  return (
    <li className="so-card">
      <Avatar u={x.who.u} z="2.4rem" />
      <div className="min-w-0">
        <p className="so-line">
          <MemberLink u={x.who.u} />
          <span className="mut text-sm">
            {x.kind === 'palier'
              ? 'passe un palier'
              : `expose ${x.keys.length > 1 ? x.keys.length + ' disques' : 'un disque'} dans son Disquaire`}
          </span>
          <time className="mut text-xs">{ago(x.at)}</time>
        </p>
        {x.kind === 'palier' ? (
          <p className="so-pal">
            <i className={'so-disc c-' + x.tier[1]} aria-hidden="true" />
            <b>{x.tier[2]}</b>
          </p>
        ) : (
          <>
            <ul className="so-cvs">
              {x.keys.slice(0, 5).map(k => (
                <li key={k}>
                  <button
                    type="button"
                    className="block w-full"
                    aria-label={nm(k)}
                    onClick={() => nav(k[0] === 's' ? { v: 'tr', s: k.slice(2) } : { v: 'al', al: k.slice(2) })}
                  >
                    <Cover a={albumOf(k)} alt={false} />
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="lnk mt-1 text-sm"
              onClick={() => nav({ v: 'mb', mb: x.who.u, visit: true })}
            >
              Visiter son Disquaire
            </button>
          </>
        )}
      </div>
    </li>
  );
}

export default function Feed({ max, none }) {
  const { st } = useApp();
  const uid = st.user?.id,
    friends = friendsOf(st)
      .map(r => r.who.id)
      .join();
  const [d, setD] = useState(null),
    [err, setErr] = useState(''),
    [more, setMore] = useState(false);
  const read = useCallback(
    before =>
      fetchFeed(uid, before, max ? max * 5 : undefined).then(
        x => {
          setErr('');
          setD(o => {
            if (!before || !o) return x;
            const seen = new Set(o.rows.map(r => r.id));
            return {
              rows: [...o.rows, ...x.rows.filter(r => !seen.has(r.id))],
              own: { ...o.own, ...x.own },
              next: x.next,
            };
          });
        },
        e => setErr(e.message)
      ),
    [uid, max]
  );
  const items = useMemo(() => (d ? toFeed(d.rows, d.own) : []), [d]);
  useEffect(() => {
    if (uid && friends) read();
  }, [uid, friends, read]);
  if (st.so.rel && !friends) return none || null;
  if (err && !d)
    return (
      <Empty
        title="Le fil ne répond pas"
        action={
          <button className="btn s" onClick={() => read()}>
            Réessayer
          </button>
        }
      >
        {err}
      </Empty>
    );
  if (!d)
    return (
      <p className="mut text-sm" role="status">
        Lecture du fil…
      </p>
    );
  if (!items.length)
    return max ? (
      <p className="mut text-sm">Tes amis n’ont encore rien noté.</p>
    ) : (
      <Empty title="Rien de neuf">Dès qu’un ami note, écrit un avis ou expose un disque, tu le vois ici.</Empty>
    );
  return (
    <>
      <ul className="so-feed">
        {(max ? items.slice(0, max) : items).map(x => (
          <Item key={x.id} x={x} />
        ))}
      </ul>
      {err && !max ? (
        <p className="mt-4 text-center text-sm" role="alert">
          {err}
        </p>
      ) : null}
      {d.next && !max ? (
        <p className="mt-4 text-center">
          <button
            className="btn o s"
            disabled={more}
            onClick={async () => {
              setMore(true);
              await read(d.next);
              setMore(false);
            }}
          >
            {more ? 'Lecture…' : 'Voir plus ancien'}
          </button>
        </p>
      ) : null}
    </>
  );
}
