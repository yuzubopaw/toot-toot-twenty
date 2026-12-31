/** `compact` is a phone on its side, `stacked` anything upright or narrow, `wide` the rest. */
export function computeLayout(width, height) {
  if (height <= 460 && width > height) return 'compact';
  if (width < 700 || height > width) return 'stacked';
  return 'wide';
}

/** Visible CSS pixels: Safari's own bars and page zoom are taken off. */
export function viewportSize(win = window) {
  const vv = win.visualViewport;
  return {
    width: Math.round(vv?.width ?? win.innerWidth),
    height: Math.round(vv?.height ?? win.innerHeight),
    top: Math.round(vv?.offsetTop ?? 0),
    left: Math.round(vv?.offsetLeft ?? 0),
  };
}
