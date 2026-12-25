#!/usr/bin/env node
/*
 * Redemande à Cover Art Archive les pochettes restées « inconnues » (`existe: null` dans sortie/, après une panne ou une
 * coupure) et met les fichiers à jour. Ensuite : npm run recenser:pochettes. Sans rien d'inconnu, aucun appel.
 *
 *   npm run recenser:reverifier-pochettes
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pochetteRepond } from './pochette.mjs';

const SORTIE = join(dirname(fileURLToPath(import.meta.url)), 'sortie');
const UA = `Punchboard-prototype/0.1 ( ${process.env.MB_CONTACT || 'prototype local'} )`;
let trouvees = 0,
  restantes = 0;

for (const f of (await readdir(SORTIE)).filter(f => f.endsWith('.json') && f !== 'index.json').sort()) {
  const fiche = JSON.parse(await readFile(join(SORTIE, f), 'utf8'));
  let change = false;
  for (const al of fiche.albums || []) {
    if (al.pochette.existe !== null) continue;
    const ok = await pochetteRepond(al.pochette.url_250, { ua: UA });
    console.log(`${fiche.nom}, « ${al.titre} » : ${ok === null ? 'toujours sans réponse' : ok ? 'oui' : 'aucune'}`);
    if (ok === null) restantes++;
    else {
      al.pochette.existe = ok;
      change = true;
      if (ok) trouvees++;
    }
  }
  if (change) await writeFile(join(SORTIE, f), JSON.stringify(fiche, null, 2) + '\n');
}
console.log(`${trouvees} pochette(s) retrouvée(s)${restantes ? `, ${restantes} à redemander plus tard` : ''}.`);
