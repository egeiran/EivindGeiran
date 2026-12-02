"use client";

import { useEffect, useRef, useState } from "react";
import { QUESTIONS, type Demo, type DeskCopy } from "@/lib/desk/copy";
import type { Lang } from "@/lib/types";
import styles from "./Learn.module.css";

/* Boka: spørsmål på høyre side, og en figur på venstre som man kan ta i. Riktig
   svar kjører figuren på nytt, så man ser hvorfor. */

type Pt = [number, number];
const CURVE = "#d9ff63";
const COLORS = ["#d9ff63", "#ff8f5a", "#7fd4ff", "#ffd1f3", "#b9a2ff", "#f4f1e8"];

/** Lerret som følger størrelsen sin, i skarp oppløsning. */
function useCanvas(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const paint = useRef(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== w * 2 || c.height !== h * 2) {
      c.width = w * 2;
      c.height = h * 2;
    }
    g.setTransform(2, 0, 0, 2, 0, 0);
    drawRef.current(g, w, h);
  });
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ro = new ResizeObserver(() => paint.current());
    ro.observe(c);
    return () => ro.disconnect();
  }, []);
  return [ref, paint.current] as const;
}

/** Pekeren i lerretets egne enheter. Flaten kan være skalert av 3D-scenen. */
function local(e: React.PointerEvent<HTMLCanvasElement>): Pt {
  const r = e.currentTarget.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
}

/* ---------- Gradient descent ---------- */

const X = 3;
const Y = 2.1;
const WELLS = [
  [1.5, 0.5, 1.25, 0.6],
  [-1.6, -0.5, 0.95, 0.45],
  [-0.2, 1.1, 0.5, 0.25],
];

function loss([x, y]: Pt): number {
  let v = 0.1 * x * x + 0.9 * y * y + 1.2;
  for (const [a, b, d, s] of WELLS) v -= d * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / s);
  return v;
}

function grad([x, y]: Pt): Pt {
  let gx = 0.2 * x;
  let gy = 1.8 * y;
  for (const [a, b, d, s] of WELLS) {
    const e = (d * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / s) * 2) / s;
    gx += (x - a) * e;
    gy += (y - b) * e;
  }
  return [gx, gy];
}

interface Ball {
  path: Pt[];
  color: string;
  t: number;
  state: "run" | "done" | "gone";
}

const MAX_STEPS = 70;

function Descent({ demo, t, run }: { demo: Extract<Demo, { kind: "descent" }>; t: DeskCopy; run: number }) {
  const [rate, setRate] = useState(demo.rate);
  const [read, setRead] = useState("");
  const balls = useRef<Ball[]>([]);
  const map = useRef<HTMLCanvasElement | null>(null);
  const still = useRef(false);

  const [ref, paint] = useCanvas((g, w, h) => {
    // Landskapet tegnes én gang og kopieres inn.
    if (!map.current || map.current.width !== w || map.current.height !== h) {
      const m = document.createElement("canvas");
      m.width = w;
      m.height = h;
      const mg = m.getContext("2d");
      if (!mg) return;
      const img = mg.createImageData(w, h);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const v = loss([((i / w) * 2 - 1) * X, ((j / h) * 2 - 1) * Y]);
          const q = Math.min(1, v / 5);
          const line = Math.abs(((v * 3.4) % 1) - 0.5) > 0.46 ? 46 : 0;
          const k = (j * w + i) * 4;
          img.data[k] = 34 + q * 78 + line;
          img.data[k + 1] = 12 + q * 26 + line * 0.7;
          img.data[k + 2] = 74 + q * 120 + line;
          img.data[k + 3] = 255;
        }
      mg.putImageData(img, 0, 0);
      map.current = m;
    }
    g.drawImage(map.current, 0, 0, w, h);
    const px = (p: Pt): Pt => [((p[0] / X + 1) / 2) * w, ((p[1] / Y + 1) / 2) * h];
    for (const b of balls.current) {
      const n = Math.floor(b.t);
      const f = b.t - n;
      const a = b.path[Math.min(n, b.path.length - 1)];
      const c = b.path[Math.min(n + 1, b.path.length - 1)];
      const at = px([a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f]);
      g.strokeStyle = b.color;
      g.lineWidth = 2;
      g.globalAlpha = 0.75;
      g.beginPath();
      b.path.slice(0, n + 1).forEach((p, i) => {
        const q = px(p);
        if (i) g.lineTo(...q);
        else g.moveTo(...q);
      });
      g.lineTo(...at);
      g.stroke();
      g.fillStyle = b.color;
      for (const p of b.path.slice(0, n + 1)) {
        g.beginPath();
        g.arc(...px(p), 2.6, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(...at, 9, 0, 7);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.75)";
      g.beginPath();
      g.arc(at[0] - 3, at[1] - 3, 2.6, 0, 7);
      g.fill();
    }
  });

  const drop = (p: Pt, r: number) => {
    const path: Pt[] = [p];
    let state: Ball["state"] = "run";
    for (let i = 0; i < MAX_STEPS; i++) {
      const a = path[path.length - 1];
      const d = grad(a);
      const b: Pt = [a[0] - r * d[0], a[1] - r * d[1]];
      path.push(b);
      if (Math.abs(b[0]) > X * 1.5 || Math.abs(b[1]) > Y * 1.5) {
        state = "gone";
        break;
      }
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.004) break;
    }
    balls.current.push({
      path,
      color: COLORS[balls.current.length % COLORS.length],
      t: still.current ? path.length - 1 : 0,
      state: state === "gone" ? "gone" : "run",
    });
    if (balls.current.length > 6) balls.current.shift();
  };

  useEffect(() => {
    still.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setRate(demo.rate);
    balls.current = [];
    for (const b of demo.balls) drop(b, demo.rate);
    let raf = 0;
    let last = 0;
    const loop = (ts: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
      last = ts;
      for (const b of balls.current) b.t = Math.min(b.path.length - 1, b.t + dt * 9);
      const b = balls.current[balls.current.length - 1];
      if (b) {
        const i = Math.min(b.path.length - 1, Math.floor(b.t));
        const gone = b.state === "gone" && b.t >= b.path.length - 1;
        setRead(gone ? t.diverged : t.stepLoss(i, loss(b.path[i]).toFixed(2)));
      }
      paint();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // `run` starter samme demo på nytt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, run]);

  return (
    <div className={styles.fig}>
      <canvas
        ref={ref}
        className={styles.canvas}
        style={{ cursor: "crosshair" }}
        aria-label={t.dropHint}
        onPointerDown={(e) => {
          const [u, v] = local(e);
          drop([(u * 2 - 1) * X, (v * 2 - 1) * Y], rate);
        }}
      />
      <div className={styles.ctl}>
        <label>
          <span>
            {t.rate} <output>{rate.toFixed(2)}</output>
          </span>
          <input
            type="range"
            min={Math.log(0.02)}
            max={Math.log(1.3)}
            step={0.01}
            value={Math.log(rate)}
            onChange={(e) => {
              const r = Math.exp(+e.target.value);
              setRate(r);
              // Samme startpunkter med den nye raten, så man ser forskjellen.
              const starts = balls.current.map((b) => b.path[0]);
              balls.current = [];
              for (const s of starts) drop(s, r);
            }}
          />
        </label>
        <p>
          <span>{t.dropHint}</span>
          <output>{read}</output>
        </p>
      </div>
    </div>
  );
}

/* ---------- Over- og undertilpasning ---------- */

const TRUE = (x: number) => Math.sin(2.6 * x + 0.4) * 0.62 + 0.25 * x;
const TRAIN: Pt[] = [-0.95, -0.8, -0.66, -0.5, -0.36, -0.2, -0.05, 0.14, 0.3, 0.47, 0.62, 0.78, 0.94].map(
  (x, i) => [x, TRUE(x) + [0.2, -0.16, 0.05, -0.2, 0.17, 0.12, -0.18, 0.15, -0.06, -0.19, 0.2, -0.05, -0.16][i]]
);
const VAL: Pt[] = [-0.88, -0.58, -0.28, 0.05, 0.22, 0.55, 0.7, 0.87].map((x, i) => [
  x,
  TRUE(x) + [-0.09, 0.1, -0.07, 0.08, 0.09, -0.08, 0.06, 0.1][i],
]);
const MAX_DEGREE = 12;

/** Tsjebysjov-polynomer: holder ligningene stabile også for høye grader. */
function basis(x: number, n: number): number[] {
  const b = [1, x];
  for (let i = 2; i <= n; i++) b.push(2 * x * b[i - 1] - b[i - 2]);
  return b.slice(0, n + 1);
}

function fit(pts: Pt[], degree: number, lambda: number): number[] {
  const n = degree + 1;
  const A = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0));
  for (const [x, y] of pts) {
    const b = basis(x, degree);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) A[i][j] += b[i] * b[j];
      A[i][n] += b[i] * y;
    }
  }
  // Konstantleddet straffes ikke. Det lille tillegget holder matrisa inverterbar.
  for (let i = 0; i < n; i++) A[i][i] += (i ? lambda * (1 + i * i * 0.12) : 0) + 1e-7;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    for (let r = 0; r < n; r++) {
      if (r === i || !A[i][i]) continue;
      const f = A[r][i] / A[i][i];
      for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c];
    }
  }
  return A.map((r, i) => r[n] / (r[i] || 1));
}

const evaluate = (w: number[], x: number) =>
  basis(x, w.length - 1).reduce((s, b, i) => s + b * w[i], 0);
const mse = (w: number[], pts: Pt[]) =>
  pts.reduce((s, [x, y]) => s + (evaluate(w, x) - y) ** 2, 0) / pts.length;

function Fit({ demo, t }: { demo: Extract<Demo, { kind: "fit" }>; t: DeskCopy }) {
  const [degree, setDegree] = useState(demo.degree);
  const [lambda, setLambda] = useState(demo.lambda);
  const [pts, setPts] = useState<Pt[]>(TRAIN);
  const shown = useRef<number[] | null>(null);
  const drag = useRef(-1);
  useEffect(() => {
    setDegree(demo.degree);
    setLambda(demo.lambda);
    setPts(TRAIN);
  }, [demo]);

  const w = fit(pts, degree, lambda);
  const errs = Array.from({ length: MAX_DEGREE }, (_, i) => {
    const v = fit(pts, i + 1, lambda);
    return [mse(v, pts), mse(v, VAL)];
  });

  const [ref, paint] = useCanvas((g, W, H) => {
    const top = H * 0.72;
    const sx = (x: number) => ((x + 1.06) / 2.12) * W;
    const sy = (y: number) => top / 2 - y * top * 0.4;
    g.fillStyle = "#140c22";
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(185,162,255,.12)";
    g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      g.beginPath();
      g.moveTo((W * i) / 8, 0);
      g.lineTo((W * i) / 8, top);
      g.moveTo(0, (top * i) / 8);
      g.lineTo(W, (top * i) / 8);
      g.stroke();
    }
    // Den sanne kurven, svakt.
    g.setLineDash([3, 6]);
    g.strokeStyle = "rgba(244,241,248,.35)";
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= 80; i++) {
      const x = -1.06 + (2.12 * i) / 80;
      if (i) g.lineTo(sx(x), sy(TRUE(x)));
      else g.moveTo(sx(x), sy(TRUE(x)));
    }
    g.stroke();
    g.setLineDash([]);
    const ys = shown.current ?? [];
    g.save();
    g.beginPath();
    g.rect(0, 0, W, top);
    g.clip();
    // Avstanden fra kurven til punktene.
    g.lineWidth = 1.5;
    const near = (x: number) => ys[Math.round(((x + 1.06) / 2.12) * 160)] ?? 0;
    for (const [list, c] of [
      [pts, "rgba(217,255,99,.4)"],
      [VAL, "rgba(255,143,90,.5)"],
    ] as const) {
      g.strokeStyle = c;
      for (const [x, y] of list) {
        g.beginPath();
        g.moveTo(sx(x), sy(y));
        g.lineTo(sx(x), sy(near(x)));
        g.stroke();
      }
    }
    g.strokeStyle = CURVE;
    g.lineWidth = 3;
    g.beginPath();
    ys.forEach((y, i) => {
      const p: Pt = [(i / 160) * W, sy(y)];
      if (i) g.lineTo(...p);
      else g.moveTo(...p);
    });
    g.stroke();
    g.restore();
    for (const [x, y] of pts) {
      g.fillStyle = CURVE;
      g.beginPath();
      g.arc(sx(x), sy(y), 6.5, 0, 7);
      g.fill();
    }
    g.lineWidth = 2.5;
    g.strokeStyle = "#ff8f5a";
    for (const [x, y] of VAL) {
      g.fillStyle = "#140c22";
      g.beginPath();
      g.arc(sx(x), sy(y), 6, 0, 7);
      g.fill();
      g.stroke();
    }
    // Feilen for hver grad, med den valgte markert.
    const y0 = top + 14;
    const h = H - y0 - 12;
    const ex = (i: number) => 14 + (i / (MAX_DEGREE - 1)) * (W - 28);
    const ey = (v: number) => y0 + h - Math.min(1, Math.sqrt(v) / 0.62) * h;
    g.fillStyle = "rgba(185,162,255,.16)";
    g.fillRect(ex(degree - 1) - 11, y0 - 4, 22, h + 8);
    for (const k of [0, 1]) {
      g.strokeStyle = k ? "#ff8f5a" : CURVE;
      g.lineWidth = 2;
      g.beginPath();
      errs.forEach((e, i) => {
        if (i) g.lineTo(ex(i), ey(e[k]));
        else g.moveTo(ex(i), ey(e[k]));
      });
      g.stroke();
      g.fillStyle = g.strokeStyle;
      g.beginPath();
      g.arc(ex(degree - 1), ey(errs[degree - 1][k]), 5, 0, 7);
      g.fill();
    }
  });

  // Kurven glir til den nye tilpasningen i stedet for å hoppe.
  useEffect(() => {
    const goal = Array.from({ length: 161 }, (_, i) => evaluate(w, -1.06 + (2.12 * i) / 160));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!shown.current || still) {
      shown.current = goal;
      paint();
      return;
    }
    let raf = 0;
    let n = 0;
    const loop = () => {
      const s = shown.current;
      if (!s) return;
      for (let i = 0; i < s.length; i++) s[i] += (goal[i] - s[i]) * 0.2;
      paint();
      if (++n < 32) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [degree, lambda, pts]);

  return (
    <div className={styles.fig}>
      <canvas
        ref={ref}
        className={styles.canvas}
        style={{ cursor: "grab" }}
        aria-label={t.dragHint}
        onPointerDown={(e) => {
          const [u, v] = local(e);
          const x = u * 2.12 - 1.06;
          const y = (0.5 - v / 0.72) / 0.4;
          let best = 0.16;
          pts.forEach((p, i) => {
            const d = Math.hypot(p[0] - x, p[1] - y);
            if (d < best) {
              best = d;
              drag.current = i;
            }
          });
          if (drag.current >= 0) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const i = drag.current;
          if (i < 0) return;
          const [, v] = local(e);
          const y = Math.max(-1.2, Math.min(1.2, (0.5 - v / 0.72) / 0.4));
          setPts((p) => p.map((q, j) => (j === i ? [q[0], y] : q)));
        }}
        onPointerUp={() => {
          drag.current = -1;
        }}
        onPointerCancel={() => {
          drag.current = -1;
        }}
      />
      <div className={styles.ctl}>
        <div className={styles.pair}>
          <label>
            <span>
              {t.degree} <output>{degree}</output>
            </span>
            <input
              type="range"
              min={1}
              max={MAX_DEGREE}
              step={1}
              value={degree}
              onChange={(e) => setDegree(+e.target.value)}
            />
          </label>
          <label>
            <span>
              {t.lambda} <output>{lambda.toFixed(2)}</output>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={Math.sqrt(lambda)}
              onChange={(e) => setLambda((+e.target.value) ** 2)}
            />
          </label>
        </div>
        <p>
          <span className={styles.tr}>
            {t.train} {mse(w, pts).toFixed(3)}
          </span>
          <span className={styles.va}>
            {t.val} {mse(w, VAL).toFixed(3)}
          </span>
        </p>
      </div>
    </div>
  );
}

export default function Learn({ t, lang }: { t: DeskCopy; lang: Lang }) {
  const [n, setN] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const q = QUESTIONS[n];
  const demo = done ? q.after : q.demo;
  return (
    <div className={styles.spread}>
      <div className={styles.left}>
        {demo.kind === "descent" ? (
          <Descent key={`${n}d`} demo={demo} t={t} run={n} />
        ) : (
          <Fit key="fit" demo={demo} t={t} />
        )}
      </div>
      <div className={styles.right}>
        <p className={styles.top}>
          <span>{q.chapter[lang]}</span>
          <span>{t.of(n + 1, QUESTIONS.length)}</span>
        </p>
        <h3 className={styles.q}>{q.text[lang]}</h3>
        <div className={styles.opts}>
          {q.options[lang].map((o, i) => (
            <button
              key={`${n}-${i}`}
              type="button"
              data-r={done && i === q.right ? "yes" : wrong.includes(i) ? "no" : undefined}
              onClick={() => {
                if (done) return;
                if (i === q.right) setDone(true);
                else setWrong((w) => [...w, i]);
              }}
            >
              {o}
            </button>
          ))}
        </div>
        <p className={styles.why} aria-live="polite">
          {done ? q.why[lang] : wrong.length ? t.wrong : ""}
        </p>
        {done ? (
          <button
            type="button"
            className={styles.next}
            onClick={() => {
              setN((n + 1) % QUESTIONS.length);
              setWrong([]);
              setDone(false);
            }}
          >
            {t.next}
          </button>
        ) : null}
      </div>
    </div>
  );
}
