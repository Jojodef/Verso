/* Certifications SNEP des vrais albums (et sons) recensés, saisies à la main depuis la base officielle :
   https://snepmusique.com/les-certifications/ (consultée le 22 décembre 2026).
   Clé = identifiant de l'album ou du son dans recense.js. `certification` : une valeur de lib/certif.js.
   `constat` : date de constat affichée par le SNEP. Pas de ligne au SNEP = pas d'entrée ici (vinyle noir, aucun badge),
   même si une autre source annonce un disque d'or : on ne recopie que le SNEP. */
export const SNEP = {
  r03c21989: { certification: 'or', constat: '1997-06-23' }, // IAM, … de la planète Mars
  // Le SNEP n'affiche que « Platine » ; Wikipédia parle d'un disque de diamant en 2005, absent de la base officielle.
  ra475a63d: { certification: 'platine', constat: '1997-12-16' }, // IAM, L'École du micro d'argent
  rae8f91f8: { certification: 'or', constat: '2003-12-09' }, // IAM, Revoir un printemps
  r4198220c: { certification: 'or', constat: '2001-12-17' }, // Kery James, Si c'était à refaire…
  r5b1c37e3: { certification: 'platine', constat: '2020-03-02' }, // Kery James, À l'ombre du show business
  r34b71a98: { certification: 'platine', constat: '2020-03-02' }, // Kery James, Réel
  rd40ce35c: { certification: 'or', constat: '2017-04-14' }, // Kery James, Mouhammad Alix
  rb5110151: { certification: 'or', constat: '1999-06-29' }, // Oxmo Puccino, Opéra Puccino
};
