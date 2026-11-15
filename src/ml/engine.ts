// A seeded dataset and a tiny MLP with hand-written backpropagation.
// No dependencies - this is the whole "framework" behind the hero.

export type Rand = () => number;
// [x1, x2, class]
export type Point = [number, number, number];

export function makeRng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rand: Rand): number {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

// two interleaved half-circles - not linearly separable, so the boundary has
// to bend while the net trains
export function makeMoons(n: number, noise: number, rand: Rand): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const cls = i % 2;
    const t = rand() * Math.PI;
    const x = cls === 0 ? Math.cos(t) : 1 - Math.cos(t);
    const y = cls === 0 ? Math.sin(t) : 0.5 - Math.sin(t);
    pts.push([x + gauss(rand) * noise, y + gauss(rand) * noise, cls]);
  }
  for (let i = pts.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pts[i], pts[j]] = [pts[j], pts[i]];
  }
  return pts;
}

export class MLP {
  readonly sizes: number[];
  readonly L: number;
  // W[l] is row-major: W[l][j * nin + i] connects unit i of layer l to unit j of layer l + 1
  readonly W: Float64Array[] = [];
  readonly b: Float64Array[] = [];
  // activations of every layer after the last forward pass
  readonly a: Float64Array[];
  readonly params: number;
  private gW: Float64Array[] = [];
  private gb: Float64Array[] = [];
  private vW: Float64Array[] = [];
  private vb: Float64Array[] = [];
  private d: Float64Array[];

  constructor(sizes: number[], rand: Rand) {
    this.sizes = sizes;
    this.L = sizes.length - 1;
    this.a = sizes.map((s) => new Float64Array(s));
    this.d = sizes.map((s) => new Float64Array(s));
    let params = 0;
    for (let l = 0; l < this.L; l++) {
      const nin = sizes[l];
      const nout = sizes[l + 1];
      const limit = Math.sqrt(6 / (nin + nout));
      const w = new Float64Array(nin * nout);
      for (let k = 0; k < w.length; k++) w[k] = (rand() * 2 - 1) * limit;
      this.W.push(w);
      this.b.push(new Float64Array(nout));
      this.gW.push(new Float64Array(nin * nout));
      this.gb.push(new Float64Array(nout));
      this.vW.push(new Float64Array(nin * nout));
      this.vb.push(new Float64Array(nout));
      params += nin * nout + nout;
    }
    this.params = params;
  }

  // returns p(class 1)
  forward(x0: number, x1: number): number {
    const a = this.a;
    a[0][0] = x0;
    a[0][1] = x1;
    for (let l = 0; l < this.L; l++) {
      const nin = this.sizes[l];
      const nout = this.sizes[l + 1];
      const w = this.W[l];
      const inp = a[l];
      const out = a[l + 1];
      const last = l === this.L - 1;
      for (let j = 0; j < nout; j++) {
        let z = this.b[l][j];
        const row = j * nin;
        for (let i = 0; i < nin; i++) z += w[row + i] * inp[i];
        out[j] = last ? 1 / (1 + Math.exp(-z)) : Math.tanh(z);
      }
    }
    return a[this.L][0];
  }

  // accumulates dLoss/dparams for the sample that was just fed forward
  // (binary cross-entropy, so the output delta is simply p - y)
  backward(y: number): void {
    const { a, d, L } = this;
    d[L][0] = a[L][0] - y;
    for (let l = L - 1; l >= 0; l--) {
      const nin = this.sizes[l];
      const nout = this.sizes[l + 1];
      const w = this.W[l];
      const gw = this.gW[l];
      const gb = this.gb[l];
      const dl = d[l + 1];
      const inp = a[l];
      const dprev = d[l];
      if (l > 0) dprev.fill(0);
      for (let j = 0; j < nout; j++) {
        const dj = dl[j];
        const row = j * nin;
        gb[j] += dj;
        for (let i = 0; i < nin; i++) {
          gw[row + i] += dj * inp[i];
          if (l > 0) dprev[i] += w[row + i] * dj;
        }
      }
      if (l > 0) for (let i = 0; i < nin; i++) dprev[i] *= 1 - inp[i] * inp[i];
    }
  }

  // SGD with momentum over the gradients accumulated since the last call
  update(lr: number, momentum: number, batch: number): void {
    for (let l = 0; l < this.L; l++) {
      const w = this.W[l];
      const gw = this.gW[l];
      const vw = this.vW[l];
      for (let k = 0; k < w.length; k++) {
        vw[k] = momentum * vw[k] - (lr * gw[k]) / batch;
        w[k] += vw[k];
        gw[k] = 0;
      }
      const b = this.b[l];
      const gb = this.gb[l];
      const vb = this.vb[l];
      for (let k = 0; k < b.length; k++) {
        vb[k] = momentum * vb[k] - (lr * gb[k]) / batch;
        b[k] += vb[k];
        gb[k] = 0;
      }
    }
  }
}

const bce = (p: number, y: number) => -Math.log(Math.max(y ? p : 1 - p, 1e-9));

export const CONFIG = {
  sizes: [2, 8, 8, 1],
  nTrain: 200,
  nTest: 100,
  noise: 0.2,
  lr: 0.006,
  momentum: 0.9,
  batch: 20,
  epochs: 300,
  // the plots show [-domain, domain] on both axes
  domain: 2.7,
};

export type Config = typeof CONFIG;

export class Run {
  readonly cfg: Config;
  readonly net: MLP;
  readonly train: Point[];
  readonly test: Point[];
  epoch = 0;
  done = false;
  lossTrain: number[] = [];
  lossTest: number[] = [];
  acc: number[] = [];
  // tn, fp, fn, tp on the test split
  confusion = [0, 0, 0, 0];
  readonly initialAcc: number;
  private rand: Rand;
  private order: number[];

  constructor(seed: number, cfg: Config = CONFIG) {
    this.cfg = cfg;
    this.rand = makeRng(seed);
    const raw = makeMoons(cfg.nTrain + cfg.nTest, cfg.noise, this.rand);

    // standardise with the train split's statistics only
    const mean = [0, 0];
    const std = [0, 0];
    for (let i = 0; i < cfg.nTrain; i++) { mean[0] += raw[i][0]; mean[1] += raw[i][1]; }
    mean[0] /= cfg.nTrain;
    mean[1] /= cfg.nTrain;
    for (let i = 0; i < cfg.nTrain; i++) { std[0] += (raw[i][0] - mean[0]) ** 2; std[1] += (raw[i][1] - mean[1]) ** 2; }
    std[0] = Math.sqrt(std[0] / cfg.nTrain);
    std[1] = Math.sqrt(std[1] / cfg.nTrain);
    const all = raw.map((p): Point => [(p[0] - mean[0]) / std[0], (p[1] - mean[1]) / std[1], p[2]]);

    this.train = all.slice(0, cfg.nTrain);
    this.test = all.slice(cfg.nTrain);
    this.net = new MLP(cfg.sizes, this.rand);
    this.order = this.train.map((_, i) => i);
    this.initialAcc = this.evaluate().acc;
  }

  // the latest test accuracy, or the untrained one before the first epoch
  get accuracy(): number {
    return this.acc.length ? this.acc[this.acc.length - 1] : this.initialAcc;
  }

  private evaluate(): { loss: number; acc: number } {
    let loss = 0;
    const c = [0, 0, 0, 0];
    for (const p of this.test) {
      const out = this.net.forward(p[0], p[1]);
      loss += bce(out, p[2]);
      c[p[2] * 2 + (out >= 0.5 ? 1 : 0)] += 1;
    }
    this.confusion = c;
    return { loss: loss / this.test.length, acc: (c[0] + c[3]) / this.test.length };
  }

  // one epoch: a shuffled pass over the train split in mini-batches
  step(): void {
    if (this.done) return;
    const { cfg, net, order, train } = this;
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      const t = order[i];
      order[i] = order[j];
      order[j] = t;
    }
    let loss = 0;
    for (let s = 0; s < order.length; s += cfg.batch) {
      const end = Math.min(s + cfg.batch, order.length);
      for (let k = s; k < end; k++) {
        const p = train[order[k]];
        loss += bce(net.forward(p[0], p[1]), p[2]);
        net.backward(p[2]);
      }
      net.update(cfg.lr, cfg.momentum, end - s);
    }
    this.epoch += 1;
    const ev = this.evaluate();
    this.lossTrain.push(loss / train.length);
    this.lossTest.push(ev.loss);
    this.acc.push(ev.acc);
    if (this.epoch >= cfg.epochs) this.done = true;
  }

  // p(class 1) sampled on a g x g lattice over the plot domain, row 0 = top
  field(g: number, out: Float32Array): Float32Array {
    const R = this.cfg.domain;
    for (let r = 0; r < g; r++) {
      const y = R - (2 * R * r) / (g - 1);
      for (let c = 0; c < g; c++) out[r * g + c] = this.net.forward(-R + (2 * R * c) / (g - 1), y);
    }
    return out;
  }

  // the same lattice for every unit of every layer: out[layer][unit]
  activations(g: number, out: Float32Array[][]): Float32Array[][] {
    const R = this.cfg.domain;
    const a = this.net.a;
    for (let r = 0; r < g; r++) {
      const y = R - (2 * R * r) / (g - 1);
      for (let c = 0; c < g; c++) {
        this.net.forward(-R + (2 * R * c) / (g - 1), y);
        for (let l = 0; l < out.length; l++) {
          for (let j = 0; j < out[l].length; j++) out[l][j][r * g + c] = a[l][j];
        }
      }
    }
    return out;
  }
}
