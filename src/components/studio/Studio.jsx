/* Studio d'écoute, en haut du profil : la pièce suit l'onglet ouvert (voir roomOf). La platine lance l'extrait officiel de
   30 s, la télé ouvre le clip ou un edit du disque posé, un disque des étagères vient sur la platine. */
import { useEffect, useState } from 'react';
import { S, artistLine } from '../../data/index.js';
import { canPreview } from '../../lib/preview.js';
import { useApp } from '../../store/AppContext.jsx';
import { usePlayer } from '../../store/PlayerContext.jsx';
import { vinylOf } from '../../store/prestige.js';
import { nm } from '../../store/selectors.js';
import { albumOf, roomOf, swap, trackFor, tvOf } from '../../store/studio.js';
import { useNav } from '../../store/useNav.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import StudioRoom from './StudioRoom.jsx';

const SOURCES = {
  mine: 'Ma vitrine',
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

export default function Studio() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const { p, toggle, release } = usePlayer();
  const room = roomOf(st, st.tab);
  // les disques déplacés à la main, oubliés dès que la pièce change
  const sig = room.source + room.slots.join();
  const [moved, setMoved] = useState(null);
  const slots = moved?.sig === sig ? moved.slots : room.slots;

  const key = slots[0],
    track = trackFor(st, key),
    mine = !!track && p.s === track,
    on = mine && p.on,
    heard = !!track && canPreview(track),
    tv = tvOf(st, key),
    { tier, next, xp } = vinylOf(st),
    choose = room.source === 'mine' || room.source === 'classics';

  // l'extrait se coupe quand le disque change, quand on change d'onglet et quand on quitte le profil
  useEffect(() => (track ? () => release(track, 'prof') : undefined), [track, st.tab, release]);

  // l'inspecteur 3D : `keep` = le titre que la platine sait déjà arrêter
  const inspect = i => {
    const k = slots[i];
    if (k) dispatch({ type: 'vio', al: albumOf(k), s: k[0] === 's' ? k.slice(2) : null, keep: track });
  };
  const open = () => {
    if (!key) return;
    nav(key[0] === 's' ? { v: 'tr', s: key.slice(2) } : { v: 'al', al: key.slice(2) });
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
    <section className="st" aria-label="Studio d’écoute">
      <StudioRoom
        theme={st.studio.theme}
        slots={slots}
        on={on}
        tier={tier[1]}
        tierLabel={`${tier[2]} au mur : ${xp} XP`}
        tv={{ kind: tv.kind, label: tvLabel }}
        osd={osd}
        deckLabel={deckLabel}
        onPick={i => setMoved({ sig, slots: swap(slots, i) })}
        onSleeve={open}
        onDeck={deck}
        onTv={watch}
        onFill={choose ? () => dispatch({ type: 'roomo' }) : null}
        onInspect={inspect}
      />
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
            <p className="mut text-xs">{SOURCES[room.source]}</p>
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
                  ? 'Choisis un disque sur les étagères pour le poser sur la platine.'
                  : st.cpt === 'lecture'
                    ? 'Lecture de ton compte…'
                    : EMPTY[room.source]}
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
          <button type="button" className="chip" onClick={() => dispatch({ type: 'roomo' })} aria-haspopup="dialog">
            Modifier
          </button>
        </div>
        {slots.some(Boolean) ? <p className="mut mt-2 text-xs">Appui long sur une pochette : la voir en 3D.</p> : null}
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
