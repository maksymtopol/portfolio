import { translations } from './translations.js';

const DEFAULT_LANG = 'en';

// the language is decided by the URL and baked into <html lang> at build time,
// so the BCP 47 tag needs mapping onto the dictionary key
const DICT_BY_TAG = { en: 'en', fr: 'fr', uk: 'ua', ru: 'ru' };

export function getCurrentLanguage() {
  return DICT_BY_TAG[document.documentElement.lang] || DEFAULT_LANG;
}

export function applyLanguage(code) {
  const dict = translations[code] || translations[DEFAULT_LANG];

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    const value = dict[key];
    if (value === undefined) return;
    el.textContent = interpolate(value);
  });

  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    const pairs = el.dataset.i18nAttr.split(',');
    pairs.forEach((pair) => {
      const [attr, key] = pair.split(':').map((s) => s.trim());
      const value = dict[key];
      if (value === undefined) return;
      el.setAttribute(attr, interpolate(value));
    });
  });

  markActiveLanguageItem(code);
}

function interpolate(str) {
  return str.replace('{year}', new Date().getFullYear());
}

function markActiveLanguageItem(code) {
  document.querySelectorAll('.language__block-content-item').forEach((item) => {
    const isActive = item.dataset.lang === code;
    item.classList.toggle('disabled', isActive);
    const link = item.querySelector('.language__block-content-link');
    if (link) {
      link.style.pointerEvents = isActive ? 'none' : '';
    }
  });
}

// the static markup is already translated - this only covers nodes the JS
// injects at runtime, and keeps the dropdown state in sync
export function initLanguage() {
  applyLanguage(getCurrentLanguage());
}
