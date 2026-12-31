import { el, image, mark, setRect } from '../../ui/dom.js';
import { ICONS } from '../../ui/icons.js';
import { bounce, dropIn } from '../../ui/motion.js';
import { onActivate } from '../pointer.js';
import { boxesLayout, jumpsLayout, platesLayout, trayLayout } from '../layout.js';

/** How far a group may be from its place while it drops in or bounces. */
const MOVING = 44;
/** The dashed line around a box, as in play.css. */
const RING = 3;

const range = (n) => Array.from({ length: n }, (_, i) => i);

function countable(name, items) {
  const img = image(name, 'food');
  img.dataset.countable = String(items);
  return img;
}

/** Rows and plates take turns, so the eye can tell one group from the next. */
const cupcakeFor = (group) => (group % 2 ? 'cupcake-gold' : 'cupcake-berry');

/* Each kind makes the inside of group `i` and says where all of it goes. */

function plates({ a, b, mode }) {
  return {
    fill(body, i) {
      body.append(image('plate', 'plate'), ...range(b).map(() => countable(cupcakeFor(i), 1)));
    },
    measure: (W, H, { tag }) => platesLayout(W, H, a, b, { tag, ring: mode === 'boxes' ? 8 : 0 }),
    place(body, group) {
      const [plate, ...cups] = body.children;
      setRect(plate, group.plate);
      cups.forEach((cup, i) => setRect(cup, group.cups[i]));
    },
  };
}

function tens({ a, mode }) {
  return {
    fill(body) {
      const tray = el('span', 'box');
      tray.append(countable('box-ten', 10));
      body.append(tray);
    },
    measure: (W, H, { tag, small }) => boxesLayout(W, H, a, { tag, cropped: small || a >= 6, ring: mode === 'boxes' ? RING : 0 }),
    place(body, group, sizes) {
      const [tray] = body.children;
      tray.classList.toggle('is-cropped', sizes.cropped);
      setRect(tray.firstElementChild, group.img);
    },
  };
}

function tray({ a, b }) {
  const tin = el('span', 'tin');
  const bars = range((b > 5 ? 1 : 0) + (a > 5 ? 1 : 0)).map(() => el('span', 'tin-bar'));
  tin.append(...bars);
  return {
    back: [tin],
    fill(body, i) {
      body.append(...range(b).map(() => el('span', 'well')), ...range(b).map(() => countable(cupcakeFor(i), 1)));
    },
    measure: (W, H, { tag }) => trayLayout(W, H, a, b, { tag }),
    place(body, group) {
      [...group.wells, ...group.cups].forEach((rect, i) => setRect(body.children[i], rect));
    },
    after(sizes) {
      setRect(tin, sizes.tin);
      bars.forEach((bar, i) => setRect(bar, sizes.dividers[i]));
    },
  };
}

function jumps({ a, b }) {
  const mat = el('span', 'mat');
  const step = mark(el('span', 'step-badge', `${ICONS.arrow}<b>+${b}</b>`), 'badge', 'step-badge');
  return {
    back: [mat, step],
    fill(body, i) {
      const last = i === a - 1;
      body.append(el('b', `tile${last ? ' is-ask' : ''}`, last ? '?' : String(b * (i + 1))));
    },
    measure: (W, H, { tag }) => jumpsLayout(W, H, a, { tag }),
    place(body, group) {
      body.style.setProperty('--tile', `${group.rect.w}px`);
    },
    after(sizes) {
      setRect(mat, sizes.start);
      step.style.left = `${sizes.badge.x}px`;
      step.style.top = `${sizes.badge.y}px`;
      step.style.setProperty('--badge', `${sizes.badge.h}px`);
    },
  };
}

function kindFor(problem) {
  if (problem.mode === 'jumps') return jumps(problem);
  if (problem.b === 10) return tens(problem);
  return problem.mode === 'trays' ? tray(problem) : plates(problem);
}

/**
 * The picture of one problem: `a` groups that can be lit one after another,
 * and one count label that goes with them. `onTap(k)` hears taps on group `k`.
 */
export function createBoard(problem, { onTap }) {
  const { a, b, mode } = problem;
  const kind = kindFor(problem);
  const board = el('div', `board board-${mode}${b === 10 && mode !== 'jumps' ? ' is-tens' : ''}`);
  const bubble = mark(el('div', 'bubble'), 'badge', 'count-bubble');
  const number = bubble.appendChild(el('b'));
  bubble.hidden = true;
  let sizes = null;
  let lit = 0;

  const groups = range(a).map((i) => {
    const node = mark(el('div', 'group'), 'math_picture', `group-${i + 1}`);
    const body = node.appendChild(el('div', 'group-body'));
    kind.fill(body, i);
    onActivate(node, () => onTap(i + 1));
    return { node, body };
  });
  // With missing groups the child counts groups, so counted ones keep a number.
  const order = mode === 'boxes' ? range(a).map((i) => el('b', 'order', String(i + 1))) : [];
  board.append(...(kind.back || []), ...groups.map((g) => g.node), ...order, bubble);

  function showBubble() {
    bubble.hidden = lit === 0;
    if (!lit || !sizes) return;
    const { tag } = sizes.groups[lit - 1];
    number.textContent = String(lit * b);
    bubble.style.left = `${tag.x}px`;
    bubble.style.top = `${tag.y}px`;
  }

  return {
    el: board,
    layout(W, H, options) {
      sizes = kind.measure(W, H, options);
      board.style.setProperty('--tag', `${options.tag}px`);
      groups.forEach(({ node, body }, i) => {
        setRect(node, sizes.groups[i].rect);
        kind.place(body, sizes.groups[i], sizes);
      });
      order.forEach((node, i) => {
        const { rect } = sizes.groups[i];
        node.style.left = `${rect.x}px`;
        node.style.top = `${rect.y}px`;
      });
      kind.after?.(sizes);
      showBubble();
    },
    /** Light groups `1..k`; 0 puts all the lights out. */
    light(k) {
      lit = k;
      groups.forEach(({ node }, i) => {
        node.classList.toggle('is-counted', i < k);
        node.classList.toggle('is-active', i === k - 1);
      });
      order.forEach((node, i) => node.classList.toggle('is-on', i < k));
      showBubble();
      if (!k) return;
      bounce(groups[k - 1].body);
      bounce(number);
    },
    /** Every group jumps for joy, and the last tile shows its number. */
    solve() {
      this.light(0);
      board.classList.add('is-solved');
      order.forEach((node) => node.classList.add('is-on'));
      const ask = board.querySelector('.tile.is-ask');
      if (ask) ask.textContent = String(problem.total);
      groups.forEach(({ body }, i) => dropBounce(body, i));
    },
    enter: () => groups.forEach(({ body }, i) => dropIn(body, i * 60)),
    /** Where the bear stands after `k` jumps, or null on the other boards. */
    bearAt: (k) => sizes?.bear?.[k] || null,
    /** What can really be seen: every picture that has a size and lies on the board. */
    countPictured() {
      if (mode === 'jumps') return null;
      const view = board.getBoundingClientRect();
      let sum = 0;
      for (const node of board.querySelectorAll('[data-countable]')) {
        // A cropped box is as big as the part of it that shows.
        const r = (node.closest('.box') || node).getBoundingClientRect();
        const x = r.x + r.width / 2;
        const y = r.y + r.height / 2;
        const seen = r.width > 1 && r.height > 1
          && x > view.left - MOVING && x < view.right + MOVING && y > view.top - MOVING && y < view.bottom + MOVING;
        if (seen && node.checkVisibility?.() !== false) sum += Number(node.dataset.countable);
      }
      return sum;
    },
  };
}

function dropBounce(node, i) {
  bounce(node)?.effect.updateTiming({ delay: i * 70 });
}
