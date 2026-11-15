// Canvas and SVG drawing for the model views. Everything is drawn from the
// live Run: nothing here is a recording.
import type { MLP, Run } from './engine';

export interface Palette {
  paper: string;
  ink: string;
  ink2: string;
  hair: string;
  c0: string;
  c1: string;
  mono: string;
}

export function readPalette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  return {
    paper: v('--paper'),
    ink: v('--ink'),
    ink2: v('--ink-2'),
    hair: v('--hair'),
    c0: v('--c0'),
    c1: v('--c1'),
    mono: v('--mono'),
  };
}

type Ctx = CanvasRenderingContext2D;

export function fitCanvas(canvas: HTMLCanvasElement): { ctx: Ctx; w: number; h: number } {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(canvas.clientWidth));
  const h = Math.max(1, Math.round(canvas.clientHeight));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

// bilinear lookup in a g x g lattice, u and v in 0..1
function sample(f: Float32Array, g: number, u: number, v: number): number {
  const x = Math.min(Math.max(u, 0), 1) * (g - 1);
  const y = Math.min(Math.max(v, 0), 1) * (g - 1);
  const c = Math.min(Math.floor(x), g - 2);
  const r = Math.min(Math.floor(y), g - 2);
  const fx = x - c;
  const fy = y - r;
  const i = r * g + c;
  return f[i] * (1 - fx) * (1 - fy) + f[i + 1] * fx * (1 - fy) + f[i + g] * (1 - fx) * fy + f[i + g + 1] * fx * fy;
}

// marching squares: one iso-line of the lattice f at `level`
function contour(ctx: Ctx, f: Float32Array, g: number, w: number, h: number, level: number): void {
  const sx = w / (g - 1);
  const sy = h / (g - 1);
  ctx.beginPath();
  for (let r = 0; r < g - 1; r++) {
    for (let c = 0; c < g - 1; c++) {
      const tl = f[r * g + c];
      const tr = f[r * g + c + 1];
      const bl = f[(r + 1) * g + c];
      const br = f[(r + 1) * g + c + 1];
      const idx = (tl > level ? 8 : 0) | (tr > level ? 4 : 0) | (br > level ? 2 : 0) | (bl > level ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      const top = (): [number, number] => [(c + (level - tl) / (tr - tl)) * sx, r * sy];
      const bottom = (): [number, number] => [(c + (level - bl) / (br - bl)) * sx, (r + 1) * sy];
      const left = (): [number, number] => [c * sx, (r + (level - tl) / (bl - tl)) * sy];
      const right = (): [number, number] => [(c + 1) * sx, (r + (level - tr) / (br - tr)) * sy];
      const seg = (a: [number, number], b: [number, number]) => {
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      };
      switch (idx) {
        case 1: case 14: seg(left(), bottom()); break;
        case 2: case 13: seg(bottom(), right()); break;
        case 3: case 12: seg(left(), right()); break;
        case 4: case 11: seg(top(), right()); break;
        case 6: case 9: seg(top(), bottom()); break;
        case 7: case 8: seg(left(), top()); break;
        case 5: seg(left(), top()); seg(bottom(), right()); break;
        case 10: seg(left(), bottom()); seg(top(), right()); break;
      }
    }
  }
  ctx.stroke();
}

// 45 degree section hatching, clipped to the region where f > level
function hatch(ctx: Ctx, f: Float32Array, g: number, w: number, h: number, level: number, gap: number): void {
  const step = 2;
  ctx.beginPath();
  for (let c = -h; c < w; c += gap * Math.SQRT2) {
    let open = false;
    let px = 0;
    let py = 0;
    let pv = 0;
    const t0 = Math.max(0, -c);
    const t1 = Math.min(h, w - c);
    for (let t = t0; ; t += step) {
      const tt = Math.min(t, t1);
      const x = c + tt;
      const y = h - tt;
      const v = sample(f, g, x / w, y / h);
      const inside = v > level;
      if (inside && !open) {
        if (tt === t0) ctx.moveTo(x, y);
        else {
          const k = (level - pv) / (v - pv);
          ctx.moveTo(px + (x - px) * k, py + (y - py) * k);
        }
        open = true;
      } else if (!inside && open) {
        const k = (level - pv) / (v - pv);
        ctx.lineTo(px + (x - px) * k, py + (y - py) * k);
        open = false;
      }
      px = x;
      py = y;
      pv = v;
      if (tt >= t1) break;
    }
    if (open) ctx.lineTo(px, py);
  }
  ctx.stroke();
}

// class 0 is a circle, class 1 a cross - never colour alone
function mark(ctx: Ctx, x: number, y: number, cls: number, r: number): void {
  ctx.beginPath();
  if (cls === 0) {
    ctx.arc(x, y, r, 0, Math.PI * 2);
  } else {
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
  }
  ctx.stroke();
}

export interface FieldOptions {
  // lattice resolution
  g?: number;
  // hatch spacing and marker radius, css px
  gap?: number;
  r?: number;
  // text of the leader that follows the p = 0.5 boundary
  leader?: string;
  // a point (data coordinates) the pointer is asking about
  probe?: { x: number; y: number } | null;
}

export interface FieldView {
  // pointer position (css px, relative to the canvas) -> data coordinates
  toWorld(px: number, py: number): { x: number; y: number } | null;
}

const lattices = new Map<number, Float32Array>();
const lattice = (g: number) => {
  let f = lattices.get(g);
  if (!f) lattices.set(g, (f = new Float32Array(g * g)));
  return f;
};

// The decision surface: iso-probability lines, the class-1 region hatched,
// the p = 0.5 boundary in ink, the training points on top.
export function drawField(canvas: HTMLCanvasElement, run: Run, pal: Palette, o: FieldOptions = {}): FieldView {
  const { g = 40, gap = 6, r = 2.6, leader, probe = null } = o;
  const { ctx, w, h } = fitCanvas(canvas);
  const R = run.cfg.domain;
  const f = run.field(g, lattice(g));
  const X = (x: number) => ((x + R) / (2 * R)) * w;
  const Y = (y: number) => ((R - y) / (2 * R)) * h;

  ctx.lineCap = 'butt';
  ctx.strokeStyle = pal.c1;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 1;
  hatch(ctx, f, g, w, h, 0.5, gap);

  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = pal.c0;
  contour(ctx, f, g, w, h, 0.1);
  contour(ctx, f, g, w, h, 0.3);
  ctx.strokeStyle = pal.c1;
  contour(ctx, f, g, w, h, 0.7);
  contour(ctx, f, g, w, h, 0.9);

  ctx.globalAlpha = 1;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  contour(ctx, f, g, w, h, 0.5);

  for (const p of run.train) {
    const x = X(p[0]);
    const y = Y(p[1]);
    ctx.strokeStyle = pal.paper;
    ctx.lineWidth = 3.4;
    mark(ctx, x, y, p[2], r);
    ctx.strokeStyle = p[2] ? pal.c1 : pal.c0;
    ctx.lineWidth = 1.5;
    mark(ctx, x, y, p[2], r);
  }

  if (probe) {
    const x = X(probe.x);
    const y = Y(probe.y);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = pal.paper;
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.strokeRect(x - 4, y - 4, 8, 8);
  }

  if (leader) {
    // first column (left to right) where the boundary actually crosses
    let u = 0;
    let hit: number | null = null;
    for (const cand of [0.14, 0.3, 0.5, 0.7, 0.86]) {
      for (let i = 1; i < 60 && hit === null; i++) {
        const a = sample(f, g, cand, (i - 1) / 59) - 0.5;
        const b = sample(f, g, cand, i / 59) - 0.5;
        if (a * b <= 0 && a !== b) hit = (i - 1 + a / (a - b)) / 59;
      }
      if (hit !== null) {
        u = cand;
        break;
      }
    }
    if (hit !== null) {
      const x = u * w;
      const y = hit * h;
      // the label sits at whichever edge is further from the boundary
      const below = y < h - 52;
      const ly = below ? h - 17 : 17;
      ctx.font = `11px ${pal.mono}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(leader).width;
      const lx = x + 8 + tw < w - 6 ? x + 8 : x - 8 - tw;
      ctx.fillStyle = pal.paper;
      ctx.fillRect(lx - 4, ly - 9, tw + 8, 18);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, below ? ly + 9 : ly - 9);
      ctx.stroke();
      ctx.fillStyle = pal.paper;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.ink;
      ctx.fillText(leader, lx, ly);
    }
  }

  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

  return {
    toWorld(px, py) {
      const x = (px / w) * 2 * R - R;
      const y = R - (py / h) * 2 * R;
      return Math.abs(x) <= R && Math.abs(y) <= R ? { x, y } : null;
    },
  };
}

// train / test loss against epoch on a log axis. One axis, two direct labels.
export function drawLoss(canvas: HTMLCanvasElement, run: Run, pal: Palette): void {
  const { ctx, w, h } = fitCanvas(canvas);
  const padL = 32;
  const padB = 18;
  const padT = 6;
  const padR = 40;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const E = run.cfg.epochs;
  const X = (e: number) => padL + (e / E) * pw;
  const Y = (v: number) => padT + (-Math.log10(Math.min(Math.max(v, 0.01), 1)) / 2) * ph;

  ctx.font = `10px ${pal.mono}`;
  ctx.lineWidth = 1;
  for (const v of [1, 0.1, 0.01]) {
    const y = Math.round(Y(v)) + 0.5;
    ctx.strokeStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + pw, y);
    ctx.stroke();
    ctx.fillStyle = pal.ink2;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(v), padL - 7, y);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let e = 0; e <= E; e += 100) ctx.fillText(String(e), X(e), padT + ph + 5);
  ctx.strokeStyle = pal.ink;
  ctx.beginPath();
  ctx.moveTo(padL + 0.5, padT);
  ctx.lineTo(padL + 0.5, padT + ph + 0.5);
  ctx.lineTo(padL + pw, padT + ph + 0.5);
  ctx.stroke();

  const n = run.lossTrain.length;
  if (!n) return;
  const line = (arr: number[]) => {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = X(i + 1);
      const y = Y(arr[i]);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  };
  ctx.lineJoin = 'round';
  ctx.strokeStyle = pal.ink2;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([4, 3]);
  line(run.lossTest);
  ctx.setLineDash([]);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  line(run.lossTrain);

  const xe = X(n);
  let yTrain = Y(run.lossTrain[n - 1]);
  let yTest = Y(run.lossTest[n - 1]);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.arc(xe, yTrain, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // keep the two end labels from sitting on top of each other
  if (Math.abs(yTrain - yTest) < 12) {
    const mid = (yTrain + yTest) / 2;
    const up = yTest <= yTrain;
    yTest = mid + (up ? -6 : 6);
    yTrain = mid + (up ? 6 : -6);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const lx = Math.min(xe + 6, padL + pw + 4);
  ctx.fillStyle = pal.ink;
  ctx.fillText('train', lx, yTrain);
  ctx.fillStyle = pal.ink2;
  ctx.fillText('test', lx, yTest);
}

// one unit's activation over the input plane: hatched where it is positive
export function drawTile(canvas: HTMLCanvasElement, vals: Float32Array, g: number, pal: Palette): void {
  const { ctx, w, h } = fitCanvas(canvas);
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1;
  hatch(ctx, vals, g, w, h, 0, w < 44 ? 4 : 5);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.5;
  contour(ctx, vals, g, w, h, 0);
}

const SVG_NS = 'http://www.w3.org/2000/svg';

// one <line> per weight, laid out from wherever the unit elements ended up,
// so the same network can flow left-to-right or top-to-bottom
export function layoutEdges(svg: SVGSVGElement, layers: Element[][]): SVGLineElement[][] {
  const base = svg.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${base.width} ${base.height}`);
  svg.textContent = '';
  const lines: SVGLineElement[][] = [];
  for (let l = 0; l < layers.length - 1; l++) {
    const src = layers[l].map((el) => el.getBoundingClientRect());
    const dst = layers[l + 1].map((el) => el.getBoundingClientRect());
    const horizontal = dst[0].left >= src[0].right - 1;
    const group: SVGLineElement[] = [];
    for (const b of dst) {
      for (const a of src) {
        const ln = document.createElementNS(SVG_NS, 'line');
        const from = horizontal ? [a.right, a.top + a.height / 2] : [a.left + a.width / 2, a.bottom];
        const to = horizontal ? [b.left, b.top + b.height / 2] : [b.left + b.width / 2, b.top];
        ln.setAttribute('x1', String(from[0] - base.left));
        ln.setAttribute('y1', String(from[1] - base.top));
        ln.setAttribute('x2', String(to[0] - base.left));
        ln.setAttribute('y2', String(to[1] - base.top));
        svg.appendChild(ln);
        group.push(ln);
      }
    }
    lines.push(group);
  }
  return lines;
}

// thickness = |w|, colour = sign, straight from the model's weight matrices
export function updateEdges(lines: SVGLineElement[][], net: MLP, pal: Palette): void {
  for (let l = 0; l < lines.length; l++) {
    const w = net.W[l];
    const group = lines[l];
    for (let k = 0; k < group.length; k++) {
      const v = w[k];
      const m = Math.abs(v);
      const ln = group[k];
      ln.setAttribute('stroke', v >= 0 ? pal.c1 : pal.c0);
      ln.setAttribute('stroke-width', Math.min(0.3 + m * 1.25, 4.5).toFixed(2));
      ln.setAttribute('stroke-opacity', Math.min(0.16 + m * 0.5, 0.95).toFixed(2));
    }
  }
}

// a weight matrix as a grid of cells: colour = sign, opacity = |w|
export function drawMatrix(canvas: HTMLCanvasElement, w: Float64Array, rows: number, cols: number, pal: Palette): void {
  const { ctx, w: cw, h: ch } = fitCanvas(canvas);
  const sx = cw / cols;
  const sy = ch / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = w[r * cols + c];
      ctx.globalAlpha = Math.min(0.08 + Math.abs(v) * 0.45, 1);
      ctx.fillStyle = v >= 0 ? pal.c1 : pal.c0;
      ctx.fillRect(c * sx + 1, r * sy + 1, sx - 2, sy - 2);
    }
  }
  ctx.globalAlpha = 1;
}
