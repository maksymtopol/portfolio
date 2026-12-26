// SEASONAL, a part of snow.ts and goes away with it: snow that settles on the
// top edge of the footer. Under a finger it
// comes loose and falls down over the footer; a mouse rolls it into balls,
// which can be tossed from below, fall apart when they grow too big and drop
// off the end of the ledge.

// width of one column of snow, px
const COL = 3;
// air over the ledge where balls and powder fly, px
const AIR = 340;
// depth of the full drift, px
const DEEP = 24;
// how fast the drift grows by itself, px/s: in sight it is left to the flakes,
// a whole drift that rises looks like a mistake
const GROW = { seen: 0.015, unseen: 0.13 };
const START = 0.7;
// how fast landed snow sinks into the drift and a ball swells, per second
const SOFT = 5;
// steepest slope snow can hold, px per px
const REPOSE = 0.42;
// how fast sharp edges of the snow round off, square px/s
const ROUND = 30;
// half of the width a pointer clears, px
const BLADE = { mouse: 9, touch: 17 };
// A phone held aslant lets the snow slide: the sine of the angle at which it
// starts and stops, the speed on a vertical ledge, px/s, how fast it gets there
const SLIDE = { start: 0.26, stop: 0.16, speed: 300, ease: 2.2 };
// snow a flake brings, square px: phones have few flakes and lose snow faster
const FLAKE = { fine: 12, coarse: 30 };
// share of the snow on its way that sticks to a ball, the rest stays behind it
const STICK = 0.3;
// snow that starts a ball, and what a young ball takes whole, square px
const ENOUGH = 45;
const YOUNG = 260;
// a new ball needs this much room from the others, px, and time after the last, ms
const APART = { room: 100, time: 700 };
// a ball that reaches max falls apart
const BALL = { min: 2.5, max: 32, count: 8, speed: 340, toss: 640, friction: 1.7 };
// highest a ball gets over the ledge, px: well inside AIR, or it would be cut off
const CEILING = 170;
// a ball falls a little slower than powder would
const GRAVITY = { ball: 1170, powder: 585 };
const POWDER = 220;
const KEEP = 5000;
const STORE = 'ledge';


// white snow, shaped by cold shadows; on light paper it needs an outline too.
// base is the foot of the drift, dim and cast are shadows on a ball and under it
const COLOR = {
  light: { snow: '#ffffff', base: '#dfe8f1', edge: '#adbfd2', powder: '#9db5cd', dim: '88, 118, 154', cast: 0.34 },
  dark: { snow: '#ffffff', base: '#cbd8e6', edge: '#ffffff', powder: '#ffffff', dim: '62, 88, 122', cast: 0.42 },
};
interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  // snow it is made of, square px: a ball is drawn exactly as big as that
  mass: number;
  angle: number;
  spin: number;
  // where it was a frame ago
  was: number;
  onSnow: boolean;
  // how much longer the pointer may move it in this frame, s
  slack: number;
  // where the last frame has left it
  last: number;
  // past the end of the ledge: -1 left, 1 right
  falling: number;
  // every ball has a shape of its own
  seed: number;
}

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  // snow it brings back to the ledge, square px
  mass: number;
  // knocked off by a finger: falls past the ledge, in front of the footer
  loose: boolean;
}

export interface Drift {
  step(dt: number): void;
  // a flake has moved down across the window; true if it lies on the snow now
  land(x: number, from: number, to: number): boolean;
  paint(): void;
  save(): void;
  stop(): void;
}

// a number from 0 to 1 that is always the same for the same place of a ball
const fixed = (seed: number, i: number) => {
  const n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

const clamp = (value: number, from: number, to: number) => Math.min(to, Math.max(from, value));

// kept from page to page, but a reload starts over with fresh snow and no balls
function restore(): { snow: number[]; balls: Ball[]; width: number } | null {
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (visit?.type === 'reload') return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) ?? 'null');
    return saved && Date.now() - saved.at < KEEP ? saved : null;
  } catch {
    return null;
  }
}

export function startDrift(footer: HTMLElement): Drift | null {
  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  canvas.setAttribute('aria-hidden', 'true');
  // the transform keeps the theme ripple away: it only moves blocks without one
  canvas.style.cssText = `position:absolute;top:${-AIR}px;left:0;z-index:1;pointer-events:none;transform:translateZ(0)`;
  // what a finger takes hold of, see layout.css
  const grip = document.createElement('div');
  grip.className = 'footer__grip';
  grip.setAttribute('aria-hidden', 'true');

  const flake = window.matchMedia('(pointer: coarse)').matches ? FLAKE.coarse : FLAKE.fine;
  const saved = restore();
  let snow = Float32Array.from(saved?.snow ?? []);
  // snow that has landed but not sunk in yet
  let fresh = new Float32Array(snow.length);
  // the full drift, column by column
  let shape = new Float32Array(snow.length);
  let balls: Ball[] = saved?.balls ?? [];
  let grains: Grain[] = [];
  let w = 0;
  let h = 0;
  // the ledge ends short of the window, so there is room to fall
  let left = 0;
  let right = 0;
  let top = 0;
  // all the snow there is has reached the natural amount: no more is added, or
  // raked places would fill up again next to the heaps
  let full = false;
  let born = -APART.time;
  // snow under the mouse that is not a ball yet: no heap, it would jump up
  let stock = 0;
  // how much the ledge leans: -1 left end down, 1 right end down
  let lean = 0;
  let slide = 0;
  // snow that has slid off but is not yet enough for a lump
  let crumbs = 0;
  let color = COLOR.light;
  // y is measured from the window here, the page may scroll under a still hand
  const hand = { x: 0, y: 0, time: 0, on: false, mouse: false };

  // the natural shape: soft waves, thin at both ends
  const natural = (i: number) => {
    const x = i * COL;
    const wave = 0.74 + 0.16 * Math.sin(x * 0.011 + 1) + 0.1 * Math.sin(x * 0.037);
    const end = Math.min(x, (snow.length - 1) * COL - x);
    const rise = Math.min(1, end / 80);
    return DEEP * wave * (0.12 + 0.88 * rise * rise * (3 - 2 * rise));
  };
  const column = (x: number) => Math.floor((x - left) / COL);
  const depth = (x: number) => snow[column(x)] ?? 0;

  const puff = (x: number, y: number, vx: number, vy: number, count: number) => {
    for (let i = 0; i < count && grains.length < POWDER; i++) {
      grains.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: vx * (0.4 + Math.random() * 0.8) + (Math.random() - 0.5) * 50,
        vy: vy * (0.4 + Math.random() * 0.8) + (Math.random() - 0.5) * 40,
        r: 0.9 + Math.random() * 2,
        mass: 0,
        loose: false,
      });
    }
  };

  // snow pushed over the end of the ledge
  const spill = (area: number, dir: number) => {
    const count = Math.floor(area / 18 + Math.random());
    puff(dir > 0 ? right + 5 : left - 5, -4, dir * 26, 0, Math.min(count, 14));
  };

  // snow that comes from above: a low soft mound that shows gradually
  const drop = (area: number, x: number, wide: number) => {
    const middle = clamp(column(x), 0, snow.length - 1);
    // near an end the columns that exist share the whole of it
    const from = Math.max(0, middle - wide);
    const to = Math.min(snow.length - 1, middle + wide);
    let parts = 0;
    for (let i = from; i <= to; i++) parts += wide + 1 - Math.abs(i - middle);
    for (let i = from; i <= to; i++) fresh[i] += (area * (wide + 1 - Math.abs(i - middle))) / (parts * COL);
  };

  // takes everything above the floor between two points, returns how much
  const cut = (from: number, to: number, floor: number) => {
    const a = Math.max(0, column(Math.min(from, to)));
    const b = Math.min(snow.length - 1, column(Math.max(from, to)));
    let area = 0;
    for (let i = a; i <= b; i++) {
      const extra = Math.max(0, snow[i] - floor);
      snow[i] -= extra;
      area += extra * COL;
    }
    return area;
  };

  // 0 for a crumb, 1 for the biggest ball: it is harder to move and lands harder
  const heft = (ball: Ball) => Math.min(1, ball.r / BALL.max);

  // no throw is stronger than what brings the ball up to the ceiling
  const hold = (ball: Ball) => {
    ball.y = Math.max(ball.y, -CEILING);
    ball.vy = Math.max(ball.vy, -Math.sqrt(2 * GRAVITY.ball * (ball.y + CEILING)));
  };

  // a heavy landing presses the snow out to both sides
  const thud = (ball: Ball) => {
    const { x, r: size } = ball;
    const force = Math.min(1, ball.vy / 500) * heft(ball);
    const area = cut(x - size * 0.7, x + size * 0.7, depth(x) * (1 - 0.8 * force));
    for (const dir of [-1, 1]) {
      drop(area / 2, x + dir * size * 1.3, 4);
      puff(x + dir * size * 0.6, -depth(x) - 3, dir * 90 * force, -110 * force, Math.round(2 + 9 * force));
    }
  };

  const gather = (ball: Ball, area: number, behind: number, wide: number) => {
    const share = ball.mass < YOUNG ? 1 : STICK;
    ball.mass += area * share;
    if (share < 1) drop(area * (1 - share), behind, wide);
  };

  // the ball becomes lumps, and they carry all of its snow back down
  const shatter = (ball: Ball) => {
    const count = Math.round(10 + ball.r * 1.8);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const far = Math.sqrt(Math.random()) * ball.r * 0.9;
      grains.push({
        x: ball.x + Math.cos(angle) * far,
        y: Math.min(ball.y + Math.sin(angle) * far, -depth(ball.x) - 2),
        vx: ball.vx * 0.35 + Math.cos(angle) * (40 + Math.random() * 330),
        vy: ball.vy * 0.3 - 60 - Math.random() * 230,
        r: 1.5 + Math.random() * ball.r * 0.2,
        mass: ball.mass / count,
        loose: false,
      });
    }
  };

  // a finger has touched the snow: that piece breaks off and falls at once
  const knock = (from: number, to: number) => {
    const dir = Math.sign(to - from);
    const a = Math.max(0, column(Math.min(from, to) - BLADE.touch));
    const b = Math.min(snow.length - 1, column(Math.max(from, to) + BLADE.touch));
    let area = 0;
    for (let i = a; i <= b; i++) {
      const deep = snow[i] + fresh[i];
      snow[i] = fresh[i] = 0;
      area += deep * COL;
      // lumps start where the snow was, so it seems to crumble, not to vanish
      while (area > 0 && deep > 1) {
        const r = 1.4 + Math.random() * 2.6;
        area -= Math.PI * r * r;
        if (grains.length > POWDER * 2) continue;
        grains.push({
          x: left + (i + Math.random()) * COL,
          y: -Math.random() * deep,
          vx: dir * Math.random() * 45 + (Math.random() - 0.5) * 36,
          vy: Math.random() * 70 - 45,
          r,
          mass: 0,
          loose: true,
        });
      }
    }
  };

  // the pointer at one point against every ball; vx and vy are its own speed
  const touch = (x: number, y: number, vx: number, vy: number) => {
    for (const ball of balls) {
      if (ball.falling) continue;
      const dx = ball.x - x;
      const dy = ball.y - y;
      const reach = BLADE.mouse + ball.r;
      const far = Math.hypot(dx, dy);
      if (far >= reach) continue;
      let nx = far > 0.01 ? dx / far : 0;
      let ny = far > 0.01 ? dy / far : -1;
      let gap = reach - far;
      // pushed from the side a ball rolls, only a push from below lifts it
      const lift = ny < -0.75 || (ny < -0.2 && vy < -60 && -vy > Math.abs(vx) * 0.6);
      if (ball.onSnow && !lift) {
        nx = Math.sign(dx) || Math.sign(vx) || 1;
        ny = 0;
        gap = Math.sqrt(reach ** 2 - dy ** 2) - Math.abs(dx);
      }
      // a quick hand runs past the ball and does not drag it back
      if (Math.hypot(vx, vy) > 60 && vx * nx + vy * ny < 0) continue;
      // nor does it carry the ball along faster than the ball can go
      const pace = ny ? BALL.toss : BALL.speed;
      gap = Math.min(gap, ball.slack * pace);
      ball.slack -= gap / pace;
      ball.x += nx * gap;
      ball.y = Math.min(ball.y + ny * gap, -ball.r);
      const give = 1 - 0.55 * heft(ball);
      const closing = (ball.vx - vx * give) * nx + (ball.vy - vy * give) * ny;
      if (closing < 0) {
        ball.vx = clamp(ball.vx - closing * 1.1 * nx, -BALL.speed, BALL.speed);
        ball.vy = clamp(ball.vy - closing * 1.1 * ny, -BALL.toss, BALL.toss);
      }
      hold(ball);
      if (ny < 0) ball.onSnow = false;
    }
  };

  const push = (x: number, clientY: number, time: number) => {
    const from = hand.x;
    const fromY = hand.y - top;
    const y = clientY - top;
    const span = Math.max(8, time - hand.time) / 1000;
    const idle = !hand.on || time - hand.time > 200;
    Object.assign(hand, { x, y: clientY, time, on: true, mouse: true });
    if (idle) return;
    const speed = clamp((x - from) / span, -BALL.speed, BALL.speed);
    const rise = clamp((y - fromY) / span, -BALL.toss, BALL.toss);

    // small steps, or a quick hand would jump over the balls
    const steps = Math.min(80, Math.ceil(Math.hypot(x - from, y - fromY) / 4));
    for (let i = 1; i <= steps; i++) {
      touch(from + ((x - from) * i) / steps, fromY + ((y - fromY) * i) / steps, speed, rise);
    }

    // the mouse has to be in the snow
    if (x === from || y > BLADE.mouse + 6) return;
    const dir = Math.sign(x - from);
    const reach = BLADE.mouse;
    const front = x + dir * reach;
    const near = balls.find((ball) => {
      const gap = (ball.x - x) * dir;
      return ball.onSnow && !ball.falling && gap > 0 && gap < reach + ball.r + 30;
    });
    const area = cut(from, front, Math.max(1, -(y + reach)));
    if (area <= 0) return;
    if (Math.abs(speed) > 220) puff(front, -depth(front) - 6, speed * 0.25, -90, 2);
    if (near) {
      // a quick hand clears a long way at once, the rest is spread along it
      gather(near, area, (from + x) / 2 - dir * 24, 5 + Math.round(Math.abs(x - from) / COL / 2));
      return;
    }
    // one ball at a time: around it, and just after it, the snow is only stirred
    const crowded =
      time - born < APART.time ||
      front < left ||
      front > right ||
      balls.some((ball) => !ball.falling && Math.abs(ball.x - front) < APART.room);
    const middle = (from + front) / 2;
    const wide = Math.max(8, Math.round(Math.abs(front - from) / COL / 2));
    if (crowded) {
      drop(area, middle, wide);
      return;
    }
    stock += area;
    if (stock > ENOUGH) {
      const mass = Math.min(stock, YOUNG);
      drop(stock - mass, middle, wide);
      stock = 0;
      born = time;
      // there is always room for a new one: the smallest falls apart instead
      if (balls.length >= BALL.count) {
        const small = balls.reduce((a, b) => (a.mass < b.mass ? a : b));
        shatter(small);
        balls = balls.filter((ball) => ball !== small);
      }
      // starts as a crumb and swells, see moveBalls
      const at = front + dir * BALL.min;
      balls.push({
        x: at,
        y: -BALL.min,
        vx: speed * 0.8,
        vy: 0,
        r: BALL.min,
        mass,
        angle: 0,
        spin: 0,
        was: at,
        onSnow: true,
        slack: 0,
        last: at,
        falling: 0,
        seed: Math.random() * 100,
      });
    }
  };

  const settle = (dt: number) => {
    const rate = top < window.innerHeight ? GROW.seen : GROW.unseen;
    let room = 0;
    for (let i = 0; i < snow.length; i++) room += (shape[i] - snow[i] - fresh[i]) * COL;
    for (const ball of balls) room -= ball.mass;
    for (const g of grains) room -= g.mass;
    full = room <= 0;
    for (let i = 0; i < snow.length; i++) {
      const limit = shape[i];
      if (!full && snow[i] < limit) snow[i] = Math.min(limit, snow[i] + rate * dt);
      const sunk = fresh[i] * Math.min(1, SOFT * dt);
      fresh[i] -= sunk;
      snow[i] += sunk;
    }
    // steep sides slide down
    const steep = REPOSE * COL;
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < snow.length; i++) {
        const over = snow[i] - snow[i - 1];
        if (Math.abs(over) <= steep) continue;
        const slide = (over - Math.sign(over) * steep) * 0.35;
        snow[i] -= slide;
        snow[i - 1] += slide;
      }
    }
    const round = Math.min(0.2, (ROUND / COL ** 2) * dt);
    for (let i = 1; i < snow.length; i++) {
      // towards the shape of the drift and not to a flat layer, which would
      // creep to the ends and trickle off them
      const flow = (snow[i] / shape[i] - snow[i - 1] / shape[i - 1]) * Math.min(shape[i], shape[i - 1]) * round;
      snow[i] -= flow;
      snow[i - 1] += flow;
    }
    for (const [i, dir] of [[0, -1], [snow.length - 1, 1]]) {
      // sliding snow leaves the ledge in its own way, see slip
      if (slide || snow[i] <= 10) continue;
      spill((snow[i] - 10) * COL * 4, dir);
      snow[i] = 10;
    }
  };

  // the snow moves along the ledge as a sheet and crumbles over its lower end
  const slip = (dt: number) => {
    const steep = Math.abs(lean) > (slide ? SLIDE.stop : SLIDE.start);
    slide += ((steep ? lean * SLIDE.speed : 0) - slide) * Math.min(1, SLIDE.ease * dt);
    if (!steep && Math.abs(slide) < 3) slide = 0;
    if (!slide) return;
    const dir = Math.sign(slide);
    const end = dir > 0 ? snow.length - 1 : 0;
    const steps = Math.ceil((Math.abs(slide) * dt) / COL);
    const part = (Math.abs(slide) * dt) / COL / steps;
    const deep = snow[end];
    let area = 0;
    for (let step = 0; step < steps; step++) {
      area += snow[end] * part * COL;
      for (let k = 0; k < snow.length; k++) {
        const i = end - dir * k;
        const above = snow[i - dir] ?? 0;
        snow[i] += (above - snow[i]) * part;
      }
    }
    crumbs += area;
    while (crumbs > 0) {
      const r = 1.4 + Math.random() * 2.6;
      crumbs -= Math.PI * r * r;
      if (grains.length > POWDER * 2) continue;
      grains.push({
        x: (dir > 0 ? right : left) + dir * Math.random() * 3,
        y: -Math.random() * deep,
        vx: slide * (0.25 + Math.random() * 0.3),
        vy: Math.random() * 40 - 20,
        r,
        mass: 0,
        loose: true,
      });
    }
  };

  const moveBalls = (dt: number) => {
    const bottom = h - AIR;
    for (const ball of balls) {
      ball.slack = dt;
      ball.r += (Math.sqrt((ball.mass) / Math.PI) - ball.r) * Math.min(1, SOFT * dt);
      hold(ball);
      ball.vy += GRAVITY.ball * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.x < ball.r || ball.x > w - ball.r) {
        ball.x = clamp(ball.x, ball.r, w - ball.r);
        ball.vx *= -0.3;
      }
      if (ball.falling) {
        // the ledge is solid from the side as well
        ball.x = ball.falling < 0 ? Math.min(ball.x, left - 2) : Math.max(ball.x, right + 2);
        ball.angle += ball.spin * dt;
        continue;
      }

      const out = ball.x < left ? -1 : ball.x > right ? 1 : 0;
      if (out) {
        ball.onSnow = false;
        ball.angle += ball.spin * dt;
        if (ball.y < -ball.r) continue;
        ball.falling = out;
        // slow enough to be seen falling between the ledge and the window
        ball.vx = out * clamp(Math.abs(ball.vx) * 0.2, 45, 85);
        ball.vy = Math.min(ball.vy, 200);
        continue;
      }

      // snow gives way under a ball, the ledge does not
      const ground = -Math.min(depth(ball.x), ball.r * (0.4 - 0.25 * heft(ball))) - ball.r;
      if (ball.y >= ground) {
        if (!ball.onSnow && ball.vy > 160) thud(ball);
        ball.y = Math.min(-ball.r, ball.y + (ground - ball.y) * Math.min(1, 14 * dt));
        ball.vy = ball.vy > 160 ? ball.vy * -0.25 * (1 - heft(ball)) : 0;
        if (!ball.onSnow) ball.was = ball.x;
        ball.onSnow = true;
      } else if (ball.y < ground - 3) {
        ball.onSnow = false;
      }
      if (!ball.onSnow) {
        ball.angle += ball.spin * dt;
        continue;
      }
      // takes up the snow it rolls over
      const moved = ball.x - ball.was;
      ball.was = ball.x;
      ball.spin = clamp(ball.vx / ball.r, -20, 20);
      if (Math.abs(moved) > 0.02) {
        const dir = Math.sign(moved);
        gather(ball, cut(ball.x - moved, ball.x + dir * ball.r * 0.5, 1.5), ball.x - moved - dir * 24, 5);
        ball.angle += moved / ball.r;
      }
      ball.vx *= Math.exp(-BALL.friction * dt);
      if (Math.abs(ball.vx) < 4) ball.vx = 0;
    }

    // a hand that stands still is in the way too
    if (hand.on && hand.mouse) touch(hand.x, hand.y - top, 0, 0);

    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        if (a.falling || b.falling) continue;
        const far = Math.hypot(b.x - a.x, b.y - a.y);
        const over = a.r + b.r - far;
        if (over <= 0) continue;
        const flat = a.onSnow && b.onSnow;
        const nx = flat || far < 0.01 ? Math.sign(b.x - a.x) || 1 : (b.x - a.x) / far;
        const ny = flat || far < 0.01 ? 0 : (b.y - a.y) / far;
        const share = b.mass / (a.mass + b.mass);
        a.x -= nx * over * share;
        a.y -= ny * over * share;
        b.x += nx * over * (1 - share);
        b.y += ny * over * (1 - share);
        const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (closing <= 0) continue;
        a.vx -= nx * closing * 1.4 * share;
        a.vy -= ny * closing * 1.4 * share;
        b.vx += nx * closing * 1.4 * (1 - share);
        b.vy += ny * closing * 1.4 * (1 - share);
      }
    }

    // pushes from the pointer and from other balls add up: this is the final word
    for (const ball of balls) {
      const most = BALL.speed * dt;
      if (!ball.falling) ball.x = clamp(ball.x, ball.last - most, ball.last + most);
      ball.last = ball.x;
    }

    balls = balls.filter((ball) => {
      if (!ball.falling && ball.r >= BALL.max) {
        shatter(ball);
        return false;
      }
      if (ball.y + ball.r < bottom) return true;
      puff(ball.x, bottom - 6, 0, -170, Math.round(8 + ball.r * 1.4));
      return false;
    });
  };

  const moveGrains = (dt: number) => {
    for (const g of grains) {
      g.vy += GRAVITY.powder * dt;
      g.vx *= Math.exp(-1.5 * dt);
      g.x += g.vx * dt;
      g.y += g.vy * dt;
    }
    grains = grains.filter((g) => {
      if (g.y > h - AIR) return false;
      if (g.loose) return true;
      const on = g.x > left && g.x < right;
      if (!on || g.vy <= 0 || g.y <= -depth(g.x) || g.y > 20) return true;
      if (g.mass) drop(g.mass, g.x, 9);
      return false;
    });
  };

  // a lumpy round shape around zero
  const lump = (r: number, seed: number, angle: number, points: number) => {
    const at = (i: number) => {
      const a = (i / points) * Math.PI * 2;
      const far =
        1 +
        0.018 * Math.sin(a * 2 + seed) +
        0.014 * Math.sin(a * 3 + seed * 2.3) +
        0.012 * Math.sin(a * 5 + seed * 4.1) +
        0.04 * (fixed(seed, i % points) - 0.5);
      return [Math.cos(a + angle) * r * far, Math.sin(a + angle) * r * far];
    };
    ctx.beginPath();
    for (let i = 0; i <= points; i++) {
      const [x, y] = at(i);
      const [nx, ny] = at(i + 1);
      if (i === 0) ctx.moveTo((x + nx) / 2, (y + ny) / 2);
      else ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
    ctx.closePath();
  };

  const blot = (x: number, y: number, r: number, tone: string, alpha: number) => {
    const soft = ctx.createRadialGradient(x, y, 0, x, y, r);
    soft.addColorStop(0, `rgba(${tone}, ${alpha})`);
    soft.addColorStop(1, `rgba(${tone}, 0)`);
    ctx.fillStyle = soft;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  // the shape turns, the light stays in the upper left
  const drawBall = ({ x, y, r, seed, angle }: Ball) => {
    ctx.save();
    ctx.translate(x, y);
    lump(r, seed, angle, 26);
    ctx.fillStyle = color.snow;
    ctx.fill();
    ctx.strokeStyle = color.edge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.clip();
    const shade = ctx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.35, -r * 0.25, -r * 0.3, r * 1.45);
    shade.addColorStop(0, `rgba(${color.dim}, 0)`);
    shade.addColorStop(0.45, `rgba(${color.dim}, 0.02)`);
    shade.addColorStop(0.8, `rgba(${color.dim}, 0.13)`);
    shade.addColorStop(1, `rgba(${color.dim}, 0.3)`);
    ctx.fillStyle = shade;
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    ctx.restore();
  };

  // the shadow on the snow: wide and pale while the ball is in the air
  const drawShadow = (ball: Ball) => {
    if (ball.falling || ball.x < left || ball.x > right) return;
    const surface = -depth(ball.x);
    const high = Math.max(0, surface - ball.y - ball.r);
    const near = Math.max(0, 1 - high / 160);
    const wide = ball.r * (1.25 + high / 120);
    ctx.save();
    ctx.translate(ball.x + ball.r * 0.3 + high * 0.15, surface + 2);
    ctx.scale(1, 0.22);
    blot(0, 0, wide, color.dim, color.cast * near);
    ctx.restore();
  };

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    // zero is the ledge itself
    ctx.translate(0, AIR);

    for (const ball of balls) drawBall(ball);

    if (snow.length) {
      const line = () => {
        ctx.moveTo(left, -snow[0]);
        for (let i = 0; i < snow.length - 1; i++) {
          const x = left + (i + 0.5) * COL;
          ctx.quadraticCurveTo(x, -snow[i], x + COL / 2, -(snow[i] + snow[i + 1]) / 2);
        }
        ctx.lineTo(right, -snow[snow.length - 1]);
      };
      const body = ctx.createLinearGradient(0, -DEEP, 0, 0);
      body.addColorStop(0, color.snow);
      body.addColorStop(0.35, color.snow);
      body.addColorStop(1, color.base);
      ctx.fillStyle = body;
      ctx.beginPath();
      line();
      ctx.lineTo(right, 0);
      ctx.lineTo(left, 0);
      ctx.fill();
      // shadows fall only where there is snow
      ctx.save();
      ctx.clip();
      for (const ball of balls) drawShadow(ball);
      ctx.restore();
      ctx.strokeStyle = color.edge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      line();
      ctx.stroke();
    }

    ctx.fillStyle = color.powder;
    ctx.strokeStyle = color.edge;
    ctx.lineWidth = 1;
    for (const g of grains) {
      if (g.mass || g.loose) {
        // a lump of a broken ball looks like the ball did
        ctx.save();
        ctx.translate(g.x, g.y);
        // melts away before the bottom of the page
        if (g.loose) ctx.globalAlpha = clamp((1 - g.y / (h - AIR)) * 2.2, 0, 1);
        lump(g.r, g.mass + g.r, 0, 9);
        ctx.fillStyle = color.snow;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const paint = () => {
    color = root.dataset.theme === 'dark' ? COLOR.dark : COLOR.light;
    draw();
  };

  const resize = () => {
    const box = footer.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(footer).paddingLeft);
    const nextW = footer.clientWidth;
    const nextH = Math.round(box.height) + AIR;
    if (nextW === w && nextH === h) return;
    const before = w || saved?.width || nextW;
    const old = snow;
    w = nextW;
    h = nextH;
    left = pad;
    right = w - pad;
    snow = new Float32Array(Math.max(2, Math.ceil((right - left) / COL)));
    shape = snow.map((_, i) => natural(i));
    for (let i = 0; i < snow.length; i++) {
      snow[i] = old.length ? old[Math.floor((i / snow.length) * old.length)] : shape[i] * START;
    }
    fresh = new Float32Array(snow.length);
    for (const ball of balls) {
      ball.x *= w / before;
      ball.was = ball.last = ball.x;
    }
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  };

  const onMove = (event: PointerEvent) => {
    // the back of the page is open, see flip.ts
    if ('flip' in root.dataset) return;
    if (event.pointerType !== 'mouse') {
      if (event.target !== grip) return;
      knock(hand.on ? hand.x : event.clientX, event.clientX);
      Object.assign(hand, { x: event.clientX, on: true, mouse: false });
      return;
    }
    top = footer.getBoundingClientRect().top;
    const y = event.clientY - top;
    if (y < 60 - AIR || y > 40) {
      onRelease();
      return;
    }
    push(event.clientX, event.clientY, event.timeStamp);
  };
  const onRelease = () => {
    hand.on = false;
    if (stock) drop(stock, hand.x, 8);
    stock = 0;
  };
  // the snow falls at the first touch, before the finger has moved
  const onDown = (event: PointerEvent) => {
    onRelease();
    if (event.pointerType !== 'mouse') onMove(event);
  };

  // iPhones keep the tilt to themselves until the reader agrees to a question.
  // Snow is not worth a question: they stay silent and the snow stays level.
  const onTilt = ({ beta, gamma }: DeviceOrientationEvent) => {
    if (beta === null || gamma === null) return;
    const rad = Math.PI / 180;
    // where down is, along the short and the long side of the phone
    const x = Math.cos(beta * rad) * Math.sin(gamma * rad);
    const y = -Math.sin(beta * rad);
    // the page may be turned to landscape
    const turned = screen.orientation?.angle ?? 0;
    lean = turned === 90 ? -y : turned === 270 ? y : turned === 180 ? -x : x;
  };
  window.addEventListener('deviceorientation', onTilt);

  // the footer is as high as its text, which changes with the font
  const size = new ResizeObserver(resize);
  size.observe(footer);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerup', onRelease);
  window.addEventListener('pointercancel', onRelease);

  root.addEventListener('pointerleave', onRelease);

  footer.append(canvas, grip);
  if (!saved) canvas.animate({ opacity: [0, 1] }, { duration: 1500, easing: 'ease-out' });
  resize();
  paint();

  return {
    step(dt) {
      top = footer.getBoundingClientRect().top;
      settle(dt);
      slip(dt);
      moveBalls(dt);
      moveGrains(dt);
      if (top - AIR < window.innerHeight) draw();
    },
    land(x, from, to) {
      if (x < left || x > right) return false;
      const surface = top - depth(x);
      if (from > surface || to < surface) return false;
      const at = column(x);
      if (!full && snow[at] + fresh[at] < shape[at] * 1.2) drop(flake, x, 7);
      return true;
    },
    paint,
    save() {
      try {
        const lying = balls.filter((ball) => !ball.falling);
        const data = { at: Date.now(), width: w, snow: Array.from(snow, (n, i) => +(n + fresh[i]).toFixed(1)), balls: lying };
        sessionStorage.setItem(STORE, JSON.stringify(data));
      } catch {
        // storage is off: the next page starts with its own snow
      }
    },
    stop() {
      size.disconnect();
      window.removeEventListener('deviceorientation', onTilt);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onRelease);
      window.removeEventListener('pointercancel', onRelease);
      root.removeEventListener('pointerleave', onRelease);
      canvas.remove();
      grip.remove();
    },
  };
}
