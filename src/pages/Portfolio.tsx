import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Callout, Group, PageIntro } from '../components/Page';
import { WORKS, type Work } from '../data/web';
import { useSite } from '../i18n';

// the full-page screenshot of a project, scrollable, with a link to the live site
function Lightbox({ work, onClose }: { work: Work; onClose: () => void }) {
  const { t } = useSite();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const onBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialog.current) dialog.current?.close();
  };

  return (
    <dialog className="lightbox" ref={dialog} onClose={onClose} onClick={onBackdrop} aria-label={t(work.name)}>
      <button type="button" className="lightbox__close" aria-label={t('lightbox.close')} onClick={() => dialog.current?.close()}>
        ×
      </button>
      <div className="lightbox__scroll">
        <img className="lightbox__image" src={work.full} alt={t(work.alt)} />
        <div className="lightbox__end">
          <p>{t('lightbox.endText')}</p>
          <a className="btn" href={work.live} target="_blank" rel="noopener noreferrer">
            {t('lightbox.live')}
          </a>
        </div>
      </div>
    </dialog>
  );
}

export function Portfolio() {
  const { t, href } = useSite();
  const [open, setOpen] = useState<Work | null>(null);

  return (
    <div className="page">
      <PageIntro
        eyebrow={t('portfolio.eyebrow')}
        title={t('portfolio.title')}
        lead={t('portfolio.lead')}
        back={
          <a className="mono page__back" href={href('index', '#web')}>
            {t('learn.back')}
          </a>
        }
      />

      <Group index="01" title={t('portfolio.groupTitle')}>
        <ul className="works">
          {WORKS.map((work) => (
            <li key={work.id} id={work.id} className="works__item">
              {/* without JS the link still opens the screenshot */}
              <a
                className="work"
                href={work.full}
                onClick={(event) => {
                  event.preventDefault();
                  setOpen(work);
                }}
              >
                <span className="work__frame">
                  <img className="work__img" src={work.thumb} alt={t(work.alt)} width="1200" height="900" loading="lazy" />
                </span>
                <span className="mono work__cat">{t(work.cat)}</span>
                <h3 className="work__name">{t(work.name)}</h3>
                <p className="work__desc">{t(work.desc)}</p>
              </a>
            </li>
          ))}
        </ul>
      </Group>

      <Group index="02" title={t('portfolio.groupTitle2')}>
        <a className="note note--link" href={href('case-no-website')}>
          <span className="mono">{t('portfolio.case.cat')}</span>
          <h3 className="note__title">{t('portfolio.case.name')}</h3>
          <p className="note__body">{t('portfolio.case.desc')}</p>
          <span className="link">{t('portfolio.case.link')}</span>
        </a>
      </Group>

      <Callout title={t('portfolio.ctaTitle')} body={t('portfolio.ctaBody')} link={t('portfolio.ctaLink')} to={href('contact')} />

      {open && <Lightbox work={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
