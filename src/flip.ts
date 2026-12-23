// Turns the visible screen over like a card. The page keeps its place in the
// document and is turned around the middle of the window, not around its own
// middle, so nothing scrolls and the sticky header stays where it is.

const TIME = 800;
const FADE = 220;

// everything that belongs to the front: the page itself and the layers over it
const fronts = () => [document.getElementById('root')!, ...document.querySelectorAll<HTMLElement>('[data-front]')];

const turn = (depth: number, angle: number, pull: number) =>
  `perspective(${depth}px) translateZ(${-pull}px) rotateY(${angle}deg)`;

// Halfway the card steps back, or its near edge would swing out of the window.
// There, seen edge-on, the sides swap by opacity: backface-visibility alone does
// not hide an iframe or a composited block, they would show through mirrored.
function frames(from: number, to: number): Keyframe[] {
  const depth = Math.max(1200, innerWidth * 1.4);
  const pull = innerWidth * 0.3;
  const edge = turn(depth, (from + to) / 2, pull);
  const before = from === 0 ? 1 : 0;
  return [
    { offset: 0, transform: turn(depth, from, 0), opacity: before },
    { offset: 0.5, transform: edge, opacity: before },
    { offset: 0.5, transform: edge, opacity: 1 - before },
    { offset: 1, transform: turn(depth, to, 0), opacity: 1 - before },
  ];
}

let place = 0;

// Closes the front for scrolling, focus and clicks. A scrollbar that takes up
// room leaves its width behind, so the page does not get wider under the turn.
export function lockFront() {
  const root = document.documentElement;
  place = window.scrollY;
  document.body.style.paddingRight = `${innerWidth - root.clientWidth}px`;
  root.dataset.flip = 'turning';
  document.getElementById('root')!.inert = true;
}

// Phones scroll the document under an iframe even with overflow: hidden. While
// the back is open the page is taken out of the flow, held where it was: the
// document has no height left, so there is nothing to scroll.
function pin() {
  const page = document.getElementById('root')!;
  page.style.top = `${-place}px`;
  page.style.right = document.body.style.paddingRight;
  document.documentElement.dataset.flip = 'back';
}

function unpin() {
  const page = document.getElementById('root')!;
  document.documentElement.dataset.flip = 'turning';
  page.style.removeProperty('top');
  page.style.removeProperty('right');
  window.scrollTo({ top: place, behavior: 'instant' });
}

export function unlockFront() {
  document.getElementById('root')!.inert = false;
  delete document.documentElement.dataset.flip;
  document.body.style.removeProperty('padding-right');
  if (window.scrollY !== place) window.scrollTo({ top: place, behavior: 'instant' });
}

// resolves once the screen lies still, with no transform left on it
export async function flip(back: HTMLElement, open: boolean) {
  const page = document.getElementById('root')!;
  if (!open) unpin();

  const options = (duration: number): KeyframeAnimationOptions => ({
    duration,
    easing: 'cubic-bezier(0.45, 0.05, 0.25, 1)',
    fill: 'both',
    direction: open ? 'normal' : 'reverse',
  });
  const running: Animation[] = [];
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    running.push(back.animate({ opacity: [0, 1] }, options(FADE)));
  } else {
    const top = window.scrollY;
    page.style.transformOrigin = `50% ${top + innerHeight / 2}px`;
    // the card is the size of the window, not of the whole page
    page.style.clipPath = `inset(${top}px 0 ${Math.max(0, page.offsetHeight - top - innerHeight)}px)`;
    for (const el of fronts()) running.push(el.animate(frames(0, 180), options(TIME)));
    running.push(back.animate(frames(-180, 0), options(TIME)));
  }
  await Promise.allSettled(running.map((animation) => animation.finished));

  if (open) pin();
  else back.hidden = true;
  running.forEach((animation) => animation.cancel());
  page.style.removeProperty('transform-origin');
  page.style.removeProperty('clip-path');
}
