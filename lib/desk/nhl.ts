/* Tallene fra Blålinja (NHL-ML). Filene lages der hver dag og ligger åpent; her
   hentes de først når noen løfter pucken. Alt sjekkes, så et nytt format gir en
   kort melding i stedet for feil tall. */

const BASE = "https://nhl-ml.eivindgeiran.no/data";

export interface Game {
  id: string;
  start: Date;
  home: string;
  away: string;
  /** Sjansen for at hjemmelaget vinner, medregnet overtid og straffer. */
  pHome: number;
}

export interface Tonight {
  updatedAt: Date | null;
  games: Game[];
}

/** Riktige vinnere i år, i kampene der Norsk Tipping også hadde en favoritt. */
export interface Accuracy {
  n: number;
  model: number;
  nt: number;
  home: number;
}

export const TEAMS: [string, string][] = [
  ["ANA", "Anaheim"],
  ["BOS", "Boston"],
  ["BUF", "Buffalo"],
  ["CAR", "Carolina"],
  ["CBJ", "Columbus"],
  ["CGY", "Calgary"],
  ["CHI", "Chicago"],
  ["COL", "Colorado"],
  ["DAL", "Dallas"],
  ["DET", "Detroit"],
  ["EDM", "Edmonton"],
  ["FLA", "Florida"],
  ["LAK", "Los Angeles"],
  ["MIN", "Minnesota"],
  ["MTL", "Montreal"],
  ["NJD", "New Jersey"],
  ["NSH", "Nashville"],
  ["NYI", "NY Islanders"],
  ["NYR", "NY Rangers"],
  ["OTT", "Ottawa"],
  ["PHI", "Philadelphia"],
  ["PIT", "Pittsburgh"],
  ["SEA", "Seattle"],
  ["SJS", "San Jose"],
  ["STL", "St. Louis"],
  ["TBL", "Tampa Bay"],
  ["TOR", "Toronto"],
  ["UTA", "Utah"],
  ["VAN", "Vancouver"],
  ["VGK", "Vegas"],
  ["WPG", "Winnipeg"],
  ["WSH", "Washington"],
].sort((a, b) => a[1].localeCompare(b[1], "nb")) as [string, string][];

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const isProb = (v: unknown): v is number => typeof v === "number" && v > 0 && v < 1;
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;

function once<T>(file: string, parse: (body: unknown) => T): () => Promise<T> {
  let cached: Promise<T> | null = null;
  return () => {
    cached ??= fetch(`${BASE}/${file}`, { signal: AbortSignal.timeout(8000) })
      .then((r) => {
        if (!r.ok) throw new Error(`${file} svarte ${r.status}`);
        return r.json() as Promise<unknown>;
      })
      .then(parse)
      .catch((err) => {
        // Neste forsøk skal få prøve på nytt.
        cached = null;
        throw err;
      });
    return cached;
  };
}

export const loadTonight = once<Tonight>("predictions.json", (body) => {
  if (!isObject(body) || !Array.isArray(body.upcoming)) throw new Error("ukjent format");
  const games: Game[] = [];
  for (const g of body.upcoming) {
    if (!isObject(g)) continue;
    const start = new Date(String(g.start_time));
    if (Number.isNaN(start.getTime()) || !isProb(g.p_ml_home)) continue;
    if (typeof g.home !== "string" || typeof g.away !== "string") continue;
    games.push({ id: String(g.game_id), start, home: g.home, away: g.away, pHome: g.p_ml_home });
  }
  const at = new Date(String(body.updated_at ?? body.generated_at));
  return {
    updatedAt: Number.isNaN(at.getTime()) ? null : at,
    games: games.sort((a, b) => a.start.getTime() - b.start.getTime()),
  };
});

export const loadAccuracy = once<Accuracy>("accuracy.json", (body) => {
  const same = isObject(body) && isObject(body.same) ? body.same : null;
  const hits = (k: string) => {
    const t = same?.[k];
    if (!isObject(t) || !isCount(t.hits)) throw new Error("ukjent format");
    return t.hits;
  };
  if (!same || !isCount(same.n) || !same.n) throw new Error("ukjent format");
  return { n: same.n, model: hits("model"), nt: hits("nt"), home: hits("home") };
});

/** Nøkkelen er «HJEMME-BORTE», og de to rekkefølgene er ulike kamper. */
export const loadMatchups = once<Map<string, number>>("matchups.json", (body) => {
  if (!isObject(body) || !isObject(body.matchups)) throw new Error("ukjent format");
  const out = new Map<string, number>();
  for (const [k, m] of Object.entries(body.matchups))
    if (isObject(m) && isProb(m.prob_ml_home)) out.set(k, m.prob_ml_home);
  if (!out.size) throw new Error("ingen kamper");
  return out;
});

/**
 * Kampene i den neste runden: alle som starter innen et halvt døgn etter den
 * første som ikke har begynt.
 */
export function nextRound(games: Game[], now: number): Game[] {
  const ahead = games.filter((g) => g.start.getTime() > now);
  if (!ahead.length) return [];
  const end = ahead[0].start.getTime() + 12 * 3600_000;
  return ahead.filter((g) => g.start.getTime() <= end);
}
