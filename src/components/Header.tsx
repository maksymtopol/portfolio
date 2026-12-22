import { useEffect, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useSite, type Key } from '../i18n';
import { watchScroll } from '../motion';
import { startRipple, type Ripple } from '../ripple';
import { LANGS, LANG_TAG, pagePath, type Page } from '../site';

function applyTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem('theme', next);
  } catch {
    // private mode: the choice just does not persist
  }
  // canvases read their colours from CSS, so they need to repaint
  window.dispatchEvent(new Event('themechange'));
}

let current: ViewTransition | null = null;
let ripple: Ripple | null = null;

// The bigger the window, the longer the edge travels, so the time grows with
// the distance and the pace looks the same on a phone and on a monitor. The
// circle bursts out of the button at once and slows down on the way; the
// solid part is sent past the far corner, so it never creeps at the end.
//
// The circle is moved frame by frame rather than by the clock: when the browser
// misses a frame, a clock would make the edge leap to catch up, while here it
// simply goes on from where it was. The ripple behind the edge runs on the same
// time and goes on for a moment after the circle has covered the window.
const MAX_STEP = 24;

// The edge is soft: the circle is solid up to SOLID of its radius and melts
// away from there (the gradient is in motion.css). The ripple starts under
// EDGE, where the old page is almost gone, so no text is seen twice.
const SOLID = 0.6;
const EDGE = 0.7;

function openCircle(transition: ViewTransition, x: number, y: number, r: number) {
  const duration = 720 + r * 0.28;
  const full = (r * 1.05) / SOLID;
  const circle = document.documentElement.animate(
    {
      maskSize: ['0px 0px', `${full * 2}px ${full * 2}px`],
      maskPosition: [`${x}px ${y}px`, `${x - full}px ${y - full}px`],
    },
    {
      duration,
      easing: 'cubic-bezier(0.1, 0.32, 0.7, 0.9)',
      fill: 'both',
      pseudoElement: '::view-transition-new(root)',
    }
  );
  circle.pause();

  const wave = startRipple(x, y, r);
  ripple = wave;
  let time = 0;
  let last = 0;
  const step = (now: number) => {
    // a second press has already replaced this circle
    if (current !== transition) {
      circle.cancel();
      return;
    }
    if (last) time += Math.min(now - last, MAX_STEP);
    last = now;
    if (time < duration) circle.currentTime = time;
    else if (circle.playState !== 'finished') circle.finish();
    const progress = circle.effect?.getComputedTiming().progress ?? 1;
    if (wave.move(time, progress * full * EDGE)) {
      endSwitch();
      return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function endSwitch() {
  ripple?.stop();
  ripple = null;
  delete document.documentElement.dataset.switching;
}

// Right after loading the page is still settling in. An entrance that ends
// under the circle makes it stumble, so everything lands before it starts.
function settle() {
  for (const animation of document.getAnimations()) {
    const effect = animation.effect as KeyframeEffect | null;
    // the circle of an interrupted switch is not ours to finish
    if (effect?.pseudoElement?.startsWith('::view-transition')) continue;
    if (effect?.getComputedTiming().endTime !== Infinity) animation.finish();
  }
}

// the new theme opens as a circle from the button that was pressed
function toggleTheme(event: MouseEvent<HTMLButtonElement>) {
  const root = document.documentElement;
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    applyTheme();
    return;
  }
  const box = event.currentTarget.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // a second press in the middle of a ripple starts from a still page
  ripple?.stop();
  ripple = null;
  settle();
  root.dataset.switching = '';

  const transition = document.startViewTransition(applyTheme);
  current = transition;
  // a second press cuts the first switch short, only the last one cleans up
  transition.ready.then(
    () => {
      if (current === transition) openCircle(transition, x, y, r);
    },
    () => {
      if (current === transition) endSwitch();
    }
  );
}

export function Header() {
  const { t, href, lang, page } = useSite();
  const [open, setOpen] = useState(false);
  const [away, setAway] = useState(false);

  const items: { key: Key; to: string; page?: Page }[] = [
    { key: 'nav.ml', to: href('index', '#ml') },
    { key: 'nav.llm', to: href('index', '#llm') },
    { key: 'nav.web', to: href('index', '#web') },
    { key: 'nav.about', to: href('about'), page: 'about' },
    { key: 'nav.contact', to: href('contact'), page: 'contact' },
  ];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    // the menu only exists on narrow screens
    const wide = window.matchMedia('(min-width: 901px)');
    const onWide = () => setOpen(false);
    document.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    document.documentElement.classList.add('is-locked');
    return () => {
      document.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
      document.documentElement.classList.remove('is-locked');
    };
  }, [open]);

  useEffect(() => watchScroll(setAway), []);

  // the page has to be scrollable again before the browser jumps to #anchor
  const follow = () => flushSync(() => setOpen(false));

  return (
    <header className={away && !open ? 'header is-away' : 'header'} onFocus={() => setAway(false)}>
      <a className="skip" href="#main">
        {t('a11y.skip')}
      </a>
      <a className="header__logo" href={href('index')} aria-label={t('a11y.home')}>
        <img className="header__mark header__mark--light" src="/icons/logo-black.png" alt="" width="40" height="40" />
        <img className="header__mark header__mark--dark" src="/icons/logo-white.png" alt="" width="40" height="40" />
        {/* snow, seasonal */}
        <img className="header__hat" src="/icons/santa-hat.svg" alt="" width="22" height="18" />
      </a>

      <div className={open ? 'header__panel is-open' : 'header__panel'} id="menu">
        <nav aria-label={t('a11y.primary')}>
          <ul className="header__nav">
            {items.map((item) => (
              <li key={item.key}>
                <a
                  className="header__link"
                  href={item.to}
                  aria-current={item.page === page ? 'page' : undefined}
                  onClick={follow}
                >
                  {t(item.key)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <ul className="header__langs" aria-label={t('a11y.lang')}>
          {LANGS.map((code) => (
            <li key={code}>
              <a
                className="header__lang"
                href={pagePath(code, page)}
                hrefLang={LANG_TAG[code]}
                lang={LANG_TAG[code]}
                aria-current={code === lang ? 'true' : undefined}
              >
                {code.toUpperCase()}
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className={open ? 'header__veil is-open' : 'header__veil'} onClick={() => setOpen(false)} />

      <div className="header__tools">
        <button type="button" className="header__btn" onClick={toggleTheme} aria-label={t('a11y.theme')}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" />
            <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" />
          </svg>
        </button>
        <button
          type="button"
          className="header__btn header__btn--menu"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          <span className="burger" aria-hidden="true" />
          {t('a11y.menu')}
        </button>
      </div>
    </header>
  );
}
