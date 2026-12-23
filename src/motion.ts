// Page motion: blocks settle into place as they scroll into view, and the
// header gets out of the way while reading down. Everything here is additive:
// without JS, or with reduced motion, the page is simply complete.

const REVEAL = [
  '.sec__head',
  '.spec',
  '.tokens',
  '.dir',
  '.stack__item',
  '.minis > li',
  '.channels > li',
  '.group__title',
  '.works__item',
  '.note',
  '.compare',
  '.flow__step',
  '.chip',
  '.callout',
].join(',');

// delay between blocks that arrive together, and its upper limit
const STEP = 70;
const MAX_DELAY = 350;

export function startReveal(): () => void {
  if (!('IntersectionObserver' in window)) return () => {};
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  // the CSS marks a block that is still waiting; dropping the marks at the
  // end leaves the element with nothing but its own styles
  const finish = (el: HTMLElement) => {
    el.removeAttribute('data-reveal');
    el.style.removeProperty('--delay');
  };

  const io = new IntersectionObserver(
    (entries) => {
      const arrived = entries.filter((entry) => entry.isIntersecting);
      arrived.forEach((entry, i) => {
        const el = entry.target as HTMLElement;
        const delay = Math.min(i * STEP, MAX_DELAY);
        io.unobserve(el);
        el.style.setProperty('--delay', `${delay}ms`);
        el.dataset.reveal = 'in';
        window.setTimeout(() => finish(el), delay + 800);
      });
    },
    { rootMargin: '0px 0px -8% 0px' }
  );

  // what is already on screen stays put, so nothing blinks after loading
  const waiting = Array.from(document.querySelectorAll<HTMLElement>(REVEAL)).filter(
    (el) => el.getBoundingClientRect().top > window.innerHeight
  );
  waiting.forEach((el) => {
    el.dataset.reveal = 'wait';
    io.observe(el);
  });

  return () => {
    io.disconnect();
    waiting.forEach(finish);
  };
}

// calls back with true while the reader moves down, false on the way up
export function watchScroll(onChange: (away: boolean) => void): () => void {
  let last = window.scrollY;
  const onScroll = () => {
    // the page is turned over, its position is not the reader's doing
    if ('flip' in document.documentElement.dataset) return;
    const y = Math.max(0, window.scrollY);
    // small moves are a trembling finger, not a direction
    if (Math.abs(y - last) < 8) return;
    onChange(y > last && y > 240);
    last = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => window.removeEventListener('scroll', onScroll);
}
