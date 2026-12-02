/** Tingene man kan løfte fram og bruke. */
export type LiftKey = "phone" | "book" | "tablet" | "puck" | "screen" | "postit";

/** Ting som bare gjør noe når man klikker på dem. */
export type ToyKey = "lamp" | "player" | "cube" | "mug" | "clock";

export type PhoneApp = "vane" | "slips";

/**
 * Flaten HTML-en legges på når en ting er løftet fram, i naturlig størrelse.
 * Forholdet må være det samme som flaten på tingen i 3D.
 */
export const SURFACE: Partial<Record<LiftKey, { w: number; h: number }>> = {
  phone: { w: 310, h: 657 },
  tablet: { w: 500, h: 500 },
  screen: { w: 880, h: 550 },
  book: { w: 960, h: 600 },
  postit: { w: 400, h: 400 },
};

export interface Note {
  /** data-URL av tegningen. */
  image: string;
  color: string;
}

export const NOTE_COLORS = ["#d9ff63", "#ffb48a", "#9fd8ff", "#f4f1e8"];
export const MAX_NOTES = 4;
