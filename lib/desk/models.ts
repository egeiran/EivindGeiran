import * as THREE from "three";
import { SOLVED, SOLUTION, STATES } from "@/lib/cube";
import { NOTE_COLORS } from "./types";
import { canvasTexture, clockFace, record } from "./textures";

const { PI } = Math;
export const LIME = 0xd9ff63;

type MatOpts = THREE.MeshStandardMaterialParameters;
export const mat = (o: MatOpts) =>
  new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.04, ...o });

export const euler = (x: number, y: number, z: number) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

function roundRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function slab(w: number, h: number, d: number, r: number, m: THREE.Material): THREE.Mesh {
  const g = new THREE.ExtrudeGeometry(roundRect(w - 0.06, h - 0.06, r), {
    depth: d - 0.06,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 3,
    curveSegments: 10,
  });
  g.translate(0, 0, -(d - 0.06) / 2);
  return new THREE.Mesh(g, m);
}

/** Flat side med bilde. `lit` er skjermer: de lyser selv og tonemappes ikke. */
export function face(w: number, h: number, r: number, map: THREE.Texture, lit = true) {
  const g = new THREE.ShapeGeometry(roundRect(w, h, r), 12);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return new THREE.Mesh(
    g,
    lit
      ? new THREE.MeshBasicMaterial({ map, toneMapped: false })
      : new THREE.MeshStandardMaterial({ map, roughness: 0.85 })
  );
}

export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

export function group(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  for (const c of children) g.add(c);
  return g;
}

const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => new THREE.Mesh(g, m);
const box = (w: number, h: number, d: number, m: THREE.Material) =>
  mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, seg = 48) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m);

/* ---------- Ting som kan løftes ---------- */

export function phone(home: THREE.Texture) {
  const screen = at(face(1.5, 3.18, 0.25, home), 0, 0, 0.102);
  return {
    object: group(
      slab(1.62, 3.3, 0.2, 0.3, mat({ color: 0x17191d, roughness: 0.25, metalness: 0.7 })),
      screen
    ),
    screen: screen.material as THREE.MeshBasicMaterial,
  };
}

export function tablet(pad: THREE.Texture) {
  return group(
    slab(2.7, 2.9, 0.16, 0.2, mat({ color: 0x2a2e34, roughness: 0.4, metalness: 0.55 })),
    at(face(2.4, 2.4, 0.07, pad), 0, 0.12, 0.083),
    at(mesh(new THREE.CircleGeometry(0.07, 24), mat({ color: LIME })), 0, -1.27, 0.084)
  );
}

/**
 * Boka. `open(0..1)` svinger permen rundt ryggen; åpen er de to sidene ett
 * oppslag, med midten på ryggen.
 */
export function book(cover: THREE.Texture) {
  const board = mat({ color: 0x3a1a86, roughness: 0.55 });
  const page = mat({ color: 0x140c22, roughness: 0.9 });
  const paper = mat({ color: 0xece4d2, roughness: 0.95 });
  const pivot = at(new THREE.Group(), -1.13, 0, 0.2);
  const front = at(slab(2.26, 2.86, 0.08, 0.06, board), 1.13, 0, 0);
  const art = at(face(2.1, 2.1, 0.03, cover, false), 1.13, 0.1, 0.043);
  const inside = at(mesh(new THREE.PlaneGeometry(2.2, 2.75), page), 1.13, 0, -0.044);
  inside.rotation.y = PI;
  pivot.add(front, art, inside);
  return {
    object: group(
      box(2.12, 2.72, 0.32, paper),
      at(mesh(new THREE.PlaneGeometry(2.2, 2.75), page), 0, 0, 0.163),
      at(slab(2.26, 2.86, 0.08, 0.06, board), 0, 0, -0.2),
      at(box(0.1, 2.86, 0.46, mat({ color: 0x2f136f })), -1.13, 0, 0),
      at(mesh(new THREE.PlaneGeometry(0.16, 0.7), mat({ color: LIME, side: 2 })), 0.55, -1.72, 0),
      pivot
    ),
    open(t: number) {
      pivot.rotation.y = -PI * t;
      pivot.position.z = 0.2 - 0.04 * t;
    },
  };
}

export function puck(top: THREE.Texture) {
  const body = cyl(0.95, 0.95, 0.56, mat({ color: 0x121418, roughness: 0.8 }), 64);
  body.rotation.x = PI / 2;
  const g = group(body);
  for (const k of [1, -1]) {
    const f = mesh(
      new THREE.CircleGeometry(0.74, 48),
      new THREE.MeshStandardMaterial({ map: top, roughness: 0.6 })
    );
    f.position.z = k * 0.283;
    if (k < 0) f.rotation.y = PI;
    g.add(f);
  }
  return g;
}

export function monitor(screen: THREE.Texture) {
  const metal = mat({ color: 0x24282e, metalness: 0.6, roughness: 0.35 });
  return group(
    slab(4.5, 2.92, 0.18, 0.14, mat({ color: 0x1b1e23, roughness: 0.4, metalness: 0.5 })),
    at(face(4.24, 2.65, 0.06, screen), 0, 0, 0.093),
    at(box(0.34, 1.5, 0.12, metal), 0, -1.9, -0.2),
    at(cyl(0.95, 1.0, 0.1, metal), 0, -2.6, -0.1)
  );
}

/** Blokka med post-it. `sheet` er lerretet på øverste lapp. */
export function postit(sheet: THREE.Texture) {
  const g = group();
  for (let i = 0; i < 4; i++) {
    const s = box(1.3, 1.3, 0.07, mat({ color: NOTE_COLORS[(i + 1) % 4], roughness: 0.9 }));
    g.add(at(s, Math.sin(i * 5) * 0.015, Math.cos(i * 3) * 0.015, -0.125 + i * 0.07));
  }
  const top = at(face(1.3, 1.3, 0.005, sheet, false), 0, 0, 0.125);
  g.add(top);
  return { object: g, sheet: top.material as THREE.MeshStandardMaterial };
}

/* ---------- Ting som bare er der ---------- */

export function pen() {
  return group(
    cyl(0.075, 0.075, 2.3, mat({ color: 0xf4f1e8, roughness: 0.35 }), 18),
    at(mesh(new THREE.ConeGeometry(0.075, 0.26, 18), mat({ color: 0x23272d })), 0, 1.28, 0)
  );
}

export function lamp() {
  const shade = mat({ color: LIME, roughness: 0.4, metalness: 0.1, side: 2 });
  const rodMat = mat({ color: 0x2b3036, metalness: 0.7, roughness: 0.3 });
  const g = group(at(cyl(0.85, 0.9, 0.14, shade), 0, 0.07, 0));
  const rod = (a: THREE.Vector3, b: THREE.Vector3) => {
    const d = b.clone().sub(a);
    const r = cyl(0.055, 0.055, d.length(), rodMat, 14);
    r.position.copy(a).addScaledVector(d, 0.5);
    r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    g.add(r);
  };
  const a = new THREE.Vector3(0, 0.1, 0);
  const b = new THREE.Vector3(-0.75, 2.6, -0.1);
  const c = new THREE.Vector3(0.9, 4.1, 0.5);
  rod(a, b);
  rod(b, c);
  for (const p of [b, c])
    g.add(at(mesh(new THREE.SphereGeometry(0.11, 16, 12), rodMat), p.x, p.y, p.z));
  const bulb = mesh(
    new THREE.SphereGeometry(0.26, 22, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3cf, toneMapped: false })
  );
  bulb.position.y = -0.2;
  const head = group(
    mesh(new THREE.CylinderGeometry(0.26, 0.8, 0.95, 44, 1, true), shade),
    bulb
  );
  head.position.set(c.x + 0.2, c.y - 0.22, c.z);
  head.rotation.set(-0.25, 0, 0.5);
  g.add(head);
  return { object: g, bulb: bulb.material as THREE.MeshBasicMaterial };
}

export function mug() {
  const pts = [
    [0.02, 0],
    [0.5, 0],
    [0.56, 0.06],
    [0.56, 1.1],
    [0.5, 1.1],
    [0.5, 0.14],
    [0.02, 0.12],
  ].map(([x, y]) => new THREE.Vector2(x, y - 0.55));
  const m = mat({ color: LIME, roughness: 0.35 });
  const handle = mesh(new THREE.TorusGeometry(0.3, 0.075, 12, 28, PI), m);
  handle.position.set(0.55, 0.02, 0);
  handle.rotation.z = -PI / 2;
  const coffee = mesh(
    new THREE.CircleGeometry(0.5, 32),
    mat({ color: 0x24160d, roughness: 0.15 })
  );
  coffee.rotation.x = -PI / 2;

  // Dampen: noen myke flak som stiger, snur seg mot kamera og dør ut.
  const puff = canvasTexture(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,.9)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  const steam: THREE.Sprite[] = [];
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false })
    );
    steam.push(s);
  }
  const stream = cyl(0.05, 0.07, 3.2, mat({ color: 0x2c1a0f, roughness: 0.2 }), 12);
  stream.visible = false;

  const object = group(mesh(new THREE.LatheGeometry(pts, 44), m), handle, coffee);
  return {
    object,
    steam,
    stream,
    /** 1 er full, 0 er tom. */
    level(v: number) {
      coffee.position.y = -0.4 + 0.82 * v;
      coffee.visible = v > 0.02;
    },
  };
}

export function clock() {
  const body = cyl(0.8, 0.8, 0.42, mat({ color: LIME, roughness: 0.35 }));
  body.rotation.x = PI / 2;
  const dial = at(
    mesh(
      new THREE.CircleGeometry(0.69, 48),
      new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.7 })
    ),
    0,
    0,
    0.212
  );
  const hand = (len: number, w: number, z: number, color: number) => {
    const g = new THREE.Group();
    g.add(at(box(w, len, 0.012, mat({ color })), 0, len / 2 - 0.06, 0));
    g.position.z = z;
    return g;
  };
  const h = hand(0.42, 0.06, 0.222, 0x0c0e11);
  const m = hand(0.6, 0.045, 0.232, 0x0c0e11);
  const s = hand(0.64, 0.016, 0.242, 0xff5a2a);
  const foot = mat({ color: 0x2b3036, metalness: 0.6, roughness: 0.35 });
  const object = group(body, dial, h, m, s);
  for (const x of [-0.5, 0.5]) {
    const f = at(cyl(0.07, 0.05, 0.34, foot, 14), x, -0.78, 0);
    f.rotation.z = x * 0.7;
    const bell = at(
      mesh(new THREE.SphereGeometry(0.26, 24, 12, 0, PI * 2, 0, PI / 2), foot),
      x * 0.85,
      0.76,
      0
    );
    bell.rotation.z = -x * 0.8;
    object.add(f, bell);
  }
  return {
    object,
    /** Setter viserne. `sec` kan ha desimaler. */
    set(hour: number, min: number, sec: number) {
      s.rotation.z = -(sec / 60) * PI * 2;
      m.rotation.z = -((min + sec / 60) / 60) * PI * 2;
      h.rotation.z = -(((hour % 12) + min / 60) / 12) * PI * 2;
    },
  };
}

export function player(font: string) {
  const lacquer = mat({ color: 0x1a1d22, roughness: 0.3, metalness: 0.2 });
  const steel = mat({ color: 0xb9bec4, metalness: 0.85, roughness: 0.25 });
  const base = slab(3.5, 2.6, 0.42, 0.18, lacquer);
  base.rotation.x = -PI / 2;
  const disc = new THREE.Group();
  const top = mesh(
    new THREE.CircleGeometry(1.08, 64),
    new THREE.MeshStandardMaterial({ map: record(font), roughness: 0.35 })
  );
  top.rotation.x = -PI / 2;
  top.position.y = 0.036;
  disc.add(cyl(1.08, 1.08, 0.06, mat({ color: 0x0b0c0e, roughness: 0.5 }), 64), top);
  disc.position.set(-0.45, 0.3, 0);
  const arm = new THREE.Group();
  arm.position.set(1.3, 0.42, -0.85);
  const rod = cyl(0.035, 0.035, 1.75, steel, 12);
  rod.rotation.x = PI / 2;
  rod.position.z = 0.87;
  arm.add(
    rod,
    at(box(0.14, 0.1, 0.28, mat({ color: LIME })), 0, -0.04, 1.8),
    at(cyl(0.16, 0.16, 0.3, steel, 24), 0, -0.1, 0)
  );
  const knob = at(cyl(0.14, 0.14, 0.12, mat({ color: LIME }), 24), 1.35, 0.27, 0.95);
  return {
    object: group(at(base, 0, 0.02, 0), at(cyl(1.14, 1.14, 0.06, steel, 64), -0.45, 0.24, 0), disc, arm, knob),
    disc,
    /** 0 er hvile, 1 er på plata. */
    arm(t: number) {
      arm.rotation.y = -0.12 - 0.52 * t;
      arm.rotation.x = -0.1 * Math.sin(Math.min(1, t) * PI);
    },
  };
}

/* ---------- Rubiks kube ---------- */

const CUBE = 0.4;
const STICKERS: [number, number, number][] = [
  // [akse, retning, farge] i three-koordinater (Y opp).
  [0, 1, 0xc41e3a],
  [0, -1, 0xff5800],
  [1, 1, 0xffffff],
  [1, -1, 0xffd500],
  [2, 1, 0x009e60],
  [2, -1, 0x0051ba],
];

/**
 * Kuben bruker de samme tilstandene som prosjektkuben på forsiden. De er regnet
 * i CSS-koordinater (Y ned), så Y speiles her.
 */
export function rubik() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
  const object = new THREE.Group();
  const cubies: THREE.Mesh[] = [];
  const black = new THREE.Color(0x0b0d10);
  for (const c of SOLVED) {
    const p = [c.p[0], -c.p[1], c.p[2]];
    const parts: THREE.BufferGeometry[] = [];
    const add = (g: THREE.BufferGeometry, color: THREE.Color) => {
      const n = g.attributes.position.count;
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) color.toArray(a, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(a, 3));
      parts.push(g);
    };
    add(new THREE.BoxGeometry(CUBE * 0.985, CUBE * 0.985, CUBE * 0.985), black);
    for (const [axis, dir, color] of STICKERS) {
      if (p[axis] !== dir) continue;
      const g = new THREE.PlaneGeometry(CUBE * 0.84, CUBE * 0.84);
      g.translate(0, 0, CUBE * 0.5);
      if (axis === 0) g.rotateY((dir * PI) / 2);
      if (axis === 1) g.rotateX((-dir * PI) / 2);
      if (axis === 2 && dir < 0) g.rotateY(PI);
      add(g, new THREE.Color(color));
    }
    const m = mesh(merge(parts), material);
    cubies.push(m);
    object.add(m);
  }
  const rot = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const full = new THREE.Matrix4();
  const S = [1, -1, 1];
  return {
    object,
    moves: SOLUTION.length,
    /** 0 er stokket, `moves` er løst. Desimaler er midt i et trekk. */
    pose(t: number) {
      const n = SOLUTION.length;
      const k = Math.min(n, Math.floor(t));
      const f = k < n ? t - k : 0;
      const e = f < 0.5 ? 2 * f * f : 1 - (2 - 2 * f) ** 2 / 2;
      const mv = k < n ? SOLUTION[k] : null;
      if (mv) {
        const a = ((mv.dir * PI) / 2) * e;
        if (mv.axis === 0) turn.makeRotationX(-a);
        else if (mv.axis === 1) turn.makeRotationY(a);
        else turn.makeRotationZ(-a);
      }
      STATES[k].forEach((c, i) => {
        const m = c.m;
        const v = (r: number, q: number) => m[r * 3 + q] * S[r] * S[q];
        // prettier-ignore
        rot.set(
          v(0, 0), v(0, 1), v(0, 2), c.p[0] * CUBE,
          v(1, 0), v(1, 1), v(1, 2), -c.p[1] * CUBE,
          v(2, 0), v(2, 1), v(2, 2), c.p[2] * CUBE,
          0, 0, 0, 1
        );
        full.copy(rot);
        if (mv && c.p[mv.axis] === mv.layer) full.premultiply(turn);
        const o = cubies[i];
        full.decompose(o.position, o.quaternion, o.scale);
      });
    },
  };
}

/** Slår sammen geometrier med posisjon, normal og farge til én. */
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  for (const p of parts) {
    const g = p.index ? p.toNonIndexed() : p;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    col.push(...g.attributes.color.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return out;
}
