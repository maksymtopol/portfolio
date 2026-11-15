import { useEffect, useState } from 'react';
import { useSite, type Key } from '../i18n';
import { LANGS, LANG_TAG, pagePath, type Page } from '../site';

function toggleTheme() {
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

export function Header() {
  const { t, href, lang, page } = useSite();
  const [open, setOpen] = useState(false);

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
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="header" id="top">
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
                  onClick={() => setOpen(false)}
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
          {t('a11y.menu')}
        </button>
      </div>
    </header>
  );
}
