import type { Key } from '../i18n';

export interface Work {
  // anchor on the portfolio page
  id: string;
  cat: Key;
  name: Key;
  desc: Key;
  // what the screenshot shows, for screen readers
  alt: Key;
  thumb: string;
  full: string;
  live: string;
}

const work = (id: string, n: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10, file: string, live: string): Work => ({
  id,
  cat: `portfolio.p${n}.cat`,
  name: `portfolio.p${n}.name`,
  desc: `portfolio.p${n}.desc`,
  alt: `portfolio.p${n}.alt`,
  thumb: `/images/work/${file}-thumb.jpg`,
  full: `/images/work/${file}-full.jpg`,
  live,
});

export const WORKS: Work[] = [
  work('delice', 6, 'delice', 'https://delicepaindepices.fr/'),
  work('kropp', 3, 'kropp-wp', 'https://kroppfitness.infinityfreeapp.com/'),
  work('umbral', 7, 'umbral', 'https://umbral-es.vercel.app'),
  work('orvale', 9, 'orvale', 'https://orvale.infinityfreeapp.com/'),
  work('solea', 10, 'solea', 'https://solea-estates.infinityfreeapp.com/'),
  work('corsen', 1, 'corsen', 'https://maksymtopol.github.io/e-commerce/'),
  work('podcast', 2, 'podcast', 'https://maksymtopol.github.io/podcast-site/'),
  work('magazine', 4, 'magazine', 'https://maksymtopol.github.io/henrik-magazine/'),
  work('coffee', 5, 'coffee', 'https://maksymtopol.github.io/coffee-shop/'),
  work('saumruh', 8, 'saumruh', 'https://maksymtopol.github.io/saumruh-landing/'),
];

export const WEB_STACK = ['HTML', 'CSS / Sass', 'JavaScript', 'TypeScript', 'React', 'WordPress', 'Elementor', 'Git'];
