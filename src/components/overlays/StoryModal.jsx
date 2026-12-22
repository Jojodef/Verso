/* Fenêtre « Créer la vidéo » : edit 2.5D animé, choix de la direction artistique, découpage, export vidéo 9:16. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { exportEdit, videoType } from '../../lib/edit25d.js';
import { slug } from '../../lib/slug.js';
import { DAS, ROLES, TOURS, buildPrompt } from '../../lib/storyboard.js';
import { useApp } from '../../store/AppContext.jsx';
import { explList } from '../../store/selectors.js';
import { EditPreview, EditStill, useEdit } from '../cards/EditCanvas.jsx';
import Icon from '../ui/Icon.jsx';
import { useModalFocus } from './useModalFocus.js';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAIL = {
  unsupported: 'Ce navigateur ne sait pas enregistrer de vidéo : essaie avec Chrome, Edge ou Safari à jour',
  hidden: 'Export arrêté : garde cet onglet affiché jusqu’à la fin, puis relance',
};

function StoryBody({ k }) {
  const { st, dispatch } = useApp();
  const { board, meta, theme } = useEdit(k);
  const [da, setDa] = useState(board.da);
  const [on, setOn] = useState(() => !still());
  const [phase, setPhase] = useState('idle'); // idle → render → done → idle
  const [scene, setScene] = useState(0);
  const [tick, setTick] = useState(0); // redessine l'aperçu en pause après un saut
  // mouvement réduit : on part du dernier plan, où toute la phrase est lisible
  const clock = useRef(still() ? board.dur - 0.05 : 0);
  const bars = useRef(null);
  const fill = useRef(null);
  const job = useRef(null);
  const timer = useRef(0);
  useEffect(
    () => () => {
      job.current?.abort();
      clearTimeout(timer.current);
    },
    []
  );

  const onTick = useCallback(
    t => {
      board.scenes.forEach((s, i) => {
        const el = bars.current?.children[i];
        if (el) el.style.setProperty('--p', Math.min(1, Math.max(0, (t - s.start) / s.dur)));
      });
      setScene(board.scenes.findLastIndex(s => t >= s.start)); // même valeur = pas de nouveau rendu
    },
    [board]
  );

  const seek = i => {
    clock.current = board.scenes[i].start + (on ? 0 : board.scenes[i].dur - 0.05);
    setScene(i);
    if (!on) setTick(n => n + 1);
  };

  const save = async () => {
    if (phase !== 'idle') return;
    const ctl = (job.current = new AbortController());
    const was = on;
    setPhase('render');
    setOn(false); // toute la puissance pour l'export
    try {
      const { blob, ext } = await exportEdit(board, da, meta, {
        signal: ctl.signal,
        onProgress: p => fill.current && (fill.current.style.transform = `scaleX(${p})`),
      });
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement('a'), {
        href: url,
        download: `verso-${slug(meta.title)}-${da}.${ext}`,
      }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setPhase('done');
      dispatch({ type: 'styLog', k });
      timer.current = setTimeout(() => setPhase('idle'), 2500);
    } catch (e) {
      if (ctl.signal.aborted) return;
      setPhase('idle');
      dispatch({ type: 'toast', m: FAIL[e.message] || 'L’export a échoué. Réessaie dans un instant.' });
    }
    if (fill.current) fill.current.style.transform = '';
    setOn(was);
  };
  const copy = async (t, m) => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(t);
      ok = true;
    } catch {
      /* le navigateur refuse l'accès au presse-papiers */
    }
    dispatch({ type: 'toast', m: ok ? m : 'Le navigateur bloque la copie ici' });
  };
  const [tour, why] = TOURS[board.tour];
  const busy = phase === 'render';

  return (
    <div className="sbx pn">
      <button className="vb x" data-close onClick={() => dispatch({ type: 'stx' })} aria-label="Fermer">
        <Icon n="x" />
      </button>
      <h2 className="dp pr-10 text-2xl">Créer la vidéo</h2>
      <p className="mut text-sm">Choisis ta direction artistique, puis exporte ton edit 2.5D en 9:16.</p>

      <div className="sbg">
        <div className="sprev">
          <button
            className="pcd"
            onClick={() => setOn(!on)}
            disabled={busy}
            aria-label={(on ? 'Mettre en pause' : 'Lire') + ` l’edit : « ${board.text} »`}
          >
            <EditPreview key={tick} board={board} meta={meta} da={da} on={on} clock={clock} onTick={onTick} />
            {on || busy ? null : (
              <span className="ppb">
                <Icon n="p" fill size={26} />
              </span>
            )}
          </button>
          <div className="sbars" ref={bars} aria-hidden="true">
            {board.scenes.map((s, i) => (
              <i key={i} style={{ flexGrow: s.dur }} />
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <div className="das" role="group" aria-label="Direction artistique">
            {DAS.map(([id, name, desc]) => (
              <button key={id} onClick={() => setDa(id)} aria-pressed={id === da} disabled={busy}>
                <EditStill board={board} meta={meta} da={id} width={180} />
                <span>
                  <b>{name}</b>
                  <small>
                    {desc}
                    {id === board.da ? ' · conseillé' : ''}
                  </small>
                </span>
              </button>
            ))}
          </div>

          <p className="mt-4 text-sm">
            <span className="bdg">{tour}</span> {theme ? <span className="bdg">Thème : {theme}</span> : null}{' '}
            <span className="mut">{why}</span>
          </p>
          <ol className="plans" aria-label={`Découpage en ${board.scenes.length} plans`}>
            {board.scenes.map((s, i) => (
              <li key={i}>
                <button onClick={() => seek(i)} aria-current={i === scene ? 'true' : undefined} disabled={busy}>
                  <b>{ROLES[s.role]}</b>
                  <span>
                    {s.role === 'signature'
                      ? 'La phrase entière'
                      : s.words.map(x => x.t).join(' ') || 'Plan visuel, sans texte'}
                  </span>
                  <small className="num">{s.dur.toFixed(1).replace('.', ',')} s</small>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <button className="btn sdl" onClick={save} aria-busy={busy}>
        <span className="fl" ref={fill} />
        <span className="lb" role="status">
          {busy ? (
            'Enregistrement… garde cet onglet affiché'
          ) : phase === 'done' ? (
            <>
              <Icon n="ck" />
              Vidéo téléchargée
            </>
          ) : (
            <>
              <Icon n="dl" />
              Exporter la vidéo · {Math.round(board.dur)} s
            </>
          )}
        </span>
      </button>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button className="sb" onClick={() => copy(buildPrompt(board, da, theme), 'Prompt copié, plan par plan')}>
          <Icon n="lk" size={15} />
          Copier le prompt vidéo
        </button>
        <button
          className="sb"
          onClick={() => copy(`« ${board.text} »\n${meta.artist}, « ${meta.title} »\nVerso/`, 'Texte copié')}
        >
          <Icon n="lk" size={15} />
          Copier le texte
        </button>
        <button className="sb" onClick={() => dispatch({ type: 'openDr', k })}>
          <Icon n="e" size={15} />
          {explList(st, k).length ? 'Lire l’explication' : 'Expliquer la punchline'}
        </button>
      </div>
      <p className="mut mt-3 text-center text-xs">
        1080 × 1920, sans son : ajoute la musique dans TikTok, Reels ou Shorts.
        {(videoType() || '').includes('webm')
          ? ' Ton navigateur enregistre en WebM : passe par Chrome, Edge ou Safari à jour pour un MP4.'
          : ''}
      </p>
    </div>
  );
}

export default function StoryModal() {
  const { st, dispatch } = useApp();
  const ref = useModalFocus(!!st.sy);
  return (
    <div
      id="sty"
      ref={ref}
      className="mdl"
      role="dialog"
      aria-modal="true"
      aria-label="Créer la vidéo"
      hidden={!st.sy}
      onClick={e => e.target === e.currentTarget && dispatch({ type: 'stx' })}
    >
      {st.sy ? <StoryBody key={st.sy.k} k={st.sy.k} /> : null}
    </div>
  );
}
