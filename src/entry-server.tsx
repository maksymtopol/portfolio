// Used only at build time by scripts/prerender.mjs.
import { renderToString } from 'react-dom/server';
import { App } from './App';
import { renderHead } from './head';
import { createSite, type Dict } from './i18n';
import { dict as en } from './i18n/dict/en';
import { dict as fr } from './i18n/dict/fr';
import { dict as ru } from './i18n/dict/ru';
import { dict as ua } from './i18n/dict/ua';
import type { Lang, Page } from './site';

export { LANGS, LANG_TAG, ORIGIN, PAGES, pagePath } from './site';

const DICTS: Record<Lang, Dict> = { en, fr, ua, ru };

export function render(lang: Lang, page: Page): { html: string; head: string } {
  const dict = DICTS[lang];
  return {
    html: renderToString(<App site={createSite(lang, page, dict)} />),
    head: renderHead(lang, page, dict),
  };
}
