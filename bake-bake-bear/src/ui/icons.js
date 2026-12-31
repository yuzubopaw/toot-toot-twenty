import { ALL_GAMES_ICON } from '../../../shared/gate.js';

const INK = '#3B2218';
const svg = (body) => `<svg class="icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const SPEAKER = '<path d="M8 25h11l15-12v38L19 39H8z" fill="#FFB866"/><path d="M12 28h8" stroke="#fff" stroke-width="3"/>';
const STAR = 'M32 7l7.6 16.4 17.9 2.2-13.2 12.3 3.4 17.7L32 46.8 16.3 55.6l3.4-17.7L6.5 25.6l17.9-2.2z';

export const ICONS = Object.freeze({
  games: ALL_GAMES_ICON,
  sound: svg(`${SPEAKER}<path d="M42 24q6 8 0 16M49 17q12 15 0 30"/>`),
  muted: svg(`${SPEAKER}<path d="M43 25l14 14M57 25L43 39" stroke="#C22F47" stroke-width="5"/>`),
  home: svg('<path d="M15 30v23h34V30" fill="#FFF8EA"/><path d="M7 32 32 10l25 22z" fill="#E2455C"/><path d="M18 27 32 15" stroke="#FFB3BE" stroke-width="4"/><path d="M26 53V41q6-7 12 0v12z" fill="#FFB866"/>'),
  gear: svg('<path d="M32 9v46M9 32h46M15.7 15.7l32.6 32.6M48.3 15.7 15.7 48.3" stroke-width="15"/><path d="M32 9v46M9 32h46M15.7 15.7l32.6 32.6M48.3 15.7 15.7 48.3" stroke="#E9A862" stroke-width="8"/><circle cx="32" cy="32" r="16" fill="#E9A862" stroke="none"/><circle cx="32" cy="32" r="7.5" fill="#FFF8EA"/>'),
  close: svg('<path d="M16 16l32 32M48 16 16 48" stroke-width="13"/><path d="M16 16l32 32M48 16 16 48" stroke="#FFB866" stroke-width="6"/>'),
  play: svg('<path d="M20 11v42l34-21z" fill="#fff" stroke-width="5"/>'),
  again: svg('<path d="M50 25A20 20 0 1 0 52 38" stroke-width="13"/><path d="M52 9v19H33z" fill="#fff" stroke-width="5"/><path d="M50 25A20 20 0 1 0 52 38" stroke="#fff" stroke-width="6"/>'),
  map: svg('<rect x="6" y="9" width="24" height="20" rx="6" fill="#FFB3BE"/><rect x="34" y="9" width="24" height="20" rx="6" fill="#FFD166"/><rect x="6" y="35" width="24" height="20" rx="6" fill="#8FDCC0"/><rect x="34" y="35" width="24" height="20" rx="6" fill="#FFB866"/>'),
  star: svg(`<path d="${STAR}" fill="#FFC93C"/><path d="M22 27l6-1.500 3-7" stroke="#FFF3C4" stroke-width="4"/>`),
  noStar: svg(`<path d="${STAR}" fill="#F3E2C7" stroke="#C9AE8B"/>`),
  talk: svg('<path d="M8 12h48v30H32L20 54V42H8z" fill="#8FDCC0"/><path d="M19 23h26M19 32h17"/>'),
  noTalk: svg('<path d="M8 12h48v30H32L20 54V42H8z" fill="#EADBC6"/><path d="M14 8l38 44" stroke="#C22F47" stroke-width="6"/>'),
  lively: svg('<path d="M10 48q6-24 14-6 8-34 16-4 6-20 14 4" stroke="#3B2218" stroke-width="10"/><path d="M10 48q6-24 14-6 8-34 16-4 6-20 14 4" stroke="#FFB866" stroke-width="5"/>'),
  calm: svg('<path d="M10 38q11-10 22 0t22 0" stroke-width="10"/><path d="M10 38q11-10 22 0t22 0" stroke="#7CC8F2" stroke-width="5"/>'),
  arrow: svg('<path d="M8 46Q30 6 50 34" stroke-width="10"/><path d="M8 46Q30 6 50 34" stroke="#E2455C" stroke-width="5"/><path d="M37 34l18 9 1-20z" fill="#E2455C"/>'),
});
