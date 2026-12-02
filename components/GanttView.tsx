"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TYPE_COLOR, type Copy } from "@/lib/copy";
import { rgba, type ExperienceVM } from "@/lib/derive";
import { prefersReducedMotion, useGlide, useScrollFrame } from "@/lib/fx";
import { MONTHS, yearOf } from "@/lib/time";
import type { ExperienceType, Lang } from "@/lib/types";
import styles from "./GanttView.module.css";

const GANTT_SCRUB = true;
const BAND_ORDER: ExperienceType[] = ["Betalt", "Frivillig", "Utdanning"];

/* Diagrammet pinnes ikke: playheaden spoler mens det scroller inn i bildet,
   så siden stopper aldri opp. Spolingen starter når toppen av radene er 92 %
   ned i viewporten og er ferdig når den har nådd 30 %. */
const SCRUB_FROM = 0.92;
const SCRUB_TO = 0.3;

// Så langt må siden scrolles etter et drag før playheaden slippes fri igjen.
// Litt slark, så en skjelven styreflate ikke river den løs med en gang.
const RELEASE_PX = 24;

interface Props {
  t: Copy;
  lang: Lang;
  vms: ExperienceVM[];
  axis: { minY: number; maxY: number };
  now: number;
}

interface FlatSeg {
  a: number;
  b: number;
  role: number;
}

export default function GanttView({ t, lang, vms, axis, now }: Props) {
  const { minY, maxY } = axis;
  const pos = (v: number) => ((v - minY) / (maxY - minY)) * 100;

  const { bands, roleFlat, segFlat, segStart } = useMemo(() => {
    const bands: { key: ExperienceType; roles: { vm: ExperienceVM; idx: number }[] }[] = [];
    const roleFlat: ExperienceVM[] = [];
    const segFlat: FlatSeg[] = [];
    const segStart: number[] = [];
    for (const key of BAND_ORDER) {
      const list = vms.filter((v) => v.typeKey === key);
      if (!list.length) continue;
      const roles = list.map((vm) => {
        const idx = roleFlat.length;
        roleFlat.push(vm);
        segStart.push(segFlat.length);
        for (const s of vm.segs) segFlat.push({ a: s[0], b: s[1], role: idx });
        return { vm, idx };
      });
      bands.push({ key, roles });
    }
    return { bands, roleFlat, segFlat, segStart };
  }, [vms]);

  // Detaljkortet er klikk-valgt — scrubbing endrer aldri valget. Default er
  // første betalte rolle (indeks 0).
  const [sel, setSel] = useState(0);
  useEffect(() => {
    if (sel >= roleFlat.length) setSel(0);
  }, [roleFlat.length, sel]);
  const d = roleFlat[Math.min(sel, Math.max(0, roleFlat.length - 1))];

  const ticks = useMemo(() => {
    const list: { year: number; x: number }[] = [];
    for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) list.push({ year: y, x: pos(y) });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minY, maxY]);

  const chartRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const headRef = useRef<HTMLDivElement | null>(null);
  const yearRef = useRef<HTMLDivElement | null>(null);
  const monRef = useRef<HTMLDivElement | null>(null);
  const concRef = useRef<HTMLSpanElement | null>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const segRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Playheaden når brukeren har tatt den: `p` er satt så lenge den er holdt
  // eller står der den ble sluppet. null betyr at scrollen styrer.
  const manual = useRef({ p: null as number | null, drag: false, grab: 0, y: 0 }).current;
  const lastP = useRef(0);

  // Tegner diagrammet for en fremdrift p (0 = første år, 1 = aksens slutt).
  const render = (p: number) => {
    lastP.current = p;
    const year = minY + p * (maxY - minY);
    // Aksen har luft etter «nå» (maxY = now + margin); informasjonsverdiene
    // (måned, aktive roller, samtidighet) klampes til nå så slutt-tilstanden
    // aldri viser en fremtid der alt er «ferdig» — spesielt viktig under
    // prefers-reduced-motion, der p alltid er 1.
    const yEff = Math.min(year, now);

    // Identiske tilordninger trigger style recalc likevel, så alt sjekkes mot
    // inline-stilen først. Står p stille, blir hele skrivefasen en no-op i
    // stedet for 40+ oppdateringer per frame.
    const setStyle = (el: HTMLElement, prop: "left" | "width" | "opacity", v: string) => {
      if (el.style[prop] !== v) el.style[prop] = v;
    };

    const yv = String(Math.floor(yEff));
    const mv = MONTHS[lang][Math.max(0, Math.min(11, Math.floor((yEff % 1) * 12)))];
    if (headRef.current) {
      setStyle(headRef.current, "left", `${p * 100}%`);
      const text = `${mv} ${yv}`;
      if (headRef.current.getAttribute("aria-valuetext") !== text) {
        headRef.current.setAttribute("aria-valuetext", text);
        headRef.current.setAttribute("aria-valuenow", yEff.toFixed(2));
      }
    }
    if (yearRef.current && yearRef.current.textContent !== yv) yearRef.current.textContent = yv;
    if (monRef.current && monRef.current.textContent !== mv) monRef.current.textContent = mv;

    const live: Record<number, boolean> = {};
    for (let i = 0; i < segFlat.length; i++) {
      const s = segFlat[i];
      const el = segRefs.current[i];
      if (!el) continue;
      const k = Math.max(0, Math.min(1, (year - s.a) / Math.max(0.0001, s.b - s.a)));
      const fill = el.firstElementChild as HTMLElement | null;
      if (fill) setStyle(fill, "width", `${k * 100}%`);
      setStyle(el, "opacity", k > 0 ? "1" : "0.72");
      if (yEff >= s.a && yEff <= s.b) live[s.role] = true;
    }

    let conc = 0;
    for (let i = 0; i < roleFlat.length; i++) {
      const el = rowRefs.current[i];
      const vm = roleFlat[i];
      if (!el || !vm) continue;
      const act = !!live[i];
      if (act) conc += 1;
      setStyle(el, "opacity", act ? "1" : yEff > vm.eNum ? "0.55" : "0.45");
    }
    if (concRef.current) {
      const c = String(conc);
      if (concRef.current.textContent !== c) concRef.current.textContent = c;
    }
  };

  // Fremdriften glir etter scrollen i stedet for å hakke.
  const glide = useGlide(render, 140);

  const setManual = (p: number) => {
    manual.p = Math.max(0, Math.min(1, p));
    manual.y = window.scrollY;
    glide(manual.p, true);
  };

  // Fremdriften under pekeren. Avstanden til streken da den ble grepet trekkes
  // fra, så den ikke hopper til midten av fingeren.
  const pointerP = (clientX: number) => {
    const o = overlayRef.current;
    if (!o) return lastP.current;
    const r = o.getBoundingClientRect();
    return (clientX - manual.grab - r.left) / Math.max(1, r.width);
  };

  const onHeadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const head = headRef.current;
    if (!head || e.button !== 0) return;
    head.setPointerCapture(e.pointerId);
    const r = head.getBoundingClientRect();
    manual.grab = e.clientX - (r.left + r.width / 2);
    manual.drag = true;
    head.setAttribute("data-drag", "");
    setManual(pointerP(e.clientX));
  };

  const onHeadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (manual.drag) setManual(pointerP(e.clientX));
  };

  const onHeadUp = () => {
    if (!manual.drag) return;
    manual.drag = false;
    manual.y = window.scrollY;
    headRef.current?.removeAttribute("data-drag");
  };

  const onHeadKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const month = 1 / 12 / (maxY - minY);
    // Lufta etter «nå» viser ingenting nytt, så End stopper på nå.
    const end = (now - minY) / (maxY - minY);
    const from = Math.min(lastP.current, end);
    const next: Record<string, number> = {
      ArrowLeft: from - month,
      ArrowDown: from - month,
      ArrowRight: Math.min(end, from + month),
      ArrowUp: Math.min(end, from + month),
      PageDown: from - month * 12,
      PageUp: Math.min(end, from + month * 12),
      Home: 0,
      End: end,
    };
    if (!(e.key in next)) return;
    e.preventDefault();
    setManual(next[e.key]);
  };

  useScrollFrame(
    ({ scrollY, vh }) => {
      const chart = chartRef.current;
      if (!chart) return;
      if (manual.p !== null) {
        if (manual.drag || Math.abs(scrollY - manual.y) < RELEASE_PX) {
          // Resize og filterbytte skal ikke flytte den, men radene må tegnes.
          glide(manual.p, true);
          return;
        }
        manual.p = null;
      }
      const r = chart.getBoundingClientRect();
      // Er diagrammet utenfor bildet står alle verdiene stille uansett.
      if (r.bottom < -200 || r.top > vh + 200) return;
      if (prefersReducedMotion() || !GANTT_SCRUB) {
        render(1);
        return;
      }
      const p = (vh * SCRUB_FROM - r.top) / (vh * (SCRUB_FROM - SCRUB_TO));
      glide(Math.max(0, Math.min(1, p)));
    },
    [segFlat, roleFlat, minY, maxY, lang]
  );

  return (
    <div className={styles.wrap}>
      <div className={styles.readout}>
        <div className={styles.readoutLeft}>
          <div className={styles.yearGroup}>
            <div ref={yearRef} className={styles.year}>
              {Math.ceil(minY)}
            </div>
            <div ref={monRef} className={styles.month}>
              {MONTHS[lang][0]}
            </div>
          </div>
          <div>
            <div className={styles.concRow}>
              <span ref={concRef} className={styles.conc}>
                0
              </span>
              <span className={styles.concLabel}>{t.concurrent}</span>
            </div>
            <p className={styles.hint}>
              {t.ganttHint} · {t.pickHint}
            </p>
          </div>
        </div>
      </div>

      <div className={styles.axisRow}>
        <span className={styles.axisLabel}>{t.roleCol}</span>
        <div className={styles.axis}>
          {ticks.map((tk) => (
            <span
              key={tk.year}
              className={styles.tick}
              style={{
                left: `${tk.x}%`,
                color: tk.year === yearOf(now) ? "var(--lime)" : "rgba(244,241,232,.34)",
              }}
            >
              {tk.year}
            </span>
          ))}
        </div>
      </div>

      <div ref={chartRef} className={styles.chart}>
        <div ref={overlayRef} className={styles.overlay}>
          {ticks.map((tk) => (
            <div
              key={tk.year}
              className={styles.gridline}
              style={{
                left: `${tk.x}%`,
                background:
                  tk.year === yearOf(now) ? "rgba(217,255,99,.14)" : "rgba(244,241,232,.05)",
              }}
            />
          ))}
          <div
            ref={headRef}
            className={styles.playhead}
            role="slider"
            tabIndex={0}
            aria-label={t.scrubLabel}
            aria-valuemin={+minY.toFixed(2)}
            aria-valuemax={+now.toFixed(2)}
            aria-valuenow={+minY.toFixed(2)}
            onPointerDown={onHeadDown}
            onPointerMove={onHeadMove}
            onPointerUp={onHeadUp}
            onPointerCancel={onHeadUp}
            onLostPointerCapture={onHeadUp}
            onKeyDown={onHeadKey}
          />
        </div>

        {bands.map((band) => {
          const hex = TYPE_COLOR[band.key];
          return (
            <div key={band.key} className={styles.band}>
              <div className={styles.bandHead} style={{ color: hex }}>
                <span className={styles.bandDot} style={{ background: hex }} />
                {t.filters[band.key]}
                <span className={styles.bandCount}>{band.roles.length}</span>
              </div>
              <div className={styles.bandBody} style={{ background: rgba(hex, 0.04) }}>
                {band.roles.map(({ vm, idx }) => (
                  <div
                    key={vm.id}
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    onClick={() => setSel(idx)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSel(idx);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-pressed={sel === idx}
                    className={`${styles.row} ${sel === idx ? styles.rowSelected : ""}`}
                  >
                    <div className={styles.rowName} style={{ borderLeftColor: hex }}>
                      <span className={styles.rowTitle}>{vm.title}</span>
                      <span className={styles.rowOrg}>{vm.organization}</span>
                    </div>
                    <div className={styles.rowBars}>
                      {vm.segs.map((s, si) => {
                        const flatIdx = segStart[idx] + si;
                        return (
                          <div
                            key={si}
                            ref={(el) => {
                              segRefs.current[flatIdx] = el;
                            }}
                            className={styles.seg}
                            style={{
                              left: `${pos(s[0])}%`,
                              width: `${Math.max(1.1, pos(s[1]) - pos(s[0]))}%`,
                              background: rgba(hex, 0.22),
                              border: `1px solid ${rgba(hex, 0.6)}`,
                            }}
                          >
                            <span className={styles.segFill} style={{ background: hex }} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {d && (
        <div className={styles.detail}>
          <div className={styles.detailLogo}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={d.imagePath} alt="" />
          </div>
          <div className={styles.detailBody}>
            <div className={styles.detailHead}>
              <h3 className={styles.detailTitle}>{d.title}</h3>
              <span className={styles.detailOrg}>{d.organization}</span>
              <span className={styles.detailPeriod}>{d.periodFull}</span>
            </div>
            <p className={styles.detailDesc}>{d.description}</p>
            {d.note && <p className={styles.detailNote}>↳ {d.note}</p>}
            <p className={styles.detailTags}>{d.tags.join("   ·   ")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
