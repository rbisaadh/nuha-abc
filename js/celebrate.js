// Confetti and stars over the whole screen.

let canvas, ctx, parts = [], raf = null;

function ensure() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.id = 'confetti';
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  addEventListener('resize', fit); fit();
}

const COLORS = ['#ff5d8f', '#ffd23f', '#7b5cff', '#00c2a8', '#ff9f1c', '#3ec1ff'];

export function confetti(count = 120) {
  ensure();
  const w = innerWidth;
  for (let i = 0; i < count; i++) {
    parts.push({
      x: w / 2 + (Math.random() - 0.5) * w * 0.3, y: innerHeight * 0.45,
      vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 6,
      r: 5 + Math.random() * 7, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      color: COLORS[i % COLORS.length], star: Math.random() < 0.3, life: 1,
    });
  }
  if (!raf) raf = requestAnimationFrame(tick);
}

function star(c, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
}

function tick() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.life > 0 && p.y < innerHeight + 40);
  for (const p of parts) {
    p.vy += 0.45; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.006;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    if (p.star) star(ctx, p.r * 1.3); else ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
    ctx.restore();
  }
  raf = parts.length ? requestAnimationFrame(tick) : null;
  if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
}
