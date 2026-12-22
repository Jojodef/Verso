/* Formulaire d'annotation d'une ligne : explication ou analyse, avec aperçu avant envoi. */
import { useState } from 'react';
import { O, P, S, hc } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { ANN_KINDS, MAX, checkAnnotation, kindLabel, newId, oneLine } from '../../store/proposals.js';
import { Err, Field, FormBox, FormModal, PreviewNote } from './forms.jsx';

function Body({ init }) {
  const { st, dispatch } = useApp();
  const close = () => dispatch({ type: 'afx' });
  const [f, setF] = useState({ kind: 'explication', text: '', q: init.q });
  const [step, setStep] = useState('edit');
  const [err, setErr] = useState('');
  const set = patch => {
    setF(x => ({ ...x, ...patch }));
    setErr('');
  };
  const k = init.k,
    song = S[O[k]];
  const kind = ANN_KINDS.find(x => x[0] === f.kind);

  const preview = () => {
    const e = checkAnnotation(f);
    if (e) return setErr(e);
    setStep('preview');
  };
  const send = () =>
    dispatch({
      type: 'propAdd',
      kind: 'ann',
      item: {
        id: newId(),
        k,
        kind: f.kind,
        text: f.text.trim(),
        q: oneLine(f.q),
        d: new Date().toISOString(),
      },
    });

  const line = (
    <blockquote
      className={`lyr ${hc(k)} my-3 pl-3`}
      style={{ fontSize: '1.15rem', lineHeight: 1.6, borderLeft: '4px solid var(--u)' }}
    >
      {P[k]}
      <footer className="mut mt-1 text-xs" style={{ fontFamily: 'var(--fu)' }}>
        {song.t}
      </footer>
    </blockquote>
  );

  if (step === 'preview')
    return (
      <FormBox title="Vérifie ton annotation" step={step} onClose={close}>
        <PreviewNote>Voilà comment elle sera enregistrée. Relis-la avant de l’envoyer.</PreviewNote>
        <div className="pn rc mt-3">
          <p className="flex items-center gap-2">
            <span className="bdg">{kindLabel(f.kind)}</span>
            <span className="mut text-xs">par @{st.me}</span>
          </p>
          {line}
          {oneLine(f.q) ? (
            <p className="lyr mb-2 pl-3 text-sm italic" style={{ borderLeft: '2px solid var(--line)' }}>
              Passage : « {oneLine(f.q)} »
            </p>
          ) : null}
          <p className="leading-relaxed whitespace-pre-line">{f.text.trim()}</p>
        </div>
        <p className="mut mt-3 text-xs">
          {st.user
            ? 'Ton annotation sera enregistrée sur ton compte.'
            : 'Pour l’instant, ton annotation est gardée sur cet appareil, dans ton navigateur.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn grow justify-center" onClick={send}>
            Envoyer mon annotation
          </button>
          <button className="ab" onClick={() => setStep('edit')}>
            Modifier
          </button>
        </div>
      </FormBox>
    );

  return (
    <FormBox
      title="Annoter cette ligne"
      intro="Explique simplement la ligne : ce qu’elle veut dire, et comment la phrase est construite si tu veux."
      step={step}
      onClose={close}
    >
      {line}
      <Field
        id="af-q"
        label="Passage visé (facultatif)"
        count={f.q.length}
        max={MAX.quote}
        hint="Un mot ou un bout de la ligne, si ton annotation n’en concerne qu’une partie."
      >
        <input
          id="af-q"
          className="fi"
          maxLength={MAX.quote}
          value={f.q}
          onChange={e => set({ q: e.target.value })}
          aria-describedby="af-q-h"
        />
      </Field>
      <p className="mt-3 mb-1 text-sm font-semibold" id="af-kind">
        Type d’annotation
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-labelledby="af-kind">
        {ANN_KINDS.map(([v, l]) => (
          <button
            key={v}
            className={'chip' + (f.kind === v ? ' on' : '')}
            aria-pressed={f.kind === v}
            onClick={() => set({ kind: v })}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="mut mt-1 text-xs">{kind[2]}</p>
      <Field id="af-text" label="Ton annotation" count={f.text.length} max={MAX.text}>
        <textarea
          id="af-text"
          className="fi"
          rows={5}
          maxLength={MAX.text}
          placeholder="Ex : ici, il veut dire que… et il joue sur le double sens de…"
          value={f.text}
          onChange={e => set({ text: e.target.value })}
        />
      </Field>
      <Err>{err}</Err>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn grow justify-center" onClick={preview}>
          Voir l’aperçu
        </button>
        <button className="ab" onClick={close}>
          Annuler
        </button>
      </div>
    </FormBox>
  );
}

export default function AnnotateForm() {
  const { st } = useApp();
  return (
    <FormModal id="afm" open={!!st.af} label="Annoter cette ligne">
      {st.af ? <Body key={st.af.k + '|' + st.af.q} init={st.af} /> : null}
    </FormModal>
  );
}
