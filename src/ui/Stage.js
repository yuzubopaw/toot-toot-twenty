import { VALUE } from '../game/placeValue.js';
import { chooseAxis, layoutScene } from '../game/stageLayout.js';
import { onActivate } from '../app/input/pointer.js';
import { art, h, mark, setVars } from './dom.js';

const CAR_ART = { t: 'coach-ten', h: 'unit-hundred' };
/** Below this size a seat behind an animal is only clutter. */
const SMALL_UNIT = 58;
const LARGEST_UNIT = 170;

const place = (el, r) => setVars(el, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
/** On the page, with a size and with a picture that did not fail to load. */
const isDrawn = (el) => el.offsetWidth > 4 && el.offsetHeight > 4
  && [...el.querySelectorAll('img')].every((img) => !img.complete || img.naturalWidth > 0);
const percent = (n) => `${(n * 100).toFixed(3)}%`;

/** The maths picture. Give it scenes, then show them one after the other. */
export function createStage({ onTapToken, onTapBoard }) {
  const board = h('div', 'stage-board');
  // The running count has its own place beside the picture; the picture moves over for it.
  const bubble = h('div', 'count-bubble');
  bubble.hidden = true;
  const el = mark(h('div', 'stage', bubble, board), 'math_picture', 'stage');
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', 'Look again');
  const tokens = new Map();
  // Wagons and columns are kept by name and moved, so they slide instead of blinking.
  const pieces = new Map();
  let drawnSize = '';
  let scenes = [];
  let index = 0;
  let axis = 'row';
  let animals = {};

  function makeToken(token) {
    if (token.kind !== 'o') {
      return h('div', `token is-${token.kind}`, art(`${CAR_ART[token.kind]}-${token.side}`));
    }
    return h(
      'div',
      `token is-o side-${token.side}`,
      art(token.side === 'a' ? 'seat-carrier' : 'seat-carrier-b', 'seat'),
      art(`animal-${animals[token.side]}`, 'rider'),
      token.ghost && art('seat-empty', 'seat-empty'),
    );
  }

  /** Show the pieces in `plans` and hide the others of that sort. */
  function syncPieces(sort, plans, dress) {
    const shown = new Set(plans.map((p) => `${sort}-${p.id}`));
    for (const plan of plans) {
      const key = `${sort}-${plan.id}`;
      if (!pieces.has(key)) {
        pieces.set(key, h('div'));
        board.append(pieces.get(key));
      }
      const piece = pieces.get(key);
      piece.hidden = false;
      dress(piece, plan);
      place(piece, plan);
    }
    for (const [key, piece] of pieces) if (key.startsWith(sort) && !shown.has(key)) piece.hidden = true;
  }

  /** Empty seats are inside their wagon, so they can never stick out, even while it grows. */
  function dressWagon(piece, plan, unit) {
    piece.className = `block is-${plan.kind} side-${plan.side}`;
    piece.classList.toggle('is-long', plan.w > unit * 3);
    piece.classList.toggle('is-gone', Boolean(plan.gone));
    piece.replaceChildren(
      ...plan.seats.map((r) => {
        const seat = h('div', 'open-seat');
        setVars(seat, { left: percent(r.x), top: percent(r.y), width: percent(r.w), height: percent(r.h) });
        return seat;
      }),
    );
  }

  function draw() {
    const width = board.clientWidth;
    const height = board.clientHeight;
    if (!scenes.length || !width || !height) return;
    drawnSize = `${width}x${height}`;
    const scene = scenes[index];
    const plan = layoutScene(scene, width, height, { axis, maxUnit: LARGEST_UNIT });
    setVars(board, { '--unit': `${plan.unit}px` });
    board.classList.toggle('is-small', plan.unit < SMALL_UNIT);
    syncPieces('wagon', plan.frames, (piece, f) => dressWagon(piece, f, plan.unit));
    syncPieces('column', plan.columns.length > 1 ? plan.columns : [], (piece, c) => {
      piece.className = `column is-${c.kind}`;
    });

    const all = Object.values(scene.columns).flatMap((blocks) => blocks.flatMap((b) => b.tokens));
    if (scene.bundle) all.push(scene.bundle.token);
    const going = new Set(scene.bundle ? scene.columns[scene.bundle.from][0].tokens.map((t) => t.id) : []);
    const alive = new Set(all.map((t) => t.id));
    for (const [id, node] of tokens) {
      if (alive.has(id)) continue;
      node.remove();
      tokens.delete(id);
    }
    for (const token of all) {
      let node = tokens.get(token.id);
      if (!node) {
        node = makeToken(token);
        node.dataset.token = token.id;
        node.dataset.countable = String(VALUE[token.kind]);
        tokens.set(token.id, node);
        board.append(node);
      }
      node.classList.toggle('is-ghost', token.ghost);
      node.classList.toggle('is-going', going.has(token.id));
      node.classList.toggle('is-born', token.id === scene.bundle?.token.id);
      place(node, plan.tokens[token.id]);
    }
  }

  function clearPulse() {
    board.querySelectorAll('.is-pulse').forEach((node) => node.classList.remove('is-pulse'));
  }

  function showBubble(text) {
    const wasHidden = bubble.hidden;
    bubble.hidden = text === null;
    bubble.textContent = text ?? '';
    if (wasHidden === bubble.hidden) return;
    // The board changes size at once, so its picture must too: gliding would leave cars outside it.
    board.classList.add('is-instant');
    draw();
  }

  function stopCount() {
    clearPulse();
    showBubble(null);
  }

  const watcher = new window.ResizeObserver(() => {
    if (!scenes.length || drawnSize === `${board.clientWidth}x${board.clientHeight}`) return;
    axis = chooseAxis(scenes, board.clientWidth, board.clientHeight);
    board.classList.add('is-instant');
    draw();
  });
  watcher.observe(board);

  onActivate(el, (event) => {
    const id = event.target.closest?.('.token')?.dataset.token;
    if (id) onTapToken(id);
    else onTapBoard();
  });

  return {
    el,
    setProblem(problem, nextScenes) {
      animals = { a: problem.animalA, b: problem.animalB };
      scenes = nextScenes;
      index = 0;
      tokens.forEach((node) => node.remove());
      tokens.clear();
      stopCount();
      board.classList.remove('is-cheering');
      axis = chooseAxis(scenes, board.clientWidth || 1, board.clientHeight || 1);
      this.show(0, { instant: true });
    },
    show(i, { instant = false } = {}) {
      index = i;
      el.dataset.moving = i < scenes.length - 1 && scenes[0].name === 'apart' ? 'yes' : 'no';
      stopCount();
      board.classList.toggle('is-instant', instant);
      draw();
    },
    get index() {
      return index;
    },
    /** Point at one car or animal and show how many there are up to there. */
    count(id, total) {
      clearPulse();
      showBubble(String(total));
      void board.offsetWidth;
      tokens.get(id)?.classList.add('is-pulse');
    },
    stopCount,
    /**
     * Read back from the page: how many are there (`here`), and how many places wait
     * empty (`empty`). Ten that go into a new car count as that car, not twice.
     */
    countPictured() {
      const sum = { here: 0, empty: 0 };
      for (const node of board.querySelectorAll('[data-countable]:not(.is-going)')) {
        if (isDrawn(node)) sum[node.classList.contains('is-ghost') ? 'empty' : 'here'] += Number(node.dataset.countable);
      }
      return sum;
    },
    cheer() {
      stopCount();
      board.classList.add('is-cheering');
    },
    destroy: () => watcher.disconnect(),
  };
}
