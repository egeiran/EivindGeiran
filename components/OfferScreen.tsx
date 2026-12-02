"use client";

import Image from "next/image";
import { useState } from "react";
import { useDeferredMount, useInView } from "@/lib/fx";
import type { Offer } from "@/lib/offers";
import styles from "./OfferScreen.module.css";

const ROWS = 3;
const SECONDS_PER_OFFER = 7;

function Tile({ o }: { o: Offer }) {
  // Butikkene bytter ut bildene sine. Et som mangler, skal ikke bli en hvit rute.
  const [broken, setBroken] = useState(false);
  const ore = o.price % 100;
  return (
    <div className={styles.tile}>
      <div className={styles.shot}>
        {broken ? null : (
          <Image src={o.imageUrl} alt="" fill sizes="140px" onError={() => setBroken(true)} />
        )}
      </div>
      <div className={styles.text}>
        <span className={styles.store}>
          {o.store}
          {o.savings ? <span className={styles.off}>−{o.savings} %</span> : null}
        </span>
        <span className={styles.name}>{o.title}</span>
        <span className={styles.price}>
          {Math.floor(o.price / 100)}
          <sup>{ore ? String(ore).padStart(2, "0") : "kr"}</sup>
        </span>
      </div>
    </div>
  );
}

/**
 * Skjermspareren på Tilbud: ukas tilbud i rader som driver hver sin vei. Den
 * fyller elementet den står i, og alt skalerer med bredden.
 */
export default function OfferScreen({ offers }: { offers: Offer[] }) {
  const [hostRef, near] = useDeferredMount<HTMLDivElement>("600px");
  const [viewRef, inView] = useInView<HTMLDivElement>("100px");
  const rows = Array.from({ length: ROWS }, (_, r) => offers.filter((_, i) => i % ROWS === r));

  return (
    <div
      ref={(el) => {
        hostRef.current = el;
        viewRef.current = el;
      }}
      className={styles.screen}
      data-paused={inView ? undefined : "true"}
      aria-hidden="true"
    >
      {near ? (
        <div className={styles.field}>
          {rows.map((row, r) => (
            <div
              key={r}
              className={styles.track}
              data-reverse={r % 2 ? "" : undefined}
              style={{ animationDuration: `${row.length * SECONDS_PER_OFFER}s` }}
            >
              {/* To like halvdeler, så løkka går i ett. */}
              {[...row, ...row].map((o, i) => (
                <Tile key={`${o.id}-${i}`} o={o} />
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
