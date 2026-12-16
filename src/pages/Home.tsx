import type { ReactNode } from 'react';
import { Channels } from '../components/Channels';
import { Hero } from '../components/Hero';
import { Directions, TokenStrip } from '../components/Llm';
import { ProjectCard } from '../components/ProjectCard';
import { WORKS } from '../data/web';
import { useSite } from '../i18n';

function Section({ id, index, title, lead, children }: { id: string; index: string; title: string; lead: string; children: ReactNode }) {
  return (
    <section className={`sec sec--${id}`} id={id} aria-labelledby={`${id}-title`}>
      <header className="sec__head">
        <span className="mono sec__index">{index}</span>
        <h2 className="sec__title" id={`${id}-title`}>
          {title}
        </h2>
        <p className="sec__lead">{lead}</p>
      </header>
      {children}
    </section>
  );
}

export function Home() {
  const { t, href } = useSite();

  return (
    <>
      <Hero />

      <Section id="ml" index="02" title={t('ml.title')} lead={t('ml.lead')}>
        <ProjectCard />
        <article className="spec spec--empty">
          <header className="spec__head">
            <span className="mono spec__num">02</span>
            <h3 className="spec__name">{t('ml.next.name')}</h3>
          </header>
          <p className="spec__blank">{t('ml.next.body')}</p>
        </article>
      </Section>

      <Section id="llm" index="03" title={t('llm.title')} lead={t('llm.lead')}>
        <TokenStrip />
        <Directions />
      </Section>

      <Section id="web" index="04" title={t('web.title')} lead={t('web.lead')}>
        <div className="webc">
          <div className="webc__stack">
            <h3 className="mono webc__label">{t('web.stack')}</h3>
            <ul className="stack">
              {[t('web.s1'), t('web.s2'), 'Elementor', 'SCSS', 'JavaScript', 'TypeScript', 'React'].map((item, i) => (
                <li className="stack__item" key={item}>
                  <span className="num stack__n">{String(i + 1).padStart(2, '0')}</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="webc__works">
            <h3 className="mono webc__label">{t('web.works')}</h3>
            <ul className="minis">
              {WORKS.slice(0, 3).map((work) => (
                <li key={work.id}>
                  <a className="mini" href={href('portfolio', `#${work.id}`)}>
                    <span className="mini__frame">
                      <img className="mini__img" src={work.thumb} alt={t(work.alt)} width="1200" height="900" loading="lazy" />
                    </span>
                    <span className="mono mini__cat">{t(work.cat)}</span>
                    <span className="mini__name">{t(work.name)}</span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="webc__links">
              <a className="link" href={href('portfolio')}>
                {t('web.all')}
              </a>
              <a className="link" href={href('learn')}>
                {t('web.process')}
              </a>
            </p>
          </div>
        </div>
      </Section>

      <Section id="contact" index="05" title={t('cta.title')} lead={t('cta.lead')}>
        <div className="cta">
          <Channels />
          <a className="btn" href={href('contact')}>
            {t('cta.form')}
          </a>
        </div>
      </Section>
    </>
  );
}
