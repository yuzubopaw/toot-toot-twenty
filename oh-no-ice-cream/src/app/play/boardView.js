import { numberWords } from '../../../../shared/numberWords.js';
import { el, picture, place, replay } from '../../ui/dom.js';
import { fallingScoop, fallingTub, sceneOf } from '../../game/scene.js';

const FALL_MS = 420;
const FALL_GAP_MS = 110;
const TEN_PAUSE_MS = 700;
const HOP_MS = 620;
const TUB_MS = 900;
/** Silence between two spoken numbers. */
const NUMBER_GAP_MS = 80;
/** In a hop the landing comes first, then the number. */
const HOP_SAY_MS = 200;

/** On the page, with a size and with a picture that did not fail to load. */
function isShown(node) {
  const img = node.querySelector('img');
  return node.offsetWidth > 4 && window.getComputedStyle(node).visibility !== 'hidden' && !(img.complete && !img.naturalWidth);
}

const range = (n) => Array.from({ length: n }, (_, i) => i);

/**
 * The counter: trays, tubs, the number path and the mat for what fell.
 * Each part is made once. `place(board)` positions it from the layout;
 * classes show the state, so a resize in the middle of a round is harmless.
 */
export function createBoardView(problem, { later, sound, voiceMs, reduced, onTen }) {
  const scene = sceneOf(problem);
  const node = el('board');
  const running = [];
  const add = (child) => {
    node.appendChild(child);
    return child;
  };
  const all = (count, make) => range(count).map((i) => add(make(i)));
  const item = (kind, art) => {
    const thing = el(`item ${kind}`, { kids: [picture(art)] });
    thing.dataset.countable = art === 'tub-ten' ? '10' : '1';
    return thing;
  };
  /** Room for each number to be said to its end. */
  const beat = (numbers, least) => Math.max(least, ...numbers.map((n) => voiceMs(numberWords(n)) + NUMBER_GAP_MS));

  const hasPath = Boolean(scene.path);
  const isPairs = Boolean(scene.other);
  // The tub's own ten are pink and mint, like the picture on the tub.
  // In Twin Cones a flavour tells whose cone it is, so it never changes.
  const flavourOf = (i) => {
    if (isPairs) return problem.flavour;
    if (i < scene.unpacked) return i < 5 ? 'strawberry' : 'mint';
    if (problem.level === 3 && i < 10) return problem.flavour2;
    return problem.flavour;
  };
  const traysNeeded = isPairs ? 0 : Math.ceil(scene.scoops / 10);
  const panelCount = isPairs ? 1 : (scene.tubs ? 1 : 0) + (hasPath ? 0 : 1);

  const panels = all(panelCount, () => el('panel'));
  // Rows in the owner's colour, and faces: the layout uses as many as it needs.
  const strips = all(isPairs && scene.tubs ? 5 : 0, () => el('strip'));
  const trays = all(traysNeeded, () => el('tray', { kids: [picture(problem.level === 1 ? 'tray-five' : 'tray')] }));
  const tiles = all(hasPath ? scene.path.tiles.length : 0, (i) => el('tile', { text: String(scene.path.tiles[i]) }));
  const links = all(scene.other ? scene.other.tubs + scene.other.scoops : 0, () => el('link'));
  const heads = all(isPairs ? (scene.tubs ? 4 : 2) : 0, (i) => el('head', {
    kids: [picture(i % 2 ? 'seagull' : `customer-${problem.customer}-waiting`)],
  }));
  const cones = all(isPairs && problem.level < 4 ? 2 : 0, () => el('lying-cone', { kids: [picture('cone')] }));
  const ghosts = {
    tubs: all(scene.fallTubs, () => el('ghost ghost-tub')),
    scoops: all(scene.fallScoops, () => el('ghost')),
  };
  const tubs = all(scene.tubs, () => item('tub', 'tub-ten'));
  const scoops = all(scene.scoops, (i) => item('scoop', `scoop-${flavourOf(i)}`));
  const otherTubs = all(scene.other?.tubs || 0, () => item('tub', 'tub-ten'));
  const otherScoops = all(scene.other?.scoops || 0, () => item('scoop', `scoop-${problem.flavour2}`));
  const fallenTubs = all(scene.fallTubs, () => item('fallen', 'tub-ten'));
  const fallenScoops = all(scene.fallScoops, (k) => item('fallen', `splat-${flavourOf(fallingScoop(scene, k))}`));
  const marker = hasPath ? add(el('marker', { kids: [picture('cone', 'marker-cone'), picture(`scoop-${problem.flavour}`, 'marker-scoop')] })) : null;
  const tenBadge = add(el('ten-badge', { text: '10' }));

  const openedTub = scene.unpacked ? tubs[scene.tubs - 1] : null;
  const falling = [
    ...range(scene.fallScoops).map((k) => ({
      from: scoops[fallingScoop(scene, k)], to: fallenScoops[k], ghost: ghosts.scoops[k], art: `scoop-${flavourOf(fallingScoop(scene, k))}`,
    })),
    ...range(scene.fallTubs).map((k) => ({ from: tubs[fallingTub(scene, k)], to: fallenTubs[k], ghost: ghosts.tubs[k] })),
  ];
  let layout = null;
  let hopped = 0;

  function placeAll(board) {
    layout = board;
    const each = (nodes, boxes) => nodes.forEach((n, i) => place(n, boxes[i]));
    each(panels, board.panels);
    panels.forEach((panel, i) => {
      panel.dataset.kind = board.panels[i].kind;
    });
    each(strips, board.strips);
    board.strips.forEach(({ owner }, i) => {
      strips[i].dataset.owner = String(owner);
    });
    each(trays, board.trays);
    each(tiles, board.tiles);
    each(links, board.links);
    each(heads, board.heads);
    each(cones, board.cones);
    each(tubs, board.tubs);
    each(scoops, board.scoops);
    each(otherTubs, board.otherTubs);
    each(otherScoops, board.otherScoops);
    each(ghosts.scoops, range(scene.fallScoops).map((k) => board.scoops[fallingScoop(scene, k)]));
    each(ghosts.tubs, range(scene.fallTubs).map((k) => board.tubs[fallingTub(scene, k)]));
    // On the path every drip stays under the tile it was dropped from.
    const drips = hasPath ? range(scene.path.hops).map((k) => board.drips[scene.path.from - k]) : null;
    each(fallenTubs, drips || board.fallenTubs);
    each(fallenScoops, drips || board.fallenScoops);
    const tray = board.trays[0];
    place(tenBadge, tray && { x: tray.x + tray.w / 2 - tray.h * 0.4, y: tray.y + tray.h * 0.1, w: tray.h * 0.8, h: tray.h * 0.8 });
    if (marker) place(marker, board.markers[scene.path.from - hopped]);
  }

  function move(target, frames, options) {
    if (reduced) return;
    running.push(target.animate(frames, { easing: 'ease-in', ...options }));
  }

  const shift = (a, b) => [b.x + b.w / 2 - a.x - a.w / 2, b.y + b.h / 2 - a.y - a.h / 2];
  const boxOf = (n) => ({ x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight });

  function setFallen(fall, on) {
    fall.from.classList.toggle('is-gone', on);
    fall.ghost.classList.toggle('is-on', on);
    fall.to.classList.toggle('is-on', on);
  }

  function dropOne(fall) {
    const [dx, dy] = shift(boxOf(fall.from), boxOf(fall.to));
    fall.from.classList.add('is-falling');
    if (fall.art) fall.from.firstChild.src = fall.from.firstChild.src.replace(`${fall.art}.`, `${fall.art}-oh.`);
    move(fall.from, [
      { transform: 'none' },
      { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - layout.cell * 0.7}px) rotate(-14deg)`, offset: 0.4, easing: 'ease-in' },
      { transform: `translate(${dx}px, ${dy}px) rotate(20deg) scale(0.7)` },
    ], { duration: FALL_MS });
    later(() => {
      setFallen(fall, true);
      replay(fall.to, 'is-landing');
      sound.play('plop');
    }, reduced ? 0 : FALL_MS);
  }

  function hopMarker(from, to) {
    const [a, b] = [layout.markers[from], layout.markers[to]];
    place(marker, b);
    const dx = a.x - b.x;
    move(marker, [
      { transform: `translateX(${dx}px)` },
      { transform: `translate(${dx / 2}px, ${-layout.cell * 0.28}px)`, easing: 'ease-in' },
      { transform: 'none' },
    ], { duration: 340, easing: 'ease-out' });
  }

  /** Runs `each(k)` for every hop; returns how long that takes. */
  function hopBack(each) {
    const { from, hops } = scene.path;
    const hopMs = beat(range(hops).map((k) => scene.path.tiles[from - k - 1]), HOP_MS);
    range(hops).forEach((k) => later(() => {
      hopped = k + 1;
      hopMarker(from - k, from - hopped);
      sound.play('hop');
      each(k);
    }, k * hopMs));
    return hops * hopMs;
  }

  function landingTile(show) {
    const at = scene.path.from - scene.path.hops;
    tiles.forEach((tile, i) => tile.classList.toggle('is-here', i === at));
    tiles[at].textContent = show ? String(scene.path.tiles[at]) : '?';
  }

  /** One tap takes everything away. Returns the length in ms. */
  function drop() {
    node.classList.remove('is-waiting');
    if (hasPath) {
      const landed = hopBack((k) => {
        dropOne(falling[k]);
        // The last number is the answer, so it is not said.
        if (k < scene.path.hops - 1) later(() => sound.sayNumber(scene.path.tiles[scene.path.from - k - 1]), HOP_SAY_MS);
        else landingTile(false);
      });
      return landed + 100;
    }
    const half = problem.split ? problem.split[0] : falling.length;
    const fallAt = (k) => k * FALL_GAP_MS + (k >= half ? TEN_PAUSE_MS + FALL_MS : 0);
    falling.forEach((fall, k) => later(() => dropOne(fall), fallAt(k)));
    if (problem.split) {
      later(() => {
        onTen(1);
        node.classList.add('is-ten');
        sound.play('bundle');
        later(() => sound.say('Ten!'), 120);
      }, (half - 1) * FALL_GAP_MS + FALL_MS + 80);
      later(() => node.classList.remove('is-ten'), fallAt(half) - 40);
    }
    return fallAt(falling.length - 1) + FALL_MS + 180;
  }

  function setOpened(on) {
    openedTub.firstChild.src = openedTub.firstChild.src.replace(/tub-ten(-open)?\./, on ? 'tub-ten-open.' : 'tub-ten.');
    openedTub.classList.toggle('is-opened', on);
    scoops.slice(0, scene.unpacked).forEach((scoop) => scoop.classList.toggle('is-gone', !on));
  }

  function openTub() {
    const from = boxOf(openedTub);
    setOpened(true);
    sound.play('bundle');
    scoops.slice(0, scene.unpacked).forEach((scoop, i) => {
      const [dx, dy] = shift(boxOf(scoop), from);
      move(scoop, [
        { transform: `translate(${dx}px, ${dy}px) scale(0.3)`, opacity: 0 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - layout.cell}px) scale(0.8)`, opacity: 1, offset: 0.5 },
        { transform: 'none' },
      ], { duration: 520, delay: i * 35, fill: 'backwards', easing: 'ease-out' });
    });
    return TUB_MS;
  }

  function stopMotion() {
    running.splice(0).forEach((animation) => animation.cancel());
    node.classList.remove('is-ten');
  }

  /** Shows a phase at once, without motion. */
  function settle({ opened, dropped, solved }) {
    stopMotion();
    clearCount();
    node.classList.toggle('is-waiting', !dropped && !isPairs && problem.mode !== 'oops');
    node.classList.toggle('needs-tub', Boolean(openedTub) && !opened);
    if (openedTub && opened) setOpened(true);
    falling.forEach((fall) => setFallen(fall, dropped));
    if (openedTub && !opened) setOpened(false);
    if (!hasPath) return;
    hopped = dropped ? scene.path.hops : 0;
    place(marker, layout?.markers[scene.path.from - hopped]);
    if (dropped) landingTile(solved);
  }

  /* Counting: a numeral sits on each thing as it is counted. */
  const tapped = { left: 0, fell: 0 };

  function badge(target, value) {
    target.classList.add('is-counted');
    target.dataset.count = String(value);
  }

  function clearCount() {
    tapped.left = 0;
    tapped.fell = 0;
    node.querySelectorAll('.is-counted').forEach((n) => n.classList.remove('is-counted'));
  }

  const remaining = () => {
    const minusTubs = scene.other?.tubs ?? 0;
    const minusScoops = scene.other?.scoops ?? 0;
    const wholeTubs = tubs.filter((tub) => tub !== openedTub && !tub.classList.contains('is-gone')).slice(minusTubs);
    return { tubs: wholeTubs, scoops: scoops.filter((s) => !s.classList.contains('is-gone')).slice(minusScoops) };
  };

  /** What answers the question: the scoops left, the ones that fell, or the extra ones. */
  function countSteps() {
    const group = problem.mode === 'oops' ? { tubs: fallenTubs, scoops: fallenScoops } : remaining();
    let value = 0;
    const steps = group.tubs.map((tub) => ({ targets: [tub], value: (value += 10) }));
    const ones = [...group.scoops];
    // A full tray is one ten: count it in one go, then count on.
    if (problem.level === 3 && ones.length > 10) steps.push({ targets: ones.splice(0, 10), value: (value += 10) });
    return steps.concat(ones.map((scoop) => ({ targets: [scoop], value: (value += 1) })));
  }

  /** Counts it out aloud, or hops back again on the path, then calls `onDone`. */
  function countOut(onDone) {
    clearCount();
    if (hasPath) {
      hopped = 0;
      place(marker, layout.markers[scene.path.from]);
      landingTile(false);
      later(() => {
        const ms = hopBack((k) => {
          if (k === scene.path.hops - 1) landingTile(true);
          later(() => sound.sayNumber(scene.path.tiles[scene.path.from - k - 1]), HOP_SAY_MS);
        });
        later(onDone, ms + 300);
      }, HOP_MS);
      return;
    }
    const steps = countSteps();
    const gap = beat(steps.map((step) => step.value), steps.at(-1)?.value > 10 ? 800 : 640);
    if (!steps.length) {
      const say = (line) => {
        sound.say(line);
        return voiceMs(line);
      };
      later(onDone, Math.max(1040, say('None left. Zero!') + NUMBER_GAP_MS));
      return;
    }
    steps.forEach((step, i) => later(() => {
      step.targets.slice(0, -1).forEach((t) => badge(t, ''));
      badge(step.targets.at(-1), step.value);
      sound.play('step');
      sound.sayNumber(step.value);
    }, i * gap));
    later(onDone, steps.length * gap + 400);
  }

  /** A child may touch things to count them. */
  function countTap(target) {
    const thing = target.closest('.item');
    if (!thing || thing.classList.contains('is-counted') || thing.classList.contains('is-opened')) return;
    const fell = fallenTubs.includes(thing) || fallenScoops.includes(thing);
    const key = fell ? 'fell' : 'left';
    tapped[key] += thing.classList.contains('tub') || fallenTubs.includes(thing) ? 10 : 1;
    badge(thing, tapped[key]);
    sound.play('count', { n: tapped[key] });
    later(() => sound.sayNumber(tapped[key]), 120);
  }

  /**
   * Read back from the page: what is still on the counter, what lies on the mat and
   * what belongs to the other cone. An opened tub is empty: its ten stand beside it.
   */
  function countPictured() {
    const sum = (nodes) => nodes.filter((n) => isShown(n) && !n.classList.contains('is-opened'))
      .reduce((total, n) => total + Number(n.dataset.countable), 0);
    return { left: sum([...tubs, ...scoops]), fallen: sum([...fallenTubs, ...fallenScoops]), other: sum([...otherTubs, ...otherScoops]) };
  }

  // The extra ones in Twin Cones are ringed, because they are the question.
  if (isPairs) {
    const extra = remaining();
    [...extra.tubs, ...extra.scoops].forEach((n) => n.classList.add('is-extra'));
  }
  if (openedTub) openedTub.classList.add('will-open');
  falling.forEach((fall) => fall.from.classList.add('will-fall'));
  if (hasPath) tiles[scene.path.from].classList.add('is-start');
  settle({ opened: false, dropped: false });

  function enter() {
    [...tubs, ...scoops, ...otherTubs, ...otherScoops].forEach((n, i) => {
      move(n, [{ transform: 'scale(0.5)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1 }, { transform: 'none' }], {
        duration: 220, delay: 80 + i * 30, fill: 'backwards', easing: 'ease-out',
      });
    });
  }

  return { node, scene, place: placeAll, enter, openTub, drop, settle, countOut, countTap, countPictured, stopMotion };
}
