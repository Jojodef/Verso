/* Fenêtre « Créer un visuel », deux onglets qui partagent style, palette et visuel (pochette, artiste, « Ma photo » détourée, icône, aucun).
   Vidéo : edit 2.5D animé, rythme et entrée du texte, son local pour se caler, découpage (durées réglables à la main ou en
   tapant le rythme), export vidéo 9:16. Image : la phrase entière, fixe, en 9:16, 4:5 ou 1:1, export PNG. */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { DAS, ENTREES, FORMATS, PALETTES, RYTHMES, VISUELS, daOf, defaultLook } from '../../lib/edit-looks.js';
import { exportEdit, exportPoster, videoType } from '../../lib/edit25d.js';
import { AUDIO_ACCEPT, openAudio } from '../../lib/local-audio.js';
import { useArtistCut, useCutter } from '../../lib/cutout.js';
import { PHOTO_ACCEPT, useMyPhoto } from '../../lib/my-photo.js';
import { slug } from '../../lib/slug.js';
import { sourcesOf, useVisual } from '../../lib/visuals.js';
import {
  MAX_EDIT,
  MIN_PLAN,
  ROLES,
  TOURS,
  buildPrompt,
  changeDur,
  retime,
  setDurs,
  markWords,
  wordsOf,
} from '../../lib/storyboard.js';
import { useApp } from '../../store/AppContext.jsx';
import { usePlayer } from '../../store/PlayerContext.jsx';
import { explList, propOf } from '../../store/selectors.js';
import { EditPreview, EditStill, PosterStill, useEdit } from '../cards/EditCanvas.jsx';
import Icon from '../ui/Icon.jsx';
import { Arrows } from '../ui/Row.jsx';
import { useModalFocus } from './useModalFocus.js';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAIL = {
  unsupported: 'Ce navigateur ne sait pas enregistrer de vidéo : essaie avec Chrome, Edge ou Safari à jour',
  hidden: 'Export arrêté : garde cet onglet affiché jusqu’à la fin, puis relance',
};

const AUDIO_FAIL = {
  type: 'Choisis un fichier .mp3, .m4a ou .wav',
  size: 'Fichier trop lourd : 80 Mo au maximum',
  decode: 'Ton navigateur n’arrive pas à lire ce fichier audio : essaie en .mp3 ou .wav',
};
/** 0.73 → « 0,73 » ; 8 → « 8 » */
const fr = x => String(Math.round(x * 100) / 100).replace('.', ',');
const mmss = x => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')},${Math.floor((x * 10) % 10)}`;
const planText = s =>
  s.role === 'signature' ? 'La phrase entière' : s.words.map(x => x.t).join(' ') || 'Plan visuel, sans texte';
const TONE = 50;
const TABS = [
  ['video', 'Vidéo'],
  ['image', 'Image'],
];
const download = (blob, name) => {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
/** Le navigateur sait-il envoyer une image à une autre appli (feuille de partage du téléphone) ? */
const canShareImage = () => {
  try {
    return !!navigator.canShare?.({ files: [new File([''], 'verso.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
};

/** Durée d'un plan : − / + de 0,1 s, ou saisie directe (Entrée ou sortie du champ pour valider). */
function Dur({ value, n, onChange, disabled }) {
  const [draft, setDraft] = useState(null); // null = on affiche la valeur
  const commit = () => {
    const v = parseFloat((draft ?? '').replace(',', '.'));
    if (v > 0) onChange(v);
    setDraft(null);
  };
  return (
    <span className="dur">
      <button
        onClick={() => onChange(value - 0.1)}
        disabled={disabled || value <= MIN_PLAN}
        aria-label={`Plan ${n} : 0,1 s de moins`}
      >
        −
      </button>
      <input
        className="num"
        inputMode="decimal"
        aria-label={`Durée du plan ${n}, en secondes`}
        value={draft ?? fr(value)}
        disabled={disabled}
        onFocus={e => e.target.select()}
        onChange={e => setDraft(e.target.value.slice(0, 5))}
        onBlur={commit}
        onKeyDown={e => e.key === 'Enter' && commit()}
      />
      <button onClick={() => onChange(value + 0.1)} disabled={disabled} aria-label={`Plan ${n} : 0,1 s de plus`}>
        +
      </button>
    </span>
  );
}

/** Un réglage : libellé et choix côte à côte. options = [[valeur, contenu, titre], …]. */
function Choice({ label, value, options, onChange, disabled }) {
  return (
    <div className="opt" role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        {options.map(([v, body]) => (
          <button key={v} onClick={() => onChange(v)} aria-pressed={v === value} disabled={disabled}>
            {body}
          </button>
        ))}
      </div>
    </div>
  );
}

/** « Mots mis en avant » : un mot = une pastille. `marks` null = le choix automatique, montré par les pastilles actives. */
function Words({ board, marks, onChange, disabled }) {
  const words = wordsOf(board),
    on = words.filter(w => w.hit).map(w => w.i);
  return (
    <div className="words" role="group" aria-label="Mots mis en avant">
      <p>
        <span>Mots mis en avant</span>
        <button onClick={() => onChange(null)} aria-pressed={!marks} disabled={disabled}>
          Auto
        </button>
        <button onClick={() => onChange([])} aria-pressed={!!marks && !on.length} disabled={disabled}>
          Aucun
        </button>
      </p>
      <div>
        {words.map(w => (
          <button
            key={w.i}
            onClick={() => onChange(w.hit ? on.filter(i => i !== w.i) : [...on, w.i])}
            aria-pressed={w.hit}
            disabled={disabled}
          >
            {w.t}
          </button>
        ))}
      </div>
    </div>
  );
}

function StoryBody({ k }) {
  const { st, dispatch } = useApp();
  const { board: auto, meta: credits, theme } = useEdit(k);
  const [picked, setPicked] = useState(null); // mots en accent choisis à la main (leurs places) ; null = automatique
  const base = useMemo(() => markWords(auto, picked), [auto, picked]);
  const [tab, setTab] = useState('video');
  const image = tab === 'image';
  const [format, setFormat] = useState('story');
  const ratio = FORMATS.find(x => x[0] === format)[2] / 1080;
  const prop = propOf(st, k),
    isProp = !!prop,
    sound = prop?.s;
  const src = useMemo(
    () => sourcesOf(k, isProp ? { s: sound } : null, credits.artist),
    [k, isProp, sound, credits.artist]
  );
  const [visual, setVisual] = useState(src.real ? 'cover' : 'icon');
  const [da, setDa] = useState(base.da);
  const mine = visual === 'mine',
    always = da === 'profondeur'; // ce style vit du sujet détouré
  const cutter = useCutter();
  const {
    photo,
    cut: myCut,
    loading: opening,
    open,
    remove,
    retry,
  } = useMyPhoto(cutter, m => dispatch({ type: 'toast', m }));
  const [wantCut, setWantCut] = useState(false);
  const { pic: found, loading: finding, note } = useVisual(src, visual);
  // photo d'artiste vraiment affichée (pas la pochette qui la remplace) : elle seule se détoure
  const artist = visual === 'artist' && found?.url === src.artist?.url ? found : null;
  const cutOn = wantCut || (mine && always);
  const artistCut = useArtistCut(cutter, artist, wantCut);
  const cut = mine ? myCut : artistCut;
  const cutting = cutOn && !!(mine ? photo : artist) && (cut.step === 'load' || cut.step === 'work');
  const [tone, setTone] = useState(TONE); // contraste de « Ma photo »
  const [raw, setRaw] = useState(false); // couleurs d'origine, sans le traitement du style
  const slow = useDeferredValue(tone); // le curseur reste fluide pendant que les images se refont
  const pic = useMemo(() => {
    const base = cutOn && cut.pic ? cut.pic : mine ? photo : found;
    if (!base) return base;
    // artiste détouré : même traitement des tons que « Ma photo », au réglage normal
    if (!mine) return base.cut ? { ...base, tone: TONE } : base;
    return { ...base, key: base.key + (raw ? ':brut' : ':c' + slow), tone: slow, raw };
  }, [mine, found, cutOn, cut.pic, photo, slow, raw]);
  const picLoading = finding || opening || cutting;
  const meta = useMemo(() => ({ ...credits, pic, bare: visual === 'none' }), [credits, pic, visual]);
  const [pal, setPal] = useState(null); // null = la palette du style
  const [pace, setPace] = useState('standard');
  const [entry, setEntry] = useState('mot');
  const style = daOf(da);
  const look = useMemo(
    () => ({ da, pal: style.pals.includes(pal) ? pal : style.pals[0], entry }),
    [da, style, pal, entry]
  );
  const total = RYTHMES.find(x => x[0] === pace)[2];
  const [durs, setD] = useState(null); // durées réglées à la main ; null = celles du rythme choisi
  const board = useMemo(() => {
    const b = retime(base, total);
    return durs ? setDurs(b, durs) : b;
  }, [base, total, durs]);
  const { p: official, toggle } = usePlayer();
  const [track, setTrack] = useState(null); // son local (lib/local-audio.js)
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const [muted, setMuted] = useState(false);
  const [inc, setInc] = useState(false); // inclure le son dans l'export
  const [tapping, setTapping] = useState(false);
  const marks = useRef([]); // calage en cours : fin de chaque plan déjà passé (s)
  const box = useRef(null);
  const pad = useRef(null);
  const tapBtn = useRef(null);
  const file = useRef(null);
  const photoFile = useRef(null);
  const gone = useRef(false);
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
  useEffect(() => () => track?.close(), [track]);
  useEffect(() => {
    gone.current = false; // en développement, React monte la fenêtre deux fois
    return () => {
      gone.current = true;
      job.current?.abort();
      clearTimeout(timer.current);
    };
  }, []);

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

  const setSpeed = v => {
    // on reste au même endroit de l'edit
    clock.current *= RYTHMES.find(x => x[0] === v)[2] / board.dur;
    setPace(v);
    setD(null);
  };
  const setDur = (i, d) => {
    const next = changeDur(board, i, d),
      { start, dur } = board.scenes[i];
    // l'aperçu reste au même endroit du même plan
    if (clock.current >= start + dur) clock.current += next[i] - dur;
    else if (clock.current > start) clock.current = start + ((clock.current - start) * next[i]) / dur;
    setD(next);
  };

  const pickVisual = v => {
    setVisual(v);
    if (v !== 'mine') return;
    cutter.warm(); // le détourage se prépare pendant qu'on choisit la photo
    if (!photo) photoFile.current.click();
  };

  /* ───── son local ───── */
  const load = async e => {
    const f = e.target.files[0];
    e.target.value = ''; // le même fichier peut être choisi de nouveau
    if (!f) return;
    setLoading(true);
    try {
      const t = await openAudio(f);
      if (gone.current) return t.close();
      if (official.on) toggle(official.s); // un seul son à la fois
      if (st.lp) dispatch({ type: 'lpx' });
      clock.current = 0;
      setTrack(t);
      setOffset(0);
      setMuted(false);
      setOn(true);
    } catch (err) {
      if (!gone.current) dispatch({ type: 'toast', m: AUDIO_FAIL[err.message] || AUDIO_FAIL.decode });
    }
    if (!gone.current) setLoading(false);
  };
  const moveStart = v => {
    track.offset = v;
    track.stop();
    clock.current = 0; // on entend tout de suite le nouveau début
    setOffset(v);
    setOn(true);
  };

  /* ───── calage au rythme : chaque appui termine le plan affiché ───── */
  const startTap = () => {
    marks.current = [];
    clock.current = 0;
    setScene(0);
    setTapping(true);
    setOn(true);
  };
  /** instant de l'edit à montrer : le plan en cours, qui ralentit sur sa fin tant qu'on n'a pas tapé */
  const warp = useCallback(
    t => {
      const s = board.scenes[marks.current.length],
        e = Math.max(0, t - (marks.current.at(-1) || 0)),
        a = s.dur * 0.8,
        b = s.dur - a;
      return s.start + Math.min(s.dur - 0.01, e <= a ? e : a + b * (1 - Math.exp((a - e) / b)));
    },
    [board]
  );
  const tap = e => {
    // l'heure de l'appui lui-même, pas celle de la dernière image affichée
    const now = performance.now(),
      heard = track?.time(),
      t =
        heard != null
          ? heard - Math.min(0.1, Math.max(0, now - e.timeStamp) / 1000)
          : clock.current + Math.min(0.1, Math.max(0, e.timeStamp - (clock.seen || now)) / 1000);
    const list = marks.current;
    if (t - (list.at(-1) || 0) < MIN_PLAN) return; // double appui
    list.push(t);
    if (list.length < board.scenes.length) return setScene(list.length);
    const cuts = list.map(x => Math.round(x * 100) / 100);
    clock.current = 0; // on revoit tout de suite le résultat
    setD(cuts.map((x, i) => Math.round((x - (cuts[i - 1] || 0)) * 100) / 100));
    setTapping(false);
    dispatch({ type: 'toast', m: `Calé : ${cuts.length} plans, ${fr(cuts.at(-1))} s` });
  };
  const cancelTap = () => {
    clock.current = 0;
    setTapping(false);
  };
  const live = useRef({});
  live.current = { tap, cancelTap };
  useEffect(() => {
    if (!tapping) return;
    const back = tapBtn.current;
    pad.current.focus({ preventScroll: true });
    box.current.scrollIntoView({ block: 'start' });
    const key = e => {
      if (e.key === 'Escape' && e.type === 'keydown') {
        e.stopPropagation(); // annule le calage sans fermer la fenêtre
        live.current.cancelTap();
      }
      if (e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.type === 'keydown' && !e.repeat) live.current.tap(e);
    };
    const limit = setInterval(() => {
      if (clock.current < MAX_EDIT) return;
      live.current.cancelTap();
      dispatch({ type: 'toast', m: `Calage arrêté : un edit dure ${MAX_EDIT} s au maximum` });
    }, 500);
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    return () => {
      clearInterval(limit);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('keyup', key, true);
      setTimeout(() => back?.focus({ preventScroll: true }));
    };
  }, [tapping, dispatch]);

  // une photo, un son chargé ou un calage ne se perd pas sur un clic à côté de la fenêtre
  const keep = !!(photo || track || durs || tapping);
  useEffect(() => {
    if (!keep) return;
    const f = e => e.target.id === 'sty' && e.stopPropagation();
    window.addEventListener('click', f, true);
    return () => window.removeEventListener('click', f, true);
  }, [keep]);

  const show = v => {
    if (v === tab) return;
    setTab(v);
    setOn(v === 'video' && !still()); // l'aperçu et son audio s'arrêtent dans l'onglet Image
  };
  const saveImage = async () => {
    if (phase !== 'idle') return;
    setPhase('render');
    try {
      await new Promise(ok => setTimeout(ok, 60)); // laisse le bouton changer avant le calcul
      const { blob } = await exportPoster(board, look, meta, format);
      if (gone.current) return;
      download(blob, `verso-${slug(meta.title)}-${da}-${format}.png`);
      setPhase('done');
      dispatch({ type: 'styLog', k, image: true });
      timer.current = setTimeout(() => setPhase('idle'), 2500);
    } catch {
      if (gone.current) return;
      setPhase('idle');
      dispatch({ type: 'toast', m: 'L’export a échoué. Réessaie dans un instant.' });
    }
  };

  // l'image à partager, gardée tant qu'aucun réglage ne change : si le navigateur refuse le partage parce que le calcul a
  // trop duré (Safari), un second appui l'envoie tout de suite
  const shot = useMemo(() => ({ file: null }), [board, look, meta, format]);
  const [ready, setReady] = useState(null); // le `shot` qui attend ce second appui
  const [shareable] = useState(canShareImage);
  const shareImage = async () => {
    if (phase !== 'idle') return;
    try {
      if (!shot.file) {
        setPhase('render');
        await new Promise(ok => setTimeout(ok, 60)); // laisse le bouton changer avant le calcul
        const { blob } = await exportPoster(board, look, meta, format, 1);
        if (gone.current) return;
        shot.file = new File([blob], `verso-${slug(meta.title)}-${da}-${format}.png`, { type: 'image/png' });
        setPhase('idle');
      }
      await navigator.share({ files: [shot.file] });
      setReady(null);
      dispatch({ type: 'styLog', k, image: true, shared: true });
    } catch (e) {
      if (gone.current) return;
      setPhase('idle');
      if (e?.name === 'AbortError') return; // feuille de partage refermée
      if (e?.name === 'NotAllowedError' && shot.file) return setReady(shot);
      dispatch({ type: 'toast', m: 'Le partage a échoué : télécharge plutôt l’image.' });
    }
  };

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
      const sound = track && inc ? await track.record() : null;
      const { blob, ext } = await exportEdit(board, look, meta, {
        signal: ctl.signal,
        sound,
        onProgress: p => fill.current && (fill.current.style.transform = `scaleX(${p})`),
      });
      download(blob, `verso-${slug(meta.title)}-${da}.${ext}`);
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
  const busy = phase === 'render',
    lock = busy || tapping;

  return (
    <div className="sbx pn">
      <button className="vb x" data-close onClick={() => dispatch({ type: 'stx' })} aria-label="Fermer">
        <Icon n="x" />
      </button>
      <h2 className="dp pr-10 text-2xl">Créer un visuel</h2>
      <div className="stabs" role="tablist" aria-label="Type de visuel">
        {TABS.map(([v, t]) => (
          <button
            key={v}
            id={'stab-' + v}
            className={'tab' + (tab === v ? ' on' : '')}
            role="tab"
            aria-selected={tab === v}
            aria-controls="stab-body"
            tabIndex={tab === v ? 0 : -1}
            disabled={lock}
            onClick={() => show(v)}
            onKeyDown={e => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
              const next = image ? 'video' : 'image';
              show(next);
              document.getElementById('stab-' + next).focus();
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div id="stab-body" role="tabpanel" aria-labelledby={'stab-' + tab}>
        <p className="mut mt-3 text-sm">
          {image
            ? 'Choisis un style et un format, puis exporte la punchline entière en image.'
            : 'Choisis un style, règle-le si tu veux, puis exporte ton edit en 9:16.'}
        </p>

        <div className="sbg">
          <div className="sprev" ref={box}>
            {image ? (
              <div
                className="pcd still"
                role="img"
                aria-label={`Aperçu de l’image : « ${board.text} », ${meta.artist}, ${meta.title}`}
                style={{ aspectRatio: 1 / ratio }}
              >
                <PosterStill board={board} meta={meta} look={look} format={format} ratio={ratio} />
              </div>
            ) : (
              <>
                <button
                  className={tapping ? 'pcd tap' : 'pcd'}
                  onClick={() => tapping || setOn(!on)}
                  onPointerDown={e => tapping && e.button === 0 && tap(e)}
                  disabled={busy}
                  aria-label={
                    tapping ? 'Plan suivant' : (on ? 'Mettre en pause' : 'Lire') + ` l’edit : « ${board.text} »`
                  }
                >
                  <EditPreview
                    key={tick}
                    board={board}
                    meta={meta}
                    look={look}
                    on={on}
                    clock={clock}
                    onTick={onTick}
                    track={track}
                    warp={tapping ? warp : null}
                  />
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
                {tapping ? (
                  <div className="cal">
                    <button
                      className="btn tap"
                      ref={pad}
                      onPointerDown={e => e.button === 0 && tap(e)}
                      onClick={e => e.detail === 0 && tap(e)}
                    >
                      {scene < board.scenes.length - 1 ? 'Plan suivant' : 'Terminer'}
                    </button>
                    <p className="text-sm">
                      <b>
                        Plan {scene + 1} sur {board.scenes.length}
                      </b>
                      {board.scenes[scene + 1] ? `, puis « ${planText(board.scenes[scene + 1])} »` : ', le dernier'}
                    </p>
                    <p className="mut text-xs">Appuie ici, sur l’image ou sur Espace quand le plan doit changer.</p>
                    <button className="sb" onClick={cancelTap}>
                      Annuler
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2">
              <p className="text-sm font-semibold">Style</p>
              <span className="ml-auto">
                <Arrows target="das" />
              </span>
            </div>
            <div className="das" id="das" role="group" aria-label="Style">
              {DAS.map(d => (
                <button
                  key={d.id}
                  onClick={e => {
                    setDa(d.id);
                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                  }}
                  aria-pressed={d.id === da}
                  disabled={lock}
                >
                  <EditStill board={base} meta={meta} look={d.id === da ? look : defaultLook(d.id)} width={180} />
                  <b>{d.name}</b>
                </button>
              ))}
            </div>
            <p className="mut mt-2 text-sm">
              {style.desc}
              {da === base.da ? '. Conseillé pour cette phrase.' : '.'}
            </p>
            <div className="opts">
              <Choice
                label="Palette"
                value={look.pal}
                onChange={setPal}
                disabled={lock}
                options={style.pals.map(p => [
                  p,
                  <>
                    <i className="sw" aria-hidden="true">
                      {[1, 2, 3].map(n => (
                        <i key={n} style={{ background: PALETTES[p][n] }} />
                      ))}
                    </i>
                    {PALETTES[p][0]}
                  </>,
                ])}
              />
              <Words board={base} marks={picked} onChange={setPicked} disabled={lock} />
              <Choice label="Visuel" value={visual} onChange={pickVisual} disabled={lock} options={VISUELS} />
              {mine || artist ? (
                <div className="opt" role="group" aria-label="Détourage">
                  <span />
                  <div>
                    <label className="inc sw-l">
                      <input
                        type="checkbox"
                        role="switch"
                        checked={cutOn}
                        disabled={lock || (mine && always)}
                        onChange={e => setWantCut(e.target.checked)}
                      />
                      Détourer la photo
                      {mine && always ? <small className="mut">Toujours, dans ce style</small> : null}
                    </label>
                    {cutOn && (mine ? photo : artist) && cut.step !== 'ok' && cut.step !== 'idle' ? (
                      <div className="cutp" role="status">
                        {cutting ? (
                          <>
                            <span>
                              {cut.step === 'load'
                                ? 'Préparation du détourage (une seule fois)…'
                                : 'Détourage en cours…'}
                            </span>
                            <progress
                              max="100"
                              value={cut.step === 'load' ? cut.pct : undefined}
                              aria-label="Détourage"
                            />
                          </>
                        ) : cut.step === 'empty' ? (
                          'Personne n’a été trouvé sur la photo : elle est montrée entière.'
                        ) : cut.step === 'fail' ? (
                          <>
                            Le détourage n’a pas marché : la photo est montrée entière.{' '}
                            <button className="lnk" onClick={mine ? retry : artistCut.retry}>
                              Réessayer
                            </button>
                          </>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
              <input
                ref={photoFile}
                type="file"
                accept={PHOTO_ACCEPT}
                hidden
                onChange={e => {
                  const f = e.target.files[0];
                  e.target.value = ''; // la même photo peut être choisie de nouveau
                  if (f) open(f);
                }}
              />
              {mine ? (
                <div className="opt" role="group" aria-label="Photo">
                  <span>Photo</span>
                  <div>
                    {photo ? (
                      <>
                        <span className="fn" title={photo.name}>
                          {photo.name}
                        </span>
                        <button onClick={remove} disabled={lock}>
                          <Icon n="x" size={14} />
                          Retirer
                        </button>
                        {raw ? null : (
                          <label className="deb">
                            Contraste
                            <input
                              type="range"
                              min="0"
                              max="100"
                              step="10"
                              value={tone}
                              disabled={lock}
                              aria-valuetext={tone + ' %'}
                              onChange={e => setTone(+e.target.value)}
                            />
                            <span className="num">{tone}</span>
                          </label>
                        )}
                        <label className="inc">
                          <input
                            type="checkbox"
                            checked={raw}
                            disabled={lock}
                            onChange={e => setRaw(e.target.checked)}
                          />
                          Photo originale (couleurs)
                        </label>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => photoFile.current.click()}
                          disabled={lock || opening}
                          aria-busy={opening}
                        >
                          <Icon n="pl" size={14} />
                          {opening ? 'Lecture de la photo…' : 'Importer une photo'}
                        </button>
                        <small className="mut self-center">Elle reste sur ton appareil.</small>
                      </>
                    )}
                  </div>
                </div>
              ) : null}
              {finding || note || (!mine && pic?.credit) ? (
                <p className="vnote mut" role="status">
                  {finding ? (
                    'Chargement de l’image…'
                  ) : pic?.credit ? (
                    <a href={pic.page} target="_blank" rel="noreferrer">
                      {pic.credit}
                    </a>
                  ) : (
                    note
                  )}
                </p>
              ) : null}
              {image ? (
                <Choice label="Format" value={format} onChange={setFormat} disabled={lock} options={FORMATS} />
              ) : (
                <>
                  <Choice
                    label="Rythme"
                    value={durs ? null : pace}
                    onChange={setSpeed}
                    disabled={lock}
                    options={RYTHMES.map(([v, t, s]) => [v, `${t} · ${s} s`])}
                  />
                  <Choice label="Texte" value={entry} onChange={setEntry} disabled={lock} options={ENTREES} />
                  <div className="opt" role="group" aria-label="Audio">
                    <span>Audio</span>
                    <div>
                      <input ref={file} type="file" accept={AUDIO_ACCEPT} onChange={load} hidden />
                      {track ? (
                        <>
                          <button
                            onClick={() => {
                              setInc(false);
                              setTrack(null);
                            }}
                            disabled={lock}
                            aria-label="Retirer l’audio"
                            className="order-3"
                          >
                            <Icon n="x" size={14} />
                          </button>
                          <button
                            onClick={() => {
                              track.mute(!muted);
                              setMuted(!muted);
                            }}
                            disabled={busy}
                            aria-label={muted ? 'Remettre le son' : 'Couper le son'}
                            className="order-2"
                          >
                            <Icon n={muted ? 'mu' : 'vo'} size={16} />
                          </button>
                          <span className="fn" title={track.name}>
                            {track.name}
                          </span>
                          {track.dur > 15 ? (
                            <label className="deb">
                              Début
                              <input
                                type="range"
                                min="0"
                                max={Math.floor((track.dur - 2) * 10) / 10}
                                step="0.1"
                                value={offset}
                                disabled={lock}
                                aria-valuetext={mmss(offset)}
                                onChange={e => moveStart(+e.target.value)}
                              />
                              <span className="num">{mmss(offset)}</span>
                            </label>
                          ) : null}
                          <label className="inc">
                            <input
                              type="checkbox"
                              checked={inc}
                              disabled={lock}
                              onChange={e => setInc(e.target.checked)}
                            />
                            Inclure l’audio dans l’export
                          </label>
                        </>
                      ) : (
                        <>
                          <button onClick={() => file.current.click()} disabled={lock || loading} aria-busy={loading}>
                            <Icon n="pl" size={14} />
                            {loading ? 'Lecture du fichier…' : 'Importer un audio'}
                          </button>
                          <small className="mut self-center">Il reste sur ton appareil.</small>
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {image ? null : (
              <>
                <p className="mt-4 text-sm">
                  <span className="bdg">{tour}</span> {theme ? <span className="bdg">Thème : {theme}</span> : null}{' '}
                  <span className="mut">{why}</span>
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    {board.scenes.length} plans, <span className="num">{fr(board.dur)} s</span>
                  </p>
                  <button className="sb" ref={tapBtn} onClick={startTap} disabled={lock}>
                    <Icon n="bo" size={15} />
                    Caler au rythme
                  </button>
                </div>
                <ol className="plans" aria-label={`Découpage en ${board.scenes.length} plans`}>
                  {board.scenes.map((s, i) => (
                    <li key={i} aria-current={i === scene ? 'true' : undefined}>
                      <button className="go" onClick={() => seek(i)} disabled={lock}>
                        <b>{ROLES[s.role]}</b>
                        <span>{planText(s)}</span>
                      </button>
                      <Dur value={s.dur} n={i + 1} onChange={d => setDur(i, d)} disabled={lock} />
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        </div>

        <button
          className="btn sdl"
          onClick={image ? saveImage : save}
          aria-busy={busy}
          disabled={tapping || picLoading}
        >
          <span className="fl" ref={fill} />
          <span className="lb" role="status">
            {busy ? (
              image ? (
                'Création de l’image…'
              ) : (
                'Enregistrement… garde cet onglet affiché'
              )
            ) : phase === 'done' ? (
              <>
                <Icon n="ck" />
                {image ? 'Image téléchargée' : 'Vidéo téléchargée'}
              </>
            ) : (
              <>
                <Icon n="dl" />
                {image ? 'Exporter l’image (PNG)' : `Exporter la vidéo · ${fr(board.dur)} s`}
              </>
            )}
          </span>
        </button>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {image && shareable ? (
            <button className="sb" onClick={shareImage} disabled={busy || picLoading}>
              <Icon n="sh" size={15} />
              {ready === shot ? 'Image prête : touche pour partager' : 'Partager l’image'}
            </button>
          ) : null}
          {image ? null : (
            <button
              className="sb"
              onClick={() =>
                copy(
                  buildPrompt(
                    board,
                    look,
                    theme,
                    pic && visual === 'cover' ? 'cover' : visual === 'none' ? 'none' : 'icon'
                  ),
                  'Prompt copié, plan par plan'
                )
              }
            >
              <Icon n="lk" size={15} />
              Copier le prompt vidéo
            </button>
          )}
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
          {image
            ? format === 'story'
              ? '2160 × 3840, PNG. Marges prévues pour les boutons des Stories, de TikTok et de Reels.'
              : `2160 × ${2160 * ratio}, PNG.`
            : track && inc
              ? '1080 × 1920, avec ton audio.'
              : '1080 × 1920, sans son : ajoute la musique dans TikTok, Reels ou Shorts.'}
          {!image && (videoType(track && inc) || '').includes('webm')
            ? ' Ton navigateur enregistre en WebM : passe par Chrome, Edge ou Safari à jour pour un MP4.'
            : ''}
        </p>
      </div>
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
      aria-label="Créer un visuel"
      hidden={!st.sy}
      onClick={e => e.target === e.currentTarget && dispatch({ type: 'stx' })}
    >
      {st.sy ? <StoryBody key={st.sy.k} k={st.sy.k} /> : null}
    </div>
  );
}
