import { useSite } from '../i18n';
import { LANGS, type Lang } from '../site';
import data from '../data/llm-tokens.json';

interface Sample {
  chars: number;
  count: number;
  tokens: { text: string; ids: number[] }[];
}

const samples = data.samples as Record<Lang, Sample>;

// A sentence the way a language model receives it: split into tokens, each
// with its id. The split comes from scripts/tokenize.mjs, not from a guess.
export function TokenStrip() {
  const { t, lang } = useSite();
  const sample = samples[lang];
  const text = sample.tokens.map((token) => token.text).join('');
  const max = Math.max(...LANGS.map((code) => samples[code].count));

  return (
    <div className="tokens">
      <figure className="tokens__main">
        <figcaption className="mono fig__cap">{t('llm.tokTitle')}</figcaption>
        <p className="visually-hidden">{text}</p>
        <ol className="tok" aria-hidden="true">
          {sample.tokens.map((token, i) => (
            <li className="tok__item" key={i}>
              <span className="tok__text">{token.text.replace(/ /g, '·')}</span>
              <span className="tok__id">{token.ids.join(' ')}</span>
            </li>
          ))}
        </ol>
        <p className="mono tokens__meta">
          {t('llm.tokMeta', { n: sample.count, c: sample.chars, enc: data.encoding })}
        </p>
      </figure>

      <figure className="tokens__cmp">
        <figcaption className="mono fig__cap">{t('llm.cmpTitle')}</figcaption>
        <ul className="cmp">
          {LANGS.map((code) => (
            <li className={code === lang ? 'cmp__row is-current' : 'cmp__row'} key={code}>
              <span className="mono cmp__lang">{code}</span>
              <span className="cmp__track">
                <span className="cmp__bar" style={{ width: `${(samples[code].count / max) * 100}%` }} />
              </span>
              <span className="num cmp__n">{samples[code].count}</span>
            </li>
          ))}
        </ul>
        <p className="mono tokens__note">{t('llm.cmpNote')}</p>
      </figure>
    </div>
  );
}

const box = (x: number, y: number, w: number, h: number, label: string) => (
  <g key={label}>
    <rect x={x} y={y} width={w} height={h} />
    <text x={x + w / 2} y={y + h / 2 + 3}>
      {label}
    </text>
  </g>
);

const Arrow = ({ id }: { id: string }) => (
  <defs>
    <marker id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 0.5L7 4L0 7.5z" fill="currentColor" stroke="none" />
    </marker>
  </defs>
);

// a prompt assembled from named parts
function PromptDiagram({ label }: { label: string }) {
  return (
    <svg className="dir__svg" viewBox="0 0 300 132" role="img" aria-label={label}>
      <Arrow id="arrow-prompt" />
      {['system', 'context', 'task', 'format'].map((name, i) => box(4, 8 + i * 30, 96, 24, name))}
      <path d="M100 20H116V110H100M116 66H150" markerEnd="url(#arrow-prompt)" />
      {box(152, 50, 62, 32, 'model')}
      <path d="M214 66H240" markerEnd="url(#arrow-prompt)" />
      {box(242, 52, 54, 28, 'answer')}
    </svg>
  );
}

// a model calling tools in a loop until it can answer
function AgentDiagram({ label }: { label: string }) {
  return (
    <svg className="dir__svg" viewBox="0 0 300 132" role="img" aria-label={label}>
      <Arrow id="arrow-agent" />
      {box(96, 8, 70, 28, 'model')}
      {box(176, 96, 84, 28, 'tool call')}
      {box(8, 96, 70, 28, 'result')}
      <path d="M166 30C200 40 214 66 216 94" markerEnd="url(#arrow-agent)" />
      <path d="M176 110H80" markerEnd="url(#arrow-agent)" />
      <path d="M42 96C44 62 62 38 94 28" markerEnd="url(#arrow-agent)" />
      <path d="M166 16H238" markerEnd="url(#arrow-agent)" />
      {box(240, 4, 56, 24, 'answer')}
      <text x="202" y="11" className="dir__note">
        done?
      </text>
      <text x="131" y="78" className="dir__note">
        loop
      </text>
    </svg>
  );
}

// fixed steps around one model, with a retry when validation fails
function PipelineDiagram({ label }: { label: string }) {
  const steps: [number, number, string][] = [
    [3, 40, 'input'],
    [55, 54, 'retrieve'],
    [121, 54, 'generate'],
    [187, 54, 'validate'],
    [253, 44, 'output'],
  ];
  return (
    <svg className="dir__svg" viewBox="0 0 300 132" role="img" aria-label={label}>
      <Arrow id="arrow-pipe" />
      {steps.map(([x, w, name]) => box(x, 40, w, 28, name))}
      {[43, 109, 175, 241].map((x) => (
        <path key={x} d={`M${x} 54H${x + 10}`} markerEnd="url(#arrow-pipe)" />
      ))}
      <path d="M214 68V98H148V70" markerEnd="url(#arrow-pipe)" />
      <text x="181" y="112" className="dir__note">
        retry
      </text>
    </svg>
  );
}

export function Directions() {
  const { t } = useSite();
  return (
    <ul className="dirs">
      <li className="dir">
        <PromptDiagram label={t('llm.d1.aria')} />
        <h3 className="dir__title">{t('llm.d1.title')}</h3>
        <p className="dir__body">{t('llm.d1.body')}</p>
      </li>
      <li className="dir">
        <AgentDiagram label={t('llm.d2.aria')} />
        <h3 className="dir__title">{t('llm.d2.title')}</h3>
        <p className="dir__body">{t('llm.d2.body')}</p>
      </li>
      <li className="dir">
        <PipelineDiagram label={t('llm.d3.aria')} />
        <h3 className="dir__title">{t('llm.d3.title')}</h3>
        <p className="dir__body">{t('llm.d3.body')}</p>
      </li>
    </ul>
  );
}
