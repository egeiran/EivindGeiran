import type { Face } from "./cube";
import type { Localized } from "./types";

export type ProjectId = "kf" | "slips" | "vane" | "tilbud" | "mnist" | "nhl";

export interface Project {
  id: ProjectId;
  name: Localized;
  status: Localized;
  /** Én setning, til kuben. */
  line: Localized;
  /** Til prosjektsiden. */
  description: Localized;
  stack: string[];
  /** Den første er hovedlenken. */
  links: { label: Localized; url: string }[];
  /** Prosjektets egen farge på mørk bunn. */
  tint: string;
  /** Siden av prosjektkuben, og bildet på den. */
  face: Face;
  image: string;
}

const GITHUB: Localized = { no: "GitHub", en: "GitHub" };
const LIVE: Localized = { no: "I drift", en: "Live" };

/**
 * Rekkefølgen er den kuben snur seg i, den på prosjektsiden og den i båndet.
 * Sidene er valgt så to som følger hverandre alltid ligger inntil hverandre.
 */
export const PROJECTS: Project[] = [
  {
    id: "kf",
    name: { no: "Kort Forklart", en: "Kort Forklart" },
    status: LIVE,
    line: {
      no: "Webapp for å lære fag ved NTNU raskere.",
      en: "A web app for learning NTNU courses faster.",
    },
    description: {
      no: "Flervalgsoppgaver, AI-genererte forklaringer og en chat som svarer på oppfølgingsspørsmål. Den største tingen jeg har bygd.",
      en: "Multiple-choice drills, AI-generated explanations and a chat that answers follow-ups. The biggest thing I've built.",
    },
    stack: ["Next.js", "Supabase", "OpenAI API"],
    links: [{ label: { no: "Åpne appen", en: "Open the app" }, url: "https://kort-forklart.no/" }],
    tint: "#9a6bff",
    face: "F",
    image: "/img/prosjekter/kf.webp",
  },
  {
    id: "slips",
    name: { no: "Slipsgutta", en: "Slipsgutta" },
    status: { no: "Nett og App Store", en: "Web and App Store" },
    line: {
      no: "Handleliste, kalender og vaskeplan for kollektivet.",
      en: "Shopping list, calendar and cleaning rota for a shared flat.",
    },
    description: {
      no: "Alt et kollektiv deler på ett sted, på nett og på iPhone. Alle ser hva som mangler, hvem som vasker, og hva som skjer.",
      en: "Everything a shared flat has in common, on the web and on iPhone. Everyone sees what's missing, whose turn it is to clean, and what's on.",
    },
    stack: ["Next.js", "Expo", "Supabase"],
    links: [
      { label: { no: "Åpne nettsiden", en: "Open the site" }, url: "https://www.slipsgutta.no/" },
    ],
    tint: "#d9754e",
    face: "R",
    image: "/img/prosjekter/slips.webp",
  },
  {
    id: "vane",
    name: { no: "Vane", en: "Vane" },
    status: { no: "App Store", en: "App Store" },
    line: { no: "Små vaner, i ro og mak.", en: "Small habits, at your own pace." },
    description: {
      no: "En rolig vaneapp for iPhone, uten streaks, poeng eller mas. Alt ligger på telefonen: ingen konto og ingen server.",
      en: "A calm habit app for iPhone, with no streaks, points or nagging. Everything stays on the phone: no account and no server.",
    },
    stack: ["Expo", "React Native", "SQLite"],
    links: [
      {
        label: { no: "App Store", en: "App Store" },
        url: "https://apps.apple.com/no/app/vane/id6824028383",
      },
      { label: GITHUB, url: "https://github.com/egeiran/vane" },
    ],
    tint: "#8fbf83",
    face: "U",
    image: "/img/prosjekter/vane.webp",
  },
  {
    id: "nhl",
    name: { no: "Blålinja", en: "Blålinja" },
    status: LIVE,
    line: {
      no: "En modell som tipper NHL-kamper.",
      en: "A model that picks NHL games.",
    },
    description: {
      no: "Tipper vinneren i hver NHL-kamp, medregnet overtid. Prognosene logges før kampene, og siden viser åpent hvor ofte modellen treffer.",
      en: "Picks the winner of every NHL game, including overtime. The picks are logged before the games, and the site shows openly how often the model is right.",
    },
    stack: ["Python", "scikit-learn", "Pandas"],
    links: [
      {
        label: { no: "Se prognosene", en: "See the picks" },
        url: "https://nhl-ml.eivindgeiran.no/",
      },
      { label: GITHUB, url: "https://github.com/egeiran/NHL-ML-Prediction-Model" },
    ],
    tint: "#5b8bff",
    face: "L",
    image: "/img/prosjekter/nhl.webp",
  },
  {
    id: "tilbud",
    name: { no: "Tilbud", en: "Tilbud" },
    status: LIVE,
    line: {
      no: "Dagligvaretilbud på tvers av kjedene.",
      en: "Grocery offers across the Norwegian chains.",
    },
    description: {
      no: "Henter ukas tilbud fra kundeavisene, så handlelisten kan planlegges etter hva som faktisk er billig.",
      en: "Collects the week's offers from the store flyers, so a shopping list can be planned around what's actually cheap.",
    },
    stack: ["TypeScript", "Next.js", "Supabase"],
    links: [
      { label: { no: "Se tilbudene", en: "See the offers" }, url: "https://tilbud.eivindgeiran.no/" },
    ],
    tint: "#d9ff63",
    face: "B",
    image: "/img/prosjekter/tilbud.webp",
  },
  {
    id: "mnist",
    name: { no: "MNIST fra bunnen", en: "MNIST from scratch" },
    status: LIVE,
    line: { no: "Nevralt nett i ren NumPy.", en: "A neural network in plain NumPy." },
    description: {
      no: "Kjenner igjen håndskrevne siffer uten ML-bibliotek: 97,47 % av testsettet riktig. De trente vektene kjører i nettleseren.",
      en: "Recognises handwritten digits with no ML library: 97.47 % of the test set right. The trained weights run in the browser.",
    },
    stack: ["Python", "NumPy", "Manim"],
    links: [
      { label: { no: "Åpne demoen", en: "Open the demo" }, url: "https://mnist.eivindgeiran.no/" },
      {
        label: { no: "Se filmen", en: "Watch the film" },
        url: "https://www.youtube.com/watch?v=3KQHb3Rx8PM",
      },
    ],
    tint: "#4fc3c3",
    face: "D",
    image: "/img/prosjekter/mnist.webp",
  },
];
