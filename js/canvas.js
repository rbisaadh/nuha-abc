// A writing pad that works with a finger or an Apple Pencil.
// Once a Pencil is used, touches are ignored (so a resting palm doesn't draw).
// When she stops writing for a moment, onDone(strokes) is called.

import { makeDots, coveredDots, traceScore } from './guide.js';

const COLORS = ['#ff5d8f', '#7b5cff', '#00b3a6', '#ff9f1c', '#2d9cdb'];

export class DrawPad {
  constructor(canvas, { onDone, onStart, idleMs = 1300, color } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onDone = onDone; this.onStart = onStart;
    this.idleMs = idleMs;
    this.color = color || COLORS[Math.floor(Math.random() * COLORS.length)];
    this.strokes = [];
    this.current = null;
    this.penSeen = false;
    this.timer = null;
    this.enabled = true;
    this.guide = null;      // { text } faint letter (unused by default)
    this.dotStrokes = null; // strokes of a letter/shape to show as guiding dots
    this.dots = [];

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.up(e));
    canvas.addEventListener('pointercancel', e => this.up(e));
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = r.width; this.h = r.height;
    if (this.dotStrokes) this.dots = makeDots(this.dotStrokes, r.width, r.height, this.dotOpts);
    this.redraw();
  }

  // Show guiding dots for these strokes (null to remove them).
  // opts.oneStart: only one orange "start here" dot (for letters made of many pieces).
  // opts.road: also draw a soft, wide band under the dots, like a road to follow.
  setDots(strokes, opts = {}) {
    this.dotStrokes = strokes; this.dotOpts = opts;
    this.dots = strokes ? makeDots(strokes, this.w || 300, this.h || 300, opts) : [];
    this.redraw();
  }

  dotRadius() { return Math.max(18, Math.min(this.w || 300, this.h || 300) * 0.06); }

  // How well the current drawing traces the dots.
  traceScore() { return traceScore(this.strokes, this.dots, this.dotRadius(), !!this.dotOpts?.strict); }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  accept(e) {
    if (!this.enabled) return false;
    if (e.pointerType === 'pen') this.penSeen = true;
    if (this.penSeen && e.pointerType === 'touch') return false;
    return true;
  }

  down(e) {
    if (!this.accept(e) || this.current) return;
    e.preventDefault();
    clearTimeout(this.timer);
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pointerId = e.pointerId;
    this.current = [this.pos(e)];
    this.strokes.push(this.current);
    if (this.strokes.length === 1) this.onStart?.();
    this.redraw();
  }

  move(e) {
    if (!this.current || e.pointerId !== this.pointerId) return;
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ce of events.length ? events : [e]) this.current.push(this.pos(ce));
    this.redraw();
  }

  up(e) {
    if (!this.current || e.pointerId !== this.pointerId) return;
    this.current = null;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.finish(), this.idleMs);
  }

  finish() {
    if (!this.strokes.length || this.current) return;
    const strokes = this.strokes.map(s => s.slice());
    this.onDone?.(strokes);
  }

  clear() {
    clearTimeout(this.timer);
    this.strokes = []; this.current = null;
    this.redraw();
  }

  setGuide(text) { this.guide = text ? { text } : null; this.redraw(); }

  redraw() {
    const c = this.ctx;
    const w = this.canvas.width / (window.devicePixelRatio || 1);
    const h = this.canvas.height / (window.devicePixelRatio || 1);
    c.clearRect(0, 0, w, h);
    if (this.guide) {
      c.save();
      c.fillStyle = 'rgba(123, 92, 255, 0.13)';
      c.font = `700 ${Math.round(h * 0.75)}px "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(this.guide.text, w / 2, h / 2 + h * 0.03);
      c.restore();
    }
    if (this.dots.length && this.dotOpts?.road) {
      c.save();
      c.strokeStyle = 'rgba(123, 92, 255, 0.12)'; c.lineWidth = this.dotRadius() * 1.7;
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      let prevStart = true;
      this.dots.forEach((d, i) => {
        const gapBig = i && Math.hypot(d.x - this.dots[i - 1].x, d.y - this.dots[i - 1].y) > this.dotRadius() * 1.6;
        if (d.piece || gapBig || prevStart && i === 0) c.moveTo(d.x, d.y); else c.lineTo(d.x, d.y);
        prevStart = false;
      });
      c.stroke(); c.restore();
    }
    if (this.dots.length) {
      const cov = coveredDots(this.strokes, this.dots, this.dotRadius());
      const r = Math.max(5, Math.min(w, h) * 0.014);
      this.dots.forEach((d, i) => {
        c.beginPath();
        c.arc(d.x, d.y, d.start ? r * 2 : r, 0, Math.PI * 2);
        c.fillStyle = cov[i] ? '#3ccf8e' : d.start ? '#ff9f1c' : '#b9a8f5';
        c.fill();
      });
    }
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = Math.max(8, Math.min(w, h) * 0.035);
    c.strokeStyle = this.color;
    for (const s of this.strokes) {
      c.beginPath();
      c.moveTo(s[0][0], s[0][1]);
      if (s.length === 1) c.lineTo(s[0][0] + 0.1, s[0][1] + 0.1);
      for (let i = 1; i < s.length; i++) c.lineTo(s[i][0], s[i][1]);
      c.stroke();
    }
  }
}
