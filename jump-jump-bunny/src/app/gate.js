/** Link back to the game chooser when this game is served from its /jjb/ folder. */
export function chooserHref(pathname = '') {
  return /\/jjb(\/|$)/.test(pathname) ? '../' : null;
}
