import { art, h, setVars } from './dom.js';

const BITS = ['fx-star', 'fx-heart', 'fx-sparkle', 'fx-star', 'fx-confetti'];

/** A burst of confetti behind the buttons. `later` belongs to the screen, so it goes when the screen goes. */
export function celebrate(host, { big = false, reduced = false, later }) {
  const layer = h('div', `celebrate${big ? ' is-big' : ''}`);
  layer.setAttribute('aria-hidden', 'true');
  const count = reduced ? 5 : big ? 34 : 20;
  for (let i = 0; i < count; i += 1) {
    const bit = art(BITS[i % BITS.length], 'bit');
    const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.2;
    const reach = 0.45 + (i % 5) * 0.14;
    setVars(bit, {
      '--dx': (Math.cos(angle) * reach).toFixed(3),
      '--dy': (Math.sin(angle) * reach).toFixed(3),
      '--turn': `${(i * 67) % 360}deg`,
      '--wait': `${(i % 6) * 35}ms`,
    });
    layer.append(bit);
  }
  host.append(layer);
  later(reduced ? 700 : big ? 2000 : 1300, () => layer.remove());
}
