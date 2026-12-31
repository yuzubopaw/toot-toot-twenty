import { image } from './dom.js';
import { animate, isReducedMotion } from './motion.js';

/** Dust, petals and sparkles. The layer never takes taps. */
export function createFx(layer) {
  function spawn(name, { x, y }, size, frames, options) {
    if (isReducedMotion()) return;
    const bit = image(name, 'fx-bit');
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    bit.style.width = `${size}px`;
    layer.appendChild(bit);
    // `backwards` keeps it unseen until its turn.
    animate(bit, frames, { fill: 'backwards', ...options }).onfinish = () => bit.remove();
  }

  const near = (spread) => (Math.random() - 0.5) * 2 * spread;

  function dust(point, tall, delay = 0) {
    for (const side of [-1, 1]) {
      spawn('dust-puff', point, tall * 0.5, [
        { transform: 'translate(-50%, -80%) scale(0.4)', opacity: 0 },
        { offset: 0.1, opacity: 0.95 },
        { transform: `translate(${-50 + side * 55}%, -95%) scale(1.15)`, opacity: 0 },
      ], { duration: 420, delay, easing: 'ease-out' });
    }
  }

  function petals(point, spread, count, delay = 0) {
    for (let i = 0; i < count; i += 1) {
      const dx = near(spread);
      const up = spread * (0.35 + Math.random() * 0.5);
      const turn = near(200);
      spawn('petal', point, 18 + Math.random() * 14, [
        { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 0 },
        { offset: 0.3, transform: `translate(${dx * 0.7}px, ${-up}px) rotate(${turn * 0.4}deg)`, opacity: 1, easing: 'ease-in' },
        { transform: `translate(${dx}px, ${spread * 0.35}px) rotate(${turn}deg)`, opacity: 0 },
      ], { duration: 900 + Math.random() * 400, delay, easing: 'ease-out' });
    }
  }

  return {
    dust,
    petals,
    land(point, tall, delay) {
      dust(point, tall, delay);
      petals(point, tall * 0.6, 4, delay);
    },
    sparkles(point, spread, count = 7) {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2;
        const x = Math.cos(angle) * spread;
        const y = Math.sin(angle) * spread * 0.75;
        spawn('sparkle', point, 34 + Math.random() * 22, [
          { transform: 'translate(-50%, -50%) scale(0.2)', opacity: 0 },
          { offset: 0.4, transform: `translate(calc(-50% + ${x * 0.8}px), calc(-50% + ${y * 0.8}px)) scale(1.1) rotate(20deg)`, opacity: 1 },
          { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(0.3) rotate(60deg)`, opacity: 0 },
        ], { duration: 850, delay: i * 35, easing: 'ease-out' });
      }
    },
    /** Petals falling over the whole screen after a right answer. */
    shower(width, height) {
      for (let i = 0; i < 14; i += 1) {
        const x = Math.random() * width;
        spawn('petal', { x, y: 0 }, 22 + Math.random() * 16, [
          { transform: 'translateY(-40px) rotate(0deg)', opacity: 1 },
          { offset: 0.8, opacity: 1 },
          { transform: `translate(${near(90)}px, ${height * 0.8}px) rotate(${near(400)}deg)`, opacity: 0 },
        ], { duration: 1300 + Math.random() * 700, delay: Math.random() * 350, easing: 'ease-in' });
      }
    },
  };
}
