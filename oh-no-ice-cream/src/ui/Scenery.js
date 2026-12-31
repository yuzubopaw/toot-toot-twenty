import { el } from './dom.js';

/** The seaside behind every screen, built once. Pictures are set in base.css. */
export function renderScenery() {
  const scenery = el('scenery', { kids: ['sky', 'sea', 'sand', 'planks', 'awning'].map((name) => el(`layer ${name}`)) });
  scenery.setAttribute('aria-hidden', 'true');
  return scenery;
}
