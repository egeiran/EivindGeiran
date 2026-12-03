"use client";

import { useMemo, useRef } from "react";
import { COPY } from "@/lib/copy";
import { deriveExperiences } from "@/lib/derive";
import { useScrollFrame } from "@/lib/fx";
import { useLang } from "@/lib/lang";
import type { Offer } from "@/lib/offers";
import type { Experience } from "@/lib/types";
import Contact from "./Contact";
import ExperienceSection from "./Experience";
import FilmRoll from "./FilmRoll";
import Footer from "./Footer";
import Header from "./Header";
import Hero from "./Hero";
import Marquee from "./Marquee";
import Now from "./Now";
import ProjectCube from "./ProjectCube";

interface Props {
  experiences: Experience[];
  now: number;
  offers: Offer[];
}

export default function Site({ experiences, now, offers }: Props) {
  const [lang, setLang] = useLang();
  const t = COPY[lang];
  const vms = useMemo(() => deriveExperiences(experiences, lang, now), [experiences, lang, now]);

  const barRef = useRef<HTMLDivElement | null>(null);
  useScrollFrame(({ scrollY, maxScroll }) => {
    const el = barRef.current;
    if (!el) return;
    // maxScroll er cachet av planleggeren; å lese scrollHeight her ville tvunget
    // en reflow hver eneste frame.
    el.style.width = `${maxScroll > 0 ? Math.min(1, scrollY / maxScroll) * 100 : 0}%`;
  });

  return (
    <>
      <div
        ref={barRef}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          height: 2,
          width: "0%",
          background: "var(--lime)",
          zIndex: 60,
          pointerEvents: "none",
        }}
      />
      <Header lang={lang} setLang={setLang} t={t} />
      <main id="top">
        <Hero t={t} />
        <Marquee t={t} lang={lang} />
        <Now t={t} lang={lang} now={now} />
        <ProjectCube t={t} lang={lang} offers={offers} />
        <ExperienceSection t={t} lang={lang} vms={vms} now={now} />
        <FilmRoll t={t} />
        <Contact t={t} />
      </main>
      <Footer t={t} />
    </>
  );
}
