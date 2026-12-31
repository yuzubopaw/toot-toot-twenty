import { art, h, setVars } from './dom.js';

/** The big train on its way to the station. It moves one stop for each solved sum. */
export function createJourney({ stops, progress = 0 }) {
  const riders = h('span', 'wagon-riders');
  const wagon = h('span', 'wagon', art('flatbed-carrier'), riders);
  const engine = h('span', 'engine', art('fx-steam', 'steam'), art('engine-right'));
  const train = h('div', 'journey-train', wagon, engine);
  const lamps = Array.from({ length: stops }, (_, i) => {
    const lamp = h('span', 'lamp');
    setVars(lamp, { '--at': (i + 1) / stops });
    return lamp;
  });
  const el = h('div', 'journey', h('div', 'rails'), ...lamps, h('div', 'journey-station', art('station')), train);
  el.setAttribute('role', 'img');

  function setProgress(n) {
    el.dataset.progress = String(n);
    el.setAttribute('aria-label', `Train: ${n} of ${stops} stops`);
    setVars(el, { '--progress': n / stops });
    lamps.forEach((lamp, i) => lamp.classList.toggle('is-lit', i < n));
    el.classList.toggle('is-home', n >= stops);
  }

  setProgress(progress);
  return {
    el,
    setProgress,
    /** Restart the puffing for one trip between stops. */
    chug() {
      engine.classList.remove('is-chugging');
      void engine.offsetWidth;
      engine.classList.add('is-chugging');
    },
    addRider(animal) {
      riders.append(art(`animal-${animal}`));
    },
  };
}
