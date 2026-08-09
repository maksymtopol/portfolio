export function initScrollReveal() {
  const els = document.querySelectorAll('[data-reveal]');
  if (!els.length) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
  );

  // a deep link like portfolio.html#podcast scrolls straight to a card, so show
  // it right away - otherwise the browser aims at a box that is still pushed
  // aside by the reveal transform and lands next to it
  const anchor =
    location.hash && document.getElementById(location.hash.slice(1));
  const landing = anchor && anchor.closest('[data-reveal]');
  if (landing) landing.classList.add('is-visible');

  els.forEach((el) => {
    if (el !== landing) io.observe(el);
  });
}
