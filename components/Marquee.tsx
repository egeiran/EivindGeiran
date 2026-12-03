"use client";

import type { Copy } from "@/lib/copy";
import { useInView } from "@/lib/fx";
import { PROJECTS } from "@/lib/projects";
import type { Lang } from "@/lib/types";
import styles from "./Marquee.module.css";

const MARQUEE_SECONDS = 48;

export default function Marquee({ t, lang }: { t: Copy; lang: Lang }) {
  // Kort Forklart er nevnt i rollene.
  const items = t.roles.concat(
    PROJECTS.filter((p) => p.id !== "kf").map((p) => p.name[lang])
  );
  const doubled = items.concat(items);
  const [bandRef, inView] = useInView<HTMLDivElement>("120px");
  return (
    <div ref={bandRef} className={styles.band} data-paused={inView ? undefined : "true"}>
      <div className={styles.track} style={{ animationDuration: `${MARQUEE_SECONDS}s` }}>
        {doubled.map((m, i) => (
          <span key={i} className={styles.item}>
            {m}
            <span className={styles.star}>✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
