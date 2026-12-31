const svg = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${body}</svg>`;
const INK = 'stroke="#1e1b18" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const SPEAKER = `<path d="M8 25h11l14-12v38L19 39H8z" fill="#f5c542" ${INK}/>`;

export const ICONS = {
  sound: svg(`${SPEAKER}<path d="M42 24q6 8 0 16M50 17q11 15 0 30" fill="none" ${INK}/>`),
  muted: svg(`${SPEAKER}<path d="M43 25l13 14M56 25L43 39" fill="none" stroke="#e85d4c" stroke-width="6" stroke-linecap="round"/>`),
  home: svg(
    `<path d="M14 30h36v24H14z" fill="#fff8e7" ${INK}/><path d="M6 32L32 9l26 23z" fill="#e85d4c" ${INK}/><path d="M26 38h12v16H26z" fill="#4a90d9" ${INK}/>`,
  ),
  gear: svg(
    `<path d="M27 6h10l2 8 6 3 8-3 5 9-6 6v6l6 6-5 9-8-3-6 3-2 8H27l-2-8-6-3-8 3-5-9 6-6v-6l-6-6 5-9 8 3 6-3z" fill="#9db4c4" ${INK}/><circle cx="32" cy="32" r="8" fill="#fff8e7" ${INK}/>`,
  ),
  games: svg(
    `<rect x="7" y="7" width="21" height="21" rx="6" fill="#e85d4c" ${INK}/><rect x="36" y="7" width="21" height="21" rx="6" fill="#f4a6c3" ${INK}/><rect x="7" y="36" width="21" height="21" rx="6" fill="#8fdcc0" ${INK}/><path d="M46.500 35l3.600 7.600 8.200 1-6.100 5.700 1.600 8.200-7.300-4.100-7.300 4.100 1.600-8.200-6.100-5.700 8.200-1z" fill="#f5c542" ${INK}/>`,
  ),
  shed: svg(
    `<path d="M8 56V28Q32 0 56 28v28z" fill="#e85d4c" ${INK}/><path d="M18 56V36q14-14 28 0v20z" fill="#3b3a4a" ${INK}/><circle cx="32" cy="44" r="8" fill="#f5c542" ${INK}/>`,
  ),
  play: svg('<path d="M20 12l32 20-32 20z" fill="#fff" stroke="#1e1b18" stroke-width="5" stroke-linejoin="round"/>'),
  again: svg(
    '<path d="M50 34a18 18 0 1 1-6-14" fill="none" stroke="#1e1b18" stroke-width="13" stroke-linecap="round"/><path d="M50 34a18 18 0 1 1-6-14" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M49 7v17H32z" fill="#fff" stroke="#1e1b18" stroke-width="4" stroke-linejoin="round"/>',
  ),
  done: svg('<path d="M12 34l13 13 27-30" fill="none" stroke="#1e1b18" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 34l13 13 27-30" fill="none" stroke="#5cc463" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'),
};
