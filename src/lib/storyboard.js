/* Découpage narratif d'une punchline pour un edit vertical : on repère la tournure de la phrase (opposition, double sens,
   métaphore, montée en tension), sa chute et ses images, puis on la coupe en plans courts :
   hook visuel → métaphore → chute → signature. Règles de langue écrites à la main : aucun appel à une IA, aucun réseau.
   Fonctions pures, sans navigateur ; le dessin est dans edit25d.js. */
import { ENTREES, PALETTES, daOf } from './edit-looks.js';
import { nz } from './format.js';

export const TOURS = {
  opposition: ['Opposition', 'Deux idées se répondent : l’image se coupe en deux avant la chute.', 'noir'],
  double: ['Double sens', 'Un mot dit deux choses : l’objet et son reflet se partagent le plan.', 'iso'],
  metaphore: ['Métaphore', 'Une chose en devient une autre : un objet se transforme à l’image.', 'collage'],
  tension: ['Montée en tension', 'La phrase serre peu à peu : la caméra avance par à-coups.', 'noir'],
};

export const ROLES = { hook: 'Hook visuel', metaphore: 'Métaphore', chute: 'Chute', signature: 'Signature' };

/* image dessinée ← mots qui l'appellent (texte sans accents ni capitales) */
const IMAGES = [
  ['cle', /location|proprietaire|\bcles?\b/, 'une clé'],
  ['micro', /micro|flow|\bmots?\b|ecoute|silence|rappel/, 'un micro'],
  ['roche', /rocher|sisyphe/, 'un rocher sur une pente'],
  ['train', /\brer\b|train|terminus|arret/, 'une rame de train'],
  ['feu', /\bfeu\b|fievre|cendre/, 'une flamme'],
  ['contrat', /lettres|bailleur|\bsigne\b|clause|avocat|plaide|signature|agent/, 'un contrat'],
  ['soleil', /soleil|lumiere|\bjour\b|ciel/, 'un soleil'],
  ['piece', /facture|paye|paie|\bprix\b|loyer|cachet|addition|pauvre|gratuit/, 'une pièce'],
  ['vague', /plage|\bmer\b|larmes/, 'une vague'],
  ['miroir', /miroir/, 'un miroir'],
  ['coeur', /c(oe|œ)ur|peine|chagrin|depression|excuses|prenom/, 'un cœur'],
  ['oeil', /cernes|abonnes|\bvoit\b/, 'un œil'],
  ['ville', /ville|etage|balcon|fenetre|dalle|quartier/, 'des immeubles'],
  ['route', /bitume|periph|retro|pare-brise/, 'une route'],
  ['brume', /brouillard|brume/, 'un banc de brume'],
  ['lune', /\bnuit\b|ombre|\bdort\b/, 'une lune'],
  ['plante', /photosynth|chloroph|seve|fleuri|plante|veines/, 'une plante'],
  ['barriere', /barriere/, 'une barrière'],
  ['vinyle', /sillon|\bface\b|\btube\b/, 'un vinyle'],
  ['vent', /ventilateur|\bvent\b/, 'un ventilateur'],
];
export const imageLabel = n => IMAGES.find(x => x[0] === n)?.[2] || '';
/** Images évoquées par un texte, dans l'ordre de la phrase. */
const imagesOf = t => {
  const s = nz(t);
  return IMAGES.map(([n, re]) => [n, s.search(re)])
    .filter(x => x[1] >= 0)
    .sort((a, b) => a[1] - b[1])
    .map(x => x[0]);
};

/** Mots de la phrase ; la ponctuation isolée du français (« : ») reste collée à son mot. */
const toWords = text => {
  const out = [];
  let pre = '';
  for (const w of text.trim().split(/\s+/)) {
    if (/^«$/.test(w)) pre = '«\u00a0';
    else if (/^[»:;!?][,.]?$/.test(w) && out.length) out[out.length - 1] += '\u00a0' + w;
    else {
      out.push(pre + w);
      pre = '';
    }
  }
  return out;
};

const WEAK_RE =
  /^(le|la|les|un|une|de|des|du|mon|ma|mes|ton|ta|tes|son|sa|ses|leurs?|au|aux|et|ou|où|je|tu|il|elle|on|ne|n’en|que|qui|sur|sous|dans|avec|pour|sans|se|en|ce|c’est|à|a|ont|est|suis|propres?|celui|même)$/i;
const WEAK = { test: x => x !== 'A' && WEAK_RE.test(x) }; // « face A » : une lettre, pas le verbe
const ENDS = /[,:;.!?»]$/;

/** Index du premier mot de la chute : après « : », sinon après la dernière virgule, sinon vers les deux tiers. */
function pivotOf(w) {
  const after = re => w.findLastIndex((x, i) => re.test(x) && i >= 1 && i < w.length - 2) + 1;
  const p = after(/:$/) || after(/,$/);
  if (p) return p;
  let i = Math.max(1, Math.round(w.length * 0.6));
  while (i > 1 && WEAK.test(w[i - 1])) i--; // pas de coupe juste après « le », « de »…
  return i;
}

/** Coupe une suite de mots en groupes de 2 à 5, de préférence sur la ponctuation et jamais sur un petit mot. */
function chunks(w) {
  const best = [{ cost: 0, from: 0 }];
  for (let j = 1; j <= w.length; j++) {
    best[j] = { cost: Infinity, from: 0 };
    for (let i = Math.max(0, j - 5); i < j; i++) {
      const last = w[j - 1],
        cost =
          best[i].cost +
          (j - i - 3) ** 2 +
          (j < w.length && WEAK.test(last) ? 6 : 0) -
          (ENDS.test(last) ? 2 : 0) +
          (w.slice(i, j - 1).some(x => ENDS.test(x)) ? 3 : 0);
      if (cost < best[j].cost) best[j] = { cost, from: i };
    }
  }
  const out = [];
  for (let j = w.length; j > 0; j = best[j].from) out.unshift(w.slice(best[j].from, j));
  return out;
}

/** Tournure dominante. L'explication de la punchline, quand elle existe, pèse aussi : elle dit ce que la ligne veut faire. */
function tourOf(text, a, b, explanation) {
  const t = nz(text),
    e = nz(explanation || ''),
    A = nz(a.join(' ')),
    B = nz(b.join(' '));
  const n = (re, s) => (s.match(re) || []).length;
  const score = {
    opposition:
      (A.split(' ')[0] === B.split(' ')[0] ? 3 : 0) +
      (A.split(' ').slice(0, 2).join() === B.split(' ').slice(0, 2).join() ? 2 : 0) + // « sur la face A…, sur la face B… »
      (/^(moi|mais|aujourd|aucun|alors)/.test(B) ? 3 : 0) +
      (/^et aucun/.test(B) ? 3 : 0) +
      (/oppos|contrast|paradox|invers|alors que|ironi/.test(e) ? 2 : 0),
    double:
      2 *
        Math.min(
          2,
          n(/location|proprietaire|abonnes|cachet|agent|compris|terminus|\btube\b|temperature|addition|se leve/g, t)
        ) +
      (/:/.test(text) ? 1 : 0) +
      (/double sens|jeu de mots|joue sur|jeu sur|detourne|a la fois|au sens/.test(e) ? 3 : 0),
    metaphore:
      2 * Math.min(1, n(/(\bsuis|\best|c’est|\bsont|\bfait) (le|la|un|une|mon|de la)\b/g, t)) +
      Math.min(1, imagesOf(text).length) +
      (/metaphor|devient|comme|symbol|mythe|compar|personnifi|image/.test(e) ? 2 : 0),
    tension:
      1.5 * Math.min(3, n(/\bmeme\b|jamais|\bplus\b|\bseule?\b|chaque|\btout\b|mille|toujours|accelere/g, t)) +
      (/repet|gradation|monte|urgence|pression|accumul|fatigue|epuis/.test(e) ? 2 : 0),
  };
  return Object.keys(score).reduce((x, y) => (score[y] > score[x] ? y : x));
}

/** Nombre de syllabes approché (groupes de voyelles) : donne le rythme d'apparition des mots. */
const syl = w => Math.max(1, (nz(w).match(/[aeiouyœ]+/g) || []).length);
const round = x => Math.round(x * 100) / 100;

/** Cale chaque mot sur le débit de la phrase ; `hit` marque les mots en accent, `i` est la place du mot dans la phrase (à partir de `from`). */
function timed(words, isHit, from) {
  let t = 0.08;
  const list = words.map((w, i) => {
    const o = { t: w, at: round(t), hit: isHit(w, i), i: from + i };
    t += 0.07 + 0.085 * syl(w) + (ENDS.test(w) ? 0.1 : 0);
    return o;
  });
  return { list, end: t };
}

const CAMS = ['avant', 'gauche', 'haut', 'droite', 'recul'];
export const CAM_LABEL = {
  avant: 'zoom avant lent',
  recul: 'zoom arrière lent',
  gauche: 'travelling vers la droite',
  droite: 'travelling vers la gauche',
  haut: 'montée de caméra',
};

/**
 * Storyboard complet : { tour, da (direction conseillée), seed, dur, scenes }. Une scène : { role, words, dur, start, img,
 * img2, cam, fx }. `fx` n'existe que sur le plan visuel sans texte : il montre la tournure (voir TOURS).
 */
export function storyboard(text, explanation = '') {
  const w = toWords(text),
    p = pivotOf(w),
    a = w.slice(0, p),
    b = w.slice(p),
    tour = tourOf(text, a, b, explanation),
    all = imagesOf(text),
    main = all[0] || 'micro',
    other = all.find(x => x !== main) || null;
  const bare = x => x.replace(/^«\u00a0/, '').replace(/[\u00a0,:;.!?»]+$/, '');
  // mot du hook : celui qui porte l'image principale, sinon le plus long
  const key = w.find(x => imagesOf(x)[0] === main) || [...w].sort((x, y) => bare(y).length - bare(x).length)[0] || text;
  const scenes = [];
  const add = (role, words, isHit, from, x) => {
    const { list, end } = timed(words, isHit, from);
    scenes.push({ role, words: list, dur: round(Math.min(2.6, Math.max(0.95, end + 0.4))), ...x });
  };
  let img = main;
  const shot = (role, part, isHit, from) =>
    chunks(part).forEach(c => {
      img = imagesOf(c.join(' '))[0] || img; // pas d'image dans ce bout de phrase : on garde la précédente
      add(role, c, isHit, from, { img });
      from += c.length;
    });

  add('hook', [bare(key)], () => true, w.indexOf(key), { img: main });
  shot('metaphore', a, x => x === key, 0);
  scenes.push({ role: 'metaphore', words: [], dur: 1.15, img: main, img2: other, fx: tour });
  const tail = b.slice(-Math.min(3, Math.ceil(b.length / 2)));
  while (tail.length > 1 && WEAK.test(tail[0])) tail.shift();
  shot('chute', b, x => tail.includes(x), p);
  // la phrase entière, plus rapide, assez longtemps pour être relue
  const full = timed(w, (x, i) => i >= w.length - tail.length, 0);
  full.list.forEach(o => (o.at = round(o.at * 0.35)));
  scenes.push({ role: 'signature', words: full.list, dur: round(1.6 + w.length * 0.12), img: main });

  let start = 0;
  scenes.forEach((s, i) => {
    s.cam = s.role === 'signature' ? 'recul' : CAMS[i % CAMS.length];
    s.start = round(start);
    start += s.dur;
  });
  const seed = [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 4;
  return { text, tour, da: TOURS[tour][2], seed, dur: round(start), scenes };
}

/** Mots de la phrase entière, dans l'ordre : { t, hit }. */
export const wordsOf = board => board.scenes.at(-1).words;
/** Le même storyboard avec les mots en accent choisis à la main : `marks` = leurs places dans la phrase ([] = aucun), sur tous les
 * plans, hook compris ; null = le choix automatique. `plain` : les autres mots restent neutres (le zine leur donne sinon des couleurs). */
export function markWords(board, marks) {
  if (!marks) return board;
  const scenes = board.scenes.map(x => ({
    ...x,
    lay: null,
    words: x.words.map(w => ({ ...w, hit: marks.includes(w.i), plain: true })),
  }));
  return { ...board, scenes, marks };
}

const FX = {
  opposition: 'écran coupé en diagonale, les deux objets face à face',
  double: 'l’objet et son reflet inversé, d’une autre couleur',
  metaphore: 'le premier objet pivote et devient le second',
  tension: 'trois avancées de caméra, de plus en plus serrées',
};
const sec = x => x.toFixed(1).replace('.', ',') + ' s';

/**
 * Le même storyboard sur une durée totale imposée (secondes) : plans et mots sont recalés ensemble. Quand les plans de texte
 * deviendraient trop courts pour être lus, les deux voisins les plus légers sont réunis.
 */
export function retime(board, total) {
  let list = board.scenes.map(x => ({ ...x, lay: null })); // `lay` : mise en page gardée par edit25d.js, avec les anciens instants
  const last = list.pop(),
    sum = l => l.reduce((t, x) => t + x.dur, 0);
  // la phrase entière reste lisible : au moins 30 % du temps
  const end = Math.max(total * 0.3, (last.dur / board.dur) * total);
  while ((total - end) / list.length < 0.62) {
    let best = -1,
      min = 9;
    list.forEach((x, i) => {
      const y = list[i + 1];
      if (!y || !x.words.length || !y.words.length || x.role !== y.role) return;
      const n = x.words.length + y.words.length;
      if (n < min) [best, min] = [i, n];
    });
    if (best < 0) break;
    const [x, y] = list.slice(best, best + 2);
    list.splice(best, 2, {
      ...x,
      dur: x.dur + y.dur,
      words: [...x.words, ...y.words.map(w => ({ ...w, at: w.at + x.dur - 0.3 }))],
    });
  }
  // durées à l'échelle, avec un plancher de 0,5 s pris sur les plans les plus longs
  const k = (total - end) / sum(list),
    floor = Math.min(0.5, (total - end) / list.length),
    spare = list.map(x => Math.max(0, x.dur * k - floor)),
    lack = list.reduce((t, x) => t + Math.max(0, floor - x.dur * k), 0),
    keep = 1 - lack / (spare.reduce((t, x) => t + x, 0) || 1);
  const durs = [...spare.map(x => floor + x * keep), end];
  let start = 0;
  const scenes = [...list, last].map((x, i) => {
    const f = durs[i] / x.dur,
      stop = i === list.length ? total : round(start + durs[i]);
    const o = {
      ...x,
      start,
      dur: round(stop - start),
      cam: x === last ? x.cam : CAMS[i % CAMS.length],
      words: x.words.map(w => ({ ...w, at: round(w.at * f) })),
    };
    start = stop;
    return o;
  });
  return { ...board, scenes, dur: total };
}

/** Limites d'un calage à la main, en secondes : un plan, l'edit entier. */
export const MIN_PLAN = 0.2;
export const MAX_EDIT = 60;
/** Le même storyboard avec une durée imposée à chaque plan (`durs`, secondes) ; les mots suivent leur plan. */
export function setDurs(board, durs) {
  let start = 0;
  const scenes = board.scenes.map((x, i) => {
    const o = {
      ...x,
      lay: null,
      start,
      dur: durs[i],
      words: x.words.map(w => ({ ...w, at: round((w.at * durs[i]) / x.dur) })),
    };
    start = round(start + durs[i]);
    return o;
  });
  return { ...board, scenes, dur: start };
}
/** Durées avec celle du plan `i` changée, dans les limites. */
export function changeDur(board, i, d) {
  const durs = board.scenes.map(x => x.dur);
  durs[i] = round(Math.min(MAX_EDIT - board.dur + durs[i], Math.max(MIN_PLAN, d)));
  return durs;
}

/**
 * Prompt plan par plan, à coller dans un générateur de vidéo : il décrit le style, la palette, l'ambiance et l'entrée du texte
 * choisis (`look`). Ne cite aucun artiste et interdit les visages. `theme` : facultatif. `visual` : 'cover' (pochette à joindre au
 * prompt) ou 'none' (typographie seule) ; tout autre visuel garde les objets, on ne fait pas animer la photo d'une personne.
 */
export function buildPrompt(board, look, theme = '', visual = 'icon') {
  const d = daOf(look.da),
    [pal, ink, paper, a, b, c] = PALETTES[look.pal],
    entry = ENTREES.find(x => x[0] === look.entry) || ENTREES[0],
    // ces styles n'emploient que trois couleurs
    extra = ['iso', 'noir'].includes(d.id) ? '' : `, couleurs d’appui ${b} et ${c}`,
    [name, why] = TOURS[board.tour],
    // choisis à la main dans « Mots mis en avant »
    hits = wordsOf(board)
      .filter(w => w.hit)
      .map(w => `« ${w.t} »`),
    strong = !board.marks
      ? 'mots forts'
      : hits.length
        ? `seulement sur ${hits.join(', ')}`
        : 'décor seulement, aucun mot';
  return [
    `Edit vertical 9:16, 1080 × 1920, ${sec(board.dur)}, ${board.scenes.length} plans courts, pour TikTok, Reels et YouTube Shorts.`,
    `Direction artistique : ${d.prompt}`,
    `Palette stricte « ${pal} » : foncé ${ink}, clair ${paper}, accent ${a} (${strong})${extra}. Aucune autre couleur.`,
    `Ambiance surréaliste et artistique : ${d.mood}.${theme ? ` Thème de la phrase : ${theme}.` : ''}`,
    `Phrase : « ${board.text} »`,
    `Tournure : ${name}. ${why}`,
    ...({
      cover: [
        'Visuel : la pochette de l’album (image de référence à joindre) remplace l’objet, comme une image imprimée fixe, dans la matière du style. Ne pas la redessiner ni animer ce qu’elle montre.',
      ],
      none: ['Visuel : aucun objet, composition centrée 100 % typographique.'],
    }[visual] || []),
    `Mouvement : parallaxe entre les couches (fond, décor, objet, premier plan), ${d.id === 'pixel' ? 'défilement par pas d’un pixel, sans zoom' : 'zoom lent type Ken Burns'}, coupes franches ; ${entry[2]}.`,
    '',
    ...board.scenes.map((s, i) => {
      const objets =
        { cover: 'la pochette', none: 'typographie seule' }[visual] ||
        [s.img, s.img2].filter(Boolean).map(imageLabel).join(' et ');
      const texte = s.words.length
        ? `Texte : « ${s.words.map(x => x.t).join(' ')} ».`
        : visual === 'none'
          ? 'Sans texte : le décor seul, en mouvement.'
          : visual === 'cover'
            ? 'Sans texte.'
            : `Sans texte : ${FX[s.fx]}.`;
      return `Plan ${i + 1} · ${ROLES[s.role]} · ${sec(s.start)} → ${sec(s.start + s.dur)} : ${objets}, ${CAM_LABEL[s.cam]}. ${texte}`;
    }),
    '',
    'À éviter : visage, personne réelle, logo, dégradés violets, rendu 3D lisse, texte déformé ou ajouté.',
  ].join('\n');
}
