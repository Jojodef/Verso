/** Identifiant d'artiste à partir de son nom : « Fonky Family » → 'fonky-family', « IAM » → 'iam' (le même que celui du recensement). */
export const slug = name =>
  String(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
