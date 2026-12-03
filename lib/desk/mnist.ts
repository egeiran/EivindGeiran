/* Nettet fra mnist.eivindgeiran.no: 784 → 128 → 10, sigmoid i begge lag, lagret
   som float16. Forbehandlingen er den samme som der: sifferet beskjæres, skaleres
   til 20 piksler og legges med tyngdepunktet i midten av 28×28. */

export interface Model {
  W1: Float32Array;
  b1: Float32Array;
  W2: Float32Array;
  b2: Float32Array;
}

export interface Prediction {
  digit: number;
  out: number[];
  hidden: Float32Array;
}

function half(bits: number): number {
  const sign = bits & 0x8000 ? -1 : 1;
  const e = (bits >> 10) & 31;
  const f = bits & 1023;
  return e ? sign * 2 ** (e - 15) * (1 + f / 1024) : sign * 2 ** -14 * (f / 1024);
}

let cached: Promise<Model> | null = null;

export function loadModel(): Promise<Model> {
  cached ??= fetch("/models/mnist-784-128-10.f16")
    .then((r) => {
      if (!r.ok) throw new Error(`vektene svarte ${r.status}`);
      return r.arrayBuffer();
    })
    .then((buf) => {
      const v = new DataView(buf);
      const part = (at: number, n: number) =>
        Float32Array.from({ length: n }, (_, i) => half(v.getUint16((at + i) * 2, true)));
      return {
        W1: part(0, 100352),
        b1: part(100352, 128),
        W2: part(100480, 1280),
        b2: part(101760, 10),
      };
    })
    .catch((err) => {
      // Neste forsøk skal få prøve på nytt.
      cached = null;
      throw err;
    });
  return cached;
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

export function predict(m: Model, x: Float32Array): Prediction {
  const hidden = Float32Array.from(m.b1);
  const out = Array.from(m.b2);
  // Et tegnet siffer er for det meste tomt, så nullene hoppes over.
  for (let i = 0; i < 784; i++)
    if (x[i]) for (let j = 0; j < 128; j++) hidden[j] += x[i] * m.W1[i * 128 + j];
  for (let j = 0; j < 128; j++) {
    hidden[j] = sigmoid(hidden[j]);
    for (let k = 0; k < 10; k++) out[k] += hidden[j] * m.W2[j * 10 + k];
  }
  let digit = 0;
  for (let k = 0; k < 10; k++) {
    out[k] = sigmoid(out[k]);
    if (out[k] > out[digit]) digit = k;
  }
  return { digit, out, hidden };
}

/** Fra tegneflaten (hvite streker på gjennomsiktig) til 784 verdier, eller null. */
export function toInput(cv: HTMLCanvasElement): Float32Array | null {
  const n = cv.width;
  const g = cv.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  const px = g.getImageData(0, 0, n, n).data;
  const d = new Float32Array(n * n);
  let x0 = n;
  let y0 = n;
  let x1 = -1;
  let y1 = -1;
  for (let i = 0; i < n * n; i++) {
    d[i] = px[i * 4 + 3] / 255;
    if (d[i] <= 0.02) continue;
    const x = i % n;
    const y = (i / n) | 0;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const s = 20 / Math.max(bw, bh);
  const w = Math.max(1, Math.round(bw * s));
  const h = Math.max(1, Math.round(bh * s));
  const small = new Float32Array(w * h);
  let mass = 0;
  let cx = 0;
  let cy = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ax = x0 + (x * bw) / w;
      const bx = x0 + ((x + 1) * bw) / w;
      const ay = y0 + (y * bh) / h;
      const by = y0 + ((y + 1) * bh) / h;
      let sum = 0;
      let wt = 0;
      for (let v = Math.floor(ay); v < Math.ceil(by) && v < n; v++)
        for (let u = Math.floor(ax); u < Math.ceil(bx) && u < n; u++) {
          const k =
            (Math.min(u + 1, bx) - Math.max(u, ax)) * (Math.min(v + 1, by) - Math.max(v, ay));
          if (k <= 0) continue;
          sum += d[v * n + u] * k;
          wt += k;
        }
      const v = (small[y * w + x] = wt ? sum / wt : 0);
      mass += v;
      cx += v * x;
      cy += v * y;
    }
  if (!mass) return null;
  const ox = Math.round(14 - cx / mass);
  const oy = Math.round(14 - cy / mass);
  const out = new Float32Array(784);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const X = x + ox;
      const Y = y + oy;
      if (X >= 0 && X < 28 && Y >= 0 && Y < 28) out[Y * 28 + X] = small[y * w + x];
    }
  return out;
}
