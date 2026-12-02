"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { DeskCopy } from "@/lib/desk/copy";
import { loadModel, predict, toInput, type Model, type Prediction } from "@/lib/desk/mnist";
import type { PhoneApp } from "@/lib/desk/types";
import type { Offer } from "@/lib/offers";
import type { Lang } from "@/lib/types";
import styles from "./Toys.module.css";

/* Det man bruker på flatene. Alt er små utsnitt av de ekte produktene, med
   eksempelinnhold. */

/* ---------- Mobilen ---------- */

function Vane({ t }: { t: DeskCopy }) {
  const meta: [string, number][] = [
    ["#6d9a63", 1],
    ["#5b8fb9", 8],
    ["#8b78c4", 1],
    ["#c98a4b", 1],
  ];
  const [done, setDone] = useState([1, 5, 0, 0]);
  const past = useRef<number[]>([]);
  if (!past.current.length) {
    let s = 11;
    past.current = Array.from({ length: 24 }, () => {
      s = (s * 16807) % 2147483647;
      return 0.12 + (s % 100) / 118;
    });
  }
  const q = done.map((d, i) => d / meta[i][1]);
  const sub = [`${t.reminder} 18:00`, t.glasses(done[1], 8), `${t.reminder} 21:30`, t.perWeek];
  return (
    <div className={styles.vane}>
      <h4>{t.today}</h4>
      {t.habits.map((h, i) => (
        <button
          key={h}
          type="button"
          className={styles.habit}
          data-done={q[i] >= 1 ? "" : undefined}
          aria-pressed={q[i] >= 1}
          style={{ "--c": meta[i][0], "--q": q[i] } as React.CSSProperties}
          onClick={() => setDone((d) => d.map((v, j) => (j === i ? (v >= meta[i][1] ? 0 : v + 1) : v)))}
        >
          <svg viewBox="0 0 44 44" aria-hidden="true">
            <circle cx="22" cy="22" r="18" />
            <circle className={styles.arc} cx="22" cy="22" r="18" />
            <circle className={styles.full} cx="22" cy="22" r="20.5" />
          </svg>
          <span>
            <b>{h}</b>
            <small>{sub[i]}</small>
          </span>
          {meta[i][1] > 1 ? <em aria-hidden="true">+</em> : null}
        </button>
      ))}
      <div className={styles.heat}>
        <p>
          {t.habitSum(
            q.filter((v) => v >= 1).length,
            q.length
          )}
        </p>
        {past.current.map((v, i) => (
          <i key={i} style={{ "--v": v } as React.CSSProperties} />
        ))}
        <i
          data-now=""
          style={{ "--v": q.reduce((a, b) => a + b, 0) / q.length } as React.CSSProperties}
        />
      </div>
    </div>
  );
}

interface Grocery {
  id: number;
  name: string;
  sub: string;
  urgent: boolean;
  done: boolean;
}

function Slips({ t }: { t: DeskCopy }) {
  const [items, setItems] = useState<Grocery[]>(() =>
    t.groceries.map(([name, sub], i) => ({ id: i, name, sub, urgent: i < 2, done: i === 4 }))
  );
  const listRef = useRef<HTMLUListElement | null>(null);
  const was = useRef(new Map<string, number>());
  const sorted = [...items].sort((a, b) => +a.done - +b.done || +b.urgent - +a.urgent);

  // Radene glir til den nye plassen sin.
  useLayoutEffect(() => {
    const ul = listRef.current;
    if (!ul) return;
    for (const li of Array.from(ul.children) as HTMLElement[]) {
      const id = li.dataset.id ?? "";
      const y = li.offsetTop;
      const old = was.current.get(id);
      if (
        old !== undefined &&
        old !== y &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        li.animate([{ transform: `translateY(${old - y}px)` }, { transform: "none" }], {
          duration: 380,
          easing: "cubic-bezier(.2,.8,.2,1)",
        });
      was.current.set(id, y);
    }
  }, [items]);

  return (
    <div className={styles.slips}>
      <h4>{t.lists}</h4>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const name = String(new FormData(f).get("vare") ?? "").trim();
          if (!name) return;
          setItems((x) => [
            { id: Date.now(), name, sub: t.addedByYou, urgent: false, done: false },
            ...x,
          ]);
          f.reset();
        }}
      >
        <input name="vare" aria-label={t.addItem} placeholder={t.addItem} maxLength={28} autoComplete="off" />
        <button type="submit" aria-label={t.add}>
          +
        </button>
      </form>
      <p>{t.left(items.filter((i) => !i.done).length)}</p>
      <ul ref={listRef}>
        {sorted.map((g) => (
          <li key={g.id} data-id={g.id} data-done={g.done ? "" : undefined}>
            <button
              type="button"
              aria-pressed={g.done}
              onClick={() =>
                setItems((x) =>
                  x.map((i) =>
                    i.id === g.id ? { ...i, done: !i.done, sub: i.done ? "" : t.boughtNow } : i
                  )
                )
              }
            >
              <u aria-hidden="true">✓</u>
              <span>
                <b>{g.name}</b>
                {g.sub ? <small>{g.sub}</small> : null}
              </span>
              {g.urgent && !g.done ? <mark>{t.urgent}</mark> : null}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Phone({
  t,
  app,
  setApp,
}: {
  t: DeskCopy;
  app: PhoneApp | null;
  setApp: (a: PhoneApp | null) => void;
}) {
  const [now, setNow] = useState({ time: "09:41", date: "" });
  useEffect(() => {
    const set = () => {
      const d = new Date();
      const zone = { timeZone: "Europe/Oslo" } as const;
      setNow({
        time: new Intl.DateTimeFormat("nb-NO", { ...zone, hour: "2-digit", minute: "2-digit" }).format(d),
        date: new Intl.DateTimeFormat(t.date, { ...zone, weekday: "long", day: "numeric", month: "long" }).format(d),
      });
    };
    set();
    const id = window.setInterval(set, 5000);
    return () => clearInterval(id);
  }, [t]);

  return (
    <div className={styles.phone} data-app={app ?? undefined}>
      {app === "vane" ? (
        <Vane t={t} />
      ) : app === "slips" ? (
        <Slips t={t} />
      ) : (
        <div className={styles.home}>
          <time>{now.time}</time>
          <p>{now.date}</p>
          <div className={styles.icons}>
            {(["vane", "slips"] as const).map((a) => (
              <button key={a} type="button" onClick={() => setApp(a)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/img/pult/ikon-${a}.webp`} alt="" />
                {a === "vane" ? "Vane" : "Slipsgutta"}
              </button>
            ))}
          </div>
        </div>
      )}
      <button type="button" className={styles.homeBar} aria-label={t.toHome} onClick={() => setApp(null)} />
    </div>
  );
}

/* ---------- Tegnebrettet ---------- */

export function MnistPad({
  t,
  onResult,
}: {
  t: DeskCopy;
  onResult: (p: Prediction | null) => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const model = useRef<Model | null>(null);
  const last = useRef<[number, number] | null>(null);
  const fresh = useRef(true);
  const raf = useRef(0);
  const cb = useRef(onResult);
  cb.current = onResult;

  const ask = () => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const c = ref.current;
      const x = c && model.current ? toInput(c) : null;
      cb.current(x && model.current ? predict(model.current, x) : null);
    });
  };

  useEffect(() => {
    const g = ref.current?.getContext("2d", { willReadFrequently: true });
    if (!g) return;
    g.lineCap = g.lineJoin = "round";
    g.strokeStyle = "#f4f1e8";
    g.lineWidth = 19;
    // Åpner med en ferdig treer, så nettet har noe å svare på.
    g.clearRect(0, 0, 224, 224);
    g.beginPath();
    g.moveTo(70, 62);
    g.bezierCurveTo(100, 34, 160, 46, 150, 82);
    g.bezierCurveTo(144, 104, 118, 108, 102, 108);
    g.bezierCurveTo(140, 108, 168, 124, 160, 156);
    g.bezierCurveTo(150, 190, 92, 190, 64, 164);
    g.stroke();
    fresh.current = true;
    let dead = false;
    loadModel()
      .then((m) => {
        if (dead) return;
        model.current = m;
        ask();
      })
      .catch(() => {});
    return () => {
      dead = true;
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, []);

  const at = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 224, ((e.clientY - r.top) / r.height) * 224];
  };
  const clear = () => ref.current?.getContext("2d")?.clearRect(0, 0, 224, 224);

  return (
    <div className={styles.pad}>
      <canvas
        ref={ref}
        width={224}
        height={224}
        aria-label={t.pad}
        onPointerDown={(e) => {
          const g = e.currentTarget.getContext("2d");
          if (!g) return;
          if (fresh.current) clear();
          fresh.current = false;
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = at(e);
          last.current = p;
          g.beginPath();
          g.moveTo(...p);
          g.lineTo(p[0] + 0.1, p[1]);
          g.stroke();
          ask();
        }}
        onPointerMove={(e) => {
          const g = e.currentTarget.getContext("2d");
          if (!last.current || !g) return;
          const p = at(e);
          g.beginPath();
          g.moveTo(...last.current);
          g.lineTo(...p);
          g.stroke();
          last.current = p;
          ask();
        }}
        onPointerUp={() => {
          last.current = null;
        }}
        onPointerCancel={() => {
          last.current = null;
        }}
      />
      <button
        type="button"
        onClick={() => {
          clear();
          fresh.current = false;
          ask();
        }}
      >
        {t.erase}
      </button>
    </div>
  );
}

export function MnistReadout({ result }: { result: Prediction | null }) {
  return (
    <div className={styles.readout}>
      <div className={styles.digit}>{result ? result.digit : "–"}</div>
      <div className={styles.hidden} aria-hidden="true">
        {Array.from({ length: 128 }, (_, i) => (
          <i key={i} style={{ "--v": (result?.hidden[i] ?? 0).toFixed(2) } as React.CSSProperties} />
        ))}
      </div>
      <div className={styles.outs}>
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} data-top={result?.digit === i ? "" : undefined}>
            <i style={{ "--v": (result?.out[i] ?? 0).toFixed(3) } as React.CSSProperties} />
            {i}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- NHL ---------- */

const PROB = [0.52, 0.21, 0.27];

export function Nhl({ t, lang }: { t: DeskCopy; lang: Lang }) {
  const [odds, setOdds] = useState(1.9);
  const ev = PROB[0] * odds - 1;
  const num = (v: number) => v.toLocaleString(lang === "no" ? "nb-NO" : "en-GB", { minimumFractionDigits: 2 });
  return (
    <div className={styles.nhl}>
      <h4>{ev >= 0.15 ? t.bet : t.noBet}</h4>
      <div className={styles.teams}>
        <span>
          Edmonton<small>{t.home}</small>
        </span>
        <span>
          {t.draw}
          <small>{t.regular}</small>
        </span>
        <span>
          Seattle<small>{t.away}</small>
        </span>
      </div>
      <div className={styles.prob}>
        {PROB.map((p, i) => (
          <span key={i} style={{ flex: p, background: ["#1d4fd7", "#7d8894", "#d3222f"][i] }}>
            {Math.round(p * 100)} %
          </span>
        ))}
      </div>
      <label>
        <span>
          {t.odds} <output>{num(odds)}</output>
        </span>
        <input type="range" min={1.3} max={3} step={0.05} value={odds} onChange={(e) => setOdds(+e.target.value)} />
      </label>
      <dl>
        <div>
          <dt>{t.model}</dt>
          <dd>{Math.round(PROB[0] * 100)} %</dd>
        </div>
        <div>
          <dt>{t.implied}</dt>
          <dd>{Math.round(100 / odds)} %</dd>
        </div>
        <div>
          <dt>{t.ev}</dt>
          <dd>
            {ev < 0 ? "−" : "+"}
            {Math.abs(ev * 100).toFixed(0)} %
          </dd>
        </div>
      </dl>
      <p>{t.example}</p>
    </div>
  );
}

/* ---------- Tilbud ---------- */

function Price({ ore }: { ore: number }) {
  const r = ore % 100;
  return (
    <>
      {Math.floor(ore / 100)}
      <sup>{r ? String(r).padStart(2, "0") : "kr"}</sup>
    </>
  );
}

const before = (o: Offer) => (o.savings ? Math.round(o.price / (1 - o.savings / 100)) : o.price);

export function Shelf({
  t,
  offers,
  cart,
  toggle,
}: {
  t: DeskCopy;
  offers: Offer[];
  cart: string[];
  toggle: (id: string) => void;
}) {
  if (!offers.length)
    return (
      <div className={styles.shelf}>
        <p className={styles.none}>{t.noOffers}</p>
      </div>
    );
  return (
    <div className={styles.shelf}>
      {offers.slice(0, 8).map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={cart.includes(o.id)}
          data-in={cart.includes(o.id) ? "" : undefined}
          onClick={() => toggle(o.id)}
        >
          <span className={styles.shot}>
            <Image src={o.imageUrl} alt="" fill sizes="220px" draggable={false} />
          </span>
          <small>
            {o.store} {o.savings ? <i>−{o.savings} %</i> : null}
          </small>
          <b>
            <Price ore={o.price} />
          </b>
          <span className={styles.name}>{o.title}</span>
        </button>
      ))}
    </div>
  );
}

export function Receipt({
  t,
  offers,
  cart,
  clear,
}: {
  t: DeskCopy;
  offers: Offer[];
  cart: string[];
  clear: () => void;
}) {
  const rows = cart
    .map((id) => offers.find((o) => o.id === id))
    .filter((o): o is Offer => o !== undefined);
  const kr = (v: number) => (v / 100).toLocaleString("nb-NO", { minimumFractionDigits: 2 });
  if (!offers.length) return null;
  return (
    <>
      <p className={styles.hint}>{t.pickHint}</p>
      <div className={styles.receipt}>
        <h4>{t.receipt}</h4>
        <div className={styles.rows} aria-live="polite">
          {rows.map((o) => (
            <p key={o.id}>
              <span>{o.title}</span>
              <span>{kr(o.price)}</span>
            </p>
          ))}
        </div>
        <p className={styles.total}>
          <span>{t.sum}</span>
          <span>{kr(rows.reduce((s, o) => s + o.price, 0))}</span>
        </p>
        <p className={styles.saved}>
          <span>{t.saved}</span>
          <span>{kr(rows.reduce((s, o) => s + before(o) - o.price, 0))}</span>
        </p>
        <button type="button" onClick={clear}>
          {t.empty}
        </button>
      </div>
    </>
  );
}

/* ---------- Post-it ---------- */

export function NotePad({
  t,
  color,
  sheet,
  onChange,
}: {
  t: DeskCopy;
  color: string;
  /** Lerretet som eies av pulten, så tegningen overlever at lappen legges ned. */
  sheet: HTMLCanvasElement;
  onChange: () => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const last = useRef<[number, number] | null>(null);
  const paint = () => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, 512, 512);
    g.drawImage(sheet, 0, 0);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(paint, [color, sheet]);
  const at = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 512, ((e.clientY - r.top) / r.height) * 512];
  };
  const stroke = (a: [number, number], b: [number, number]) => {
    const g = sheet.getContext("2d");
    if (!g) return;
    g.lineCap = g.lineJoin = "round";
    g.strokeStyle = "#14171b";
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(b[0] + 0.1, b[1]);
    g.stroke();
    paint();
  };
  return (
    <div className={styles.note} style={{ background: color }}>
      <canvas
        ref={ref}
        width={512}
        height={512}
        aria-label={t.postit}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = at(e);
          stroke(last.current, last.current);
        }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const p = at(e);
          stroke(last.current, p);
          last.current = p;
        }}
        onPointerUp={() => {
          last.current = null;
          onChange();
        }}
        onPointerCancel={() => {
          last.current = null;
        }}
      />
      <button
        type="button"
        onClick={() => {
          sheet.getContext("2d")?.clearRect(0, 0, 512, 512);
          paint();
          onChange();
        }}
      >
        {t.erase}
      </button>
    </div>
  );
}
