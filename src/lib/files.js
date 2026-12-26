/* Un fichier fabriqué dans le navigateur (image, vidéo) : l'enregistrer, ou savoir s'il peut être partagé. */

/** Le navigateur sait-il envoyer un fichier de ce type à une autre application ? */
export function canShare(type, name) {
  try {
    return !!navigator.canShare?.({ files: [new File([''], name, { type })] });
  } catch {
    return false;
  }
}

export function telecharger(file) {
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
