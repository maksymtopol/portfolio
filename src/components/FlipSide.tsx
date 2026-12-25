import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { flip, lockFront, unlockFront } from '../flip';
import { useSite } from '../i18n';
import { getSession } from '../ml/session';
import { LANG_TAG } from '../site';

// One dimly glowing point of the output plot is a secret button: it turns the screen over, and on the
// back there is a Python editor with the same network in it.
export function FlipSide() {
  const { t, lang } = useSite();
  const neuron = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const busy = useRef(false);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  // the editor is loaded after the first turn, so it cannot make it stumble
  const [editor, setEditor] = useState('');

  const show = async () => {
    // the theme is opening across the page, its picture must not turn
    if (busy.current || open || 'switching' in document.documentElement.dataset) return;
    busy.current = true;
    flushSync(() => setMounted(true));
    getSession().hold(true);
    lockFront();
    back.current!.hidden = false;
    close.current!.focus({ preventScroll: true });
    await flip(back.current!, true);
    // a click during the turn takes the focus away
    close.current!.focus({ preventScroll: true });
    setEditor((src) => src || `/python-editor.html?lang=${LANG_TAG[lang]}&theme=${document.documentElement.dataset.theme}`);
    setOpen(true);
    busy.current = false;
  };

  const hide = async () => {
    if (busy.current) return;
    busy.current = true;
    await flip(back.current!, false);
    unlockFront();
    neuron.current!.focus({ preventScroll: true });
    getSession().hold(false);
    setOpen(false);
    busy.current = false;
  };

  // Changed code survives a change of language, which is a new page, but a
  // reload brings the starting code back.
  useEffect(() => {
    const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (visit?.type !== 'reload') return;
    try {
      for (const key of ['pyed-code-mine', 'pyed-in-mine']) sessionStorage.removeItem(key);
    } catch {
      // storage is off: nothing was kept
    }
  }, []);

  // the editor is a page of its own, it has to be told about a new theme
  const paint = () => {
    const inside = frame.current?.contentDocument?.documentElement;
    if (inside) inside.dataset.theme = document.documentElement.dataset.theme;
  };

  useEffect(() => {
    window.addEventListener('themechange', paint);
    return () => window.removeEventListener('themechange', paint);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    // keys pressed inside the editor stay there, it passes Escape on
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'editor:escape') hide();
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('message', onMessage);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
    };
  }, [open]);

  return (
    <>
      <button type="button" className="neuron" ref={neuron} onClick={show} aria-label={t('flip.open')} />
      {mounted &&
        createPortal(
          <section className="flip" ref={back} aria-label={t('flip.label')} hidden={!open && !busy.current}>
            <header className="flip__bar">
              <p className="flip__line">{t('flip.line')}</p>
              <button type="button" className="flip__close" ref={close} onClick={hide} aria-label={t('flip.close')}>
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                  <path className="flip__lt" d="M8 7l-5 5 5 5" />
                  <path className="flip__slash" d="M13.5 6l-3 12" />
                  <path className="flip__gt" d="M16 7l5 5-5 5" />
                </svg>
              </button>
            </header>
            {editor && (
              <iframe
                className="flip__editor"
                ref={frame}
                src={editor}
                onLoad={paint}
                title={t('flip.editor')}
              />
            )}
          </section>,
          document.body
        )}
    </>
  );
}
