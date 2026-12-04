// Finger painting inside a shape: paint can't go outside the lines.
// onProgress(fraction filled) is called while she paints.

export class PaintArea {
  constructor(canvas, { onProgress } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onProgress = onProgress;
    this.color = '#ff5d8f';
    this.outline = null;   // [[x, y]...] in CSS pixels
    this.last = null;
    this.enabled = false;
    // Low-resolution copy used to measure how much is coloured.
    this.mask = document.createElement('canvas');
    this.paint = document.createElement('canvas');
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', e => { if (!this.enabled) return; e.preventDefault(); canvas.setPointerCapture?.(e.pointerId); this.pid = e.pointerId; this.last = this.pos(e); this.dab(this.last, this.last); });
    canvas.addEventListener('pointermove', e => {
      if (!this.last || e.pointerId !== this.pid) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ce of evs.length ? evs : [e]) { const p = this.pos(ce); this.dab(this.last, p); this.last = p; }
    });
    const end = () => { if (this.last) { this.last = null; this.measure(); } };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  pos(e) { const r = this.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  path() {
    const p = new Path2D();
    this.outline.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    return p;
  }

  // Start colouring this outline.
  start(outline) {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.w = r.width; this.h = r.height;
    this.canvas.width = Math.round(r.width * dpr); this.canvas.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.outline = outline;
    this.scale = 120 / Math.max(r.width, r.height);
    for (const c of [this.mask, this.paint]) { c.width = Math.ceil(r.width * this.scale); c.height = Math.ceil(r.height * this.scale); }
    const m = this.mask.getContext('2d');
    m.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    m.fillStyle = '#000'; m.fill(this.path());
    this.paint.getContext('2d').clearRect(0, 0, this.paint.width, this.paint.height);
    this.maskCount = this.count(this.mask);
    this.enabled = true;
    this.drawBase();
  }

  drawBase() {
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    c.fillStyle = '#fff'; c.fill(this.path());
    this.drawOutline();
  }

  drawOutline() {
    const c = this.ctx;
    c.lineWidth = 7; c.strokeStyle = '#3b2a5c'; c.lineJoin = 'round';
    c.stroke(this.path());
  }

  dab(a, b) {
    const width = Math.max(28, Math.min(this.w, this.h) * 0.09);
    for (const [ctx, s] of [[this.ctx, 1], [this.paint.getContext('2d'), this.scale]]) {
      ctx.save();
      if (s !== 1) ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clip(this.path());
      ctx.lineCap = 'round'; ctx.lineWidth = width; ctx.strokeStyle = this.color;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] + 0.01, b[1]); ctx.stroke();
      ctx.restore();
    }
    this.drawOutline();
  }

  count(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++;
    return n;
  }

  measure() {
    const f = this.maskCount ? this.count(this.paint) / this.maskCount : 0;
    this.filled = f;
    this.onProgress?.(f);
    return f;
  }

  // A small picture of her coloured shape (for the "my pictures" strip).
  thumbnail(size = 140) {
    const t = document.createElement('canvas');
    const xs = this.outline.map(p => p[0]), ys = this.outline.map(p => p[1]);
    const x0 = Math.min(...xs) - 6, y0 = Math.min(...ys) - 6, w = Math.max(...xs) - x0 + 6, h = Math.max(...ys) - y0 + 6;
    const s = size / Math.max(w, h);
    t.width = Math.round(w * s); t.height = Math.round(h * s);
    const dpr = this.canvas.width / this.w;
    t.getContext('2d').drawImage(this.canvas, x0 * dpr, y0 * dpr, w * dpr, h * dpr, 0, 0, t.width, t.height);
    return t.toDataURL('image/png');
  }
}
