"use client";

import { useEffect, useState } from "react";
import type { DeskCopy } from "@/lib/desk/copy";
import { TEAMS, loadNhl, type NhlData } from "@/lib/desk/nhl";
import styles from "./Nhl.module.css";

/* Velg to lag, så viser pucken hvem modellen holder på. Tallene er de ekte, fra
   NHL-ML, og regnes på nytt hver dag. */

const NAME = new Map(TEAMS);

function Form({ list }: { list: boolean[] }) {
  return (
    <span className={styles.form}>
      {list.map((w, i) => (
        <i key={i} data-w={w ? "" : undefined} />
      ))}
    </span>
  );
}

export default function Nhl({ t }: { t: DeskCopy }) {
  const [data, setData] = useState<NhlData | null>(null);
  const [failed, setFailed] = useState(false);
  const [home, setHome] = useState("EDM");
  const [away, setAway] = useState("COL");

  useEffect(() => {
    let dead = false;
    loadNhl()
      .then((d) => !dead && setData(d))
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, []);

  if (failed) return <p className={styles.state}>{t.nhlDown}</p>;

  const m = data?.matchups.get(`${home}-${away}`) ?? null;
  const pct = (v: number) => `${Math.round(v * 100)} %`;
  const lead = m ? m.home - m.away : 0;
  const fav = NAME.get(lead >= 0 ? home : away) ?? "";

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
    <div className={styles.nhl}>
      <h3 aria-live="polite">
        {!m ? t.loading : Math.abs(lead) < 0.03 ? t.even : t.favours(fav)}
      </h3>

      <svg viewBox="0 0 360 150" className={styles.rink} aria-hidden="true">
        <rect x="2" y="2" width="356" height="146" rx="46" className={styles.ice} />
        <path d="M180 2V148" className={styles.red} />
        <path d="M122 2V148M238 2V148" className={styles.blue} />
        <path d="M34 8V142M326 8V142" className={styles.goal} />
        <circle cx="180" cy="75" r="24" className={styles.ring} />
        {[70, 290].map((x) =>
          [42, 108].map((y) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="17" className={styles.dot} />
          ))
        )}
        {/* Pucken glir mot laget modellen holder på. */}
        <g
          className={styles.puck}
          style={{ transform: `translateX(${(-lead * 225).toFixed(1)}px)` }}
        >
          <ellipse cx="180" cy="80" rx="17" ry="12" />
          <ellipse cx="180" cy="74" rx="17" ry="12" data-top="" />
        </g>
      </svg>

      <div className={styles.teams}>
        {(["home", "away"] as const).map((side) => {
          const abbr = side === "home" ? home : away;
          return (
            <label key={side}>
              <span>{side === "home" ? t.home : t.away}</span>
              <select
                name={side}
                value={abbr}
                onChange={(e) => choose(side, e.target.value)}
              >
                {TEAMS.map(([a, n]) => (
                  <option key={a} value={a}>
                    {n}
                  </option>
                ))}
              </select>
              <Form list={data?.form.get(abbr) ?? []} />
            </label>
          );
        })}
      </div>

      {m ? (
        <div className={styles.prob}>
          <span style={{ flexGrow: m.home }}>{pct(m.home)}</span>
          <span style={{ flexGrow: m.ot }}>{pct(m.ot)}</span>
          <span style={{ flexGrow: m.away }}>{pct(m.away)}</span>
        </div>
      ) : (
        <div className={styles.prob} />
      )}
      <div className={styles.legend}>
        <span>{t.home}</span>
        <span>{t.overtime}</span>
        <span>{t.away}</span>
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
      {data?.generatedAt ? (
        <p className={styles.note}>
          {t.updated(
            new Intl.DateTimeFormat(t.date, {
              timeZone: "Europe/Oslo",
              day: "numeric",
              month: "long",
              hour: "2-digit",
              minute: "2-digit",
            }).format(data.generatedAt)
          )}
        </p>
      ) : null}
    </div>
  );
}
