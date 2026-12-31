import { el, image, setRect } from '../../ui/dom.js';

/**
 * Baskets of ten and a tray with loose carrots. `loose` shows up to ten carrots
 * one by one, for small amounts.
 */
export function amountPicture(parent, n, { loose = false } = {}) {
  const tens = loose ? 0 : Math.floor(n / 10);
  const ones = loose ? n : n % 10;
  const thing = (name, className, worth) => {
    const node = el('div', className);
    node.dataset.countable = worth;
    node.appendChild(image(name));
    parent.appendChild(node);
    return node;
  };
  const tray = !loose && ones ? el('div', 'tray') : null;
  if (tray) parent.appendChild(tray);
  const holes = ones || loose ? Array.from({ length: 10 }, () => el('div', loose ? 'hole is-cloth' : 'hole')) : [];
  parent.append(...holes);
  const baskets = Array.from({ length: tens }, () => thing('basket-ten', 'basket', 10));
  const carrots = Array.from({ length: ones }, () => thing('carrot', 'carrot', 1));

  return {
    baskets,
    carrots,
    items: [...baskets.map((node) => ({ node, worth: 10 })), ...carrots.map((node) => ({ node, worth: 1 }))],
    layout(rects) {
      if (tray) setRect(tray, rects.tray);
      baskets.forEach((node, i) => setRect(node, rects.baskets[i]));
      holes.forEach((node, i) => setRect(node, rects.holes[i]));
      carrots.forEach((node, i) => setRect(node, rects.holes[i]));
    },
  };
}
