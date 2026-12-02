"use client";

import { useEffect, useRef } from "react";
import type { Copy } from "@/lib/copy";
import { prefersReducedMotion, useGlide, useScrollFrame } from "@/lib/fx";
import { fmtMonthYearFull } from "@/lib/time";
import type { Lang } from "@/lib/types";
import styles from "./Now.module.css";

/* Scrollstory: kapitlene er vanlig tekst som scroller forbi, og bare grafikken
   står fast ved siden av (på mobil: over). Siden stopper aldri opp; scenene
   drives av hvor teksten ligger i forhold til en leselinje. */

// Hvor i hvert kapittel (0 = toppen når leselinja, 1 = bunnen) scenen starter
// og er ferdig animert — resten av veien holder den ferdigtilstanden.
// Kapittel 01 venter til grafikken har festet seg; før det er den fortsatt på
// vei inn i bildet, og animasjonen ville vært ferdig før man så den.
const SCENE_FROM = [0.42, -0.1];
const SCENE_TO = [0.88, 0.6];
// Hvor stor del av et kapittel overtoningen mellom to scener tar.
const SCENE_FADE = 0.2;
const LAST = SCENE_FROM.length - 1;

/* ---------- Kapittel 01: nevralt nett — statisk geometri ---------- */

const NET_LAYERS = [3, 5, 4, 2];
const NET_X = [64, 152, 248, 336];
const NET_CY = 178;
const NET_GAP = 54;

const NET_NODES: { x: number; y: number; layer: number }[] = [];
const NET_EDGES: { x: number; y: number; w: number; deg: number; layer: number }[] = [];
{
  const pts = NET_LAYERS.map((n, layer) =>
    Array.from({ length: n }, (_, i) => ({
      x: NET_X[layer],
      y: NET_CY + (i - (n - 1) / 2) * NET_GAP,
      layer,
    }))
  );
  for (const layer of pts) for (const p of layer) NET_NODES.push(p);
  for (let l = 0; l < pts.length - 1; l++) {
    for (const a of pts[l]) {
      for (const b of pts[l + 1]) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        NET_EDGES.push({
          layer: l,
          x: a.x,
          y: a.y,
          w: Math.round(Math.hypot(dx, dy)),
          deg: +((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(2),
        });
      }
    }
  }
}

/* ---------- Kapittel 02: skjermen — abstrakte kodelinjer ---------- */

const CODE_COLOR: Record<string, string> = {
  k: "#d9ff63",
  t: "rgba(244,241,232,.78)",
  m: "rgba(244,241,232,.26)",
  a: "#4fc3c3",
  w: "#ff7a4d",
};
const CODE_LINES = (
  [
    { indent: 0, segs: [[34, "k"], [56, "t"], [9, "m"]] },
    { indent: 0, segs: [[28, "k"], [64, "a"]] },
    { indent: 0, segs: [] },
    { indent: 0, segs: [[24, "w"], [72, "t"], [13, "m"]] },
    { indent: 14, segs: [[46, "t"], [28, "m"], [38, "a"]] },
    { indent: 14, segs: [[60, "t"], [20, "k"]] },
    { indent: 28, segs: [[32, "k"], [50, "t"]] },
    { indent: 28, segs: [[42, "t"], [26, "w"], [17, "m"]] },
    { indent: 14, segs: [[30, "m"]] },
    { indent: 0, segs: [[20, "m"]] },
    { indent: 0, segs: [] },
    { indent: 0, segs: [[44, "k"], [36, "t"], [22, "a"]] },
  ] as { indent: number; segs: [number, string][] }[]
).map((l) => ({ indent: l.indent, segs: l.segs.map((s) => ({ w: s[0], c: CODE_COLOR[s[1]] })) }));

const CREW = ["#d9ff63", "#4fc3c3", "#ff7a4d"];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smoothstep = (e0: number, e1: number, x: number) => {
  const v = clamp01((x - e0) / (e1 - e0));
  return v * v * (3 - 2 * v);
};

export default function Now({ t, lang, now }: { t: Copy; lang: Lang; now: number }) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageColRef = useRef<HTMLDivElement | null>(null);
  const chapRefs = useRef<(HTMLDivElement | null)[]>([]);
  const textRefs = useRef<(HTMLDivElement | null)[]>([]);
  const numRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const railRef = useRef<HTMLDivElement | null>(null);
  const railFillRef = useRef<HTMLDivElement | null>(null);
  const sceneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stageInnerRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const edgeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const caretRef = useRef<HTMLSpanElement | null>(null);
  const crewRefs = useRef<(HTMLSpanElement | null)[]>([]);

  // Tilstand som lever utenfor React — skrives per frame.
  const st = useRef({
    chapIdx: 0,
    // Sist tegnede fremdrift og opasitet per scene; NaN tvinger ny tegning.
    sceneQ: SCENE_FROM.map(() => NaN),
    sceneO: SCENE_FROM.map(() => ""),
    lastW: 0,
    lastSH: 0,
  }).current;

  const mark = (els: (HTMLElement | null)[], idx: number) => {
    els.forEach((el, i) => {
      if (!el) return;
      if (i === idx) el.setAttribute("data-on", "");
      else el.removeAttribute("data-on");
    });
  };

  // Kalles bare når kapittelindeksen faktisk endrer seg — ikke hver frame.
  const setChapter = (idx: number) => {
    st.chapIdx = idx;
    mark(chapRefs.current, idx);
    mark(sceneRefs.current, idx);
  };

  const fitStage = () => {
    const stage = stageRef.current;
    const inner = stageInnerRef.current;
    if (!stage || !inner) return;
    const s = Math.min(1, stage.clientWidth / 400, stage.clientHeight / 410);
    inner.style.transform = `scale(${s.toFixed(3)})`;
  };

  const netFrame = (q: number) => {
    NET_NODES.forEach((n, i) => {
      const el = nodeRefs.current[i];
      if (!el) return;
      if (q > n.layer * 0.22) el.setAttribute("data-on", "");
      else el.removeAttribute("data-on");
    });
    NET_EDGES.forEach((e, i) => {
      const el = edgeRefs.current[i];
      if (!el) return;
      if (q > e.layer * 0.22 + 0.11) el.setAttribute("data-on", "");
      else el.removeAttribute("data-on");
    });
  };

  const corpFrame = (q: number) => {
    const rows = rowRefs.current;
    const n = rows.length;
    if (!n) return;
    const tt = Math.max(0, Math.min(1, q / 0.9)) * n;
    for (let i = 0; i < n; i++) {
      const row = rows[i];
      if (!row) continue;
      const v = Math.max(0, Math.min(1, tt - i));
      const c = `inset(0 ${((1 - v) * 100).toFixed(1)}% 0 0)`;
      if (row.style.clipPath !== c) row.style.clipPath = c;
    }
    const caret = caretRef.current;
    const ci = Math.max(0, Math.min(n - 1, Math.floor(tt)));
    const row = rows[ci];
    if (caret && row) {
      const cv = Math.max(0, Math.min(1, tt - ci));
      caret.style.top = `${row.offsetTop + 2}px`;
      caret.style.left = `${row.offsetLeft + row.offsetWidth * cv}px`;
      // Blinkingen styrer opacity, så ferdig-tilstanden må bruke visibility.
      caret.style.visibility = tt >= n ? "hidden" : "visible";
    }
    crewRefs.current.forEach((el, i) => {
      if (!el) return;
      if (q > 0.2 + i * 0.14) el.setAttribute("data-on", "");
      else el.removeAttribute("data-on");
    });
  };

  /**
   * Tegner scenene for en kontinuerlig posisjon i historien: 0–1 er kapittel
   * 01 og 1–2 kapittel 02. Scenene tones over i hverandre rundt grensen i
   * stedet for å bytte brått.
   */
  const renderStory = (pos: number) => {
    const still = prefersReducedMotion();
    const idx = Math.max(0, Math.min(LAST, Math.floor(pos)));
    if (idx !== st.chapIdx) setChapter(idx);
    for (let i = 0; i <= LAST; i++) {
      const from = SCENE_FROM[i];
      const q = still ? 1 : clamp01((pos - i - from) / (SCENE_TO[i] - from));
      let o = 1;
      if (i > 0) o = Math.min(o, clamp01((pos - i) / SCENE_FADE + 0.5));
      if (i < LAST) o = Math.min(o, clamp01((i + 1 - pos) / SCENE_FADE + 0.5));
      const ov = String(Math.round(o * 1000) / 1000);
      const scene = sceneRefs.current[i];
      if (scene && st.sceneO[i] !== ov) {
        st.sceneO[i] = ov;
        scene.style.opacity = ov;
      }
      if (o > 0 && q !== st.sceneQ[i]) {
        st.sceneQ[i] = q;
        if (i === 0) netFrame(q);
        else corpFrame(q);
      }
    }
  };

  const glide = useGlide(renderStory, 110);

  // Posisjonen kommer fra hvor kapittelteksten ligger i forhold til en
  // leselinje. Teksten scroller helt vanlig; bare scenene glir etter.
  const storyFrame = (vh: number, vw: number) => {
    // Lesefase: alle rects hentes før noe skrives.
    const rects: DOMRect[] = [];
    for (const el of chapRefs.current) if (el) rects.push(el.getBoundingClientRect());
    const n = rects.length;
    if (!n) return;
    // På mobil står grafikken øverst, så leselinja ligger i feltet under den.
    let line = vh * 0.5;
    const col = stageColRef.current;
    if (vw <= 820 && col) {
      const b = col.getBoundingClientRect().bottom;
      line = b + (vh - b) * 0.36;
    }
    const first = numRefs.current[0]?.getBoundingClientRect();
    const last = numRefs.current[n - 1]?.getBoundingClientRect();

    let pos = n;
    for (let i = 0; i < n; i++) {
      if (line < rects[i].bottom) {
        pos = i + (line - rects[i].top) / Math.max(1, rects[i].height);
        break;
      }
    }
    pos = Math.max(-1, Math.min(n, pos));

    const textRects = textRefs.current.map((el) => (el ? el.getBoundingClientRect() : null));

    // Skrivefase. Teksten dimmes etter avstand til leselinja — direkte, uten
    // glid, siden den allerede følger scrollen.
    for (let i = 0; i < n; i++) {
      const el = textRefs.current[i];
      const tr = textRects[i];
      if (!el || !tr) continue;
      const c = tr.top + tr.height / 2;
      const e = 1 - smoothstep(vh * 0.08, vh * 0.42, Math.abs(c - line));
      const o = String(Math.round((0.26 + 0.74 * e) * 100) / 100);
      if (el.style.opacity !== o) el.style.opacity = o;
    }
    const rail = railRef.current;
    const fill = railFillRef.current;
    if (rail && first && last) {
      const y0 = first.top + first.height / 2;
      const y1 = last.top + last.height / 2;
      const top = `${Math.round(y0 - rects[0].top)}px`;
      const h = `${Math.round(y1 - y0)}px`;
      if (rail.style.top !== top) rail.style.top = top;
      if (rail.style.height !== h) rail.style.height = h;
      if (fill) {
        const f = `${Math.round(Math.max(0, Math.min(y1 - y0, line - y0)))}px`;
        if (fill.style.height !== f) fill.style.height = f;
      }
    }

    glide(pos);
  };

  useScrollFrame(({ vhLive, vw }) => {
    const sec = sectionRef.current;
    if (!sec) return;
    const sh = stageRef.current ? stageRef.current.clientHeight : 0;
    if (st.lastW !== vw || st.lastSH !== sh) {
      st.lastW = vw;
      st.lastSH = sh;
      fitStage();
    }
    const r = sec.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vhLive) return;
    storyFrame(vhLive, vw);
  });

  // Re-marker aktivt kapittel etter re-render (f.eks. språkbytte), i tilfelle
  // React har byttet ut noder siden forrige imperative markering.
  useEffect(() => {
    setChapter(st.chapIdx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  useEffect(() => {
    fitStage();
  }, []);

  const stage = (
    <div ref={stageRef} className={styles.stage}>
      <div ref={stageInnerRef} className={styles.stageInner}>
        <div
          ref={(el) => {
            sceneRefs.current[0] = el;
          }}
          className={styles.scene}
          data-on=""
        >
          {NET_EDGES.map((e, i) => (
            <div
              key={`${e.x}-${e.y}-${e.deg}`}
              ref={(el) => {
                edgeRefs.current[i] = el;
              }}
              className={styles.netEdge}
              style={{ left: e.x, top: e.y, width: e.w, transform: `rotate(${e.deg}deg)` }}
            />
          ))}
          {NET_NODES.map((nd, i) => (
            <div
              key={`${nd.x}-${nd.y}`}
              ref={(el) => {
                nodeRefs.current[i] = el;
              }}
              className={styles.netNode}
              style={{ left: nd.x, top: nd.y }}
            />
          ))}
          <div className={styles.netLabels}>
            {t.nowNet.map((l, i) => (
              <span key={`${l}-${i}`}>{l}</span>
            ))}
          </div>
        </div>

        <div
          ref={(el) => {
            sceneRefs.current[1] = el;
          }}
          className={`${styles.scene} ${styles.sceneCorp}`}
        >
          <div className={styles.monitor}>
            <div className={styles.screen}>
              <div className={styles.screenBar}>
                <div className={styles.trafficDots}>
                  <span />
                  <span />
                  <span />
                </div>
                <div className={styles.crewRow}>
                  {CREW.map((c, i) => (
                    <span
                      key={c}
                      ref={(el) => {
                        crewRefs.current[i] = el;
                      }}
                      className={styles.crew}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              </div>
              <div className={styles.code}>
                {CODE_LINES.map((l, i) => (
                  <div
                    // Statisk liste — indeksen er stabil.
                    key={i}
                    ref={(el) => {
                      rowRefs.current[i] = el;
                    }}
                    className={styles.codeRow}
                    style={{ marginLeft: l.indent }}
                  >
                    {l.segs.map((s, j) => (
                      <span key={j} style={{ width: s.w, background: s.c }} />
                    ))}
                  </div>
                ))}
                <span ref={caretRef} className={styles.caret} />
              </div>
            </div>
          </div>
          <div className={styles.monitorNeck} />
          <div className={styles.monitorFoot} />
        </div>

      </div>
    </div>
  );

  return (
    <section id="na" ref={sectionRef} className={styles.section}>
      <div className={styles.head}>
        <h2 className={styles.title}>{t.nowTitle}</h2>
        <span className={styles.date}>{fmtMonthYearFull(now, lang)}</span>
      </div>

      <div className={styles.grid}>
        <div className={styles.chapters}>
          <div ref={railRef} className={styles.rail}>
            <div ref={railFillRef} className={styles.fill} />
          </div>
          {t.now.map((n, i) => (
            <div
              // Indeks som key: listen er fast, og en stabil key hindrer at
              // språkbytte remonterer kapitlene og mister aktiv-markeringen.
              key={i}
              ref={(el) => {
                chapRefs.current[i] = el;
              }}
              className={styles.chap}
              data-on={i === 0 ? "" : undefined}
            >
              <span
                ref={(el) => {
                  numRefs.current[i] = el;
                }}
                className={styles.num}
              >
                0{i + 1}
              </span>
              <div
                ref={(el) => {
                  textRefs.current[i] = el;
                }}
              >
                <div className={styles.tagRow}>
                  <span className={styles.dot} />
                  <span className={styles.tag}>{n.tag}</span>
                </div>
                <h3 className={styles.chapTitle}>{n.title}</h3>
                <p className={styles.detail}>{n.detail}</p>
                <span className={styles.since}>{n.since}</span>
              </div>
            </div>
          ))}
        </div>

        <div ref={stageColRef} className={styles.stageCol}>
          {stage}
        </div>
      </div>
    </section>
  );
}
