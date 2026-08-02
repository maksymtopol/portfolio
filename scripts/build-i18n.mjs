// Generates the translated static pages (/fr/, /ua/, /ru/) from the English
// sources at the repo root plus js-files/i18n/translations.js, and rewrites
// sitemap.xml. Run it after editing any source page or any translation:
//
//   node scripts/build-i18n.mjs
//
// The English pages are the only ones written by hand - everything under the
// language folders is generated and safe to delete.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { translations } from '../js-files/i18n/translations.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://maksymtopol.com';

// dictionary key -> { dir, tag } where tag is the BCP 47 code for <html lang>
const TARGETS = [
  { dict: 'fr', dir: 'fr', tag: 'fr' },
  { dict: 'ua', dir: 'ua', tag: 'uk' },
  { dict: 'ru', dir: 'ru', tag: 'ru' },
];

// page -> the translation keys holding its <title> and description, plus the
// key naming it in a breadcrumb trail
const PAGES = {
  'index.html': { meta: 'meta.index', crumb: null },
  'about.html': { meta: 'meta.about', crumb: 'nav.about' },
  'learn.html': { meta: 'meta.learn', crumb: 'nav.learn' },
  'portfolio.html': { meta: 'meta.portfolio', crumb: 'nav.portfolio' },
  'contact.html': { meta: 'meta.contact', crumb: 'nav.contact' },
  'case-no-website.html': { meta: 'meta.case', crumb: 'case.title' },
};

// relative URLs starting with one of these are assets and need ../ when the
// page moves one level down; everything else is an in-language page link
const ASSETS = /^(\.\/)?(style\.css|script\.js|favicon\.ico|favicon-512\.png|apple-touch-icon\.png|icons\/|images\/|js-files\/|fonts\/)/;

const PERSON_NAME = { en: 'Maksym Topol', fr: 'Maksym Topol', ua: 'Максим Топол', ru: 'Максим Топол' };
const PERSON_ALIASES = ['Maksym Topol', 'Максим Топол', 'Максим Тополь', 'Maxim Topol'];

const pageUrl = (dir, page) => {
  const prefix = dir ? `/${dir}/` : '/';
  return page === 'index.html' ? `${ORIGIN}${prefix}` : `${ORIGIN}${prefix}${page}`;
};

const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const escapeText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const interpolate = (s) => s.replace('{year}', new Date().getFullYear());

// attribute values in these pages never contain < or >, so a plain negated
// class keeps the tag match linear - alternating over quoted runs backtracks
function translateText(html, dict, stats) {
  return html.replace(
    /<(\w+)([^<>]*\bdata-i18n="([^"]+)"[^<>]*)>([\s\S]*?)<\/\1\s*>/g,
    (match, tag, attrs, key, body) => {
      if (body.includes('<')) throw new Error(`data-i18n="${key}" wraps nested markup`);
      const value = dict[key];
      if (value === undefined) throw new Error(`missing translation: ${key}`);
      stats.text += 1;
      return `<${tag}${attrs}>${escapeText(interpolate(value))}</${tag}>`;
    }
  );
}

function translateAttrs(html, dict, stats) {
  return html.replace(/<\w+[^<>]*\bdata-i18n-attr="([^"]+)"[^<>]*>/g, (tag, spec) => {
    let out = tag;
    for (const pair of spec.split(',')) {
      const [attr, key] = pair.split(':').map((s) => s.trim());
      const value = dict[key];
      if (value === undefined) throw new Error(`missing translation: ${key}`);
      stats.attr += 1;
      const re = new RegExp(`\\b${attr}="[^"]*"`);
      if (!re.test(out)) throw new Error(`no ${attr}= to translate for ${key}`);
      out = out.replace(re, `${attr}="${escapeAttr(interpolate(value))}"`);
    }
    return out;
  });
}

function rewriteAssetPaths(html) {
  return html.replace(/\b(href|src|data-full|data-live)="([^"]+)"/g, (match, attr, value) =>
    ASSETS.test(value) ? `${attr}="../${value.replace(/^\.\//, '')}"` : match
  );
}

function rewriteLanguageMenu(html, target, page) {
  const items = [
    { dict: 'en', dir: '', tag: 'en', label: 'EN' },
    ...TARGETS.map((t) => ({ ...t, label: t.dir.toUpperCase() })),
  ];

  return html.replace(
    /^([ \t]*)<ul([^<>]*class="language__block-content-list"[^<>]*)>[\s\S]*?<\/ul>/m,
    (match, pad, attrs) => {
      const body = items
        .map((item) => {
          if (item.dict === target.dict) {
            return `${pad}  <li class="language__block-content-item disabled" data-lang="${item.dict}">\n${pad}    ${item.label}\n${pad}  </li>`;
          }
          const slug = page === 'index.html' ? '' : page;
          const href = item.dir ? `/${item.dir}/${slug}` : `/${slug}`;
          return (
            `${pad}  <li class="language__block-content-item" data-lang="${item.dict}">\n` +
            `${pad}    <a href="${href}" class="language__block-content-link" hreflang="${item.tag}">${item.label}</a>\n` +
            `${pad}  </li>`
          );
        })
        .join('\n');
      return `${pad}<ul${attrs}>\n${body}\n${pad}</ul>`;
    }
  );
}

function localizeJsonLd(node, target, dict, page) {
  if (Array.isArray(node)) return node.map((n) => localizeJsonLd(n, target, dict, page));
  if (node === null || typeof node !== 'object') return node;

  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (typeof value === 'string' && value.startsWith(`${ORIGIN}/`)) {
      out[key] = value.replace(`${ORIGIN}/`, `${ORIGIN}/${target.dir}/`);
    } else {
      out[key] = localizeJsonLd(value, target, dict, page);
    }
  }

  if (out.inLanguage) out.inLanguage = target.tag;
  if (out.jobTitle) out.jobTitle = dict['meta.jobTitle'];

  const type = out['@type'];
  const name = PERSON_NAME[target.dict];

  if (type === 'Person') {
    out.name = name;
    out.alternateName = PERSON_ALIASES.filter((n) => n !== name);
  }
  if (type === 'WebSite') out.name = name;
  if (['ProfilePage', 'AboutPage', 'WebPage', 'CollectionPage', 'ContactPage'].includes(type)) {
    out.name = dict[`${PAGES[page].meta}.title`];
    out.description = dict[`${PAGES[page].meta}.desc`];
  }
  if (type === 'Article') {
    out.headline = dict[`${PAGES[page].meta}.title`].split(' - ')[0];
    out.description = dict[`${PAGES[page].meta}.desc`];
  }
  if (type === 'BreadcrumbList') {
    out.itemListElement = out.itemListElement.map((item) =>
      item.position === 1
        ? { ...item, name: dict['nav.home'] }
        : { ...item, name: dict[PAGES[page].crumb] }
    );
  }

  return out;
}

function translateJsonLd(html, target, dict, page) {
  return html.replace(
    /^([ \t]*)<script type="application\/ld\+json">\n([\s\S]*?)\n[ \t]*<\/script>/gm,
    (match, pad, body) => {
      const data = localizeJsonLd(JSON.parse(body), target, dict, page);
      const json = JSON.stringify(data, null, 2)
        .split('\n')
        .map((l) => `${pad}  ${l}`)
        .join('\n');
      return `${pad}<script type="application/ld+json">\n${json}\n${pad}</script>`;
    }
  );
}

function build(page, target) {
  const dict = translations[target.dict];
  const meta = PAGES[page].meta;
  const url = pageUrl(target.dir, page);
  const stats = { text: 0, attr: 0 };

  let html = readFileSync(resolve(ROOT, page), 'utf8');

  // prettier wraps long attribute lists onto their own lines, so every pattern
  // below has to tolerate a newline wherever the source has a space
  const expect = {
    text: (html.match(/data-i18n="/g) || []).length,
    attr: (html.match(/data-i18n-attr="/g) || []).length,
  };

  html = translateJsonLd(html, target, dict, page);
  html = html.replace(/<html lang="en">/, `<html lang="${target.tag}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeText(dict[`${meta}.title`])}</title>`);

  for (const [pattern, value] of [
    [/(<meta\s+name="description"\s+content=)"[^"]*"/, dict[`${meta}.desc`]],
    [/(<meta\s+property="og:title"\s+content=)"[^"]*"/, dict[`${meta}.title`]],
    [/(<meta\s+property="og:description"\s+content=)"[^"]*"/, dict[`${meta}.desc`]],
    [/(<meta\s+property="og:url"\s+content=)"[^"]*"/, url],
    [/(<link\s+rel="canonical"\s+href=)"[^"]*"/, url],
  ]) {
    if (!pattern.test(html)) throw new Error(`${page}: nothing matched ${pattern}`);
    html = html.replace(pattern, `$1"${escapeAttr(value)}"`);
  }

  html = translateAttrs(html, dict, stats);
  html = translateText(html, dict, stats);
  html = rewriteLanguageMenu(html, target, page);
  html = rewriteAssetPaths(html);

  if (stats.text !== expect.text || stats.attr !== expect.attr) {
    throw new Error(
      `${target.dir}/${page}: translated ${stats.text}/${expect.text} texts, ` +
        `${stats.attr}/${expect.attr} attributes`
    );
  }

  const dir = resolve(ROOT, target.dir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, page), html);
  return stats;
}

function writeSitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [];
  for (const dir of ['', ...TARGETS.map((t) => t.dir)]) {
    for (const page of Object.keys(PAGES)) urls.push(pageUrl(dir, page));
  }
  const body = urls
    .map((loc) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)
    .join('\n');
  writeFileSync(
    resolve(ROOT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
  );
  console.log(`sitemap.xml - ${urls.length} urls`);
}

for (const target of TARGETS) {
  for (const page of Object.keys(PAGES)) {
    const stats = build(page, target);
    console.log(`${target.dir}/${page} - ${stats.text} texts, ${stats.attr} attributes`);
  }
}
writeSitemap();
