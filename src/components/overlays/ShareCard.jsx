/* « Cartes à partager » : la carte Profil / Palier et le Top 9 du Disquaire, en Story 9:16 ou en carré, dessinées et
   enregistrées en PNG dans le navigateur (lib/cards.js). `st.cc` = 'profil' ou 'top9'. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AL, artistLine } from '../../data/index.js';
import { FORMATS, cardPng, drawCard, hauteur } from '../../lib/cards.js';
import { certOf } from '../../lib/certif.js';
import { loadPic } from '../../lib/edit-pics.js';
import { editFonts } from '../../lib/edit25d.js';
import { fmt } from '../../lib/format.js';
import { slug } from '../../lib/slug.js';
import { useApp } from '../../store/AppContext.jsx';
import { pioneer, specLabel, specialties, vinylOf } from '../../store/prestige.js';
import { recapOf } from '../../store/recap.js';
import { choix9, disqueDe } from '../../store/top9.js';
import Icon from '../ui/Icon.jsx';
import { FormBox, FormModal } from './forms.jsx';

const CARTES = [
  ['profil', 'Profil'],
  ['top9', 'Top 9'],
];

function profilDe(st) {
  const { tier, xp } = vinylOf(st),
    { total, moyenne } = recapOf(st.r),
    avis = Object.values(st.sr).filter(x => x.text).length;
  return {
    me: st.me,
    tier,
    xp,
    chiffres: [
      [total, total > 1 ? 'titres notés' : 'titre noté'],
      [avis, 'avis'],
      [total ? fmt(Math.round(moyenne * 10) / 10) : '–', 'de moyenne'],
    ],
    badges: [
      ...specialties(st).slice(0, 3).map(specLabel),
      ...pioneer(st)
        .filter(b => b.ok)
        .map(b => b.t),
    ],
  };
}

/** Une rangée de boutons dont un seul est choisi. */
function Seg({ label, options, value, onPick }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, nom]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>
          {nom}
        </button>
      ))}
    </div>
  );
}

function Body() {
  const { st, dispatch } = useApp();
  const ref = useRef(null),
    pret = useRef(null); // le fichier déjà calculé, pour un second appui sur « Partager » (Safari)
  const [format, setFormat] = useState('story'),
    [choix, setChoix] = useState(null),
    [imgs, setImgs] = useState({}), // adresse -> image chargée, ou null si elle ne vient pas
    [busy, setBusy] = useState(false);
  const carte = st.cc;
  const choices = useMemo(() => choix9(st), [st]);
  const [cle, nom, keys] = choices.find(c => c[0] === choix) || choices[0] || ['', '', []];
  const vide = carte === 'top9' && !keys.length;

  // les pochettes distantes ; une pochette typographique du catalogue (data:) est écrite à la place
  const urls = carte === 'top9' ? keys.map(k => AL[disqueDe(k)].img).filter(u => !u.startsWith('data:')) : [];
  const liste = urls.join(' ');
  useEffect(() => {
    let off = false;
    liste
      .split(' ')
      .filter(Boolean)
      .forEach(u => loadPic(u).then(im => !off && setImgs(x => ({ ...x, [u]: im }))));
    return () => {
      off = true;
    };
  }, [liste]);
  const attend = urls.some(u => imgs[u] === undefined),
    manquent = urls.filter(u => imgs[u] === null).length;

  const data = useMemo(() => {
    if (carte !== 'top9') return profilDe(st);
    return {
      me: st.me,
      sous: nom,
      tier: vinylOf(st).tier,
      disques: keys.map(k => {
        const id = disqueDe(k);
        const cert = certOf(AL[id].certification);
        return { img: imgs[AL[id].img] || null, titre: AL[id].t, artiste: artistLine(id), cert };
      }),
    };
  }, [st, carte, nom, keys, imgs]);

  useEffect(() => {
    let off = false;
    pret.current = null;
    if (!vide) editFonts().then(() => !off && drawCard(ref.current.getContext('2d'), carte, data, format));
    return () => {
      off = true;
    };
  }, [carte, data, format, vide]);

  const canShare = useMemo(() => {
    try {
      return !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] });
    } catch {
      return false;
    }
  }, []);
  const make = async share => {
    if (busy || attend) return;
    setBusy(true);
    const name = `verso-${carte}-${slug(st.me) || 'profil'}.png`;
    try {
      let file = pret.current;
      if (!file) {
        await editFonts();
        file = new File([await cardPng(carte, data, format)], name, { type: 'image/png' });
        pret.current = file;
      }
      if (share) await navigator.share({ files: [file] });
      else {
        const url = URL.createObjectURL(file);
        Object.assign(document.createElement('a'), { href: url, download: name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        dispatch({ type: 'toast', m: 'Image téléchargée' });
      }
    } catch (e) {
      if (e.name === 'NotAllowedError' && pret.current)
        dispatch({ type: 'toast', m: 'Image prête : appuie encore sur « Partager »' });
      else if (e.name !== 'AbortError') dispatch({ type: 'toast', m: 'L’image n’a pas pu être créée. Réessaie.' });
    }
    setBusy(false);
  };

  return (
    <FormBox
      title="Cartes à partager"
      intro={`PNG, 1080 × ${hauteur(format)}.`}
      onClose={() => dispatch({ type: 'ccx' })}
    >
      <div className="mt-3 flex flex-wrap gap-2">
        <Seg label="Carte" options={CARTES} value={carte} onPick={c => dispatch({ type: 'cco', carte: c })} />
        <Seg label="Format" options={FORMATS.map(f => [f[0], f[1]])} value={format} onPick={setFormat} />
      </div>
      {carte === 'top9' && choices.length > 1 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          <Seg label="Disques montrés" options={choices.map(c => [c[0], c[1]])} value={cle} onPick={setChoix} />
        </div>
      ) : null}
      {vide ? (
        <p className="mut mt-4 text-sm">
          Encore rien à montrer : note des albums, mets-en en favori ou choisis ta vitrine dans le Disquaire.
        </p>
      ) : (
        <>
          <div className={format === 'carre' ? 'ccv carre' : 'ccv'}>
            <canvas
              ref={ref}
              width={540}
              height={hauteur(format) / 2}
              role="img"
              aria-label={
                carte === 'top9'
                  ? `Mon Top 9 de @${data.me} (${nom}) : ${data.disques.map(d => `${d.titre}, ${d.artiste}`).join(' ; ')}`
                  : `Carte de @${data.me} : ${data.tier[2]}, ${data.xp} XP, ${data.chiffres.map(c => c.join(' ')).join(', ')}`
              }
            />
          </div>
          <p className="mut mt-2 text-sm" role="status">
            {attend
              ? 'Chargement des pochettes…'
              : carte === 'top9' && keys.length < 9
                ? `${keys.length} disque${keys.length > 1 ? 's' : ''} sur 9 : les autres places restent vides.`
                : manquent
                  ? `${manquent} pochette${manquent > 1 ? 's' : ''} indisponible${manquent > 1 ? 's' : ''} : le titre est écrit à la place.`
                  : ''}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn grow justify-center" onClick={() => make(false)} aria-busy={busy || attend}>
              <Icon n="dl" />
              Télécharger le PNG
            </button>
            {canShare ? (
              <button className="ab" onClick={() => make(true)}>
                <Icon n="sh" />
                Partager
              </button>
            ) : null}
          </div>
        </>
      )}
    </FormBox>
  );
}

export default function ShareCard() {
  const { st, dispatch } = useApp();
  return (
    <FormModal id="ccm" open={!!st.cc} label="Cartes à partager" onBackdrop={() => dispatch({ type: 'ccx' })}>
      <Body />
    </FormModal>
  );
}
