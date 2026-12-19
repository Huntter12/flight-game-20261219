// input.js — keyboard, mouse and touch unified into one stick the physics reads.
export class Input {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.mouse = { x: 0.5, y: 0.5, active: false, down: false };
    this.touch = { roll: 0, pitch: 0, throttle: null };
    this.onAction = onAction;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.onAction('key', k, e);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) / r.width;
      this.mouse.y = (e.clientY - r.top) / r.height;
      this.mouse.active = true;
    });
    canvas.addEventListener('mousedown', (e) => { this.mouse.down = true; this.onAction('click', e); });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.onAction('wheel', Math.sign(e.deltaY));
    }, { passive: false });
    canvas.addEventListener('touchstart', (e) => this.touchMove(e), { passive: false });
    canvas.addEventListener('touchmove', (e) => this.touchMove(e), { passive: false });
    canvas.addEventListener('touchend', () => { this.touch.roll = 0; this.touch.pitch = 0; });
  }
  touchMove(e) {
    e.preventDefault();
    const r = e.target.getBoundingClientRect();
    const t = e.touches[0];
    const x = (t.clientX - r.left) / r.width, y = (t.clientY - r.top) / r.height;
    this.touch.roll = Math.max(-1, Math.min(1, (x - 0.5) * 2.4));
    this.touch.pitch = Math.max(-1, Math.min(1, (0.5 - y) * 2.4));
    this.onAction('touch', { x, y });
  }
  // The stick: roll/pitch in -1..1, throttleDelta per second, throttleSet or null.
  stick() {
    const k = this.keys;
    let roll = 0, pitch = 0, throttleDelta = 0;
    if (k.has('arrowleft') || k.has('a')) roll -= 1;
    if (k.has('arrowright') || k.has('d')) roll += 1;
    if (k.has('arrowup') || k.has('w')) pitch += 1;
    if (k.has('arrowdown') || k.has('s')) pitch -= 1;
    if (k.has('shift')) throttleDelta += 1;
    if (k.has('control')) throttleDelta -= 1;
    if (roll === 0 && pitch === 0 && this.mouse.active && this.mouse.down) {
      roll = Math.max(-1, Math.min(1, (this.mouse.x - 0.5) * 2.6));
      pitch = Math.max(-1, Math.min(1, (0.52 - this.mouse.y) * 2.6));
    }
    if (this.touch.roll || this.touch.pitch) { roll = this.touch.roll; pitch = this.touch.pitch; }
    return { roll, pitch, throttleDelta, throttleSet: this.touch.throttle };
  }
  clearTouchThrottle() { this.touch.throttle = null; }
}
