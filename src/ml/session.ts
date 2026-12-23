// One training run shared by every view on the page (the hero network, the
// project card). The loop only runs while one of those views is on screen.
import { useSyncExternalStore } from 'react';
import { Run } from './engine';
import { readPalette, type Palette } from './render';

export type Status = 'training' | 'paused' | 'done';
export type Draw = (run: Run, pal: Palette) => void;

interface View {
  draw: Draw;
  visible: boolean;
}

class Session {
  run = new Run(42);
  pal = readPalette();
  // reduced motion: train synchronously and show the finished state
  readonly isStatic = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private playing = true;
  // the page is turned over: the run waits, its status stays as it was
  private held = false;
  private raf = 0;
  private slow = false;
  private views = new Map<Element, View>();
  private subs = new Set<() => void>();
  private status: Status = 'training';
  private io: IntersectionObserver | null = null;

  constructor() {
    if (this.isStatic) this.finish();
    if ('IntersectionObserver' in window) {
      this.io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const view = this.views.get(entry.target);
            if (!view) continue;
            view.visible = entry.isIntersecting;
            if (view.visible) view.draw(this.run, this.pal);
          }
          this.wake();
        },
        { threshold: 0.05 }
      );
    }
    document.addEventListener('visibilitychange', () => this.wake());
    window.addEventListener('themechange', () => {
      this.pal = readPalette();
      this.redraw();
    });
  }

  // `el` being on screen keeps the training going; `draw` paints it
  attach(el: Element, draw: Draw): () => void {
    const view: View = { draw, visible: !this.io };
    this.views.set(el, view);
    this.io?.observe(el);
    draw(this.run, this.pal);
    this.wake();
    return () => {
      this.views.delete(el);
      this.io?.unobserve(el);
    };
  }

  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  };

  getStatus = () => this.status;

  toggle(): void {
    this.playing = !this.playing;
    this.sync();
    this.wake();
  }

  hold(on: boolean): void {
    this.held = on;
    this.wake();
  }

  retrain(): void {
    this.run = new Run((Math.random() * 1e9) | 0);
    this.playing = true;
    if (this.isStatic) this.finish();
    this.sync();
    this.redraw();
    this.wake();
  }

  redraw(): void {
    for (const view of this.views.values()) if (view.visible) view.draw(this.run, this.pal);
  }

  private finish(): void {
    while (!this.run.done) this.run.step();
    this.sync();
  }

  private sync(): void {
    const next: Status = this.run.done ? 'done' : this.playing ? 'training' : 'paused';
    if (next === this.status) return;
    this.status = next;
    this.subs.forEach((fn) => fn());
  }

  private anyVisible(): boolean {
    for (const view of this.views.values()) if (view.visible) return true;
    return false;
  }

  private wake(): void {
    if (!this.raf && !this.run.done) this.raf = requestAnimationFrame(this.frame);
  }

  private frame = () => {
    this.raf = 0;
    if (!this.playing || this.held || document.hidden || this.run.done || !this.anyVisible()) return;
    // the theme is opening across the screen: hold the epoch, keep its frames
    if ('switching' in document.documentElement.dataset) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    const t0 = performance.now();
    this.run.step();
    // on a slow device paint every other epoch so the page stays responsive
    if (!this.slow || this.run.epoch % 2 === 0 || this.run.done) this.redraw();
    if (performance.now() - t0 > 14) this.slow = true;
    this.sync();
    if (!this.run.done) this.raf = requestAnimationFrame(this.frame);
  };
}

let instance: Session | null = null;

// browser only - call it from effects and event handlers
export function getSession(): Session {
  return (instance ??= new Session());
}

const subscribe = (fn: () => void) => getSession().subscribe(fn);
const getStatus = () => getSession().getStatus();
const getServerStatus = (): Status => 'training';

export function useRunStatus(): Status {
  return useSyncExternalStore(subscribe, getStatus, getServerStatus);
}
