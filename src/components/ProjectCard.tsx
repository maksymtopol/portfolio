import { useEffect, useRef } from 'react';
import { useSite } from '../i18n';
import { CONFIG } from '../ml/engine';
import { bindReadouts } from '../ml/readouts';
import { drawLoss, drawMatrix } from '../ml/render';
import { getSession, useRunStatus, type Draw } from '../ml/session';
import { SOURCE } from '../site';
import { RunControls } from './RunControls';

const SIZES = CONFIG.sizes;
const SHAPES = ['W₁ ∈ ℝ⁸ˣ²', 'W₂ ∈ ℝ⁸ˣ⁸', 'W₃ ∈ ℝ¹ˣ⁸'];

// The hero's model written up as a specification. The figures on the right
// are wired to the same training run as the hero, not to saved numbers.
export function ProjectCard() {
  const { t } = useSite();
  const status = useRunStatus();
  const root = useRef<HTMLElement>(null);
  const loss = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const session = getSession();
    const el = root.current!;
    const mats = Array.from(el.querySelectorAll<HTMLCanvasElement>('.mat__grid canvas'));
    const write = bindReadouts(el);

    const draw: Draw = (run, pal) => {
      write(run);
      drawLoss(loss.current!, run, pal);
      mats.forEach((canvas, l) => drawMatrix(canvas, run.net.W[l], SIZES[l + 1], SIZES[l], pal));
    };

    const detach = session.attach(el, draw);
    const resize = new ResizeObserver(() => draw(session.run, session.pal));
    resize.observe(el);
    return () => {
      detach();
      resize.disconnect();
    };
  }, []);

  return (
    <article className="spec" ref={root}>
      <header className="spec__head">
        <span className="mono spec__num">01</span>
        <h3 className="spec__name">{t('ml.p1.name')}</h3>
        <span className="mono spec__kind">{t('ml.p1.kind')}</span>
      </header>

      <dl className="spec__table">
        <div className="spec__row">
          <dt className="mono">{t('spec.task')}</dt>
          <dd>{t('ml.p1.task')}</dd>
        </div>
        <div className="spec__row">
          <dt className="mono">{t('spec.data')}</dt>
          <dd>{t('ml.p1.data')}</dd>
        </div>
        <div className="spec__row">
          <dt className="mono">{t('spec.model')}</dt>
          <dd>{t('ml.p1.model')}</dd>
        </div>
        <div className="spec__row">
          <dt className="mono">{t('spec.training')}</dt>
          <dd>{t('ml.p1.training')}</dd>
        </div>
        <div className="spec__row">
          <dt className="mono">{t('spec.result')}</dt>
          <dd>
            <span className="spec__metric">
              <span className="num" data-out="acc">
                -
              </span>{' '}
              <span className="mono">
                {t('run.acc')} · {t('run.epoch')} <span data-out="epoch">000</span>/{CONFIG.epochs}
              </span>
            </span>
            {t('ml.p1.result')}
          </dd>
        </div>
        <div className="spec__row spec__row--foot">
          <a className="link" href={SOURCE} target="_blank" rel="noopener noreferrer">
            {t('spec.source')}
          </a>
          <RunControls status={status} />
        </div>
      </dl>

      <div className="spec__figs">
        <figure className="fig">
          <figcaption className="mono fig__cap">{t('ml.cm')}</figcaption>
          <table className="cm">
            <thead>
              <tr>
                <td />
                <th scope="col" className="mono">
                  {t('ml.cmPred')} 0
                </th>
                <th scope="col" className="mono">
                  {t('ml.cmPred')} 1
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="mono">
                  {t('ml.cmTrue')} 0
                </th>
                <td className="cm__cell cm__cell--hit" data-out="cm0">
                  -
                </td>
                <td className="cm__cell" data-out="cm1">
                  -
                </td>
              </tr>
              <tr>
                <th scope="row" className="mono">
                  {t('ml.cmTrue')} 1
                </th>
                <td className="cm__cell" data-out="cm2">
                  -
                </td>
                <td className="cm__cell cm__cell--hit" data-out="cm3">
                  -
                </td>
              </tr>
            </tbody>
          </table>
        </figure>

        <figure className="fig">
          <figcaption className="mono fig__cap">{t('ml.loss')}</figcaption>
          <div className="fig__plot">
            <canvas ref={loss} role="img" aria-label={t('ml.lossAria')} />
          </div>
        </figure>

        <figure className="fig fig--wide">
          <figcaption className="mono fig__cap">
            {t('ml.shapes')} - {t('net.pos')} / {t('net.neg')}
          </figcaption>
          <div className="mats">
            <span className="mono mats__io">x ∈ ℝ²</span>
            {SHAPES.map((label, l) => (
              <div className="mats__step" key={label}>
                <span className="mats__arrow" aria-hidden="true">
                  →
                </span>
                <div className="mat">
                  <div
                    className="mat__grid"
                    style={{ aspectRatio: `${SIZES[l]} / ${SIZES[l + 1]}`, ['--cols' as string]: SIZES[l] }}
                  >
                    <canvas aria-hidden="true" />
                  </div>
                  <span className="mono mat__dim">{label}</span>
                </div>
              </div>
            ))}
            <div className="mats__step">
              <span className="mats__arrow" aria-hidden="true">
                →
              </span>
              <span className="mono mats__io">ŷ ∈ (0, 1)</span>
            </div>
          </div>
        </figure>
      </div>
    </article>
  );
}
