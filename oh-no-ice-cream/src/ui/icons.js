const INK = '#3B2418';
const icon = (body) => `<svg class="icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${body}</svg>`;
const line = `fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round"`;

export const HOUSE = icon(`<path d="M8 31 L32 10 L56 31" fill="#F48FB1" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M15 31 H49 V54 H15 Z" fill="#FFF8EA" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><rect x="26" y="38" width="12" height="16" rx="3" fill="#E9B872" stroke="${INK}" stroke-width="3"/>`);

const SPEAKER = `<path d="M10 25 H20 L33 13 V51 L20 39 H10 Z" fill="#8EDDC4" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
export const SOUND_ON = icon(`${SPEAKER}<path d="M42 24 Q48 32 42 40 M49 17 Q59 32 49 47" ${line} stroke-width="4"/>`);
export const SOUND_OFF = icon(`${SPEAKER}<path d="M42 25 L56 39 M56 25 L42 39" ${line} stroke-width="5"/>`);

export const GEAR = icon(`<path d="M27 7 H37 L39 15 L46 19 L54 16 L59 25 L53 31 V34 L59 40 L54 49 L46 46 L39 50 L37 58 H27 L25 50 L18 46 L10 49 L5 40 L11 34 V31 L5 25 L10 16 L18 19 L25 15 Z" fill="#C9D3E6" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="32.5" r="8" fill="#FFF8EA" stroke="${INK}" stroke-width="4"/>`);

export const CLOSE = icon(`<path d="M18 18 L46 46 M46 18 L18 46" ${line} stroke-width="8"/>`);

export const PLAY = icon(`<path d="M20 12 L52 32 L20 52 Z" fill="#FFF8EA" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`);

export const GAMES = icon(`<rect x="8" y="8" width="21" height="21" rx="6" fill="#F7A1C4" stroke="${INK}" stroke-width="4"/><rect x="35" y="8" width="21" height="21" rx="6" fill="#8EDDC4" stroke="${INK}" stroke-width="4"/><rect x="8" y="35" width="21" height="21" rx="6" fill="#FFD978" stroke="${INK}" stroke-width="4"/><rect x="35" y="35" width="21" height="21" rx="6" fill="#9DB4F2" stroke="${INK}" stroke-width="4"/>`);

export const CHECK = icon(`<path d="M12 34 L26 48 L52 17" ${line} stroke-width="15"/><path d="M12 34 L26 48 L52 17" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`);

export const RETRY = icon(`<path d="M20 12 L8 25 L22 36" ${line} stroke-width="6"/><path d="M9 25 H36 A15 14 0 0 1 36 53 H22" ${line} stroke-width="6"/>`);

export const DOWN = icon(`<path d="M23 8 H41 V30 H54 L32 56 L10 30 H23 Z" fill="#FFF8EA" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`);

export const HOP_BACK = icon(`<path d="M55 46 Q50 14 32 14 Q19 14 15 32" ${line} stroke-width="12"/><path d="M55 46 Q50 14 32 14 Q19 14 15 32" fill="none" stroke="#FFF8EA" stroke-width="5" stroke-linecap="round"/><path d="M4 28 L14 48 L29 32 Z" fill="#FFF8EA" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`);

const starShape = (fill) => icon(`<path d="M32 6 L40 23 L59 25 L45 38 L49 57 L32 47 L15 57 L19 38 L5 25 L24 23 Z" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`);
export const STAR = starShape('#FFCB45');
export const STAR_EMPTY = starShape('#F1E4CC');

export const SUN = icon(`<g stroke="#E6A23A" stroke-width="5" stroke-linecap="round"><path d="M32 4 V11"/><path d="M32 53 V60"/><path d="M4 32 H11"/><path d="M53 32 H60"/><path d="M12 12 L17 17"/><path d="M47 47 L52 52"/><path d="M52 12 L47 17"/><path d="M17 47 L12 52"/></g><circle cx="32" cy="32" r="16" fill="#FFD978" stroke="${INK}" stroke-width="4"/><circle cx="26" cy="30" r="2.4" fill="${INK}"/><circle cx="38" cy="30" r="2.4" fill="${INK}"/><path d="M26 37 Q32 43 38 37" ${line} stroke-width="3"/>`);
