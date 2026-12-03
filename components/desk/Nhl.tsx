"use client";

import { Mona_Sans } from "next/font/google";
import { useEffect, useState } from "react";
import type { DeskCopy } from "@/lib/desk/copy";
import {
  TEAMS,
  loadAccuracy,
  loadMatchups,
  loadTonight,
  nextRound,
  type Accuracy,
  type Game,
} from "@/lib/desk/nhl";
import styles from "./Nhl.module.css";

/* Blålinja i lomma: kveldens kamper med den blå linja mellom lagene, eller et
   oppgjør man velger selv. Uttrykket er det samme som på nhl-ml.eivindgeiran.no. */

const mona = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona",
  display: "swap",
  preload: false,
});

const NAME = new Map(TEAMS);
const ROW = 38;
const LINE = 96;

const pct = (v: number) => `${Math.round(v * 100)} %`;

/** Linja går mot laget modellen tror vinner, loddrett gjennom hver rad. */
function path(games: Game[]): string {
  const pts = games.map((g, i): [number, number] => [
    LINE / 2 + (0.5 - g.pHome) * LINE * 1.7,
    ROW * (i + 0.5),
  ]);
  const [first] = pts;
  const last = pts[pts.length - 1];
  let d = `M${first[0].toFixed(1)} 0L${first[0].toFixed(1)} ${first[1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const mid = (a[1] + b[1]) / 2;
    d += `C${a[0].toFixed(1)} ${mid} ${b[0].toFixed(1)} ${mid} ${b[0].toFixed(1)} ${b[1]}`;
  }
  return `${d}L${last[0].toFixed(1)} ${ROW * games.length}`;
}

export default function Nhl({ t }: { t: DeskCopy }) {
  const [games, setGames] = useState<Game[] | null>(null);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [acc, setAcc] = useState<Accuracy | null>(null);
  const [all, setAll] = useState<Map<string, number> | null>(null);
  const [failed, setFailed] = useState(false);
  const [own, setOwn] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [home, setHome] = useState("EDM");
  const [away, setAway] = useState("COL");

  useEffect(() => {
    let dead = false;
    loadTonight()
      .then((d) => {
        if (dead) return;
        const round = nextRound(d.games, Date.now());
        setGames(round);
        setUpdated(d.updatedAt);
        if (!round.length) setOwn(true);
      })
      .catch(() => !dead && setFailed(true));
    // Treffsikkerheten er et tillegg: mangler den, vises resten som før.
    loadAccuracy()
      .then((a) => !dead && setAcc(a))
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, []);

  useEffect(() => {
    if (!own || all) return;
    let dead = false;
    loadMatchups()
      .then((m) => !dead && setAll(m))
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, [own, all]);

  if (failed) return <p className={styles.state}>{t.nhlDown}</p>;

  // Uten valg vises kampen modellen er sikrest på, som på forsiden til Blålinja.
  const sure = games?.length
    ? games.reduce((a, b) => (Math.abs(b.pHome - 0.5) > Math.abs(a.pHome - 0.5) ? b : a))
    : null;
  const game = games?.find((g) => g.id === picked) ?? sure;
  const p = own ? (all?.get(`${home}-${away}`) ?? null) : (game?.pHome ?? null);
  const [h, a] = own ? [home, away] : [game?.home ?? "", game?.away ?? ""];
  const name = (abbr: string) => NAME.get(abbr) ?? abbr;
  const homeWins = p !== null && p >= 0.5;

  const oslo = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(t.date, { timeZone: "Europe/Oslo", ...o });
  const clock = oslo({ hour: "2-digit", minute: "2-digit" });

  const choose = (side: "home" | "away", abbr: string) => {
    // Samme lag på begge sider er ingen kamp: da bytter de plass.
    if (side === "home") {
      if (abbr === away) setAway(home);
      setHome(abbr);
    } else {
      if (abbr === home) setHome(away);
      setAway(abbr);
    }
  };
  const random = () => {
    const i = Math.floor(Math.random() * TEAMS.length);
    const j = (i + 1 + Math.floor(Math.random() * (TEAMS.length - 1))) % TEAMS.length;
    setHome(TEAMS[i][0]);
    setAway(TEAMS[j][0]);
  };

  return (
    <div className={`${styles.nhl} ${mona.variable}`}>
      <div aria-live="polite">
        <h3>
          {p === null ? t.loading : t.wins(name(homeWins ? h : a))}
          <b>{p === null ? " " : pct(Math.max(p, 1 - p))}</b>
        </h3>
        <p className={styles.sub}>
          {p === null ? " " : t.homeVs(name(h), name(a))}
          {!own && game ? ` · ${clock.format(game.start)}` : ""}
        </p>
      </div>

      <div className={styles.tabs}>
        <button
          type="button"
          aria-pressed={!own}
          disabled={!games?.length}
          onClick={() => setOwn(false)}
        >
          {games?.length
            ? oslo({ weekday: "long", day: "numeric", month: "long" }).format(games[0].start)
            : t.nextGames}
        </button>
        <button type="button" aria-pressed={own} onClick={() => setOwn(true)}>
          {t.pickOwn}
        </button>
      </div>

      {own ? (
        <div className={styles.own}>
          <div className={styles.teams}>
            {(["home", "away"] as const).map((side) => (
              <label key={side}>
                <span>{side === "home" ? t.home : t.away}</span>
                <select
                  name={side}
                  value={side === "home" ? home : away}
                  onChange={(e) => choose(side, e.target.value)}
                >
                  {TEAMS.map(([abbr, n]) => (
                    <option key={abbr} value={abbr}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className={styles.bar} aria-hidden="true">
            <i style={{ left: `${(1 - (p ?? 0.5)) * 100}%` }} />
          </div>
          <div className={styles.ends}>
            <span>{p === null ? "" : pct(p)}</span>
            <span>{p === null ? "" : pct(1 - p)}</span>
          </div>
          <div className={styles.acts}>
            <button
              type="button"
              onClick={() => {
                setHome(away);
                setAway(home);
              }}
            >
              {t.swap}
            </button>
            <button type="button" onClick={random}>
              {t.random}
            </button>
          </div>
        </div>
      ) : games?.length ? (
        <div className={styles.list} style={{ height: games.length * ROW }}>
          <svg
            width={LINE}
            height={games.length * ROW}
            viewBox={`0 0 ${LINE} ${games.length * ROW}`}
            aria-hidden="true"
          >
            <path d={path(games)} pathLength={1} />
          </svg>
          {games.map((g) => (
            <button
              key={g.id}
              type="button"
              className={styles.row}
              aria-pressed={game?.id === g.id}
              aria-label={`${t.homeVs(name(g.home), name(g.away))}, ${pct(g.pHome)}`}
              onClick={() => setPicked(g.id)}
            >
              <span data-win={g.pHome >= 0.5 ? "" : undefined}>
                {g.home} <small>{pct(g.pHome)}</small>
              </span>
              <span data-win={g.pHome < 0.5 ? "" : undefined}>
                <small>{pct(1 - g.pHome)}</small> {g.away}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {acc ? (
        <div className={styles.acc}>
          <b>{t.hits(acc.model, acc.n)}</b>
          <p>{t.accuracy(acc.nt, acc.home)}</p>
        </div>
      ) : null}
      {updated ? (
        <p className={styles.note}>
          {t.updated(
            oslo({ day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(updated)
          )}
        </p>
      ) : null}
    </div>
  );
}
