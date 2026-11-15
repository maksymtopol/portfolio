// Last step of `npm run build`: renders every page in every language to its
// own static HTML file in dist/ and writes sitemap.xml.
//
//   dist/index.html, dist/about.html ... dist/fr/index.html, dist/ru/contact.html ...
//
// The pages are complete without JavaScript; the bundle then hydrates them.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = resolve(ROOT, 'dist');
const SSR = resolve(ROOT, 'dist-ssr');

const { render, LANGS, LANG_TAG, ORIGIN, PAGES, pagePath } = await import(
  pathToFileURL(resolve(SSR, 'entry-server.js')).href
);

const template = readFileSync(resolve(DIST, 'index.html'), 'utf8');
for (const marker of ['<html lang="en">', '<!--head-->', '<!--app-->']) {
  if (!template.includes(marker)) throw new Error(`index.html lost its ${marker} marker`);
}

const urls = [];
for (const lang of LANGS) {
  for (const page of PAGES) {
    const { html, head } = render(lang, page);
    const path = pagePath(lang, page);
    const file = resolve(DIST, `.${path.endsWith('/') ? `${path}index.html` : path}`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(
      file,
      template
        .replace('<html lang="en">', `<html lang="${LANG_TAG[lang]}">`)
        .replace('<!--head-->', () => head)
        .replace('<!--app-->', () => html)
    );
    urls.push(ORIGIN + path);
  }
}

const today = new Date().toISOString().slice(0, 10);
const entries = urls.map((loc) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`).join('\n');
writeFileSync(
  resolve(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
);

rmSync(SSR, { recursive: true, force: true });
console.log(`prerendered ${urls.length} pages, sitemap.xml - ${urls.length} urls`);
