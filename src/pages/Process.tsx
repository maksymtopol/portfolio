import { Callout, Flow, Group, Note, PageIntro } from '../components/Page';
import { useSite, type Key } from '../i18n';

const USUAL: Key[] = ['learn.usual1', 'learn.usual2', 'learn.usual3', 'learn.usual4'];

// how the web projects are run - the page keeps its old address, learn.html
export function Process() {
  const { t, href } = useSite();
  return (
    <div className="page">
      <PageIntro
        eyebrow={t('learn.eyebrow')}
        title={t('learn.title')}
        lead={t('learn.lead')}
        back={
          <a className="mono page__back" href={href('index', '#web')}>
            {t('learn.back')}
          </a>
        }
      />

      <Group index="01" title={t('learn.currentTitle')}>
        <div className="compare">
          <div className="compare__col compare__col--usual">
            <h3 className="mono compare__label">{t('learn.usualLabel')}</h3>
            <ul className="compare__list">
              {USUAL.map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          </div>
          <div className="compare__col">
            <h3 className="mono compare__label">{t('learn.mineLabel')}</h3>
            <Flow
              steps={[
                [t('learn.flow1Title'), t('learn.flow1Body')],
                [t('learn.flow2Title'), t('learn.flow2Body')],
                [t('learn.flow3Title'), t('learn.flow3Body')],
                [t('learn.flow4Title'), t('learn.flow4Body')],
              ]}
            />
          </div>
        </div>
      </Group>

      <Group index="02" title={t('learn.notesTitle')}>
        <div className="notes">
          <Note title={t('learn.q1Title')} body={t('learn.q1Body')} />
          <Note title={t('learn.q2Title')} body={t('learn.q2Body')} />
          <Note title={t('learn.q3Title')} body={t('learn.q3Body')} />
        </div>
      </Group>

      <Group index="03" title={t('learn.caseTitle')}>
        <Note title={t('learn.caseNoteTitle')} body={t('learn.caseNoteBody')}>
          <a className="link" href={href('case-no-website')}>
            {t('learn.caseNoteLink')}
          </a>
        </Note>
      </Group>

      <Callout title={t('learn.ctaTitle')} body={t('learn.ctaBody')} link={t('learn.ctaLink')} to={href('contact')} />
    </div>
  );
}
