// SEASONAL: winter snow over the page and a red hat on the logo. To take it
// down, delete this file, drift.ts and public/icons/santa-hat.svg, then
// everything marked "snow, seasonal": two lines in App.tsx, the hat in
// Header.tsx, the hat and the ledge of the footer in layout.css.

import { startDrift } from './drift';

// one flake per this many square pixels, and the upper limit
const AREA = 13000;
const MAX = 130;
// share of flakes near enough to show their six arms
const CRYSTALS = 0.22;
// how far the pointer parts the snow, px
const REACH = 110;
// longest step between frames, s: a stalled tab must not throw the snow
const MAX_STEP = 0.05;
// the next page carries on with the same snow if it opens within this time, ms
const KEEP = 5000;
const STORE = 'snow';

// white snow is invisible on light paper, there it is a cold blue-grey
const COLOR = { light: '#7f9dbd', dark: '#e6eef7' };
const SPRITE = 64;

interface Flake {
  x: number;
  y: number;
  // 0 far, 1 near: size, speed and opacity all follow from it
  depth: number;
  // which drawing: 0 is a soft dot, the rest are crystals
  kind: number;
  phase: number;
  spin: number;
  // speed given by the pointer, px/s
  vx: number;
  vy: number;
}

function sprite(kind: number, color: string): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = el.height = SPRITE;
  const c = el.getContext('2d')!;
  const half = SPRITE / 2;
  c.translate(half, half);
  if (kind === 0) {
    const soft = c.createRadialGradient(0, 0, 0, 0, 0, half);
    soft.addColorStop(0, color);
    soft.addColorStop(0.45, color);
    soft.addColorStop(1, `${color}00`);
    c.fillStyle = soft;
    c.fillRect(-half, -half, SPRITE, SPRITE);
    return el;
  }
  c.strokeStyle = color;
  c.lineWidth = 4;
  c.lineCap = 'round';
  // where the twigs leave the arm, and how long they are
  const twigs = kind === 1 ? [[14, 10]] : [[10, 7], [19, 8]];
  for (let arm = 0; arm < 6; arm++) {
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -28);
    for (const [at, size] of twigs) {
      c.moveTo(-size * 0.8, -at - size * 0.7);
      c.lineTo(0, -at);
      c.lineTo(size * 0.8, -at - size * 0.7);
    }
    c.stroke();
    c.rotate(Math.PI / 3);
  }
  return el;
}

function flake(w: number, h: number): Flake {
  const crystal = Math.random() < CRYSTALS;
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    depth: crystal ? 0.6 + Math.random() * 0.4 : Math.random() ** 1.6 * 0.8,
    kind: crystal ? 1 + Math.floor(Math.random() * 2) : 0,
    phase: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.9,
    vx: 0,
    vy: 0,
  };
}

// the snow of the previous page, if the reader has just left it
function restore(): { w: number; h: number; flakes: Flake[] } | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) ?? 'null');
    return saved && Date.now() - saved.at < KEEP ? saved : null;
  } catch {
    return null;
  }
}

const wrap = (value: number, from: number, to: number) => {
  const size = to - from;
  return ((((value - from) % size) + size) % size) + from;
};

export function startSnow(): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  canvas.setAttribute('aria-hidden', 'true');
  // turns over together with the page, see flip.ts
  canvas.dataset.front = '';
  // over the page, under the header (z-index 5)
  canvas.style.cssText = 'position:fixed;top:0;left:0;z-index:4;pointer-events:none';

  const footer = document.querySelector<HTMLElement>('.footer');
  const drift = footer && startDrift(footer);
  const saved = restore();
  let flakes: Flake[] = saved?.flakes ?? [];
  let w = saved?.w ?? 0;
  let h = saved?.h ?? 0;
  let sprites: HTMLCanvasElement[] = [];
  let raf = 0;
  let last = 0;
  let scroll = window.scrollY;
  const pointer = { x: -1e4, y: -1e4 };

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    const now = Date.now() / 1000;
    for (const f of flakes) {
      const size = f.kind ? 9 + f.depth * 9 : 3 + f.depth * 6;
      const sway = Math.sin(now * 0.7 + f.phase) * (6 + f.depth * 12);
      ctx.save();
      ctx.globalAlpha = 0.35 + f.depth * 0.45;
      ctx.translate(f.x + sway, f.y);
      if (f.kind) ctx.rotate(f.phase + now * f.spin);
      ctx.drawImage(sprites[f.kind], -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  };

  const paint = () => {
    const color = root.dataset.theme === 'dark' ? COLOR.dark : COLOR.light;
    sprites = [0, 1, 2].map((kind) => sprite(kind, color));
    draw();
    drift?.paint();
  };

  const resize = () => {
    const nextW = root.clientWidth;
    const nextH = window.innerHeight;
    for (const f of flakes) {
      f.x *= nextW / w;
      f.y *= nextH / h;
    }
    w = nextW;
    h = nextH;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.min(MAX, Math.round((w * h) / AREA));
    while (flakes.length < count) flakes.push(flake(w, h));
    flakes.length = count;
    draw();
  };

  const frame = (time: number) => {
    const dt = last ? Math.min((time - last) / 1000, MAX_STEP) : 0;
    last = time;
    const now = Date.now() / 1000;
    // two slow waves that never line up: calm spells and light gusts
    const wind = Math.sin(now * 0.13) * 14 + Math.sin(now * 0.37 + 1) * 8;
    // near flakes travel with the page a little, which gives the air depth
    const moved = window.scrollY - scroll;
    scroll += moved;
    const calm = Math.exp(-1.8 * dt);
    drift?.step(dt);

    for (const f of flakes) {
      const dx = f.x - pointer.x;
      const dy = f.y - pointer.y;
      const far = Math.hypot(dx, dy);
      if (far < REACH && far > 0) {
        const push = (1 - far / REACH) * 260 * dt;
        f.vx += (dx / far) * push;
        f.vy += (dy / far) * push;
      }
      f.vx *= calm;
      f.vy *= calm;
      f.x = wrap(f.x + (wind * (0.4 + f.depth) + f.vx) * dt, -30, w + 30);
      const y = f.y + (16 + f.depth * 38 + f.vy) * dt - moved * f.depth * 0.3;
      // the crystals are in the foreground and fly on past the drift
      if (!f.kind && drift?.land(f.x + Math.sin(now * 0.7 + f.phase) * (6 + f.depth * 12), f.y, y)) {
        f.x = Math.random() * w;
        f.y = -20;
      } else {
        f.y = wrap(y, -20, h + 20);
      }
    }
    draw();
    raf = requestAnimationFrame(frame);
  };

  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  };
  const onLeave = () => {
    pointer.x = pointer.y = -1e4;
  };
  const onHide = () => {
    drift?.save();
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ at: Date.now(), w, h, flakes }));
    } catch {
      // storage is off: the next page starts with its own snow
    }
  };

  // repainted before the theme circle takes its picture of the page
  const theme = new MutationObserver(paint);
  theme.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  root.addEventListener('pointerleave', onLeave);
  window.addEventListener('pagehide', onHide);

  paint();
  resize();
  // next to body, not inside: the theme ripple moves everything in body
  root.append(canvas);
  if (!saved) canvas.animate({ opacity: [0, 1] }, { duration: 1500, easing: 'ease-out' });
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    drift?.stop();
    theme.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointer);
    root.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('pagehide', onHide);
    canvas.remove();
  };
}
