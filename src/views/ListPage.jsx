/* /liste/:id : une liste, numérotée, ouverte à son auteur et à ses amis. */
import { useEffect, useState } from 'react';
import { fetchList, isOld, removeList } from '../lib/social.js';
import { supabase } from '../lib/supabase.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { useSocial } from '../store/useSocial.js';
import { NoteRow } from '../components/cards/SongRow.jsx';
import { MAJ_LISTES } from '../components/social/Lists.jsx';
import { Confirm, MemberLink } from '../components/social/parts.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Empty } from '../components/ui/Media.jsx';

function Page({ list }) {
  const { st, dispatch } = useApp();
  const { act, busy } = useSocial();
  const nav = useNav();
  const mine = list.uid === st.user?.id,
    n = list.items.length;
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      dispatch({ type: 'toast', m: 'Lien copié : il s’ouvre pour tes amis' });
    } catch {
      dispatch({ type: 'toast', m: 'Ton navigateur refuse : copie l’adresse de la page.' });
    }
  };
  return (
    <>
      <header className="mb-4 max-w-3xl">
        <h1 className="dp text-3xl break-words">{list.title}</h1>
        <p className="mut mt-1 text-sm">
          {mine ? (
            'Ta liste'
          ) : (
            <>
              Liste de <MemberLink u={list.u} />
            </>
          )}{' '}
          · {n} titre{n > 1 ? 's' : ''}
        </p>
        {list.description ? <p className="so-txt mt-2">{list.description}</p> : null}
        <p className="so-acts mt-3">
          <button type="button" className="so-act" onClick={copier}>
            <Icon n="sh" size={15} />
            Copier le lien
          </button>
          {mine ? (
            <>
              <button type="button" className="so-act" onClick={() => dispatch({ type: 'leo', list })}>
                <Icon n="cr" size={15} />
                Modifier
              </button>
              <Confirm
                ask="Supprimer cette liste ?"
                disabled={busy}
                onDo={async () => {
                  if (await act(() => removeList(list.id), { done: 'Liste supprimée' })) nav({ v: 'prof', tab: 'm' });
                }}
              >
                Supprimer
              </Confirm>
            </>
          ) : null}
        </p>
      </header>
      {n ? (
        <ol className="slist un max-w-3xl">
          {list.items.map((k, i) => (
            <NoteRow key={k} k={k} rang={i + 1} />
          ))}
        </ol>
      ) : (
        <Empty title="Liste vide">{mine ? 'Ajoute des titres avec « Modifier ».' : 'Rien ici pour le moment.'}</Empty>
      )}
    </>
  );
}

export default function ListPage() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const uid = st.user?.id,
    id = st.li;
  const [got, setGot] = useState(null);
  useEffect(() => {
    if (!uid) return;
    let here = true;
    fetchList(id).then(
      list => here && setGot({ list }),
      e => here && setGot({ err: isOld(e) ? MAJ_LISTES : e.message })
    );
    return () => {
      here = false;
    };
  }, [id, uid, st.ls]);

  if (!supabase) return <Empty title="Comptes indisponibles">Cette version de Verso tourne sans comptes.</Empty>;
  const mine = got?.list?.uid === uid;
  return (
    <>
      {uid ? (
        <button
          type="button"
          className="so-act mb-3"
          onClick={() =>
            nav(mine ? { v: 'prof', tab: 'm' } : got?.list?.u ? { v: 'mb', mb: got.list.u } : { v: 'am', am: 'amis' })
          }
        >
          <Icon n="l" size={16} />
          {mine ? 'Mes listes' : got?.list?.u ? '@' + got.list.u : 'Amis'}
        </button>
      ) : null}
      {!uid ? (
        st.cpt ? (
          <p className="mut text-sm" role="status">
            Lecture du compte…
          </p>
        ) : (
          <Empty
            title="Réservé aux amis"
            action={
              <button type="button" className="btn s" onClick={() => dispatch({ type: 'auo' })}>
                Se connecter
              </button>
            }
          >
            Les listes se lisent entre amis : connecte-toi pour ouvrir celle-ci.
          </Empty>
        )
      ) : !got ? (
        <p className="mut text-sm" role="status">
          Lecture de la liste…
        </p>
      ) : got.err ? (
        <Empty title="Liste illisible">{got.err}</Empty>
      ) : got.list ? (
        <Page list={got.list} />
      ) : (
        <Empty title="Liste introuvable">Elle a été supprimée, ou tu n’es pas ami avec son auteur.</Empty>
      )}
    </>
  );
}
