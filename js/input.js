// Input: tastiera e joystick virtuale per il touch.

export class Input {
  constructor(canvas, joyEl, knobEl) {
    this.keys = new Set();
    this.joy = null; // { id, ox, oy, x, y }
    this.joyEl = joyEl;
    this.knobEl = knobEl;
    this.onAction = null; // callback(nome)
    this.enabled = false;

    addEventListener('keydown', e => {
      if (!this.enabled || e.target.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (e.repeat) return;
      if (k === ' ') { e.preventDefault(); this.fire('link'); }
      else if (k === 'x') this.fire('unlink');
      else if (k === 'b') this.fire('menu');
      else if (k === 'escape') this.fire('closemenu');
      else if (/^[1-5]$/.test(k)) this.fire('build' + k);
      if (k.startsWith('arrow')) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());

    const R = 55;
    canvas.addEventListener('pointerdown', e => {
      if (!this.enabled || e.pointerType === 'mouse' || this.joy) return;
      if (e.clientX > innerWidth * 0.6) return;
      this.joy = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
      canvas.setPointerCapture(e.pointerId);
      joyEl.style.left = e.clientX + 'px';
      joyEl.style.top = e.clientY + 'px';
      joyEl.hidden = false;
      knobEl.style.transform = 'translate(-50%, -50%)';
    });
    canvas.addEventListener('pointermove', e => {
      const j = this.joy;
      if (!j || e.pointerId !== j.id) return;
      let dx = e.clientX - j.ox, dy = e.clientY - j.oy;
      const len = Math.hypot(dx, dy);
      if (len > R) { dx *= R / len; dy *= R / len; }
      j.x = dx / R; j.y = dy / R;
      knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    });
    const end = e => {
      if (this.joy && e.pointerId === this.joy.id) { this.joy = null; joyEl.hidden = true; }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  fire(name) { if (this.onAction) this.onAction(name); }

  vector() {
    if (this.joy) {
      const { x, y } = this.joy;
      return Math.hypot(x, y) < 0.15 ? { x: 0, y: 0 } : { x, y };
    }
    const k = this.keys;
    let x = 0, y = 0;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1;
    if (k.has('s') || k.has('arrowdown')) y += 1;
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }
}
