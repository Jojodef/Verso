/* Studio d'écoute du Disquaire : la pièce montre ce qu'on a choisi (`st.dq`, voir roomOf). La platine lance l'extrait
   officiel de 30 s, la télé ouvre le clip ou un edit du disque posé, une pochette s'ouvre dans l'inspecteur 3D, d'où on
   peut la poser sur la platine. */
import { useEffect, useRef } from 'react';
import { S, artistLine } from '../../data/index.js';
import { canPreview } from '../../lib/preview.js';
import { useApp } from '../../store/AppContext.jsx';
import { usePlayer } from '../../store/PlayerContext.jsx';
import { vinylOf } from '../../store/prestige.js';
import { modalOpen, nm } from '../../store/selectors.js';
import { albumOf, platterTrack, slotsOf, tvOf } from '../../store/studio.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import StudioEditor from './StudioEditor.jsx';
import StudioStage from './StudioStage.jsx';

const SOURCES = {
  mine: 'Ma vitrine',
  draft: 'Aperçu',
  classics: 'Sélection de départ : les classiques',
  f: 'Mes favoris',
  l: 'Derniers écoutés',
  q: 'À écouter',
  w: 'Mes mieux notés',
};
/** Ce qu'on dit d'une pièce sans disque. */
const EMPTY = {
  mine: 'Ta vitrine est vide : appuie sur «\u00a0Modifier\u00a0» pour choisir tes disques.',
  f: 'Pas encore de favori : appuie sur le cœur d’un album ou d’un son.',
  l: 'Rien d’écouté pour l’instant : note un disque ou marque-le «\u00a0écouté\u00a0».',
  q: 'Ta liste est vide : garde un disque de côté avec «\u00a0Liste\u00a0».',
  w: 'Note un album ou un son : tes mieux notés viennent ici.',
};

/** head : le titre de la page et le choix de ce que la pièce montre (au-dessus d'elle, ou à côté sur grand écran). */
export default function Studio({ head }) {
  const { st, dispatch } = useApp();
  const { p, toggle, release, hush } = usePlayer();
  const { source, slots } = slotsOf(st),
    draft = st.studioEdit; // « Modifier » est ouvert : la pièce montre le brouillon

  const key = slots[0],
    track = platterTrack(st, key, p.s),
    mine = !!track && p.s === track,
    on = mine && p.on,
    heard = !!track && canPreview(track),
    tv = tvOf(st, key),
    { tier, next, xp } = vinylOf(st),
    choose = source === 'mine' || source === 'classics' || source === 'draft';

  // l'extrait se coupe quand le disque change, quand la pièce montre autre chose et quand on quitte le Disquaire
  useEffect(() => (track ? () => release(track, 'dq') : undefined), [track, st.dq, release]);

  // pendant « Modifier », la platine ne sert qu'à choisir une place : l'extrait se tait
  const editing = !!draft;
  useEffect(() => {
    if (editing) hush();
  }, [editing, hush]);

  // au clavier : la pochette d'où l'on venait a pu disparaître (posée sur une platine libre), on reprend à la platine
  const section = useRef(null),
    seen = useRef(false),
    open = !!st.vi;
  useEffect(() => {
    const closed = seen.current && !open;
    seen.current = open;
    if (!closed) return;
    // après la fenêtre, qui rend d'abord le focus à qui l'avait
    const t = setTimeout(() => {
      if (document.activeElement !== document.body) return;
      section.current?.querySelector('.st-play:not(:disabled), .st-acts button')?.focus({ preventScroll: true });
    });
    return () => clearTimeout(t);
  }, [open]);

  // l'inspecteur 3D : `keep` = le titre que la platine sait déjà arrêter, `deck` = le disque qu'on pourra y poser
  const inspect = i => {
    const k = slots[i];
    if (k) dispatch({ type: 'vio', al: albumOf(k), s: k[0] === 's' ? k.slice(2) : null, keep: track, deck: k });
  };
  const deck = () => {
    if (heard) toggle(track);
  };
  const watch = () => {
    if (tv.kind === 'clip') dispatch({ type: 'lpo', s: tv.s, src: 'yt' });
    // la vidéo d'un TikTok n'est demandée qu'au clic sur « Charger la vidéo », dans le lecteur
    else if (tv.kind === 'edit') dispatch({ type: 'edo', id: tv.edit.id, list: tv.list, facade: true });
    else if (tv.kind === 'none') dispatch({ type: 'npo', al: tv.al, s: tv.s });
  };

  // ce que l'écran affiche, et ce que dit le bouton : une seule ligne courte, l'écran est petit
  const [osd, tvLabel] = {
    off: ['CH --', 'Télé éteinte : aucun disque sur la platine'],
    clip: ['▶CLIP', 'Voir le clip'],
    edit: ['▶EDIT', `Voir l’edit ${tv.edit?.p} de ce disque`],
    none: ['CH 00', 'Pas encore de clip ni d’edit : poster un edit'],
  }[tv.kind];

  const status = !mine
    ? null
    : p.tap
      ? 'Extrait prêt : appuie encore une fois sur la platine'
      : p.st === 'load'
        ? 'Recherche de l’extrait…'
        : p.st === 'none'
          ? 'Extrait indisponible'
          : p.st === 'err'
            ? 'Extrait injoignable · réessaie'
            : 'Extrait officiel 30 s';
  const deckLabel = !track
    ? 'Platine vide'
    : !heard
      ? 'Extrait indisponible'
      : on
        ? `Mettre en pause « ${S[track].t} »`
        : `Écouter l’extrait de « ${S[track].t} »`;

  return (
    <section ref={section} className={draft ? 'st editing' : 'st'} aria-label="Studio d’écoute">
      <div className="st-head">{head}</div>
      <div className="st-view">
        <StudioStage
          theme={(draft || st.studio).theme}
          slots={slots}
          on={on}
          tier={tier[1]}
          tierLabel={`${tier[2]} au mur : ${xp} XP`}
          tv={{ kind: tv.kind, label: tvLabel }}
          osd={osd}
          deckLabel={deckLabel}
          onCover={inspect}
          inspecting={!!st.vi}
          onDeck={deck}
          deckOff={!heard}
          onTv={watch}
          onFill={choose ? i => dispatch({ type: 'roomo', at: i }) : null}
          picked={draft?.at ?? null}
          onPick={draft ? i => dispatch({ type: 'roomd', patch: { at: i === draft.at ? null : i } }) : undefined}
          paused={modalOpen(st)}
          note={status}
        />
      </div>
      {draft ? <StudioEditor /> : null}
      <div className="st-info">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="st-play"
            onClick={deck}
            disabled={!heard}
            aria-label={deckLabel}
            aria-busy={mine && p.st === 'load'}
          >
            <Icon n={on ? 'q' : 'p'} fill size={20} />
          </button>
          <div className="min-w-0">
            <p className="mut text-xs">{SOURCES[source]}</p>
            {key ? (
              <>
                <p className="font-bold break-words">{nm(key)}</p>
                <p className="mut text-sm break-words">
                  <ArtistLinks id={albumOf(key)} />
                </p>
              </>
            ) : (
              <p className="text-sm">
                {slots.some(Boolean)
                  ? 'Touche une pochette des étagères : tu pourras la poser sur la platine.'
                  : st.cpt === 'lecture'
                    ? 'Lecture de ton compte…'
                    : EMPTY[source]}
              </p>
            )}
          </div>
        </div>
        {key && key[0] === 'a' && heard ? (
          <p className="mut mt-1.5 text-xs">
            Sur la platine : « {S[track].t} »
            {artistLine(track) !== artistLine(albumOf(key)) ? ' · ' + artistLine(track) : ''}
          </p>
        ) : null}
        {status ? (
          <p className="st-status" role="status">
            {status}
            {p.st === 'ok' && p.link ? (
              <>
                {' · '}
                <a className="lnk" href={p.link} target="_blank" rel="noopener noreferrer">
                  {p.from}
                </a>
              </>
            ) : null}
          </p>
        ) : null}
        <div className="st-acts">
          {tv.kind !== 'off' ? (
            <button type="button" className="chip" onClick={watch}>
              {tv.kind === 'clip' ? 'Voir le clip' : tv.kind === 'edit' ? `Voir l’edit ${tv.edit.p}` : 'Poster un edit'}
            </button>
          ) : null}
          {key ? (
            <button type="button" className="chip" onClick={() => inspect(0)} aria-haspopup="dialog">
              <Icon n="3d" size={15} />
              Inspecter
            </button>
          ) : null}
          <button type="button" className="chip" onClick={() => dispatch({ type: 'roomo' })} data-edit>
            Modifier
          </button>
        </div>
        <p className="mut mt-2 text-xs">
          {slots.some(Boolean) ? 'Touche une pochette pour la voir en 3D. ' : ''}
          <span className="st-aide-s">Fais glisser pour tourner autour, pince ou utilise la molette pour zoomer.</span>
          <span className="st-aide-d">Au doigt, touche « Explorer la 3D » pour tourner autour et zoomer.</span>
        </p>
        <p className="mut mt-1 text-xs">
          <b className="text-tx">{tier[2]}</b> au mur
          {next ? (
            <>
              {' '}
              · encore <span className="meta">{next[0] - xp}</span> XP pour le {next[2]}
            </>
          ) : null}
        </p>
      </div>
    </section>
  );
}
