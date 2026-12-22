// Keyboard and on-screen touch controls. Touch buttons are drawn by the page
// (real <button> elements), so they work with mouse, pen and fingers alike.
export function createInput(onAction) {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, drift: false };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === ' ' || k === 'enter') onAction(k === ' ' ? 'item-or-start' : 'start');
      if (k === 'p' || k === 'escape') onAction('pause');
      if (k === 'r') onAction('restart');
      if (k === '1' || k === '2' || k === '3') onAction(`difficulty-${k}`);
      if (k === 'm') onAction('mute');
    }
    keys.add(k);
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  for (const btn of document.querySelectorAll('[data-touch]')) {
    const name = btn.dataset.touch;
    const press = (e) => {
      e.preventDefault();
      if (name === 'item') onAction('item-or-start');
      else touch[name] = true;
      btn.classList.add('held');
    };
    const release = () => { if (name !== 'item') touch[name] = false; btn.classList.remove('held'); };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  }
  return {
    read() {
      const left = keys.has('arrowleft') || keys.has('a') || touch.left;
      const right = keys.has('arrowright') || keys.has('d') || touch.right;
      return {
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        throttle: keys.has('arrowup') || keys.has('w') || touch.gas ? 1 : 0,
        brake: keys.has('arrowdown') || keys.has('s') || touch.brake ? 1 : 0,
        drift: keys.has('shift') || touch.drift,
        useItem: false,
      };
    },
  };
}
