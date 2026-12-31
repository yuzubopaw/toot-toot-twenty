import { onActivate } from '../app/pointer.js';

export function el(tag, className = '', html = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

/** Tells the gates what a thing on the page is: see shared/testBridge.js. */
export function mark(node, role, id) {
  node.dataset.hitRole = role;
  if (id) node.dataset.hitId = id;
  return node;
}

/**
 * A picture button; `label` is for screen readers. Motion belongs on what is
 * inside it, so the part that takes taps never moves.
 */
export function button({ className, label, id, role = 'chrome', html = '', onPress }) {
  const btn = mark(el('button', className, html), role, id);
  btn.type = 'button';
  btn.setAttribute('aria-label', label);
  if (onPress) onActivate(btn, onPress);
  return btn;
}

/** Files in public/ keep working when the game is served from a sub-folder. */
export const imageUrl = (name) => `${import.meta.env.BASE_URL}images/${name}.webp`;

export function image(name, className = '') {
  const img = el('img', className);
  img.src = imageUrl(name);
  img.alt = '';
  img.draggable = false;
  return img;
}

export function setRect(node, { x, y, w, h }) {
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  node.style.width = `${w}px`;
  node.style.height = `${h}px`;
}
