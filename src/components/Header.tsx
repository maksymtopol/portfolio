import { useEffect, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useSite, type Key } from '../i18n';
import { watchScroll } from '../motion';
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

// The bigger the window, the longer the edge travels, so the time grows with
// the distance and the pace looks the same on a phone and on a monitor. The
// slow start keeps the first frames inside the button; the circle is sent past
// the far corner, so the slow end falls outside the window.
//
// The circle is moved frame by frame rather than by the clock: when the browser
// misses a frame, a clock would make the edge leap to catch up, while here it
// simply goes on from where it was.
const MAX_STEP = 24;

function openCircle(transition: ViewTransition, x: number, y: number, r: number) {
  const duration = 500 + r * 0.19;
  const circle = document.documentElement.animate(
    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r * 1.12}px at ${x}px ${y}px)`] },
    {
      duration,
      easing: 'cubic-bezier(0.55, 0, 0.55, 1)',
      fill: 'both',
      pseudoElement: '::view-transition-new(root)',
    }
  );
  circle.pause();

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
    if (time >= duration) {
      circle.finish();
      return;
    }
    circle.currentTime = time;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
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
  settle();
  root.dataset.switching = '';

  const transition = document.startViewTransition(applyTheme);
  current = transition;
  transition.ready.then(() => openCircle(transition, x, y, r), () => {});
  // a second press cuts the first switch short, only the last one cleans up
  const done = () => {
    if (current === transition) delete root.dataset.switching;
  };
  transition.finished.then(done, done);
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
