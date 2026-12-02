"use client";

import Link from "next/link";
import { COPY } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import { PROJECTS } from "@/lib/projects";
import Footer from "./Footer";
import Header from "./Header";
import styles from "./ProjectsPage.module.css";

export default function ProjectsPage() {
  const [lang, setLang] = useLang();
  const t = COPY[lang];
  return (
    <>
      <Header lang={lang} setLang={setLang} t={t} base="/" />
      <main id="top" className={styles.main}>
        <h1 className={styles.title}>{t.projectsTitle}</h1>

        {/* Alle rader har samme høyde, samme skriftstørrelse og samme kolonner,
            uansett hvor langt navnet er og hvor mange lenker det har. */}
        <ul className={styles.list}>
          {PROJECTS.map((p) => (
            <li
              key={p.id}
              id={p.id}
              className={styles.row}
              style={{ "--tint": p.tint } as React.CSSProperties}
            >
              <h2 className={styles.name}>{p.name[lang]}</h2>
              <div className={styles.text}>
                <p className={styles.desc}>{p.description[lang]}</p>
                <p className={styles.stack}>{p.stack.join(" · ")}</p>
              </div>
              <div className={styles.links}>
                {p.links.map((l, i) => (
                  <a
                    key={l.url}
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    className={i === 0 ? styles.primary : styles.second}
                  >
                    {l.label[lang]} <span aria-hidden="true">↗</span>
                  </a>
                ))}
              </div>
            </li>
          ))}
        </ul>

        <Link href="/" className={styles.back}>
          <span aria-hidden="true">←</span> {t.projectsBack}
        </Link>
      </main>
      <Footer t={t} />
    </>
  );
}
