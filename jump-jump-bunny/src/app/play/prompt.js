import { imageUrl } from '../../ui/dom.js';
import { ICONS } from '../../ui/icons.js';

const pic = (name, className = '') => `<img class="${className}" src="${imageUrl(name)}" alt="">`;
const ASK = '<b class="ask">?</b>';
const chip = (text) => `<b class="chip">${text}</b>`;

/** The question as a picture; tapping it says the question again. */
export function promptPicture(problem) {
  switch (problem.activity) {
    case 'howMany':
      return pic('bunny-sit') + pic('friend-peach', 'is-lapped') + ASK;
    case 'tenFrames':
      return pic('carrot') + ASK;
    case 'next': {
      const jump = `<span class="jump">${ICONS.arrow}${problem.step > 1 ? `<i>+${problem.step}</i>` : ''}</span>`;
      const { stones, hidden } = problem;
      return hidden === 0
        ? `<b class="chip is-ask">?</b>${jump}${chip(stones[1])}`
        : `${chip(stones[hidden - 1])}${jump}<b class="chip is-ask">?</b>`;
    }
    case 'order':
      return `${ICONS.stairs}${pic('bunny-sit')}`;
    default:
      return '<span class="mini-blanket blanket-left"></span><b class="between">?</b><span class="mini-blanket blanket-right"></span>';
  }
}
