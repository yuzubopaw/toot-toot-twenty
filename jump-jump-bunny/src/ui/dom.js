import { onActivate } from '../app/input/pointer.js';

export function el(tag, className = '', html = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

/** A picture button; `label` is for screen readers only. */
export function button(className, label, html, onPress) {
  const btn = el('button', className, html);
  btn.type = 'button';
  btn.setAttribute('aria-label', label);
  onActivate(btn, onPress);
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
