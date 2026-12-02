/* Sannsynlighetene fra NHL-modellen. Fila lages av NHL-ML hver dag og ligger åpent
   på siden der; her hentes den først når noen løfter pucken. */

const URL_ = "https://nhl-ml.eivindgeiran.no/data/matchups.json";

export interface Matchup {
  home: number;
  ot: number;
  away: number;
}

export interface NhlData {
  generatedAt: Date | null;
  /** Nøkkelen er «HJEMME-BORTE», og de to rekkefølgene er ulike kamper. */
  matchups: Map<string, Matchup>;
  /** De siste kampene, eldst først. true er seier. */
  form: Map<string, boolean[]>;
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
const isProb = (v: unknown): v is number => typeof v === "number" && v >= 0 && v <= 1;

function parse(body: unknown): NhlData {
  if (!isObject(body) || !isObject(body.matchups)) throw new Error("ukjent format");
  const matchups = new Map<string, Matchup>();
  for (const [k, m] of Object.entries(body.matchups)) {
    if (!isObject(m)) continue;
    const { prob_home_win: home, prob_ot: ot, prob_away_win: away } = m;
    if (isProb(home) && isProb(ot) && isProb(away)) matchups.set(k, { home, ot, away });
  }
  if (!matchups.size) throw new Error("ingen kamper");
  const form = new Map<string, boolean[]>();
  if (isObject(body.teams))
    for (const [k, t] of Object.entries(body.teams)) {
      if (!isObject(t) || !Array.isArray(t.last_5)) continue;
      form.set(
        k,
        t.last_5.filter(isObject).map((g) => g.result === "W")
      );
    }
  const at = new Date(String(body.generated_at));
  return { generatedAt: Number.isNaN(at.getTime()) ? null : at, matchups, form };
}

let cached: Promise<NhlData> | null = null;

export function loadNhl(): Promise<NhlData> {
  cached ??= fetch(URL_, { signal: AbortSignal.timeout(8000) })
    .then((r) => {
      if (!r.ok) throw new Error(`NHL-ML svarte ${r.status}`);
      return r.json() as Promise<unknown>;
    })
    .then(parse)
    .catch((err) => {
      // Neste forsøk skal få prøve på nytt.
      cached = null;
      throw err;
    });
  return cached;
}
