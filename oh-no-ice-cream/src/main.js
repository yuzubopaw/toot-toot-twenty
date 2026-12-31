import './styles/base.css';
import './styles/screens.css';
import './styles/play.css';
import { installWebTestBridge } from '../../shared/testBridge.js';
import { boot } from './app/App.js';

document.addEventListener(
  'touchmove',
  (event) => {
    if (event.touches.length > 1) event.preventDefault();
  },
  { passive: false },
);

let app = null;
// First, so that it also hears what the first screen says.
installWebTestBridge({
  getState: () => app?.state(),
  fastForward: (ms) => app?.fastForward(ms),
  jumpToCheckpoint: (checkpoint) => app?.jump(checkpoint) ?? false,
});
app = boot(document.getElementById('app'));
