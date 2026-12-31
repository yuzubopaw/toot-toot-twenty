import { pictureUrl } from './assetUrl.js';

export function el(className, { tag = 'div', text, label, kids = [] } = {}) {
  const node = document.createElement(tag);
  node.className = className;
  if (tag === 'button') node.type = 'button';
  if (text != null) node.textContent = text;
  if (label) node.setAttribute('aria-label', label);
  node.append(...kids.filter(Boolean));
  return node;
}

/** Tells the gates what a thing on the page is: see shared/testBridge.js. */
export function mark(node, role, id) {
  node.dataset.hitRole = role;
  node.dataset.hitId = id;
  return node;
}

export function picture(file, className = 'pic') {
  const img = document.createElement('img');
  img.className = className;
  img.src = pictureUrl(file);
  img.alt = '';
  img.draggable = false;
  return img;
}

/** Puts an absolutely placed element into a layout box. */
export function place(node, box) {
  if (!node) return;
  node.hidden = !box;
  if (!box) return;
  node.style.left = `${box.x}px`;
  node.style.top = `${box.y}px`;
  node.style.width = `${box.w}px`;
  node.style.height = `${box.h}px`;
  node.style.setProperty('--h', `${box.h}px`);
  node.style.setProperty('--w', `${box.w}px`);
}

/** Restarts a one-shot CSS animation class. */
export function replay(node, className) {
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
}
