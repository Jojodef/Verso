/* Les listes d'un membre en vignettes : les miennes (profil, avec « Nouvelle liste ») ou celles d'un ami (sa page). */
import { useEffect, useState } from 'react';
import { S } from '../../data/index.js';
import { fetchLists, isOld } from '../../lib/social.js';
import { supabase } from '../../lib/supabase.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { LIMITES } from '../../store/lists.js';
import { Cover, Empty } from '../ui/Media.jsx';

export const MAJ_LISTES = 'La base doit être mise à jour : relance supabase-schema.sql dans Supabase.';

/** Une liste : ses quatre premières pochettes, son titre et combien de titres elle tient. */
function ListCard({ list }) {
  const nav = useNav();
  const n = list.items.length;
  return (
    <li>
      <button type="button" className="li-card pn" onClick={() => nav({ v: 'li', li: list.id })}>
        <span className="li-cv" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => {
            const k = list.items[i];
            return k ? <Cover key={k} a={k[0] === 's' ? S[k.slice(2)].al : k.slice(2)} alt={false} /> : <i key={i} />;
          })}
        </span>
        <span className="li-titre">{list.title}</span>
        <span className="mut text-xs">
          {n} titre{n > 1 ? 's' : ''}
        </span>
        {list.description ? <span className="li-desc mut">{list.description}</span> : null}
      </button>
    </li>
  );
}

/** `uid` : le compte dont on montre les listes ; `mine` : les miennes. */
export default function Lists({ uid, mine = false, pseudo }) {
  const { st, dispatch } = useApp();
  const [got, setGot] = useState(null);
  useEffect(() => {
    if (!uid) return;
    let here = true;
    fetchLists(uid).then(
      lists => here && setGot({ uid, lists }),
      e => here && setGot({ uid, err: isOld(e) ? MAJ_LISTES : e.message })
    );
    return () => {
      here = false;
    };
  }, [uid, st.ls]);

  if (!supabase) return <Empty title="Comptes indisponibles">Cette version de Verso tourne sans comptes.</Empty>;
  if (mine && !uid)
    return st.cpt ? (
      <p className="mut text-sm" role="status">
        Lecture du compte…
      </p>
    ) : (
      <Empty
        title="Des listes à toi"
        action={
          <button type="button" className="btn s" onClick={() => dispatch({ type: 'auo' })}>
            Créer un compte
          </button>
        }
      >
        « Top 10 rap FR », « Albums de nuit »… Il faut un compte pour les garder et les montrer à tes amis.
      </Empty>
    );
  if (!got || got.uid !== uid)
    return (
      <p className="mut text-sm" role="status">
        Lecture des listes…
      </p>
    );
  if (got.err) return <Empty title="Listes illisibles">{got.err}</Empty>;
  const n = got.lists.length;
  return (
    <>
      {mine && n < LIMITES.listes ? (
        <p className="mb-4">
          <button type="button" className="btn s" onClick={() => dispatch({ type: 'leo' })}>
            + Nouvelle liste
          </button>
        </p>
      ) : null}
      {n ? (
        <ul className="li-grid">
          {got.lists.map(l => (
            <ListCard key={l.id} list={l} />
          ))}
        </ul>
      ) : (
        <Empty title="Aucune liste">
          {mine
            ? 'Range tes albums et tes sons dans l’ordre que tu veux : tes amis pourront les voir.'
            : `@${pseudo} n’a pas encore fait de liste.`}
        </Empty>
      )}
    </>
  );
}
