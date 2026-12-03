"use client";

import { Newsreader } from "next/font/google";
import { useCallback, useEffect, useRef, useState } from "react";
import { COPY } from "@/lib/copy";
import { DESK_COPY, type DeskCopy } from "@/lib/desk/copy";
import type { Prediction } from "@/lib/desk/mnist";
import type { DeskHandle } from "@/lib/desk/scene";
import {
  MAX_NOTES,
  NOTE_COLORS,
  SURFACE,
  type LiftKey,
  type Note,
  type PhoneApp,
  type ToyKey,
} from "@/lib/desk/types";
import type { Offer } from "@/lib/offers";
import { PROJECTS, type ProjectId } from "@/lib/projects";
import type { Lang } from "@/lib/types";
import Learn from "./Learn";
import Nhl from "./Nhl";
import { MnistPad, MnistReadout, NotePad, Phone, Receipt, Shelf } from "./Toys";
import styles from "./Desk.module.css";

// Kort Forklart og Slipsgutta bruker serif i overskriftene sine.
const serif = Newsreader({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-serif",
  display: "swap",
});

const THING: Record<ProjectId, LiftKey> = {
  kf: "book",
  slips: "phone",
  vane: "phone",
  tilbud: "screen",
  mnist: "tablet",
  nhl: "puck",
};
const PROJECT: Partial<Record<LiftKey, ProjectId>> = {
  book: "kf",
  screen: "tilbud",
  tablet: "mnist",
  puck: "nhl",
};

const NOTES_KEY = "pult.lapper";

function readNotes(): Note[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(NOTES_KEY) ?? "[]");
    if (!Array.isArray(v)) return [];
    return v
      .filter(
        (n): n is Note =>
          !!n &&
          typeof n.image === "string" &&
          n.image.startsWith("data:image/") &&
          NOTE_COLORS.includes(n.color)
      )
      .slice(-MAX_NOTES);
  } catch {
    return [];
  }
}

function tagText(t: DeskCopy, lang: Lang, key: LiftKey | ToyKey, isOn: boolean): string {
  switch (key) {
    case "lamp":
      return isOn ? t.lampOff : t.lampOn;
    case "player":
      return isOn ? t.playerOff : t.playerOn;
    case "cube":
      return isOn ? t.cubeMix : t.cubeSolve;
    case "mug":
      return isOn ? t.mugSip : t.mugFill;
    case "clock":
      return t.clock;
    case "phone":
      return t.phone;
    case "postit":
      return t.postit;
    default:
      return PROJECTS.find((p) => p.id === PROJECT[key])?.name[lang] ?? "";
  }
}

export default function Desk({ lang, offers }: { lang: Lang; offers: Offer[] }) {
  const t = DESK_COPY[lang];
  const hostRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const tagRef = useRef<HTMLDivElement | null>(null);
  const deskRef = useRef<DeskHandle | null>(null);
  const langRef = useRef(lang);
  langRef.current = lang;

  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [up, setUp] = useState<LiftKey | null>(null);
  // Det som sist lå på flaten, blir stående mens den tones ut.
  const [shown, setShown] = useState<LiftKey | null>(null);
  const [app, setAppState] = useState<PhoneApp | null>(null);
  const [digit, setDigit] = useState<Prediction | null>(null);
  const [cart, setCart] = useState<string[]>([]);
  const [narrow, setNarrow] = useState(false);
  const sheet = useRef<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState(0);
  const notes = useRef<Note[]>([]);

  const setApp = useCallback((a: PhoneApp | null) => {
    setAppState(a);
    deskRef.current?.setPhone(a);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    const tag = tagRef.current;
    if (!host || !canvas || !overlay || !tag) return;
    let dead = false;
    let handle: DeskHandle | null = null;
    const s = document.createElement("canvas");
    s.width = s.height = 512;
    sheet.current = s;
    notes.current = readNotes();
    const mq = window.matchMedia("(max-width: 820px)");
    const onMq = () => setNarrow(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);
    const css = getComputedStyle(document.body);
    const fonts = {
      display: css.getPropertyValue("--font-display") || "sans-serif",
      mono: css.getPropertyValue("--font-mono") || "monospace",
      body: css.getPropertyValue("--font-body") || "sans-serif",
    };
    void (async () => {
      try {
        // three.js og fysikken lastes bare her, og først når siden er oppe.
        const [{ createDesk }] = await Promise.all([
          import("@/lib/desk/scene"),
          document.fonts.load(`800 40px ${fonts.display}`),
        ]);
        if (dead) return;
        handle = await createDesk({
          canvas,
          host,
          overlay,
          tag,
          still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          offers,
          notes: notes.current,
          lang: langRef.current,
          fonts,
          label: (key, st) => tagText(DESK_COPY[langRef.current], langRef.current, key, st.on),
          onUp: (key) => {
            setUp(key);
            if (key) setShown(key);
          },
          onReady: () => setState("ready"),
        });
        if (dead) {
          handle.dispose();
          return;
        }
        handle.setSheet(null, NOTE_COLORS[0]);
        deskRef.current = handle;
      } catch (err) {
        console.error(err);
        if (!dead) setState("failed");
      }
    })();
    return () => {
      dead = true;
      mq.removeEventListener("change", onMq);
      handle?.dispose();
      deskRef.current = null;
    };
  }, [offers]);

  useEffect(() => {
    deskRef.current?.setLang(lang);
  }, [lang]);

  useEffect(() => {
    if (!up) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") deskRef.current?.down();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [up]);

  const open = (id: ProjectId) => {
    if (id === "vane" || id === "slips") setApp(id);
    deskRef.current?.lift(THING[id]);
  };

  const stick = () => {
    const s = sheet.current;
    if (!s) return;
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    if (!g) return;
    g.fillStyle = NOTE_COLORS[color];
    g.fillRect(0, 0, 256, 256);
    g.drawImage(s, 0, 0, 256, 256);
    const note: Note = { image: c.toDataURL("image/png"), color: NOTE_COLORS[color] };
    notes.current = [...notes.current, note].slice(-MAX_NOTES);
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes.current));
    } catch {
      // Full eller blokkert lagring: lappen henger til siden lastes på nytt.
    }
    s.getContext("2d")?.clearRect(0, 0, 512, 512);
    const next = (color + 1) % NOTE_COLORS.length;
    setColor(next);
    const d = deskRef.current;
    d?.stickNote(note, true);
    d?.setSheet(null, NOTE_COLORS[next]);
    d?.down();
  };

  const pid = up === "phone" ? app : up ? PROJECT[up] : null;
  const project = pid ? PROJECTS.find((p) => p.id === pid) : null;
  const pressed = (id: ProjectId) => (up === "phone" ? app === id : !!up && PROJECT[up] === id);

  const surface = shown && SURFACE[shown];
  const inPanel = narrow && up === "book";
  const body =
    shown === "phone" ? (
      <Phone t={t} app={app} setApp={setApp} />
    ) : shown === "tablet" ? (
      <MnistPad t={t} onResult={setDigit} />
    ) : shown === "screen" ? (
      <Shelf
        t={t}
        offers={offers}
        cart={cart}
        toggle={(id) => setCart((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))}
      />
    ) : shown === "book" && !narrow ? (
      <Learn t={t} lang={lang} />
    ) : shown === "postit" && sheet.current ? (
      <NotePad
        t={t}
        color={NOTE_COLORS[color]}
        sheet={sheet.current}
        onChange={() => deskRef.current?.setSheet(sheet.current, NOTE_COLORS[color])}
      />
    ) : null;

  return (
    <section
      ref={hostRef}
      className={`${styles.host} ${serif.variable}`}
      data-state={state}
      data-up={up ?? undefined}
    >
      <h1 className={styles.title}>{COPY[lang].projectsTitle}</h1>
      <canvas ref={canvasRef} className={styles.canvas} aria-label={t.canvas} />

      <div
        ref={overlayRef}
        className={styles.overlay}
        inert={!up}
        style={surface ? { width: surface.w, height: surface.h } : undefined}
      >
        {body}
      </div>

      <div className={styles.keys}>
        {PROJECTS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={pressed(p.id)}
            onClick={() => open(p.id)}
            style={{ "--tint": p.tint } as React.CSSProperties}
          >
            {p.name[lang]}
          </button>
        ))}
        <button type="button" className={styles.tidy} onClick={() => deskRef.current?.tidy()}>
          {t.tidy}
        </button>
      </div>

      <div ref={tagRef} className={styles.tag} aria-hidden="true" />

      <aside className={styles.panel} inert={!up} aria-live="polite">
        <button
          type="button"
          className={styles.close}
          aria-label={t.close}
          onClick={() => deskRef.current?.down()}
        >
          ✕
        </button>
        <div className={styles.scroll}>
          {project ? (
            <>
              <h2 style={{ color: project.tint }}>{project.name[lang]}</h2>
              <p className={styles.desc}>{project.description[lang]}</p>
              <p className={styles.stack}>{project.stack.join(" · ")}</p>
              <div className={styles.links}>
                {project.links.map((l, i) => (
                  <a
                    key={l.url}
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    data-second={i ? "" : undefined}
                  >
                    {l.label[lang]} <span aria-hidden="true">↗</span>
                  </a>
                ))}
              </div>
            </>
          ) : up === "phone" ? (
            <>
              <h2>{t.twoApps}</h2>
              <p className={styles.desc}>{t.twoAppsHint}</p>
              {PROJECTS.filter((p) => p.id === "vane" || p.id === "slips").map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={styles.app}
                  onClick={() => setApp(p.id as PhoneApp)}
                >
                  <b style={{ color: p.tint }}>{p.name[lang]}</b>
                  {p.line[lang]}
                </button>
              ))}
            </>
          ) : up === "postit" ? (
            <>
              <h2>{t.noteTitle}</h2>
              <p className={styles.desc}>{t.noteHint}</p>
              <div className={styles.links}>
                <button type="button" onClick={stick}>
                  {t.stick}
                </button>
              </div>
            </>
          ) : null}
          {up === "tablet" ? (
            <>
              <p className={styles.desc}>{t.padHint}</p>
              <MnistReadout result={digit} />
            </>
          ) : null}
          {up === "puck" ? <Nhl t={t} /> : null}
          {up === "screen" ? (
            <Receipt t={t} offers={offers} cart={cart} clear={() => setCart([])} />
          ) : null}
          {inPanel ? <Learn t={t} lang={lang} /> : null}
        </div>
      </aside>
    </section>
  );
}
