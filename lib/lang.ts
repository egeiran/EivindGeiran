"use client";

import { useEffect, useState } from "react";
import type { Lang } from "./types";

const KEY = "lang";

/**
 * Språkvalget. Siden bygges alltid på norsk; valget huskes i fanen, så det
 * følger med mellom forsiden og prosjektsiden.
 */
export function useLang(): [Lang, (l: Lang) => void] {
  const [lang, setLang] = useState<Lang>("no");

  useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY) === "en") setLang("en");
    } catch {
      // Blokkert lagring: da starter hver side på norsk.
    }
  }, []);

  // Språkbyttet er rent klientside, så <html lang> må oppdateres manuelt —
  // ellers påstår dokumentet fortsatt bokmål mens innholdet er engelsk.
  useEffect(() => {
    document.documentElement.lang = lang === "no" ? "nb" : "en";
  }, [lang]);

  const choose = (l: Lang) => {
    setLang(l);
    try {
      sessionStorage.setItem(KEY, l);
    } catch {
      // Se over.
    }
  };
  return [lang, choose];
}
