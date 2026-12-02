"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Copy } from "@/lib/copy";
import {
  FACES,
  IDENTITY,
  SOLUTION,
  SOLVED,
  STATES,
  TO_FRONT,
  qAxis,
  qMul,
  qToCss,
  slerp,
  stickerAt,
  type Face,
  type Quat,
} from "@/lib/cube";
import { prefersReducedMotion, useDeferredMount, useInView, useScrollFrame } from "@/lib/fx";
import type { Offer } from "@/lib/offers";
import { PROJECTS, type Project } from "@/lib/projects";
import type { Lang } from "@/lib/types";
import headStyles from "./SectionHead.module.css";
import styles from "./ProjectCube.module.css";

/* Navnene er vanlig tekst som scroller forbi, og bare kuben står fast ved siden
   av (på mobil: over). Kuben løses mens seksjonen kommer inn, og snur seg så til
   prosjektet som ligger på leselinja. Siden stopper aldri opp. */

const N = PROJECTS.length;
const BY_FACE = Object.fromEntries(PROJECTS.map((p) => [p.face, p])) as Record<Face, Project>;

const FACE_TF: Record<Face, string> = {
  F: "",
  B: "rotateY(180deg) ",
  R: "rotateY(90deg) ",
  L: "rotateY(-90deg) ",
  U: "rotateX(90deg) ",
  D: "rotateX(-90deg) ",
};

// Litt på skrå, så man alltid ser tre sider og den i fokus er den største.
const TILT = qMul(qAxis(1, 0, 0, -17), qAxis(0, 1, 0, -24));
const TARGETS: Quat[] = PROJECTS.map((p) => qMul(TILT, TO_FRONT[p.face]));
const START = qMul(qAxis(1, 0, 0, -24), qAxis(0, 1, 0, -60));

// Hvor stor del av veien mellom to navn kuben står i ro på hver side.
const REST = 0.18;
// Så langt må siden scrolles før et valgt navn slippes fri igjen.
const RELEASE_PX = 30;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);

function OfferSticker({ o }: { o: Offer }) {
  const ore = o.price % 100;
  return (
    <>
      <Image src={o.imageUrl} alt="" fill sizes="140px" draggable={false} />
      <span className={styles.price}>
        {Math.floor(o.price / 100)}
        <sup>{ore ? String(ore).padStart(2, "0") : "kr"}</sup>
      </span>
    </>
  );
}

interface Props {
  t: Copy;
  lang: Lang;
  offers: Offer[];
}

export default function ProjectCube({ t, lang, offers }: Props) {
  const [sectionRef, inView] = useInView<HTMLElement>("200px");
  const [nearRef, near] = useDeferredMount<HTMLDivElement>("1200px");
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cubeRef = useRef<HTMLDivElement | null>(null);
  const cubieRefs = useRef<(HTMLDivElement | null)[]>([]);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);

  // Lever utenfor React — skrives per frame. `pos` er plassen i lista: −1 er
  // stokket, 0 er første prosjekt, N − 1 det siste.
  const st = useRef({
    goal: -1,
    pos: NaN,
    active: -1,
    shown: -1,
    picked: -1,
    pickedY: 0,
    spin: IDENTITY as Quat,
    vx: 0,
    vy: 0,
    drag: false,
    lx: 0,
    ly: 0,
    last: "",
  }).current;

  const poseCubies = (q: number) => {
    const n = SOLUTION.length;
    const raw = Math.min(0.99999, Math.max(0, q)) * n;
    const k = q >= 1 ? n : Math.floor(raw);
    let tt = q >= 1 ? 0 : raw - k;
    tt = tt < 0.5 ? 2 * tt * tt : 1 - (2 - 2 * tt) ** 2 / 2;
    const mv = k < n ? SOLUTION[k] : null;
    // Biter som ikke er med i trekket, står stille og trenger ikke skrives.
    const all = k !== st.shown;
    st.shown = k;
    STATES[k].forEach((c, i) => {
      const el = cubieRefs.current[i];
      const turning = mv !== null && c.p[mv.axis] === mv.layer;
      if (!el || (!turning && !all)) return;
      const pre =
        turning && mv
          ? `rotate3d(${+(mv.axis === 0)},${+(mv.axis === 1)},${+(mv.axis === 2)},${(mv.dir * 90 * tt).toFixed(2)}deg) `
          : "";
      const [x, y, z] = c.p;
      const m = c.m;
      el.style.transform =
        `${pre}translate3d(calc(var(--cs) * ${x}),calc(var(--cs) * ${y}),calc(var(--cs) * ${z})) ` +
        `matrix3d(${m[0]},${m[3]},${m[6]},0,${m[1]},${m[4]},${m[7]},0,${m[2]},${m[5]},${m[8]},0,0,0,0,1)`;
    });
  };

  const draw = (dt: number) => {
    const still = prefersReducedMotion();
    const goal = st.picked >= 0 ? st.picked : still ? Math.max(0, Math.round(st.goal)) : st.goal;
    if (Number.isNaN(st.pos) || still) st.pos = goal;
    else st.pos += (goal - st.pos) * (1 - Math.exp(-dt / 130));
    if (Math.abs(goal - st.pos) < 1e-4) st.pos = goal;
    const pos = st.pos;

    if (!st.drag) {
      if (st.vx || st.vy) st.spin = qMul(qMul(qAxis(0, 1, 0, st.vx), qAxis(1, 0, 0, -st.vy)), st.spin);
      const keep = 0.94 ** (dt / 16.7);
      st.vx = Math.abs(st.vx) < 0.02 ? 0 : st.vx * keep;
      st.vy = Math.abs(st.vy) < 0.02 ? 0 : st.vy * keep;
      // Når spinnet har roet seg, vender kuben tilbake til prosjektet i fokus.
      if (Math.abs(st.vx) + Math.abs(st.vy) < 0.4 && st.spin !== IDENTITY) {
        st.spin = slerp(st.spin, IDENTITY, still ? 1 : 1 - Math.exp(-dt / 420));
        if (Math.abs(st.spin[3]) > 0.999999) st.spin = IDENTITY;
      }
    }

    let base: Quat;
    if (pos < 0) base = slerp(START, TARGETS[0], easeInOut(clamp01(pos + 1)));
    else {
      const i = Math.min(N - 2, Math.floor(pos));
      base = slerp(
        TARGETS[i],
        TARGETS[i + 1],
        easeInOut(clamp01((pos - i - REST) / (1 - 2 * REST)))
      );
    }
    const css = qToCss(qMul(st.spin, base));
    const key = `${css}|${pos.toFixed(4)}`;
    if (key === st.last) return;
    st.last = key;

    poseCubies(pos < 0 ? (pos + 1) / 0.94 : 1);
    if (cubeRef.current) cubeRef.current.style.transform = css;
    const active = Math.max(0, Math.round(pos));
    if (active !== st.active) {
      st.active = active;
      mark(active);
    }
    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      const o = (0.28 + 0.72 * clamp01(1 - Math.abs(i - Math.max(0, pos)) * 1.1)).toFixed(2);
      if (el.style.opacity !== o) el.style.opacity = o;
    });
  };

  const mark = (active: number) => {
    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      if (i === active) el.setAttribute("data-on", "");
      else el.removeAttribute("data-on");
    });
    stageRef.current?.style.setProperty("--tint", PROJECTS[active].tint);
  };

  useScrollFrame(({ scrollY, vhLive, vw }) => {
    if (st.picked >= 0 && Math.abs(scrollY - st.pickedY) > RELEASE_PX) st.picked = -1;
    const rects: DOMRect[] = [];
    for (const el of itemRefs.current) if (el) rects.push(el.getBoundingClientRect());
    if (rects.length < N || rects[N - 1].bottom < -vhLive || rects[0].top > vhLive * 3) return;
    // På mobil står kuben øverst, så leselinja ligger i feltet under den.
    let line = vhLive * 0.5;
    if (vw <= 820 && stageRef.current) {
      const b = stageRef.current.getBoundingClientRect().bottom;
      line = b + (vhLive - b) * 0.42;
    }
    const mid = rects.map((r) => r.top + r.height / 2);
    if (line < mid[0]) {
      // Kuben løses på strekket fra seksjonen dukker opp til første navn.
      st.goal = Math.max(-1, -(mid[0] - line) / (vhLive * 0.62));
      return;
    }
    let goal = N - 1;
    for (let i = 0; i < N - 1; i++) {
      if (line < mid[i + 1]) {
        goal = i + (line - mid[i]) / Math.max(1, mid[i + 1] - mid[i]);
        break;
      }
    }
    st.goal = goal;
  });

  useEffect(() => {
    st.last = "";
    st.shown = -1;
    draw(16);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Språkbytte kan bytte ut noder, så markeringen settes på nytt.
  useEffect(() => {
    if (st.active >= 0) mark(st.active);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  useEffect(() => {
    if (!inView) return;
    let raf = 0;
    let last = 0;
    const loop = (ts: number) => {
      raf = requestAnimationFrame(loop);
      draw(last ? Math.min(50, ts - last) : 16);
      last = ts;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    st.drag = true;
    st.lx = e.clientX;
    st.ly = e.clientY;
    st.vx = st.vy = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!st.drag) return;
    st.vx = (e.clientX - st.lx) * 0.4;
    // På touch er loddrett bevegelse scroll (touch-action: pan-y).
    st.vy = e.pointerType === "touch" ? 0 : (e.clientY - st.ly) * 0.4;
    st.lx = e.clientX;
    st.ly = e.clientY;
    st.spin = qMul(qMul(qAxis(0, 1, 0, st.vx), qAxis(1, 0, 0, -st.vy)), st.spin);
  };
  const onUp = () => {
    st.drag = false;
  };

  const pick = (i: number) => {
    st.picked = i;
    st.pickedY = window.scrollY;
    st.spin = IDENTITY;
    st.vx = st.vy = 0;
  };

  const live = offers.length >= 9;

  return (
    <section id="prosjekter" ref={sectionRef} className={styles.section}>
      <div className={headStyles.head}>
        <h2 className={headStyles.title}>{t.workTitle}</h2>
      </div>

      <div className={styles.grid}>
        <div>
          <ol className={styles.list}>
            {PROJECTS.map((p, i) => (
              <li
                key={p.id}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                className={styles.item}
                style={{ "--tint": p.tint } as React.CSSProperties}
              >
                <h3 className={styles.name}>
                  <button type="button" onClick={() => pick(i)}>
                    {p.name[lang]}
                  </button>
                </h3>
                <p className={styles.line}>{p.line[lang]}</p>
                <div className={styles.meta}>
                  <a href={p.links[0].url} target="_blank" rel="noreferrer" className={styles.open}>
                    {p.links[0].label[lang]} <span aria-hidden="true">↗</span>
                  </a>
                  <span className={styles.status}>{p.status[lang]}</span>
                </div>
              </li>
            ))}
          </ol>
          <div className={styles.all}>
            <Link href="/prosjekter" className={styles.allBtn}>
              {t.allProjects} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        <div ref={nearRef} className={styles.stageCol}>
          <div
            ref={stageRef}
            className={styles.stage}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <div className={styles.glow} />
            <div ref={cubeRef} className={styles.cube} role="img" aria-label={t.cubeLabel}>
              {SOLVED.map((c, i) => (
                <div
                  // Statisk liste — indeksen er stabil.
                  key={i}
                  ref={(el) => {
                    cubieRefs.current[i] = el;
                  }}
                  className={styles.cubie}
                >
                  {FACES.map((f) => {
                    const at = stickerAt(f, c.p);
                    const p = BY_FACE[f];
                    return (
                      <div
                        key={f}
                        className={styles.face}
                        style={{ transform: `${FACE_TF[f]}translateZ(calc(var(--cs) / 2))` }}
                      >
                        {at && near ? (
                          p.id === "tilbud" && live ? (
                            <span className={`${styles.sticker} ${styles.offer}`}>
                              <OfferSticker o={offers[at[1] * 3 + at[0]]} />
                            </span>
                          ) : (
                            <span
                              className={styles.sticker}
                              style={{
                                backgroundImage: `url(${p.image})`,
                                backgroundPosition: `${at[0] * 50}% ${at[1] * 50}%`,
                              }}
                            />
                          )
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
