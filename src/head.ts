// <head> for a prerendered page: title, description, canonical, hreflang,
// Open Graph and structured data - all per page and per language.
import type { Dict, Key } from './i18n';
import { GITHUB, EMAIL, LANGS, LANG_TAG, ORIGIN, TELEGRAM, pagePath, type Lang, type Page } from './site';

const META: Record<Page, string> = {
  index: 'meta.index',
  about: 'meta.about',
  learn: 'meta.learn',
  portfolio: 'meta.portfolio',
  contact: 'meta.contact',
  'case-no-website': 'meta.case',
};

// what the page is called in a breadcrumb trail
const CRUMB: Record<Page, Key | null> = {
  index: null,
  about: 'nav.about',
  learn: 'nav.learn',
  portfolio: 'nav.portfolio',
  contact: 'nav.contact',
  'case-no-website': 'case.title',
};

const TYPE: Record<Page, string> = {
  index: 'ProfilePage',
  about: 'AboutPage',
  learn: 'WebPage',
  portfolio: 'CollectionPage',
  contact: 'ContactPage',
  'case-no-website': 'Article',
};

const NAME: Record<Lang, string> = { en: 'Maksym Topol', fr: 'Maksym Topol', ua: 'Максим Топол', ru: 'Максим Топол' };
const ALIASES = ['Maksym Topol', 'Максим Топол', 'Максим Тополь', 'Maxim Topol'];

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const text = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function renderHead(lang: Lang, page: Page, dict: Dict): string {
  const title = dict[`${META[page]}.title` as Key];
  const desc = dict[`${META[page]}.desc` as Key];
  const url = ORIGIN + pagePath(lang, page);
  const home = ORIGIN + pagePath(lang, 'index');
  const crumb = CRUMB[page];

  const person = {
    '@type': 'Person',
    '@id': `${ORIGIN}/#person`,
    name: NAME[lang],
    alternateName: ALIASES.filter((n) => n !== NAME[lang]),
    jobTitle: dict['meta.jobTitle'],
    url: home,
    email: `mailto:${EMAIL}`,
    knowsLanguage: ['en', 'uk', 'ru', 'fr'],
    knowsAbout: ['Machine learning', 'Neural networks', 'Data preparation', 'Large language models', 'Web development'],
    sameAs: [GITHUB, TELEGRAM],
  };
  const personRef = { '@id': person['@id'] };
  // Google only accepts a ProfilePage whose mainEntity is the person itself,
  // so on the home page the person is nested there instead of standing alone
  const isProfile = TYPE[page] === 'ProfilePage';

  const graph: object[] = [
    ...(isProfile ? [] : [person]),
    {
      '@type': 'WebSite',
      '@id': `${home}#website`,
      url: home,
      name: NAME[lang],
      inLanguage: LANG_TAG[lang],
      publisher: personRef,
    },
    {
      '@type': TYPE[page],
      '@id': `${url}#webpage`,
      url,
      ...(page === 'case-no-website' ? { headline: title.split(' - ')[0], author: personRef } : { name: title }),
      description: desc,
      isPartOf: { '@id': `${home}#website` },
      ...(isProfile ? { mainEntity: person } : { about: personRef }),
      inLanguage: LANG_TAG[lang],
    },
  ];
  if (crumb) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: dict['nav.home'], item: home },
        { '@type': 'ListItem', position: 2, name: dict[crumb], item: url },
      ],
    });
  }

  const alternates = LANGS.map(
    (code) => `<link rel="alternate" hreflang="${LANG_TAG[code]}" href="${ORIGIN}${pagePath(code, page)}" />`
  );
  alternates.push(`<link rel="alternate" hreflang="x-default" href="${ORIGIN}${pagePath('en', page)}" />`);

  // "<" inside JSON would let a string close the script tag
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');

  return [
    `<title>${text(title)}</title>`,
    `<meta name="description" content="${attr(desc)}" />`,
    `<link rel="canonical" href="${url}" />`,
    ...alternates,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${attr(title)}" />`,
    `<meta property="og:description" content="${attr(desc)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${ORIGIN}/images/og-image.jpg" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<script type="application/ld+json">${json}</script>`,
  ].join('\n    ');
}
