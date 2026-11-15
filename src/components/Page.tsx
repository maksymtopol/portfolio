import type { ReactNode } from 'react';

// shared furniture of the inner pages

export function PageIntro({ eyebrow, title, lead, back }: { eyebrow: string; title: string; lead: string; back?: ReactNode }) {
  return (
    <header className="page__intro">
      {back}
      <p className="mono page__eyebrow">{eyebrow}</p>
      <h1 className="page__title">{title}</h1>
      <p className="page__lead">{lead}</p>
    </header>
  );
}

export function Group({ index, title, children }: { index: string; title: string; children: ReactNode }) {
  return (
    <section className="group">
      <h2 className="group__title">
        <span className="mono group__index">{index}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Note({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <article className="note">
      <h3 className="note__title">{title}</h3>
      <p className="note__body">{body}</p>
      {children}
    </article>
  );
}

export function Flow({ steps }: { steps: [string, string][] }) {
  return (
    <ol className="flow">
      {steps.map(([title, body], i) => (
        <li className="flow__step" key={title}>
          <span className="num flow__num">{String(i + 1).padStart(2, '0')}</span>
          <div>
            <h3 className="flow__title">{title}</h3>
            <p className="flow__body">{body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Callout({ title, body, link, to }: { title: string; body: string; link: string; to: string }) {
  return (
    <section className="callout">
      <h2 className="callout__title">{title}</h2>
      <p className="callout__body">{body}</p>
      <a className="btn" href={to}>
        {link}
      </a>
    </section>
  );
}
