const INK = '#3A2030';
const svg = (body) => `<svg class="icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const SPEAKER = `<path d="M8 25h11l15-12v38L19 39H8z" fill="#FF9CC2"/><path d="M12 28h8" stroke="#fff" stroke-width="3"/>`;

export const ICONS = Object.freeze({
  sound: svg(`${SPEAKER}<path d="M42 24q6 8 0 16M49 17q12 15 0 30"/>`),
  muted: svg(`${SPEAKER}<path d="M43 25l14 14M57 25L43 39" stroke="#A32056" stroke-width="5"/>`),
  home: svg('<path d="M15 30v23h34V30" fill="#FFF7FB"/><path d="M7 32 32 10l25 22z" fill="#F0659A"/><path d="M18 27 32 15" stroke="#FFC2DA" stroke-width="4"/><path d="M26 53V41q6-7 12 0v12z" fill="#FFC04D"/>'),
  gear: svg('<path d="M32 9v46M9 32h46M15.7 15.7l32.6 32.6M48.3 15.7 15.7 48.3" stroke-width="15"/><path d="M32 9v46M9 32h46M15.7 15.7l32.6 32.6M48.3 15.7 15.7 48.3" stroke="#C9A0FF" stroke-width="8"/><circle cx="32" cy="32" r="16" fill="#C9A0FF" stroke="none"/><circle cx="32" cy="32" r="7.5" fill="#FFF7FB"/>'),
  close: svg('<path d="M16 16l32 32M48 16 16 48" stroke-width="13"/><path d="M16 16l32 32M48 16 16 48" stroke="#FF8FB8" stroke-width="6"/>'),
  games: svg('<rect x="6" y="6" width="24" height="24" rx="7" fill="#7CC8F2"/><rect x="34" y="6" width="24" height="24" rx="7" fill="#FF9CC2"/><rect x="6" y="34" width="24" height="24" rx="7" fill="#8ADFC0"/><rect x="34" y="34" width="24" height="24" rx="7" fill="#FFD166"/>'),
  play: svg('<path d="M20 11v42l34-21z" fill="#fff" stroke-width="5"/>'),
  again: svg('<path d="M50 25A20 20 0 1 0 52 38" stroke-width="13"/><path d="M52 9v19H33z" fill="#fff" stroke-width="5"/><path d="M50 25A20 20 0 1 0 52 38" stroke="#fff" stroke-width="6"/>'),
  arrow: svg('<path d="M8 25h24V12l24 20-24 20V39H8z" fill="#FFD166"/>'),
  stairs: svg('<path d="M5 57V43h18v14z" fill="#FFC2DA"/><path d="M23 57V29h18v28z" fill="#FFDFA3"/><path d="M41 57V13h18v44z" fill="#A9E8C8"/>'),
  equals: svg('<path d="M13 23h38M13 42h38" stroke-width="14"/><path d="M13 23h38M13 42h38" stroke="#FFD166" stroke-width="7"/>'),
  flower: svg('<g fill="currentColor"><circle cx="32" cy="17" r="11"/><circle cx="47" cy="28" r="11"/><circle cx="41" cy="46" r="11"/><circle cx="23" cy="46" r="11"/><circle cx="17" cy="28" r="11"/></g><circle cx="32" cy="33" r="9" fill="#FFD166"/>'),
});
