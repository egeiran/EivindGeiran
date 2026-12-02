/** Ett tilbud på skjermspareren. Prisene er i øre. */
export interface Offer {
  id: string;
  title: string;
  store: string;
  price: number;
  savings: number | null;
  imageUrl: string;
}

/** Vertene tilbudsbildene ligger hos. Må også stå i next.config.ts. */
export const OFFER_IMAGE_HOSTS = ["image-transformer-api.tjek.com", "bilder.kassal.app"];

// Kan pekes mot en lokal tilbud-scraper under utvikling.
const API_URL = process.env.TILBUD_API_URL ?? "https://tilbud.eivindgeiran.no/api/utvalg";

// Færre enn dette fyller ikke skjermen, og da er den vanlige forhåndsvisningen
// et bedre bilde av prosjektet.
const MIN_OFFERS = 9;

function parseOffer(v: unknown, now: number): Offer | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.title !== "string" || typeof o.store !== "string")
    return null;
  if (typeof o.price !== "number" || !Number.isFinite(o.price) || o.price <= 0) return null;
  if (typeof o.imageUrl !== "string") return null;
  let url: URL;
  try {
    url = new URL(o.imageUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !OFFER_IMAGE_HOSTS.includes(url.hostname)) return null;
  if (typeof o.validTo === "string" && Date.parse(o.validTo) < now) return null;
  return {
    id: o.id,
    title: o.title,
    store: o.store,
    price: o.price,
    savings:
      typeof o.savingsPercent === "number" && o.savingsPercent >= 5
        ? Math.round(o.savingsPercent)
        : null,
    imageUrl: o.imageUrl,
  };
}

/**
 * Ukas tilbud fra Tilbud-appen. Tom liste betyr at de ikke kunne hentes; da
 * viser siden den vanlige forhåndsvisningen i stedet for utdaterte priser.
 */
export async function getOffers(): Promise<Offer[]> {
  try {
    const res = await fetch(API_URL, {
      next: { revalidate: 21600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const body: unknown = await res.json();
    const list = (body as { offers?: unknown })?.offers;
    if (!Array.isArray(list)) return [];
    const now = Date.now();
    const offers = list
      .map((v) => parseOffer(v, now))
      .filter((o): o is Offer => o !== null)
      .slice(0, 24);
    return offers.length >= MIN_OFFERS ? offers : [];
  } catch {
    return [];
  }
}
