import { Group, Note, PageIntro } from '../components/Page';
import { WEB_STACK } from '../data/web';
import { useSite } from '../i18n';

export function About() {
  const { t, href } = useSite();
  return (
    <div className="page">
      <PageIntro eyebrow={t('about.eyebrow')} title={t('about.title')} lead={t('about.lead')} />

      <Group index="01" title={t('about.nowTitle')}>
        <div className="notes">
          <Note title={t('about.c1Title')} body={t('about.c1Body')}>
            <a className="link" href={href('index', '#ml')}>
              {t('about.ctaMl')}
            </a>
          </Note>
          <Note title={t('about.c2Title')} body={t('about.c2Body')} />
          <Note title={t('about.c3Title')} body={t('about.c3Body')}>
            <a className="link" href={href('portfolio')}>
              {t('web.all')}
            </a>
          </Note>
        </div>
      </Group>

      <Group index="02" title={t('about.ruleTitle')}>
        <p className="page__text">{t('about.ruleBody')}</p>
      </Group>

      <Group index="03" title={t('about.skillsTitle')}>
        <ul className="chips">
          {WEB_STACK.map((item) => (
            <li className="mono chip" key={item}>
              {item}
            </li>
          ))}
        </ul>
      </Group>
    </div>
  );
}
