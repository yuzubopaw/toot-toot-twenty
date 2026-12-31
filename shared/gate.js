/**
 * The way back to the picture chooser: one folder up inside the suite, `/` when
 * the chooser of a dev server sent the child here, else null (no button).
 */
export function chooserHref(
  pathname = globalThis.location?.pathname || '',
  search = globalThis.location?.search || '',
) {
  if (/\/(ttt|jjb|oic|bbb)(\/|$)/.test(pathname)) return '../';
  return new globalThis.URLSearchParams(search).get('from') === 'chooser' ? '/' : null;
}

const INK = 'stroke="#2b1d1a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';

/** Four little picture cards, one for each game. Drawn, never an emoji. */
export const ALL_GAMES_ICON = `<svg class="icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect x="6" y="6" width="23" height="23" rx="7" fill="#e85d4c" ${INK}/><rect x="35" y="6" width="23" height="23" rx="7" fill="#7cc8f2" ${INK}/><rect x="6" y="35" width="23" height="23" rx="7" fill="#8fdcc0" ${INK}/><rect x="35" y="35" width="23" height="23" rx="7" fill="#ffd166" ${INK}/></svg>`;
