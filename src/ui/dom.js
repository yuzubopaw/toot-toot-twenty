import { artUrl } from './assetUrl.js';

/** Make an element: `h('div', 'box is-big', child, child)`. */
export function h(tag, className = '', ...children) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children.filter(Boolean));
  return el;
}

export function art(file, className = '') {
  const img = h('img', className);
  img.src = artUrl(`${file}.webp`);
  img.alt = '';
  img.draggable = false;
  return img;
}

export function setVars(el, vars) {
  for (const [name, value] of Object.entries(vars)) el.style.setProperty(name, value);
}
