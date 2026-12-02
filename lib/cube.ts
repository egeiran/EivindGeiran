// Regnestykkene bak Rubiks-kuben. Matrisekonvensjonene følger CSS (X høyre,
// Y ned, Z ut), så JS og CSS er enige uten korreksjoner.

export type Face = "F" | "B" | "R" | "L" | "U" | "D";
export const FACES: Face[] = ["F", "B", "R", "L", "U", "D"];

/** Én bit: hvor den er, og hvordan den er vridd (3×3, radvis). */
export interface Cubie {
  p: number[];
  m: number[];
}

export interface Move {
  axis: 0 | 1 | 2;
  layer: -1 | 0 | 1;
  dir: 1 | -1;
}

// cos(±90°) = 0 og sin(±90°) = ±1, så matrisene er heltall og driver aldri.
function quarter(axis: number, s: number): number[] {
  if (axis === 0) return [1, 0, 0, 0, 0, -s, 0, s, 0];
  if (axis === 1) return [0, 0, s, 0, 1, 0, -s, 0, 0];
  return [0, -s, 0, s, 0, 0, 0, 0, 1];
}

function mul(a: number[], b: number[]): number[] {
  return a.map((_, k) => {
    const i = Math.floor(k / 3) * 3;
    const j = k % 3;
    return a[i] * b[j] + a[i + 1] * b[3 + j] + a[i + 2] * b[6 + j];
  });
}

function apply(m: number[], v: number[]): number[] {
  return [0, 3, 6].map((i) => m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]);
}

function turn(state: Cubie[], mv: Move): Cubie[] {
  const r = quarter(mv.axis, mv.dir);
  return state.map((c) => (c.p[mv.axis] === mv.layer ? { p: apply(r, c.p), m: mul(r, c.m) } : c));
}

export const SOLVED: Cubie[] = [];
for (let x = -1; x <= 1; x++)
  for (let y = -1; y <= 1; y++)
    for (let z = -1; z <= 1; z++)
      if (x || y || z) SOLVED.push({ p: [x, y, z], m: [1, 0, 0, 0, 1, 0, 0, 0, 1] });

const SCRAMBLE: Move[] = [
  { axis: 1, layer: -1, dir: 1 },
  { axis: 0, layer: 1, dir: -1 },
  { axis: 2, layer: 1, dir: 1 },
  { axis: 1, layer: 1, dir: -1 },
  { axis: 0, layer: -1, dir: 1 },
  { axis: 2, layer: -1, dir: -1 },
  { axis: 1, layer: 0, dir: 1 },
  { axis: 0, layer: 1, dir: 1 },
  { axis: 2, layer: 1, dir: -1 },
  { axis: 1, layer: -1, dir: -1 },
  { axis: 0, layer: 0, dir: 1 },
];

/** Trekkene som løser kuben, og tilstanden før hvert av dem (pluss den løste). */
export const SOLUTION: Move[] = SCRAMBLE.slice()
  .reverse()
  .map((m) => ({ ...m, dir: m.dir === 1 ? -1 : 1 }));
export const STATES: Cubie[][] = [SCRAMBLE.reduce(turn, SOLVED)];
for (const mv of SOLUTION) STATES.push(turn(STATES[STATES.length - 1], mv));

/** Kolonne og rad (0–2) et klistremerke har på sin egen side, eller null. */
export function stickerAt(face: Face, [x, y, z]: number[]): [number, number] | null {
  const at: Record<Face, [boolean, number, number]> = {
    F: [z === 1, x, y],
    B: [z === -1, -x, y],
    R: [x === 1, -z, y],
    L: [x === -1, z, y],
    U: [y === -1, x, z],
    D: [y === 1, x, -z],
  };
  const [on, u, v] = at[face];
  return on ? [u + 1, v + 1] : null;
}

/* ---------- Kvaternioner for hele kuben: [x, y, z, w] ---------- */

export type Quat = [number, number, number, number];
export const IDENTITY: Quat = [0, 0, 0, 1];

export function qMul(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

export function qAxis(x: number, y: number, z: number, deg: number): Quat {
  const h = (deg * Math.PI) / 360;
  const k = Math.sin(h);
  return [x * k, y * k, z * k, Math.cos(h)];
}

export function slerp(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  // Samme dreining har to kvaternioner; velg den nærmeste, så den ikke tar omveien.
  const s = d < 0 ? -1 : 1;
  d *= s;
  let ka = 1 - t;
  let kb = t;
  if (d < 0.9995) {
    const o = Math.acos(d);
    ka = Math.sin((1 - t) * o) / Math.sin(o);
    kb = Math.sin(t * o) / Math.sin(o);
  }
  const r = a.map((v, i) => v * ka + b[i] * s * kb);
  const n = Math.hypot(...r);
  return r.map((v) => v / n) as Quat;
}

export function qToCss([x, y, z, w]: Quat): string {
  const f = (v: number) => v.toFixed(5);
  return (
    `matrix3d(${f(1 - 2 * (y * y + z * z))},${f(2 * (x * y + z * w))},${f(2 * (x * z - y * w))},0,` +
    `${f(2 * (x * y - z * w))},${f(1 - 2 * (x * x + z * z))},${f(2 * (y * z + x * w))},0,` +
    `${f(2 * (x * z + y * w))},${f(2 * (y * z - x * w))},${f(1 - 2 * (x * x + y * y))},0,0,0,0,1)`
  );
}

/** Dreiningen som stiller en side rett mot betrakteren. */
export const TO_FRONT: Record<Face, Quat> = {
  F: IDENTITY,
  R: qAxis(0, 1, 0, -90),
  B: qAxis(0, 1, 0, 180),
  L: qAxis(0, 1, 0, 90),
  U: qAxis(1, 0, 0, -90),
  D: qAxis(1, 0, 0, 90),
};
