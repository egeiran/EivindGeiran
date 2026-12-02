import * as CANNON from "cannon-es";
import * as THREE from "three";
import type { Offer } from "@/lib/offers";
import type { Lang } from "@/lib/types";
import { DeskAudio } from "./audio";
import * as M from "./models";
import { HomeScreen, ScreenSaver, wood } from "./textures";
import {
  MAX_NOTES,
  NOTE_COLORS,
  SURFACE,
  type LiftKey,
  type Note,
  type PhoneApp,
  type ToyKey,
} from "./types";

/* Arbeidspulten på prosjektsiden. Alt her er imperativt og lever utenfor React:
   scenen tegnes i én WebGL-kontekst, og React eier bare teksten og HTML-en som
   legges oppå flaten til den tingen som er løftet fram. */

export interface DeskOptions {
  canvas: HTMLCanvasElement;
  host: HTMLElement;
  /** Holder HTML-en som ligger på flaten. Flyttes og tones av scenen. */
  overlay: HTMLElement;
  tag: HTMLElement;
  still: boolean;
  offers: Offer[];
  notes: Note[];
  lang: Lang;
  fonts: { display: string; mono: string; body: string };
  label(key: LiftKey | ToyKey, state: { on: boolean }): string;
  onUp(key: LiftKey | null): void;
  onReady(): void;
}

export interface DeskHandle {
  lift(key: LiftKey): void;
  down(): void;
  tidy(): void;
  setPhone(app: PhoneApp | null): void;
  setLang(lang: Lang): void;
  /** Tegningen på øverste lapp. */
  setSheet(canvas: HTMLCanvasElement | null, color: string): void;
  stickNote(note: Note, animate: boolean): void;
  dispose(): void;
}

interface Thing {
  key: string;
  object: THREE.Object3D;
  home: { p: THREE.Vector3; q: THREE.Quaternion };
  body: CANNON.Body | null;
  /** Bredde, høyde og plassering (z, x, y) av flaten i tingens eget rom. */
  face?: [number, number, number, number, number];
  lift?: LiftKey;
  toy?: ToyKey;
  act?: () => void;
  isOn?: () => boolean;
  /** Står fast: kameraet flyr bort i stedet for at tingen løftes. */
  fixed: boolean;
  back: number;
  from: { p: THREE.Vector3; q: THREE.Quaternion };
}

const { PI } = Math;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeOut = (t: number) => 1 - (1 - t) ** 4;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

const PANEL = 420;
const DRAG_Y = 1.5;
const STEP = 1 / 120;

export async function createDesk(o: DeskOptions): Promise<DeskHandle> {
  const { canvas, host } = o;
  const gl = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  gl.toneMapping = THREE.LinearToneMapping;
  gl.toneMappingExposure = 0.95;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 120);
  const ac = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(
    el: HTMLElement,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
    opts: AddEventListenerOptions = {}
  ) => el.addEventListener(type, fn, { ...opts, signal: ac.signal });

  // Myke refleksjoner: noen lysende flater bakt til et lite miljøkart.
  {
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x05070a);
    for (const [x, y, z, w, h, c] of [
      [0, 9, 0, 9, 9, 0x6b7480],
      [-9, 4, 2, 3, 7, 0xfff0d0],
      [9, 3, -4, 3, 5, 0xbfd66a],
    ]) {
      const p = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
      );
      p.position.set(x, y, z);
      p.lookAt(0, 0, 0);
      env.add(p);
    }
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(env, 0.05).texture;
    pm.dispose();
  }

  const loader = new THREE.TextureLoader();
  const load = async (url: string) => {
    const t = await loader.loadAsync(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const [tPad, tBook, tPuck] = await Promise.all(
    ["/img/pult/mnist.webp", "/img/prosjekter/kf.webp", "/img/prosjekter/nhl.webp"].map(load)
  );
  // Appene hentes først når noen åpner dem.
  const apps = new Map<string, Promise<THREE.Texture>>();
  let lang = o.lang;
  let app: PhoneApp | null = null;
  let minute = "";
  const home = new HomeScreen(o.fonts.display, o.fonts.body, () => {
    minute = "";
    wake();
  });
  const setScreen = async () => {
    const want = app;
    if (!want) {
      mPhone.screen.map = home.texture;
      return wake();
    }
    const url = `/img/pult/${want}-${lang}.webp`;
    let p = apps.get(url);
    if (!p) apps.set(url, (p = load(url)));
    try {
      const t = await p;
      if (app === want) mPhone.screen.map = t;
      wake();
    } catch {
      // Uten bildet blir hjemskjermen stående; HTML-en over er uansett den ekte.
      apps.delete(url);
    }
  };
  const saver = new ScreenSaver(o.offers, o.fonts.display, o.fonts.mono);
  const audio = new DeskAudio();

  /* ---------- Pulten ---------- */

  const narrow = host.clientWidth / host.clientHeight < 0.85;
  const desk = narrow ? { x: 4.5, z: 7.6 } : { x: 8.6, z: 4.2 };
  {
    const w = desk.x * 2;
    const d = desk.z * 2;
    const sides = [0, 1, 2, 3, 4, 5].map((i) =>
      M.mat({
        map: wood(
          "#4a3323",
          "#1d120a",
          i < 2 ? [1, 0.2] : i < 4 ? (narrow ? [1, 2] : [2, 1]) : [2, 0.12]
        ),
        roughness: 0.55,
      })
    );
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), sides);
    top.position.y = -0.25;
    top.receiveShadow = true;
    top.castShadow = true;
    const front = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.8, 1.5, 0.3),
      M.mat({ map: wood("#3d2a1d", "#170e07", [2, 0.4]), roughness: 0.7 })
    );
    front.position.set(0, -1.25, d / 2 - 0.5);
    scene.add(top, front);
    for (const x of narrow ? [0] : [-w / 4, w / 4]) {
      const k = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 24, 16),
        M.mat({ color: M.LIME, metalness: 0.3, roughness: 0.3 })
      );
      k.position.set(x, -1.25, d / 2 - 0.28);
      scene.add(k);
    }
  }

  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -24, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = true;
  (world.solver as CANNON.GSSolver).iterations = 16;
  world.defaultContactMaterial.friction = 0.45;
  world.defaultContactMaterial.restitution = 0.12;
  {
    const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(desk.x, 0.25, desk.z)) });
    b.position.set(0, -0.25, 0);
    world.addBody(b);
  }

  const things: Thing[] = [];
  type Shape = { box?: [number, number, number]; cyl?: [number, number]; at?: [number, number, number] };
  const add = (
    key: string,
    object: THREE.Object3D,
    p: [number, number, number],
    q: THREE.Quaternion,
    shape: Shape,
    mass: number,
    extra: Partial<Thing> = {}
  ): Thing => {
    const t: Thing = {
      key,
      object,
      home: { p: V(...p), q: q.clone() },
      body: null,
      fixed: mass === 0,
      back: 0,
      from: { p: V(0, 0, 0), q: new THREE.Quaternion() },
      ...extra,
    };
    object.position.copy(t.home.p);
    object.quaternion.copy(q);
    object.userData.thing = t;
    object.traverse((m) => {
      if (m instanceof THREE.Mesh) {
        m.castShadow = true;
        m.receiveShadow = !(m.material instanceof THREE.MeshBasicMaterial);
      }
    });
    scene.add(object);
    const b = new CANNON.Body({ mass, linearDamping: 0.12, angularDamping: 0.6 });
    b.allowSleep = true;
    b.sleepSpeedLimit = 0.3;
    b.sleepTimeLimit = 0.35;
    const off = new CANNON.Vec3(...(shape.at ?? [0, 0, 0]));
    if (shape.cyl) {
      const c = new CANNON.Cylinder(shape.cyl[0], shape.cyl[0], shape.cyl[1], 20);
      const r = new CANNON.Quaternion();
      // Puck og klokke ligger med aksen langs z i sitt eget rom, koppen langs y.
      if (key !== "mug") r.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), PI / 2);
      b.addShape(c, off, r);
    } else if (shape.box) b.addShape(new CANNON.Box(new CANNON.Vec3(...shape.box)), off);
    b.position.set(...p);
    b.quaternion.set(q.x, q.y, q.z, q.w);
    world.addBody(b);
    t.body = b;
    things.push(t);
    return t;
  };

  // prettier-ignore
  const L: Record<string, [number, number]> = narrow
    ? { lamp: [-3.2, -6.1], clock: [-1.3, -6.5], screen: [1.5, -5.6], player: [-2.2, -2.7], mug: [1.1, -2.7],
        cube: [3.2, -2.5], book: [-2.2, 0.7], tablet: [2.1, 0.5], pen: [3.9, 1.1], phone: [-1.9, 3.8],
        puck: [1.9, 3.6], postit: [-2.6, 5.9] }
    : { lamp: [-7.1, -2.9], clock: [-3.4, -3.1], screen: [0.7, -2.7], player: [5.9, -2.3], mug: [-6.9, 0.1],
        cube: [2.9, 3.0], book: [-4.1, 0.5], tablet: [4.9, 1.6], pen: [7.0, 1.7], phone: [0.7, 1.7],
        puck: [-1.9, 2.7], postit: [-6.6, 2.5] };
  const flat = (yaw: number) => M.euler(-PI / 2, 0, yaw);

  const mPhone = M.phone(home.texture);
  add("phone", mPhone.object, [L.phone[0], 0.11, L.phone[1]], flat(1.46), { box: [0.81, 1.65, 0.1] }, 1, {
    lift: "phone",
    face: [1.5, 3.18, 0.102, 0, 0],
  });
  const mBook = M.book(tBook);
  add("book", mBook.object, [L.book[0], 0.25, L.book[1]], flat(0.2), { box: [1.13, 1.43, 0.24] }, 1.4, {
    lift: "book",
    // Åpen bok: oppslaget har midten på ryggen. På smale skjermer er det ikke
    // plass til et oppslag; da forblir boka lukket og spørsmålene er i panelet.
    face: narrow ? [2.26, 2.86, 0.245, 0, 0] : [4.4, 2.75, 0.165, -1.13, 0],
  });
  add("tablet", M.tablet(tPad), [L.tablet[0], 0.09, L.tablet[1]], flat(-0.14), { box: [1.35, 1.45, 0.08] }, 1.2, {
    lift: "tablet",
    face: [2.4, 2.4, 0.083, 0, 0.12],
  });
  add("puck", M.puck(tPuck), [L.puck[0], 0.29, L.puck[1]], flat(0.3), { cyl: [0.95, 0.56] }, 1.5, {
    lift: "puck",
    face: [1.9, 1.9, 0.283, 0, 0],
  });
  const screen = add(
    "screen",
    M.monitor(saver.texture),
    [L.screen[0], 2.67, L.screen[1]],
    M.euler(-0.06, narrow ? -0.12 : -0.06, 0),
    { box: [2.25, 2.6, 0.3], at: [0, -0.05, 0] },
    0,
    { lift: "screen", face: [4.24, 2.65, 0.093, 0, 0] }
  );
  const sheetCanvas = document.createElement("canvas");
  sheetCanvas.width = sheetCanvas.height = 256;
  const sheetTex = new THREE.CanvasTexture(sheetCanvas);
  sheetTex.colorSpace = THREE.SRGBColorSpace;
  const mPost = M.postit(sheetTex);
  add("postit", mPost.object, [L.postit[0], 0.16, L.postit[1]], flat(0.12), { box: [0.65, 0.65, 0.16] }, 0.6, {
    lift: "postit",
    face: [1.3, 1.3, 0.126, 0, 0],
  });
  add("pen", M.pen(), [L.pen[0], 0.09, L.pen[1]], M.euler(PI / 2, 0, 0.3), { box: [0.08, 1.3, 0.08] }, 0.2);

  // Kaffen: 0–1. Tom kopp fylles på ved neste klikk.
  const mMug = M.mug();
  const coffee = { level: 0.92, goal: 0.92, pour: 0 };
  const mug = add("mug", mMug.object, [L.mug[0], 0.56, L.mug[1]], M.euler(0, -0.6, 0), { cyl: [0.56, 1.1] }, 0.9, {
    toy: "mug",
    act: () => {
      if (coffee.pour > 0) return;
      if (coffee.goal > 0.1) coffee.goal = Math.max(0, coffee.goal - 0.31);
      else {
        coffee.goal = 0.92;
        coffee.pour = 1;
      }
    },
    isOn: () => coffee.goal > 0.1,
  });
  mMug.level(coffee.level);
  scene.add(mMug.stream, ...mMug.steam);

  const mRubik = M.rubik();
  const cube = { t: mRubik.moves, goal: mRubik.moves };
  mRubik.pose(cube.t);
  add("cube", mRubik.object, [L.cube[0], 0.61, L.cube[1]], M.euler(0, 0.5, 0), { box: [0.6, 0.6, 0.6] }, 0.9, {
    toy: "cube",
    act: () => {
      cube.goal = cube.goal === 0 ? mRubik.moves : 0;
      if (o.still) cube.t = cube.goal;
    },
    isOn: () => cube.goal > 0,
  });

  const mClock = M.clock();
  const ringing = { t: 0 };
  const clock = add("clock", mClock.object, [L.clock[0], 0.95, L.clock[1]], M.euler(-0.06, 0.16, 0), { box: [0.8, 0.95, 0.26] }, 1, {
    toy: "clock",
    act: () => {
      ringing.t = 0.7;
      audio.ring();
    },
  });

  const mPlayer = M.player(o.fonts.display);
  const spin = { on: false, arm: 0, speed: 0 };
  mPlayer.arm(0);
  add("player", mPlayer.object, [L.player[0], 0.21, L.player[1]], M.euler(0, narrow ? 0.05 : -0.08, 0), { box: [1.75, 0.22, 1.3] }, 0, {
    toy: "player",
    act: () => {
      spin.on = !spin.on;
      if (spin.on) audio.start();
      else audio.stop();
    },
    isOn: () => spin.on,
  });

  const mLamp = M.lamp();
  const light = { on: 1, t: 1 };
  mLamp.object.position.set(L.lamp[0], 0, L.lamp[1]);
  const lampThing = add("lamp", mLamp.object, [L.lamp[0], 0, L.lamp[1]], M.euler(0, 0, 0), { box: [0.85, 0.07, 0.85], at: [0, 0.07, 0] }, 0, {
    toy: "lamp",
    act: () => {
      light.on = light.on ? 0 : 1;
    },
    isOn: () => light.on === 1,
  });
  lampThing.object.traverse((m) => {
    if (m instanceof THREE.Mesh && m.material === mLamp.bulb) m.castShadow = false;
  });

  /* ---------- Lys ---------- */

  const spot = new THREE.SpotLight(0xffe2ac, 10.5, 40, 0.98, 0.75, 0);
  spot.position.set(L.lamp[0] + 1.5, narrow ? 7.6 : 7.2, L.lamp[1] + 1);
  spot.target.position.set(narrow ? 0.6 : 0.4, 0, narrow ? 0.4 : 0.6);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0005;
  spot.shadow.normalBias = 0.02;
  spot.shadow.radius = 4;
  spot.shadow.camera.near = 1.5;
  spot.shadow.camera.far = 28;
  const hemi = new THREE.HemisphereLight(0xaebccf, 0x14110d, 1.5);
  const fill = new THREE.DirectionalLight(0x9fbcff, 1.1);
  fill.position.set(6, 8, 6);
  // Lyser på det som er løftet fram: der står det med ryggen til lampa.
  const key = new THREE.DirectionalLight(0xffffff, 0);
  scene.add(spot, spot.target, hemi, fill, key, key.target);
  const lum = { spot: spot.intensity, hemi: hemi.intensity };

  /* ---------- Lapper på skjermen ---------- */

  const stuck: { mesh: THREE.Mesh; t: number; from: THREE.Vector3; fq: THREE.Quaternion; to: THREE.Vector3; tq: THREE.Quaternion }[] = [];
  const stickNote = (note: Note, animate: boolean) => {
    while (stuck.length >= MAX_NOTES) {
      const old = stuck.shift();
      if (old) screen.object.remove(old.mesh);
    }
    const tex = loader.load(note.image, () => wake(30));
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.66),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide })
    );
    m.castShadow = true;
    // Plassene brukes på rundgang, så en ny lapp tar den ledige.
    const used = new Set(stuck.map((s) => s.mesh.userData.slot as number));
    let slot = 0;
    while (used.has(slot)) slot++;
    m.userData.slot = slot;
    const to = V(-1.72 + slot * 1.15, -1.62 - (slot % 2) * 0.05, 0.1);
    const tq = M.euler(-0.12, 0, [0.06, -0.08, 0.04, -0.05][slot]);
    screen.object.add(m);
    const post = things.find((t) => t.key === "postit");
    const from = post ? screen.object.worldToLocal(post.object.position.clone()) : to.clone();
    stuck.push({
      mesh: m,
      t: animate && !o.still ? 0 : 1,
      from,
      fq: M.euler(-PI / 2, 0, 0),
      to,
      tq,
    });
    m.position.copy(to);
    m.quaternion.copy(tq);
    wake(60);
  };
  for (const n of o.notes) stickNote(n, false);

  /* ---------- Kamera ---------- */

  const base = { p: V(0, 0, 0), q: new THREE.Quaternion() };
  let W = 1;
  let H = 1;
  let up: Thing | null = null;
  let k = 0;
  let camK = 0;
  const camFrom = { p: V(0, 0, 0), q: new THREE.Quaternion() };
  let frames = 4;
  const wake = (n = 4) => {
    frames = Math.max(frames, n);
  };

  const pose = (t: Thing) => {
    const [fw, fh, fz, fx, fy] = t.face ?? [1, 1, 0, 0, 0];
    const free = W - (narrow ? 0 : panelWidth());
    const maxH = H * (narrow ? (t.lift === "book" ? 0.16 : 0.4) : t.lift === "phone" ? 0.78 : t.lift === "postit" ? 0.5 : 0.66);
    const maxW = free * (narrow && t.lift === "tablet" ? 0.7 : 0.86);
    const px = Math.min(maxH / fh, maxW / fw, t.lift === "puck" ? 210 : 1e9);
    const cx = free / 2;
    const cy = narrow ? H * (t.lift === "book" ? 0.19 : 0.29) : H * 0.53;
    const d = H / (px * 2 * Math.tan((cam.fov * PI) / 360));
    return { d, px, cx, cy, fw, fh, fz, fx, fy, ox: (cx - W / 2) / px, oy: (H / 2 - cy) / px };
  };
  const panelWidth = () => Math.min(PANEL, W * 0.34);
  const place = () => {
    const s = up?.lift && SURFACE[up.lift];
    if (!up || !s) return;
    const p = pose(up);
    const z = (p.fh * p.px) / s.h;
    o.overlay.style.transform = `translate(${p.cx - (s.w * z) / 2}px,${p.cy - (s.h * z) / 2}px) scale(${z})`;
  };

  const resize = () => {
    W = host.clientWidth;
    H = host.clientHeight;
    gl.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    gl.setSize(W, H, false);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    const t = Math.tan((cam.fov * PI) / 360);
    const need = (desk.x * 2 + (narrow ? 0.6 : 1)) / (2 * t * cam.aspect);
    const d = Math.max(narrow ? 27 : 17.2, need + (narrow ? 5.5 : 2.8));
    base.p.set(0, d * (narrow ? 0.82 : 0.6), d * (narrow ? 0.6 : 0.82));
    const c = cam.clone();
    c.position.copy(base.p);
    c.lookAt(0, narrow ? 0 : 1.4, narrow ? -0.4 : -0.2);
    base.q.copy(c.quaternion);
    if (!up && !camK) {
      cam.position.copy(base.p);
      cam.quaternion.copy(base.q);
    }
    place();
    wake();
  };

  /* ---------- Løfte og legge tilbake ---------- */

  const down = () => {
    if (!up) return;
    const t = up;
    up = null;
    o.overlay.removeAttribute("data-on");
    t.from.p.copy(t.object.position);
    t.from.q.copy(t.object.quaternion);
    t.back = t.fixed ? 0 : 1e-4;
    if (t.fixed) {
      camFrom.p.copy(cam.position);
      camFrom.q.copy(cam.quaternion);
      camK = 1e-4;
    }
    wake(80);
    o.onUp(null);
  };

  const lift = (key: LiftKey) => {
    const t = things.find((x) => x.lift === key);
    if (!t || t === up || tidying) return;
    if (up) down();
    up = t;
    k = 0;
    t.back = 0;
    camK = 0;
    t.from.p.copy(t.object.position);
    t.from.q.copy(t.object.quaternion);
    camFrom.p.copy(cam.position);
    camFrom.q.copy(cam.quaternion);
    if (!t.fixed && t.body) {
      t.body.type = CANNON.Body.STATIC;
      t.body.collisionResponse = false;
      t.body.velocity.setZero();
      t.body.angularVelocity.setZero();
    }
    o.tag.style.opacity = "0";
    place();
    wake(80);
    o.onUp(key);
  };

  let tidying: { t: Thing; p: THREE.Vector3; q: THREE.Quaternion }[] | null = null;
  let tidyK = 0;
  const tidy = () => {
    down();
    tidyK = 0;
    tidying = things
      .filter((t) => !t.fixed && t.body)
      .map((t) => ({ t, p: t.object.position.clone(), q: t.object.quaternion.clone() }));
    for (const { t } of tidying) {
      t.back = 0;
      if (!t.body) continue;
      t.body.type = CANNON.Body.STATIC;
      t.body.velocity.setZero();
      t.body.angularVelocity.setZero();
    }
  };
  const free = (t: Thing) => {
    const b = t.body;
    if (!b) return;
    b.type = CANNON.Body.DYNAMIC;
    b.collisionResponse = true;
    b.velocity.setZero();
    b.angularVelocity.setZero();
    b.wakeUp();
  };

  /* ---------- Peker ---------- */

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(V(0, 1, 0), -DRAG_Y);
  const hitP = V(0, 0, 0);
  const aim = (x: number, y: number) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, cam);
  };
  const thingAt = (x: number, y: number): Thing | null => {
    aim(x, y);
    const h = ray.intersectObjects(
      things.map((t) => t.object),
      true
    )[0];
    let obj: THREE.Object3D | null = h ? h.object : null;
    while (obj && !obj.userData.thing) obj = obj.parent;
    return obj ? (obj.userData.thing as Thing) : null;
  };

  const drag = {
    t: null as Thing | null,
    /** Satt først når pekeren har flyttet seg nok til at det ikke er et klikk. */
    moving: false,
    x: 0,
    y: 0,
    at: 0,
    offset: V(0, 0, 0),
    target: new CANNON.Vec3(),
    goal: new THREE.Quaternion(),
  };

  // Tingen rettes opp til slik den ligger på pulten, men beholder retningen den
  // hadde da den ble tatt. Den henger ikke i et punkt, så den spinner ikke.
  const grab = (t: Thing) => {
    const rel = t.object.quaternion.clone().multiply(t.home.q.clone().invert());
    const yaw = 2 * Math.atan2(rel.y, rel.w);
    drag.goal.setFromAxisAngle(V(0, 1, 0), Number.isFinite(yaw) ? yaw : 0).multiply(t.home.q);
    aim(drag.x, drag.y);
    if (ray.ray.intersectPlane(plane, hitP)) {
      drag.offset.copy(t.object.position).sub(hitP);
      drag.offset.y = 0;
    } else drag.offset.set(0, 0, 0);
    // Grepet dras inn under pekeren hvis tingen er høy eller langt unna planet.
    drag.offset.clampLength(0, 1.4);
    lean.set(0, 0, 0);
    lock(t, true);
    t.body?.wakeUp();
  };

  const tmpQ = new THREE.Quaternion();
  const tilt = new THREE.Quaternion();
  const tmpV = V(0, 0, 0);
  const lean = V(0, 0, 0);
  const hold = () => {
    const b = drag.t?.body;
    if (!b || !drag.moving) return;
    const vx = (drag.target.x - b.position.x) * 13;
    const vy = (drag.target.y - b.position.y) * 13;
    const vz = (drag.target.z - b.position.z) * 13;
    const sp = Math.hypot(vx, vy, vz);
    const s = sp > 34 ? 34 / sp : 1;
    b.velocity.set(vx * s, vy * s, vz * s);
    // Legger seg så vidt inn i bevegelsen, aldri mer enn fem grader. Retningen
    // settes direkte, så det den støter borti kan ikke få den til å spinne.
    lean.x += (b.velocity.x - lean.x) * 0.06;
    lean.z += (b.velocity.z - lean.z) * 0.06;
    const h = Math.hypot(lean.x, lean.z);
    if (h > 0.05) {
      tmpV.set(lean.z / h, 0, -lean.x / h);
      tilt.setFromAxisAngle(tmpV, -Math.min(0.085, h * 0.006));
    } else tilt.identity();
    tmpQ.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    tmpQ.slerp(tilt.multiply(drag.goal), 1 - Math.exp(-STEP * 14));
    b.quaternion.set(tmpQ.x, tmpQ.y, tmpQ.z, tmpQ.w);
    b.angularVelocity.setZero();
  };
  const lock = (t: Thing, on: boolean) => {
    if (!t.body) return;
    t.body.fixedRotation = on;
    t.body.updateMassProperties();
    t.body.angularVelocity.setZero();
  };

  const release = () => {
    const b = drag.t?.body;
    if (b && drag.moving) {
      const sp = b.velocity.length();
      if (sp > 11) b.velocity.scale(11 / sp, b.velocity);
      if (drag.t) lock(drag.t, false);
    }
    drag.t = null;
    drag.moving = false;
    canvas.removeAttribute("data-drag");
  };

  on(canvas, "pointerdown", (e) => {
    if (e.button !== 0) return;
    const t = thingAt(e.clientX, e.clientY);
    if (up) {
      if (t !== up) down();
      return;
    }
    if (!t || tidying) return;
    drag.t = t;
    drag.moving = false;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.at = performance.now();
    o.tag.style.opacity = "0";
    canvas.setPointerCapture(e.pointerId);
  });
  // Fingeren på en ting drar tingen; ellers scroller siden som vanlig.
  on(
    canvas,
    "touchstart",
    (e) => {
      if (up) return;
      const t = thingAt(e.touches[0].clientX, e.touches[0].clientY);
      if (t && !t.fixed) e.preventDefault();
    },
    { passive: false }
  );
  on(canvas, "pointermove", (e) => {
    const t = drag.t;
    if (!t) {
      if (e.pointerType === "touch") return;
      const h = up ? null : thingAt(e.clientX, e.clientY);
      const key = h?.lift ?? h?.toy;
      canvas.dataset.hot = key ? "click" : h ? "grab" : "";
      o.tag.style.opacity = key ? "1" : "0";
      if (key) {
        const r = host.getBoundingClientRect();
        o.tag.textContent = o.label(key, { on: h?.isOn?.() ?? false });
        o.tag.style.transform = `translate(${Math.min(r.width - 190, e.clientX - r.left + 16)}px,${e.clientY - r.top + 16}px)`;
      }
      return;
    }
    if (t.fixed) return;
    if (!drag.moving) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
      grab(t);
      drag.moving = true;
      canvas.setAttribute("data-drag", "");
    }
    aim(e.clientX, e.clientY);
    if (!ray.ray.intersectPlane(plane, hitP)) return;
    const low = t.home.p.y;
    drag.target.set(
      clamp(hitP.x + drag.offset.x, -desk.x - 1.6, desk.x + 1.6),
      // Høyt nok til å gå klar av det som ligger på pulten.
      1.15 + low,
      clamp(hitP.z + drag.offset.z, -desk.z + 0.6, desk.z + 1.8)
    );
    t.body?.wakeUp();
  });
  on(canvas, "pointerup", () => {
    const { t, moving, at } = drag;
    release();
    if (!t || moving || performance.now() - at > 500) return;
    if (t.lift) lift(t.lift);
    else if (t.act) {
      t.act();
      wake(60);
    }
  });
  on(canvas, "pointercancel", release);
  on(canvas, "pointerleave", () => {
    o.tag.style.opacity = "0";
  });

  /* ---------- Klokka ---------- */

  const oslo = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Oslo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  let tick = 0;
  const setClock = () => {
    const now = Math.floor(Date.now() / 1000);
    if (now === tick) return;
    tick = now;
    const date = new Date();
    const [h, m, s] = oslo.format(date).split(":").map(Number);
    mClock.set(h, m, s);
    const time = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    if (time === minute) return;
    minute = time;
    const day = new Intl.DateTimeFormat(lang === "no" ? "nb-NO" : "en-GB", {
      timeZone: "Europe/Oslo",
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    home.draw(time, day.format(date));
  };

  /* ---------- Løkka ---------- */

  const R = V(0, 0, 0);
  const U = V(0, 0, 0);
  const F = V(0, 0, 0);
  const dst = V(0, 0, 0);
  const qA = new THREE.Quaternion();
  let acc = 0;
  let open = 0;
  let last = 0;
  let idle = 0;
  let raf = 0;

  const camTo = (p: THREE.Vector3, q: THREE.Quaternion, t: number) => {
    cam.position.lerpVectors(camFrom.p, p, t);
    cam.quaternion.copy(camFrom.q).slerp(q, t);
  };

  const busy = () => {
    if (frames > 0 || drag.t || tidying || camK || (up && k < 1)) return true;
    if (Math.abs(light.on - light.t) > 0.004 || cube.t !== cube.goal || ringing.t > 0) return true;
    if (Math.abs(coffee.level - coffee.goal) > 0.004 || coffee.pour > 0) return true;
    if (spin.speed > 0.01 || stuck.some((s) => s.t < 1) || (open > 0 && open < 1)) return true;
    return things.some(
      (t) =>
        t.back > 0 ||
        (t.body &&
          t.body.type === CANNON.Body.DYNAMIC &&
          t.body.sleepState !== CANNON.Body.SLEEPING)
    );
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const ms = last ? Math.min(50, now - last) : 16;
    // Står alt i ro, holder det med 30 bilder i sekundet til skjermen og dampen.
    // Med redusert bevegelse tegnes det bare når noe faktisk skjer.
    if (!busy()) {
      idle += ms;
      last = now;
      if (o.still ? idle < 1000 : idle < 32) return;
    }
    const dt = Math.max(ms, idle) / 1000;
    idle = 0;
    last = now;
    if (frames > 0) frames--;

    light.t += (light.on - light.t) * (1 - Math.exp(-dt / 0.09));
    if (Math.abs(light.on - light.t) < 0.004) light.t = light.on;
    spot.intensity = lum.spot * (0.02 + 0.98 * light.t);
    hemi.intensity = lum.hemi * (0.6 + 0.4 * light.t);
    mLamp.bulb.color.setRGB(0.12 + 0.88 * light.t, 0.12 + 0.8 * light.t, 0.12 + 0.6 * light.t);

    key.intensity = (up && !up.fixed ? easeOut(k) : Math.max(0, key.intensity / 2.4 - dt * 4)) * 2.4;
    if (key.intensity > 0) {
      key.position.copy(cam.position);
      F.set(0, 0, -1).applyQuaternion(cam.quaternion);
      key.target.position.copy(cam.position).add(F);
      key.target.updateMatrixWorld();
    }

    setClock();
    if (!o.still) saver.draw(dt);

    // Platespilleren: armen først, så plata opp i fart.
    spin.arm = clamp(spin.arm + (spin.on ? dt : -dt) / 0.8, 0, 1);
    mPlayer.arm(easeInOut(spin.arm));
    spin.speed += ((spin.on ? 1 : 0) - spin.speed) * (1 - Math.exp(-dt / 0.35));
    if (!o.still) mPlayer.disc.rotation.y -= spin.speed * dt * 3.49;

    // Kuben: ni trekk på drøye tre sekunder.
    if (cube.t !== cube.goal) {
      const s = dt * 3.6;
      cube.t =
        cube.goal > cube.t ? Math.min(cube.goal, cube.t + s) : Math.max(cube.goal, cube.t - s);
      mRubik.pose(cube.t);
    }

    // Kaffen.
    if (coffee.pour > 0) {
      coffee.pour = Math.max(0, coffee.pour - dt / 1.5);
      mMug.stream.visible = coffee.pour > 0.12;
      mMug.stream.position.copy(mug.object.position);
      mMug.stream.position.y += 1.25;
    } else mMug.stream.visible = false;
    const rate = coffee.pour > 0 ? 0.6 : 0.25;
    coffee.level += (coffee.goal - coffee.level) * (1 - Math.exp(-dt / rate));
    if (Math.abs(coffee.goal - coffee.level) < 0.004) coffee.level = coffee.goal;
    mMug.level(coffee.level);
    mMug.steam.forEach((s, i) => {
      const t = ((now / 1000) * 0.28 + i / 5) % 1;
      s.position.copy(mug.object.position);
      s.position.x += Math.sin(now / 900 + i * 2.1) * 0.13 * t;
      s.position.y += 0.5 + t * 1.7;
      s.scale.setScalar(0.35 + t * 0.75);
      s.material.opacity = o.still ? 0 : Math.sin(t * PI) * 0.13 * Math.min(1, coffee.level * 2.2);
    });

    if (tidying) {
      tidyK = o.still ? 1 : Math.min(1, tidyK + dt / 0.75);
      const e = easeOut(tidyK);
      for (const { t, p, q } of tidying) {
        dst.lerpVectors(p, t.home.p, e);
        dst.y += Math.sin(e * PI) * 1.3;
        qA.copy(q).slerp(t.home.q, e);
        t.body?.position.set(dst.x, dst.y, dst.z);
        t.body?.quaternion.set(qA.x, qA.y, qA.z, qA.w);
      }
      if (tidyK >= 1) {
        for (const { t } of tidying) free(t);
        tidying = null;
      }
    }

    acc = Math.min(0.05, acc + dt);
    while (acc >= STEP) {
      hold();
      world.step(STEP);
      acc -= STEP;
    }

    const wantOpen = !narrow && up?.key === "book" && k > 0.3;
    open = o.still
      ? wantOpen
        ? 1
        : 0
      : clamp(open + (wantOpen ? dt / 0.5 : -dt / 0.3), 0, 1);
    mBook.open(easeInOut(open));

    if (up) {
      k = o.still ? 1 : Math.min(1, k + dt / 0.64);
      const e = easeOut(k);
      const p = pose(up);
      const q = up.fixed ? up.object.getWorldQuaternion(qA) : qA.copy(cam.quaternion);
      R.set(1, 0, 0).applyQuaternion(q);
      U.set(0, 1, 0).applyQuaternion(q);
      F.set(0, 0, 1).applyQuaternion(q);
      if (up.fixed) {
        dst
          .copy(up.object.position)
          .addScaledVector(R, p.fx - p.ox)
          .addScaledVector(U, p.fy - p.oy)
          .addScaledVector(F, p.fz + p.d);
        camTo(dst, q, e);
      } else {
        dst
          .copy(cam.position)
          .addScaledVector(F, -p.d - p.fz)
          .addScaledVector(R, p.ox - p.fx)
          .addScaledVector(U, p.oy - p.fy);
        up.object.position.lerpVectors(up.from.p, dst, e);
        up.object.quaternion.copy(up.from.q).slerp(cam.quaternion, e);
      }
      if (k > 0.93 && (up.key !== "book" || open >= 1) && up.lift && SURFACE[up.lift]) o.overlay.setAttribute("data-on", "");
    } else if (camK) {
      camK = o.still ? 1 : Math.min(1, camK + dt / 0.64);
      camTo(base.p, base.q, easeOut(camK));
      if (camK >= 1) camK = 0;
    }

    for (const t of things) {
      if (t === up) continue;
      const b = t.body;
      if (!b) continue;
      if (t.back) {
        t.back = o.still ? 1 : Math.min(1, t.back + dt / 0.52);
        const e = easeInOut(t.back);
        dst.copy(t.home.p);
        dst.y += 0.02;
        t.object.position.lerpVectors(t.from.p, dst, e);
        t.object.quaternion.copy(t.from.q).slerp(t.home.q, e);
        if (t.back >= 1) {
          t.back = 0;
          b.position.set(dst.x, dst.y, dst.z);
          b.quaternion.set(t.home.q.x, t.home.q.y, t.home.q.z, t.home.q.w);
          free(t);
        }
        continue;
      }
      if (t.fixed) continue;
      // Faller noe utenfor pulten, kommer det tilbake på plassen sin.
      if (b.position.y < -5) {
        b.position.set(t.home.p.x, t.home.p.y + 2.2, t.home.p.z);
        b.quaternion.set(t.home.q.x, t.home.q.y, t.home.q.z, t.home.q.w);
        b.velocity.setZero();
        b.angularVelocity.setZero();
      }
      t.object.position.set(b.position.x, b.position.y, b.position.z);
      t.object.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    }
    if (ringing.t > 0) {
      ringing.t = Math.max(0, ringing.t - dt);
      if (!o.still) {
        clock.object.position.x += Math.sin(now / 9) * 0.02;
        clock.object.rotateZ(Math.sin(now / 11) * 0.05);
      }
    }
    for (const s of stuck) {
      if (s.t >= 1) continue;
      s.t = Math.min(1, s.t + dt / 0.8);
      const e = easeInOut(s.t);
      s.mesh.position.lerpVectors(s.from, s.to, e);
      s.mesh.position.z += Math.sin(e * PI) * 1.2;
      s.mesh.quaternion.copy(s.fq).slerp(s.tq, e);
    }
    gl.render(scene, cam);
  };

  resize();
  setClock();
  gl.render(scene, cam);
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  // Løkka går bare mens pulten er i bildet og fanen er synlig.
  let seen = true;
  const run = () => {
    const go = seen && !document.hidden;
    if (go && !raf) {
      last = 0;
      wake();
      raf = requestAnimationFrame(frame);
    } else if (!go && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (!go && spin.on && document.hidden) {
      spin.on = false;
      audio.stop();
    }
  };
  const io = new IntersectionObserver((e) => {
    seen = e[e.length - 1].isIntersecting;
    run();
  });
  io.observe(host);
  document.addEventListener("visibilitychange", run, { signal: ac.signal });
  o.onReady();

  return {
    lift,
    down,
    tidy,
    setPhone(a) {
      app = a;
      void setScreen();
    },
    setLang(l) {
      lang = l;
      minute = "";
      tick = 0;
      void setScreen();
    },
    setSheet(c, color) {
      const g = sheetCanvas.getContext("2d");
      if (!g) return;
      g.fillStyle = color;
      g.fillRect(0, 0, 256, 256);
      if (c) g.drawImage(c, 0, 0, 256, 256);
      sheetTex.needsUpdate = true;
      wake();
    },
    stickNote,
    dispose() {
      ac.abort();
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(raf);
      audio.dispose();
      scene.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        m.geometry.dispose();
        for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
          (x as THREE.MeshStandardMaterial).map?.dispose();
          x.dispose();
        }
      });
      scene.environment?.dispose();
      gl.dispose();
      gl.forceContextLoss();
    },
  };
}

export { NOTE_COLORS };
