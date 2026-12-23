// The theme opens as a circle, and the page under its edge behaves like
// water: whatever the edge runs over is pushed away from the button, tilts,
// swings back and comes to rest.

// how fast a block swings, and how soon it calms down (per second)
const SWING = 14.5;
const DECAY = 5.6;
// time after which the swing is too small to see, ms
const TAIL = 880;
// The press is a blast: next to the button the push is BLAST times stronger
// and fades to the usual one over REACH. Within CORE it grows from nothing, so
// the button bursts outwards from its own middle.
const BLAST = 1.6;
const REACH = 380;
const CORE = 90;
// The blast is sudden: near the button a block is thrown out SNAP of the swing
// ahead, within a couple of frames. EVEN keeps the throw as far as without it.
const SNAP = 0.75;
const SNAP_TIME = 0.014;
const EVEN = 0.23;

interface Block {
  el: HTMLElement | SVGElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Ripple {
  // time since the start and the radius of the circle; true once all is still
  move(time: number, radius: number): boolean;
  stop(): void;
}

// The smallest blocks that can move on their own: a paragraph, a button, a
// picture. Boxes around them stay, so the layout keeps its lines.
function collect(parent: Element, out: Block[]) {
  for (const el of parent.children) {
    if (!(el instanceof HTMLElement || el instanceof SVGElement)) continue;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    if (style.display === 'contents') {
      collect(el, out);
      continue;
    }
    const box = el.getBoundingClientRect();
    if (!isLeaf(el)) {
      collect(el, out);
      continue;
    }
    if (box.width < 2 || box.height < 2) continue;
    if (box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth) continue;
    // inline boxes cannot be transformed, and a transform in use is not ours
    if (style.display === 'inline' || style.transform !== 'none') continue;
    out.push({ el, x: box.left + box.width / 2, y: box.top + box.height / 2, w: box.width, h: box.height });
  }
}

function isLeaf(el: Element) {
  if (el instanceof SVGElement || el.tagName === 'BUTTON' || !el.childElementCount) return true;
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) return true;
  }
  const children = Array.from(el.children);
  // a picture swings together with its frame, a table with its rules
  if (el.tagName === 'TABLE' || children.every((child) => child.matches('img, canvas, .neuron'))) return true;
  return children.some((child) => child instanceof HTMLElement && getComputedStyle(child).display === 'inline');
}

export function startRipple(x: number, y: number, reach: number): Ripple {
  const blocks: Block[] = [];
  collect(document.body, blocks);
  for (const { el } of blocks) el.style.willChange = 'transform';

  // a bigger window is crossed faster, so the push has to be stronger to show
  const force = 11 + reach * 0.0075;
  // where the edge was and when: tells how long ago it passed a point
  const times = [0];
  const radii = [0];
  let now = 0;

  const passedAt = (d: number) => {
    let lo = 0;
    let hi = radii.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (radii[mid] < d) lo = mid;
      else hi = mid;
    }
    const span = radii[hi] - radii[lo];
    return span > 0 ? times[lo] + ((times[hi] - times[lo]) * (d - radii[lo])) / span : times[hi];
  };

  // how far a point of the page is pushed at this moment
  const push = (px: number, py: number): [number, number] => {
    const dx = px - x;
    const dy = py - y;
    const d = Math.hypot(dx, dy);
    if (d < 1 || d >= radii[radii.length - 1]) return [0, 0];
    const age = (now - passedAt(d)) / 1000;
    const close = Math.exp(-d / REACH);
    const near = Math.min(1, d / CORE) * (1 + (BLAST - 1) * close) * (1 - EVEN * close);
    const snap = SNAP * close * (1 - Math.exp(-age / SNAP_TIME));
    const shift = force * near * Math.sin(SWING * age + snap) * Math.exp(-DECAY * age);
    return [(dx / d) * shift, (dy / d) * shift];
  };

  const stop = () => {
    for (const { el } of blocks) {
      el.style.removeProperty('transform');
      el.style.removeProperty('will-change');
    }
    blocks.length = 0;
  };

  return {
    move(time, radius) {
      now = time;
      if (radius > radii[radii.length - 1]) {
        times.push(time);
        radii.push(radius);
      }
      // each side of a block is pushed on its own, which is what tilts it
      for (const { el, x: cx, y: cy, w, h } of blocks) {
        const [lx, ly] = push(cx - w / 2, cy);
        const [rx, ry] = push(cx + w / 2, cy);
        const [tx, ty] = push(cx, cy - h / 2);
        const [bx, by] = push(cx, cy + h / 2);
        const m = [
          1 + (rx - lx) / w,
          (ry - ly) / w,
          (bx - tx) / h,
          1 + (by - ty) / h,
          (lx + rx + tx + bx) / 4,
          (ly + ry + ty + by) / 4,
        ];
        el.style.transform = `matrix(${m.map((n) => n.toFixed(4)).join()})`;
      }
      return time - times[times.length - 1] > TAIL;
    },
    stop,
  };
}
