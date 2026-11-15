import type { Run } from './engine';

// Numbers that change every epoch are written straight into the DOM instead
// of going through React state: 60 updates a second, no re-render.
// Markup opts in with data-out="epoch | loss | acc | cm0..cm3".
export function bindReadouts(root: Element): (run: Run) => void {
  const pick = (name: string) => Array.from(root.querySelectorAll<HTMLElement>(`[data-out="${name}"]`));
  const set = (els: HTMLElement[], text: string) => {
    for (const el of els) if (el.textContent !== text) el.textContent = text;
  };
  const epoch = pick('epoch');
  const loss = pick('loss');
  const acc = pick('acc');
  const cm = [0, 1, 2, 3].map((i) => pick(`cm${i}`));

  return (run) => {
    const n = run.lossTrain.length;
    set(epoch, String(run.epoch).padStart(3, '0'));
    set(loss, n ? run.lossTrain[n - 1].toFixed(3) : '-');
    set(acc, `${(run.accuracy * 100).toFixed(1)}%`);
    run.confusion.forEach((v, i) => set(cm[i], String(v)));
  };
}
