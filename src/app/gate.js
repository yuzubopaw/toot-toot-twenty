/** The chooser page when this game is served from its /ttt/ folder, else null. */
export function bundleParentHref(pathname = '') {
  return /\/ttt(\/|$)/.test(pathname) ? '../' : null;
}
