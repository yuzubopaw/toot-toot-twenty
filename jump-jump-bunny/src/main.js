import './styles/base.css';
import './styles/screens.css';
import './styles/play.css';
import { installWebTestBridge } from '../../shared/testBridge.js';
import { boot } from './app/App.js';
import { imageUrl } from './ui/dom.js';

/** Follow the really visible area: Safari's bars and zoom change it. */
function syncSize() {
  const view = window.visualViewport;
  const set = (name, value) => document.documentElement.style.setProperty(name, `${Math.floor(value)}px`);
  set('--app-width', view?.width ?? window.innerWidth);
  set('--app-height', view?.height ?? window.innerHeight);
  set('--app-top', view?.offsetTop ?? 0);
  set('--app-left', view?.offsetLeft ?? 0);
}

syncSize();
let app = null;
// First, so that it also hears what the first screen says.
installWebTestBridge({
  getState: () => app?.state(),
  fastForward: (ms) => app?.fastForward(ms),
  jumpToCheckpoint: (checkpoint) => app?.jump(checkpoint) ?? false,
});
app = boot(document.getElementById('app'));

const onResize = () => {
  syncSize();
  app.resize();
};
window.addEventListener('resize', onResize);
window.visualViewport?.addEventListener('resize', onResize);
window.visualViewport?.addEventListener('scroll', syncSize);

// No pinch zoom in the middle of a game.
document.addEventListener('touchmove', (event) => {
  if (event.touches.length > 1) event.preventDefault();
}, { passive: false });

// Pictures the first round needs, so nothing pops in late.
for (const name of ['pad-lily', 'pad-flower', 'stone-sun', 'carrot', 'basket-ten', 'bunny-cheer', 'bunny-sit', 'friend-cocoa', 'friend-peach', 'friend-lavender', 'sparkle', 'petal', 'dust-puff']) {
  new window.Image().src = imageUrl(name);
}
