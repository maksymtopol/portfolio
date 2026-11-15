import { Callout, Flow, Group, Note, PageIntro } from '../components/Page';
import { useSite } from '../i18n';

export function CaseNoWebsite() {
  const { t, href } = useSite();
  return (
    <div className="page">
      <PageIntro
        eyebrow={t('case.eyebrow')}
        title={t('case.title')}
        lead={t('case.lead')}
        back={
          <a className="mono page__back" href={href('learn')}>
            ← {t('nav.learn')}
          </a>
        }
      />

      <Group index="01" title={t('case.requestTitle')}>
        <Note title={t('case.requestNoteTitle')} body={t('case.requestNoteBody')} />
      </Group>

      <Group index="02" title={t('case.foundTitle')}>
        <div className="notes">
          <Note title={t('case.q1Title')} body={t('case.q1Body')} />
          <Note title={t('case.q2Title')} body={t('case.q2Body')} />
          <Note title={t('case.q3Title')} body={t('case.q3Body')} />
        </div>
      </Group>

      <Group index="03" title={t('case.recTitle')}>
        <Flow
          steps={[
            [t('case.rec1Title'), t('case.rec1Body')],
            [t('case.rec2Title'), t('case.rec2Body')],
            [t('case.rec3Title'), t('case.rec3Body')],
          ]}
        />
      </Group>

      <Group index="04" title={t('case.costTitle')}>
        <Note title={t('case.costNoteTitle')} body={t('case.costNoteBody')} />
      </Group>

      <Callout title={t('case.ctaTitle')} body={t('case.ctaBody')} link={t('case.ctaLink')} to={href('contact')} />
    </div>
  );
}
