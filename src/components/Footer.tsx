import { useSite, type Key } from '../i18n';

export function Footer() {
  const { t, href } = useSite();
  const items: [Key, string][] = [
    ['nav.ml', href('index', '#ml')],
    ['nav.llm', href('index', '#llm')],
    ['nav.web', href('index', '#web')],
    ['nav.portfolio', href('portfolio')],
    ['nav.learn', href('learn')],
    ['nav.about', href('about')],
    ['nav.contact', href('contact')],
  ];

  return (
    <footer className="footer">
      <nav aria-label={t('a11y.footer')}>
        <ul className="footer__nav">
          {items.map(([key, to]) => (
            <li key={key}>
              <a className="footer__link" href={to}>
                {t(key)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <p className="footer__copy" suppressHydrationWarning>
        {t('footer.copy', { year: new Date().getFullYear() })}
      </p>
      <a className="footer__link" href="#top">
        {t('footer.top')}
      </a>
    </footer>
  );
}
