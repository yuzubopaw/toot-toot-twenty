import { image } from './dom.js';
import { animate, isReducedMotion } from './motion.js';

/** Sparkles over everything. The layer never takes taps. */
export function createFx(layer) {
  function sparkle({ x, y }, size, frames, options) {
    if (isReducedMotion()) return;
    const bit = image('sparkle', 'fx-bit');
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    bit.style.width = `${size}px`;
    layer.appendChild(bit);
    animate(bit, frames, { fill: 'backwards', ...options }).onfinish = () => bit.remove();
  }

  return {
    burst(point, spread, count = 8) {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2;
        const x = Math.cos(angle) * spread;
        const y = Math.sin(angle) * spread * 0.75;
        sparkle(point, 30 + Math.random() * 20, [
          { transform: 'translate(-50%, -50%) scale(0.2)', opacity: 0 },
          { offset: 0.4, transform: `translate(calc(-50% + ${x * 0.8}px), calc(-50% + ${y * 0.8}px)) scale(1.1) rotate(20deg)`, opacity: 1 },
          { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(0.3) rotate(60deg)`, opacity: 0 },
        ], { duration: 900, delay: i * 35, easing: 'ease-out' });
      }
    },
    shower(width, height, count = 12) {
      for (let i = 0; i < count; i += 1) {
        const drift = (Math.random() - 0.5) * 120;
        sparkle({ x: Math.random() * width, y: 0 }, 22 + Math.random() * 22, [
          { transform: 'translateY(-40px) rotate(0deg)', opacity: 1 },
          { offset: 0.8, opacity: 1 },
          { transform: `translate(${drift}px, ${height * 0.8}px) rotate(${drift * 3}deg)`, opacity: 0 },
        ], { duration: 1400 + Math.random() * 700, delay: Math.random() * 400, easing: 'ease-in' });
      }
    },
  };
}
