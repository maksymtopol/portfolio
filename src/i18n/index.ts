import { createContext, useContext } from 'react';
import type { dict as en } from './dict/en';
import { pagePath, type Lang, type Page } from '../site';

export type Key = keyof typeof en;
export type Dict = Record<Key, string>;
export type T = (key: Key, vars?: Record<string, string | number>) => string;

export function createT(dict: Dict): T {
  return (key, vars) => {
    let text = dict[key];
    if (vars) for (const [name, value] of Object.entries(vars)) text = text.replace(`{${name}}`, String(value));
    return text;
  };
}

export interface Site {
  lang: Lang;
  page: Page;
  t: T;
  // link to a page in the current language
  href: (page: Page, hash?: string) => string;
}

export function createSite(lang: Lang, page: Page, dict: Dict): Site {
  return { lang, page, t: createT(dict), href: (to, hash) => pagePath(lang, to, hash) };
}

export const SiteContext = createContext<Site | null>(null);

export function useSite(): Site {
  const site = useContext(SiteContext);
  if (!site) throw new Error('useSite outside of SiteContext');
  return site;
}
