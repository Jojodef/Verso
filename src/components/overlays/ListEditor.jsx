/* « Nouvelle liste » / « Modifier la liste » : titre, description, albums et sons dans l'ordre. Le brouillon est dans
   `st.le` (lists.js) ; la fenêtre ne se ferme pas au clic à côté, et Échap garde une liste commencée. */
import { useMemo, useState } from 'react';
import { AL, S, artistLine } from '../../data/index.js';
import { pick } from '../../lib/find.js';
import { nz } from '../../lib/format.js';
import { saveList } from '../../lib/social.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { useSocial } from '../../store/useSocial.js';
import { LIMITES, checkList, move } from '../../store/lists.js';
import { nm } from '../../store/selectors.js';
import Icon from '../ui/Icon.jsx';
import { Cover } from '../ui/Media.jsx';
import { Err, Field, FormBox, FormModal } from './forms.jsx';

const albumDe = k => (k[0] === 's' ? S[k.slice(2)].al : k.slice(2));
const sorte = k => (k[0] === 's' ? 'Son' : 'Album');

/** Chercher un album ou un son à ajouter. */
function Ajout({ items, onAdd }) {
  const [q, setQ] = useState('');
  // construit à la première lettre : le catalogue est long
  const actif = nz(q.trim()).length >= 2;
  const index = useMemo(() => {
    if (!actif) return [];
    const ligne = (k, t) => ({ k, hay: nz(t + ' ' + artistLine(k.slice(2))) });
    return [...Object.keys(AL).map(i => ligne('a:' + i, AL[i].t)), ...Object.keys(S).map(i => ligne('s:' + i, S[i].t))];
  }, [actif]);
  const res = actif ? pick(index, x => x.hay, nz(q.trim()), 6).filter(x => !items.includes(x.k)) : [];
  return (
    <Field id="le-add" label="Ajouter un album ou un son">
      <input
        id="le-add"
        type="search"
        className="fi"
        placeholder="Titre ou artiste"
        autoComplete="off"
        value={q}
        onChange={e => setQ(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && e.preventDefault()}
      />
      <div aria-live="polite">
        {actif && !res.length ? <p className="mut mt-2 text-sm">Rien à ajouter pour cette recherche.</p> : null}
      </div>
      {res.length ? (
        <ul className="le-res">
          {res.map(({ k }) => (
            <li key={k}>
              <button
                type="button"
                onClick={() => {
                  onAdd(k);
                  setQ('');
                }}
              >
                <Cover a={albumDe(k)} alt={false} />
                <span className="min-w-0">
                  <span className="le-t">{nm(k)}</span>
                  <span className="mut le-s">
                    {sorte(k)} · {artistLine(k.slice(2))}
                  </span>
                </span>
                <span className="le-plus" aria-hidden="true">
                  +
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </Field>
  );
}

function Body() {
  const { st, dispatch } = useApp();
  const { act, busy } = useSocial();
  const nav = useNav();
  const [err, setErr] = useState(''),
    [dit, setDit] = useState(''); // annoncé aux lecteurs d'écran après un déplacement
  const d = st.le,
    set = patch => {
      setErr('');
      dispatch({ type: 'led', patch });
    };
  const plein = d.items.length >= LIMITES.titres;
  const submit = async e => {
    e.preventDefault();
    const { values, error } = checkList(d);
    if (error) return setErr(error);
    let id = null;
    const ok = await act(async uid => (id = await saveList(uid, d.id, values)), {
      done: d.id ? 'Liste enregistrée' : 'Liste créée',
    });
    if (!ok) return;
    dispatch({ type: 'lsaved' });
    if (!d.id) nav({ v: 'li', li: id });
  };
  return (
    <FormBox
      title={d.id ? 'Modifier la liste' : 'Nouvelle liste'}
      intro="Toi et tes amis pouvez la voir."
      onClose={() => dispatch({ type: 'lex' })}
    >
      <form onSubmit={submit}>
        <Field id="le-titre" label="Titre" count={d.title.length} max={LIMITES.titre}>
          <input
            id="le-titre"
            className="fi"
            maxLength={LIMITES.titre}
            placeholder="Albums de nuit"
            value={d.title}
            onChange={e => set({ title: e.target.value })}
          />
        </Field>
        <Field id="le-desc" label="Description (facultatif)" count={d.description.length} max={LIMITES.description}>
          <textarea
            id="le-desc"
            className="fi"
            rows={2}
            maxLength={LIMITES.description}
            value={d.description}
            onChange={e => set({ description: e.target.value })}
          />
        </Field>
        <p className="mt-4 text-sm font-semibold">
          Dans la liste <span className="mut meta">{d.items.length}</span>
        </p>
        {d.items.length ? (
          <ol className="le-list">
            {d.items.map((k, i) => (
              <li key={k}>
                <span className="li-n num">{i + 1}</span>
                <Cover a={albumDe(k)} alt={false} />
                <span className="min-w-0">
                  <span className="le-t">{nm(k)}</span>
                  <span className="mut le-s">
                    {sorte(k)} · {artistLine(k.slice(2))}
                  </span>
                </span>
                <span className="le-acts">
                  {[
                    [-1, '↑', 'Monter', i === 0],
                    [1, '↓', 'Descendre', i === d.items.length - 1],
                  ].map(([pas, signe, mot, fin]) => (
                    <button
                      key={pas}
                      type="button"
                      aria-label={`${mot} « ${nm(k)} »`}
                      aria-disabled={fin}
                      onClick={() => {
                        if (fin) return;
                        set({ items: move(d.items, i, pas) });
                        setDit(`« ${nm(k)} » passe en ${i + 1 + pas}`);
                      }}
                    >
                      {signe}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label={`Retirer « ${nm(k)} »`}
                    onClick={() => {
                      set({ items: d.items.filter(x => x !== k) });
                      setDit(`« ${nm(k)} » retiré`);
                    }}
                  >
                    <Icon n="x" size={14} />
                  </button>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mut mt-1 text-sm">Encore vide : cherche un titre ci-dessous.</p>
        )}
        <p className="sr-only" role="status">
          {dit}
        </p>
        {plein ? (
          <p className="mut mt-2 text-sm">{LIMITES.titres} titres au plus : retires-en un pour en ajouter.</p>
        ) : (
          <Ajout items={d.items} onAdd={k => set({ items: [...d.items, k] })} />
        )}
        <Err>{err}</Err>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn grow justify-center" disabled={busy}>
            Enregistrer
          </button>
          <button type="button" className="ab" onClick={() => dispatch({ type: 'lex' })}>
            Annuler
          </button>
        </div>
      </form>
    </FormBox>
  );
}

export default function ListEditor() {
  const { st } = useApp();
  return (
    <FormModal id="lem" open={!!st.le} label={st.le?.id ? 'Modifier la liste' : 'Nouvelle liste'}>
      <Body />
    </FormModal>
  );
}
