/** Sur mobile, la fiche de détail est sous la liste : on y fait défiler l'écran. */
export function revealPanel() {
  if (!matchMedia('(max-width: 1100px)').matches) return;
  setTimeout(() => document.querySelector('.adm .panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}
