import type { Key } from '../i18n';

export interface Work {
  // anchor on the portfolio page
  id: string;
  cat: Key;
  name: Key;
  desc: Key;
  thumb: string;
  full: string;
  live: string;
  alt: string;
}

const work = (id: string, n: 1 | 2 | 3 | 4 | 5, file: string, live: string, alt: string): Work => ({
  id,
  cat: `portfolio.p${n}.cat`,
  name: `portfolio.p${n}.name`,
  desc: `portfolio.p${n}.desc`,
  thumb: `/images/work/${file}-thumb.jpg`,
  full: `/images/work/${file}-full.jpg`,
  live,
  alt,
});

export const WORKS: Work[] = [
  work('corsen', 1, 'corsen', 'https://maksymtopol.github.io/e-commerce/', 'Corsen - monochrome fashion store'),
  work('podcast', 2, 'podcast', 'https://maksymtopol.github.io/podcast-site/', 'Resonator - podcast site with an audio player'),
  work('kropp', 3, 'kropp', 'https://maksymtopol.github.io/kropp-fitness/', 'Kropp Fitness - multipage fitness site'),
  work('magazine', 4, 'magazine', 'https://maksymtopol.github.io/henrik-magazine/', 'Henrik magazine - editorial magazine layout'),
  work('coffee', 5, 'coffee', 'https://maksymtopol.github.io/coffee-shop/', 'Early Birds - coffee shop online store'),
];

export const WEB_STACK = ['HTML', 'CSS / Sass', 'JavaScript', 'TypeScript', 'React', 'WordPress', 'Elementor', 'Git'];
