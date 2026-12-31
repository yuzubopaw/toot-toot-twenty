import './styles/base.css';
import './styles/screens.css';
import './styles/play.css';
import { boot } from './app/App.js';

document.addEventListener(
  'touchmove',
  (event) => {
    if (event.touches.length > 1) event.preventDefault();
  },
  { passive: false },
);

boot(document.getElementById('app'));
