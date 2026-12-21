export const ORIGIN = 'https://maksymtopol.com';
export const EMAIL = 'maksym.prof@gmail.com';
export const GITHUB = 'https://github.com/maksymtopol';
export const TELEGRAM = 'https://t.me/maksymtopol';
export const LINKEDIN = 'https://www.linkedin.com/in/maksym-topol-042093443/';
export const UPWORK = 'https://www.upwork.com/freelancers/~0107ae9e6947bcaa0a';
export const SOURCE = 'https://github.com/maksymtopol/portfolio/tree/main/src/ml';

export const LANGS = ['en', 'fr', 'ua', 'ru'] as const;
export type Lang = (typeof LANGS)[number];

// dictionary key -> BCP 47 tag for <html lang> and hreflang
export const LANG_TAG: Record<Lang, string> = { en: 'en', fr: 'fr', ua: 'uk', ru: 'ru' };

export const PAGES = ['index', 'about', 'learn', 'portfolio', 'contact', 'case-no-website'] as const;
export type Page = (typeof PAGES)[number];

// English lives at the root, the other languages in their own folder
export function pagePath(lang: Lang, page: Page, hash = ''): string {
  const dir = lang === 'en' ? '/' : `/${lang}/`;
  return dir + (page === 'index' ? '' : `${page}.html`) + hash;
}

export function parsePath(pathname: string): { lang: Lang; page: Page } {
  const match = pathname.match(/^\/(?:(fr|ua|ru)\/)?(?:([a-z-]+)(?:\.html)?)?\/?$/);
  const lang = (match?.[1] as Lang | undefined) ?? 'en';
  const name = match?.[2];
  const page = PAGES.find((p) => p === name) ?? 'index';
  return { lang, page };
}
