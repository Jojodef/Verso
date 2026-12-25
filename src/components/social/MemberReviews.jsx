/* Les avis des membres sur un album ou un son (`k`), sur sa fiche. */
import { useEffect, useRef, useState } from 'react';
import { fetchReviews } from '../../lib/social.js';
import { supabase } from '../../lib/supabase.js';
import { useApp } from '../../store/AppContext.jsx';
import { isHidden } from '../../store/social.js';
import ReviewCard from './ReviewCard.jsx';

/** { reviews, notes } ou null (pas de base, pas encore lus, ou base pas à jour). Relu quand mon avis change. */
export function useReviews(k, all = false) {
  const { st } = useApp();
  const uid = st.user?.id,
    mine = st.sr[k]?.text || '',
    note = st.r[k] || 0;
  const [got, setGot] = useState(null);
  const last = useRef({ k, uid, mine, note });
  useEffect(() => {
    if (!supabase || st.cpt === 'lecture') return;
    let here = true;
    const o = last.current,
      wrote = o.k === k && o.uid === uid && (o.mine !== mine || o.note !== note);
    last.current = { k, uid, mine, note };
    // mon avis vient de changer : on laisse le temps à la file d'écriture de l'envoyer
    const t = setTimeout(
      () =>
        fetchReviews(k, uid, all)
          .then(d => here && setGot({ k, ...d }))
          .catch(() => {}), // la fiche reste entière sans eux
      wrote ? 1500 : 0
    );
    return () => {
      here = false;
      clearTimeout(t);
    };
  }, [k, uid, mine, note, st.cpt, all]);
  if (got?.k !== k) return null;
  return { notes: got.notes, reviews: got.reviews.filter(r => !isHidden(st, r.uid, r.id)) };
}

/** Section « Avis » de la fiche d'un son : rien tant que personne n'en a écrit. */
export function SongReviews({ id }) {
  const { st } = useApp();
  const got = useReviews('s:' + id);
  if (!got?.reviews.length) return null;
  return (
    <section className="mt-10">
      <h2 className="sec-t">Avis des membres</h2>
      <ul className="mt-3 max-w-2xl list-none p-0">
        {got.reviews.map(r => (
          <ReviewCard key={r.id + st.user?.id + r.text} review={r} />
        ))}
      </ul>
    </section>
  );
}
