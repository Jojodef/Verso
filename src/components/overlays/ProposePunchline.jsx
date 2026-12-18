/* Formulaire « Proposer une punchline » : morceau, artiste, phrase, thème, contexte, avec aperçu avant envoi. */
import { useState } from 'react';
import { AL, S } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { MAX, PER_SONG, TAGS, checkPunchline, matchSong, newId, oneLine } from '../../store/proposals.js';
import { Err, Field, FormBox, FormModal, PreviewNote } from './forms.jsx';

const TITLES = [...new Set(Object.values(S).map(s => s.t))];
const ARTISTS = [...new Set(Object.values(AL).map(a => a.ar))];

function Body({ init }) {
  const { st, dispatch } = useApp();
  const close = () => dispatch({ type: 'pfx' });
  // ouvert depuis un son (init.s) : le morceau et l'artiste sont ceux du son et ne se modifient pas
  const son = init.s && S[init.s] ? init.s : null;
  const [f, setF] = useState({
    s: son,
    title: son ? S[son].t : init.title,
    artist: son ? AL[S[son].al].ar : init.artist,
    line: '',
    tag: '',
    context: '',
  });
  const [step, setStep] = useState('edit');
  const [err, setErr] = useState('');
  const set = patch => {
    setF(x => ({ ...x, ...patch }));
    setErr('');
  };

  const preview = () => {
    const e = checkPunchline(f, st.prop.pl);
    if (e) return setErr(e);
    setStep('preview');
  };
  const send = () =>
    dispatch({
      type: 'propAdd',
      kind: 'pl',
      item: {
        id: newId(),
        title: oneLine(f.title),
        artist: oneLine(f.artist),
        line: oneLine(f.line),
        tag: oneLine(f.tag),
        context: f.context.trim(),
        s: f.s || matchSong(f.title, f.artist), // rattachée à la fiche du son quand il est dans le catalogue
        d: new Date().toISOString(),
      },
    });

  if (step === 'preview')
    return (
      <FormBox title="Vérifie ta punchline" step={step} onClose={close}>
        <PreviewNote>Voilà comment elle sera enregistrée. Relis-la avant de l’envoyer.</PreviewNote>
        <div className="pn rc mt-3">
          <span className="bdg">{oneLine(f.tag)}</span>
          <blockquote
            className="lyr my-3 pl-3"
            style={{ fontSize: '1.3rem', lineHeight: 1.55, borderLeft: '4px solid var(--or)' }}
          >
            {oneLine(f.line)}
          </blockquote>
          <p className="text-sm">
            <b>{oneLine(f.title)}</b> <span className="mut">· {oneLine(f.artist)}</span>
          </p>
          {f.context.trim() ? <p className="mut mt-2 text-sm whitespace-pre-line">{f.context.trim()}</p> : null}
        </div>
        <p className="mut mt-3 text-xs">
          Pour l’instant, ta proposition est gardée sur cet appareil, dans ton navigateur.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn grow justify-center" onClick={send}>
            Envoyer ma punchline
          </button>
          <button className="ab" onClick={() => setStep('edit')}>
            Modifier
          </button>
        </div>
      </FormBox>
    );

  return (
    <FormBox
      title="Proposer une punchline"
      intro={
        son
          ? `Une phrase de ce son. Une seule phrase, jamais un couplet entier : ${PER_SONG} propositions au maximum par son.`
          : 'Une phrase qui claque et qui n’est pas encore sur Verso. Une seule phrase, jamais un couplet entier.'
      }
      step={step}
      onClose={close}
    >
      {son ? (
        <p className="pn rc mt-3 text-sm">
          <span className="mut">Son : </span>
          <b>{f.title}</b> <span className="mut">· {f.artist}</span>
        </p>
      ) : null}
      <div className={son ? 'hidden' : 'grid grid-cols-1 gap-x-3 sm:grid-cols-2'}>
        <Field id="pf-title" label="Morceau" count={f.title.length} max={MAX.title}>
          <input
            id="pf-title"
            className="fi"
            list="pf-titles"
            maxLength={MAX.title}
            autoComplete="off"
            value={f.title}
            onChange={e => set({ title: e.target.value })}
          />
        </Field>
        <Field id="pf-artist" label="Artiste" count={f.artist.length} max={MAX.artist}>
          <input
            id="pf-artist"
            className="fi"
            list="pf-artists"
            maxLength={MAX.artist}
            autoComplete="off"
            value={f.artist}
            onChange={e => set({ artist: e.target.value })}
          />
        </Field>
      </div>
      <datalist id="pf-titles">
        {TITLES.map(t => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <datalist id="pf-artists">
        {ARTISTS.map(a => (
          <option key={a} value={a} />
        ))}
      </datalist>
      <Field id="pf-line" label="La phrase" count={f.line.length} max={MAX.line}>
        <textarea
          id="pf-line"
          className="fi lyr"
          rows={3}
          maxLength={MAX.line}
          placeholder="Ta punchline, mot pour mot"
          value={f.line}
          onChange={e => set({ line: e.target.value })}
        />
      </Field>
      <p className="mt-3 mb-1 text-sm font-semibold" id="pf-tags">
        Thème
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-labelledby="pf-tags">
        {TAGS.map(t => (
          <button
            key={t}
            className={'chip' + (oneLine(f.tag) === t ? ' on' : '')}
            aria-pressed={oneLine(f.tag) === t}
            onClick={() => set({ tag: t })}
          >
            {t}
          </button>
        ))}
      </div>
      <Field id="pf-tag" label="Ou écris le tien" count={f.tag.length} max={MAX.tag}>
        <input
          id="pf-tag"
          className="fi"
          maxLength={MAX.tag}
          placeholder="Ex : Nostalgie"
          value={f.tag}
          onChange={e => set({ tag: e.target.value })}
        />
      </Field>
      <Field
        id="pf-ctx"
        label="Contexte (facultatif)"
        count={f.context.length}
        max={MAX.context}
        hint="Où elle tombe dans le morceau, ce qui la rend marquante."
      >
        <textarea
          id="pf-ctx"
          className="fi"
          rows={3}
          maxLength={MAX.context}
          value={f.context}
          onChange={e => set({ context: e.target.value })}
          aria-describedby="pf-ctx-h"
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

export default function ProposePunchline() {
  const { st } = useApp();
  return (
    <FormModal id="pfm" open={!!st.pf} label="Proposer une punchline">
      {st.pf ? <Body init={st.pf} /> : null}
    </FormModal>
  );
}
