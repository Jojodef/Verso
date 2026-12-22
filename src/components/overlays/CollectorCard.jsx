/* « Partager ma carte » : aperçu de la carte Profil Collector (9:16) et téléchargement en PNG, dans le navigateur. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { collectorPng, drawCollector } from '../../lib/collector.js';
import { editFonts } from '../../lib/edit25d.js';
import { slug } from '../../lib/slug.js';
import { useApp } from '../../store/AppContext.jsx';
import { pioneer, reputation, specLabel, specialties } from '../../store/prestige.js';
import Icon from '../ui/Icon.jsx';
import { FormBox, FormModal } from './forms.jsx';

function Body() {
  const { st, dispatch } = useApp();
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const data = useMemo(() => {
    const { tier, ok, votes, best } = reputation(st);
    const badges = [
      ...specialties(st).slice(0, 3).map(specLabel),
      ...pioneer(st)
        .filter(b => b.ok)
        .map(b => b.t),
    ];
    return { me: st.me, tier, ok, votes, best, badges };
  }, [st]);
  useEffect(() => {
    let off = false;
    editFonts().then(() => !off && drawCollector(ref.current.getContext('2d'), data));
    return () => {
      off = true;
    };
  }, [data]);

  const canShare = useMemo(() => {
    try {
      return !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] });
    } catch {
      return false;
    }
  }, []);
  const make = async share => {
    if (busy) return;
    setBusy(true);
    try {
      await editFonts();
      const blob = await collectorPng(data),
        name = `verso-${slug(st.me) || 'profil'}.png`;
      if (share) await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] });
      else {
        const url = URL.createObjectURL(blob);
        Object.assign(document.createElement('a'), { href: url, download: name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        dispatch({ type: 'toast', m: 'Carte téléchargée' });
      }
    } catch (e) {
      if (e.name !== 'AbortError') dispatch({ type: 'toast', m: 'La carte n’a pas pu être créée. Réessaie.' });
    }
    setBusy(false);
  };

  return (
    <FormBox title="Ma carte Collector" intro="Format Story, 1080 × 1920." onClose={() => dispatch({ type: 'ccx' })}>
      <div className="ccv">
        <canvas
          ref={ref}
          width={540}
          height={960}
          role="img"
          aria-label={`Carte de @${data.me} : ${data.tier[2]}, ${data.ok} explications validées, ${data.votes} votes reçus. ${data.badges.join(', ')}`}
        />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn grow justify-center" onClick={() => make(false)} aria-busy={busy}>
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
    </FormBox>
  );
}

export default function CollectorCard() {
  const { st, dispatch } = useApp();
  return (
    <FormModal id="ccm" open={st.cc} label="Ma carte Collector" onBackdrop={() => dispatch({ type: 'ccx' })}>
      <Body />
    </FormModal>
  );
}
