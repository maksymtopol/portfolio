import { useEffect, useRef, useState } from 'react';
import { useSite, type Key } from '../i18n';
import { CONFIG } from '../ml/engine';
import { bindReadouts } from '../ml/readouts';
import { drawField, drawTile, layoutEdges, updateEdges, type FieldView } from '../ml/render';
import { getSession, useRunStatus, type Draw } from '../ml/session';
import { FlipSide } from './FlipSide';
import { RunControls } from './RunControls';

const SIZES = CONFIG.sizes;
// resolution of the little activation maps inside the units
const G = 18;

const LAYERS: [Key, string][] = [
  ['net.in', 'x ∈ ℝ²'],
  ['net.h1', 'W₁ ∈ ℝ⁸ˣ² · tanh'],
  ['net.h2', 'W₂ ∈ ℝ⁸ˣ⁸ · tanh'],
  ['net.out', 'W₃ ∈ ℝ¹ˣ⁸ · σ'],
];

export function Hero() {
  const { t, href } = useSite();
  const status = useRunStatus();
  const root = useRef<HTMLElement>(null);
  const net = useRef<HTMLDivElement>(null);
  const edges = useRef<SVGSVGElement>(null);
  const field = useRef<HTMLCanvasElement>(null);
  const probeOut = useRef<HTMLParagraphElement>(null);
  const [summary, setSummary] = useState('');

  useEffect(() => {
    const session = getSession();
    const netEl = net.current!;
    const svg = edges.current!;
    const out = field.current!;
    // the secret point lies over the canvas and must not cut the crosshair off
    const unit = out.parentElement!;
    const probeEl = probeOut.current!;

    const layers = SIZES.map((_, l) => Array.from(netEl.querySelectorAll(`[data-layer="${l}"] .unit`)));
    const tiles = layers
      .slice(0, -1)
      .map((units) => units.map((unit) => unit.querySelector('canvas') as HTMLCanvasElement));
    const acts = SIZES.slice(0, -1).map((n) => Array.from({ length: n }, () => new Float32Array(G * G)));
    const write = bindReadouts(root.current!);
    const idle = probeEl.textContent ?? '';

    let lines = layoutEdges(svg, layers);
    let view: FieldView | null = null;
    let probe: { x: number; y: number } | null = null;

    const draw: Draw = (run, pal) => {
      updateEdges(lines, run.net, pal);
      run.activations(G, acts);
      tiles.forEach((row, l) => row.forEach((canvas, j) => drawTile(canvas, acts[l][j], G, pal)));
      view = drawField(out, run, pal, { leader: 'p = 0.5', probe });
      write(run);
      if (probe) {
        const p = run.net.forward(probe.x, probe.y);
        const cls = t(p >= 0.5 ? 'net.class1' : 'net.class0');
        probeEl.textContent = `f(${probe.x.toFixed(2)}, ${probe.y.toFixed(2)}) = ${p.toFixed(3)} → ${cls}`;
      } else {
        probeEl.textContent = idle;
      }
    };

    const detach = session.attach(netEl, draw);

    // the layout flips from a row to a column on narrow screens
    const resize = new ResizeObserver(() => {
      lines = layoutEdges(svg, layers);
      draw(session.run, session.pal);
    });
    resize.observe(netEl);

    // pointing at the output asks the model for a prediction there
    const ask = (event: PointerEvent) => {
      const box = out.getBoundingClientRect();
      probe = view ? view.toWorld(event.clientX - box.left, event.clientY - box.top) : null;
      draw(session.run, session.pal);
    };
    const leave = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      probe = null;
      draw(session.run, session.pal);
    };
    unit.addEventListener('pointermove', ask);
    unit.addEventListener('pointerdown', ask);
    unit.addEventListener('pointerleave', leave);

    return () => {
      detach();
      resize.disconnect();
      unit.removeEventListener('pointermove', ask);
      unit.removeEventListener('pointerdown', ask);
      unit.removeEventListener('pointerleave', leave);
    };
    // t never changes while a page is open (a new language is a new page),
    // so the instruments are wired once
  }, []);

  // one spoken line when the run ends, instead of a number every frame
  useEffect(() => {
    if (status !== 'done') return;
    const run = getSession().run;
    setSummary(t('run.summary', { epochs: run.epoch, acc: `${(run.accuracy * 100).toFixed(1)}%` }));
  }, [status]);

  return (
    <section className="hero" ref={root}>
      <div className="hero__text">
        <p className="mono hero__tag">{t('hero.tag')}</p>
        <h1 className="hero__title">
          <span>{t('hero.titleA')}</span>
          {/* data-alt reserves room for the longer line, so nothing jumps when training ends */}
          <span className="hero__title-b" data-alt={t('hero.titleDone')}>
            <span>{t(status === 'done' ? 'hero.titleDone' : 'hero.titleLive')}</span>
          </span>
        </h1>
        <p className="hero__lead">{t('hero.lead')}</p>
        <div className="hero__actions">
          <a className="btn" href={href('index', '#ml')}>
            {t('hero.ctaMl')}
          </a>
          <a className="btn btn--ghost" href={href('index', '#contact')}>
            {t('hero.ctaContact')}
          </a>
        </div>

        <dl className="tb">
          <div className="tb__cell tb__cell--spec">
            <dt className="mono">{t('run.model')}</dt>
            <dd>MLP 2-8-8-1</dd>
          </div>
          <div className="tb__cell tb__cell--spec">
            <dt className="mono">{t('run.params')}</dt>
            <dd>105</dd>
          </div>
          <div className="tb__cell">
            <dt className="mono">{t('run.epoch')}</dt>
            <dd>
              <span data-out="epoch">000</span>/{CONFIG.epochs}
            </dd>
          </div>
          <div className="tb__cell">
            <dt className="mono">{t('run.loss')}</dt>
            <dd data-out="loss">-</dd>
          </div>
          <div className="tb__cell">
            <dt className="mono">{t('run.acc')}</dt>
            <dd data-out="acc">-</dd>
          </div>
          <div className="tb__cell tb__cell--spec">
            <dt className="mono">{t('run.opt')}</dt>
            <dd>SGD, lr {CONFIG.lr}</dd>
          </div>
          <div className="tb__row">
            <RunControls status={status} />
          </div>
        </dl>
        <p className="visually-hidden" role="status">
          {summary}
        </p>
      </div>

      <div className="hero__rig">
        <p className="visually-hidden">{t('net.ariaNet')}</p>
        <div className="net" ref={net}>
          <svg className="net__edges" ref={edges} aria-hidden="true" />
          {SIZES.map((n, l) => {
            const last = l === SIZES.length - 1;
            return (
              <div key={l} className={last ? 'net__out' : 'net__col'} data-layer={l}>
                <span className="mono net__lab">
                  <b>{t(LAYERS[l][0])}</b> {LAYERS[l][1]}
                </span>
                {last ? (
                  <div className="unit unit--out">
                    <canvas ref={field} role="img" aria-label={t('net.ariaOut')} />
                    <FlipSide />
                  </div>
                ) : (
                  Array.from({ length: n }, (_, j) => (
                    <div key={j} className="unit">
                      <canvas aria-hidden="true" />
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>

        <ul className="mono legend">
          <li className="key">
            <svg width="22" height="8" aria-hidden="true">
              <path d="M0 4h22" stroke="var(--c1)" strokeWidth="3" />
            </svg>
            {t('net.pos')}
          </li>
          <li className="key">
            <svg width="22" height="8" aria-hidden="true">
              <path d="M0 4h22" stroke="var(--c0)" strokeWidth="3" />
            </svg>
            {t('net.neg')}
          </li>
          <li>{t('net.thick')}</li>
          <li>{t('net.tile')}</li>
          <li className="key">
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <circle cx="5" cy="5" r="3.5" fill="none" stroke="var(--c0)" strokeWidth="1.5" />
            </svg>
            {t('net.class0')}
          </li>
          <li className="key">
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="var(--c1)" strokeWidth="1.5" />
            </svg>
            {t('net.class1')}
          </li>
        </ul>
        <p className="num hero__probe" ref={probeOut}>
          {t('net.probeIdle')}
        </p>
      </div>
    </section>
  );
}
