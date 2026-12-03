import type { Lang, Localized } from "@/lib/types";

const no = {
  canvas: "Pult med prosjektene som ting du kan ta i",
  tidy: "Rydd pulten",
  close: "Legg tilbake",
  // Merkelapper ved musa.
  phone: "Mobilen",
  postit: "Skriv en lapp",
  lampOn: "Slå på lampa",
  lampOff: "Slå av lampa",
  playerOn: "Sett på plata",
  playerOff: "Ta av plata",
  cubeSolve: "Løs kuben",
  cubeMix: "Stokk kuben",
  mugSip: "Ta en slurk",
  mugFill: "Fyll på kaffe",
  clock: "Klokka i Trondheim",
  // Mobilen.
  date: "nb-NO",
  toHome: "Til hjemskjermen",
  twoApps: "To apper",
  twoAppsHint: "Trykk på et ikon for å åpne appen.",
  today: "I dag",
  habits: ["Gå en tur", "Drikk vann", "Les", "Rydd i 10 minutter"],
  reminder: "Påminnelse",
  perWeek: "3 ganger i uka",
  glasses: (a: number, b: number) => `${a} av ${b} glass`,
  habitSum: (a: number, b: number) => `I dag: ${a} av ${b} vaner`,
  lists: "Lister",
  addItem: "Legg til vare",
  add: "Legg til",
  left: (n: number) => (n ? `${n} igjen` : "Ingenting igjen å krangle om"),
  urgent: "Haster",
  boughtNow: "Kjøpt av deg nå",
  addedByYou: "Lagt til av deg",
  groceries: [
    ["Havremelk", "2 kartonger"],
    ["Dopapir", ""],
    ["Kaffe", "Trengs til lørdag"],
    ["Oppvasktabs", ""],
    ["Søppelposer", "Kjøpt av Kari"],
  ],
  // Tegnebrettet.
  erase: "Visk ut",
  pad: "Tegneflate for et siffer",
  padHint: "Tegn et siffer på brettet. De ekte vektene kjører i nettleseren din.",
  // Tilbud.
  receipt: "Kvittering",
  sum: "Sum",
  saved: "Spart",
  empty: "Tøm kurven",
  pickHint: "Klikk på varene på skjermen, så kommer de på kvitteringen.",
  noOffers: "Tilbudene kom ikke fram akkurat nå.",
  // NHL.
  home: "hjemme",
  away: "borte",
  wins: (team: string) => `${team} vinner.`,
  homeVs: (home: string, away: string) => `${home} hjemme mot ${away}`,
  nextGames: "Neste kamper",
  pickOwn: "Velg selv",
  hits: (a: number, n: number) => `${a} av ${n}`,
  accuracy: (nt: number, home: number) =>
    `Riktige vinnere i år, medregnet overtid. Favoritten hos Norsk Tipping traff ${nt} av de samme kampene, og hjemmelaget vant ${home}.`,
  loading: "Henter kampene",
  nhlDown: "Tallene fra modellen kom ikke fram akkurat nå.",
  swap: "Bytt hjemme og borte",
  random: "Tilfeldig kamp",
  updated: (when: string) => `Ekte tall fra Blålinja, oppdatert ${when}.`,
  // Lappen.
  noteTitle: "Post-it",
  noteHint: "Tegn eller skriv på lappen. Den ligger på pulten til du river den av.",
  stick: "Fest på skjermen",
  // Boka.
  rate: "Læringsrate",
  degree: "Grad",
  lambda: "Regularisering λ",
  dropHint: "Klikk i landskapet for å slippe en kule",
  dragHint: "Dra i punktene",
  train: "Trening",
  val: "Validering",
  stepLoss: (s: number, l: string) => `steg ${s} · tap ${l}`,
  diverged: "divergerte",
  wrong: "Ikke helt. Prøv igjen.",
  next: "Neste spørsmål",
  of: (a: number, b: number) => `${a} av ${b}`,
};

type Copy = typeof no;

const en: Copy = {
  canvas: "A desk with the projects as things you can pick up",
  tidy: "Tidy the desk",
  close: "Put it back",
  phone: "The phone",
  postit: "Write a note",
  lampOn: "Turn on the lamp",
  lampOff: "Turn off the lamp",
  playerOn: "Play the record",
  playerOff: "Stop the record",
  cubeSolve: "Solve the cube",
  cubeMix: "Scramble the cube",
  mugSip: "Take a sip",
  mugFill: "Refill the coffee",
  clock: "The time in Trondheim",
  date: "en-GB",
  toHome: "To the home screen",
  twoApps: "Two apps",
  twoAppsHint: "Tap an icon to open the app.",
  today: "Today",
  habits: ["Go for a walk", "Drink water", "Read", "Tidy for 10 minutes"],
  reminder: "Reminder",
  perWeek: "3 times a week",
  glasses: (a, b) => `${a} of ${b} glasses`,
  habitSum: (a, b) => `Today: ${a} of ${b} habits`,
  lists: "Lists",
  addItem: "Add an item",
  add: "Add",
  left: (n) => (n ? `${n} left` : "Nothing left to argue about"),
  urgent: "Urgent",
  boughtNow: "Bought by you now",
  addedByYou: "Added by you",
  groceries: [
    ["Oat milk", "2 cartons"],
    ["Toilet paper", ""],
    ["Coffee", "Needed by Saturday"],
    ["Dishwasher tabs", ""],
    ["Bin bags", "Bought by Kari"],
  ],
  erase: "Erase",
  pad: "Drawing area for a digit",
  padHint: "Draw a digit on the tablet. The real weights run in your browser.",
  receipt: "Receipt",
  sum: "Total",
  saved: "Saved",
  empty: "Empty the basket",
  pickHint: "Click the items on the screen to put them on the receipt.",
  noOffers: "The offers couldn't be loaded right now.",
  home: "home",
  away: "away",
  wins: (team) => `${team} wins.`,
  homeVs: (home, away) => `${home} at home against ${away}`,
  nextGames: "Next games",
  pickOwn: "Pick your own",
  hits: (a, n) => `${a} of ${n}`,
  accuracy: (nt, home) =>
    `Right winners this season, including overtime. The Norsk Tipping favourite got ${nt} of the same games, and the home team won ${home}.`,
  loading: "Fetching the games",
  nhlDown: "The model's numbers couldn't be loaded right now.",
  swap: "Swap home and away",
  random: "Random game",
  updated: (when) => `Real numbers from Blålinja, updated ${when}.`,
  noteTitle: "Post-it",
  noteHint: "Draw or write on the note. It stays on the desk until you tear it off.",
  stick: "Stick it on the screen",
  rate: "Learning rate",
  degree: "Degree",
  lambda: "Regularisation λ",
  dropHint: "Click the landscape to drop a ball",
  dragHint: "Drag the points",
  train: "Training",
  val: "Validation",
  stepLoss: (s, l) => `step ${s} · loss ${l}`,
  diverged: "diverged",
  wrong: "Not quite. Try again.",
  next: "Next question",
  of: (a, b) => `${a} of ${b}`,
};

export const DESK_COPY: Record<Lang, Copy> = { no, en };
export type DeskCopy = Copy;

/* ---------- Spørsmålene i boka (TDT4172, kapittel 3 og 7) ---------- */

export type Demo =
  | { kind: "descent"; rate: number; balls: [number, number][] }
  | { kind: "fit"; degree: number; lambda: number };

export interface Question {
  chapter: Localized;
  text: Localized;
  options: { no: string[]; en: string[] };
  right: number;
  why: Localized;
  /** Vises når spørsmålet kommer opp. */
  demo: Demo;
  /** Vises når svaret er riktig. */
  after: Demo;
}

const DESCENT: Localized = { no: "Gradient descent og trening", en: "Gradient descent and training" };
const FIT: Localized = { no: "Generalisering og modellvalg", en: "Generalisation and model choice" };

export const QUESTIONS: Question[] = [
  {
    chapter: DESCENT,
    text: {
      no: "Kula spretter fra side til side og forsvinner ut av kartet. Hva bør du endre?",
      en: "The ball bounces from side to side and leaves the map. What should you change?",
    },
    options: {
      no: ["Høyere læringsrate", "Lavere læringsrate", "Flere epoker", "Større batch"],
      en: ["A higher learning rate", "A lower learning rate", "More epochs", "A bigger batch"],
    },
    right: 1,
    why: {
      no: "Steget er så langt at det hopper forbi bunnen og lander høyere enn der det startet. Med kortere steg ruller den ned.",
      en: "The step is so long that it jumps past the bottom and lands higher than it started. With shorter steps it rolls down.",
    },
    demo: { kind: "descent", rate: 1.16, balls: [[2.9, -1]] },
    after: { kind: "descent", rate: 0.2, balls: [[2.9, -1]] },
  },
  {
    chapter: DESCENT,
    text: {
      no: "To kuler, samme læringsrate, hver sin dal. Hva sier det om tapsflaten?",
      en: "Two balls, the same learning rate, two different valleys. What does it say about the loss surface?",
    },
    options: {
      no: ["Den er konveks", "Den er ikke konveks", "Den er flat", "Den mangler minimum"],
      en: ["It is convex", "It is not convex", "It is flat", "It has no minimum"],
    },
    right: 1,
    why: {
      no: "På en konveks flate er hvert lokale minimum også globalt. Her finnes det flere, og gradient descent tar det som ligger nedover fra start. Slik er det for nevrale nett.",
      en: "On a convex surface every local minimum is also global. Here there are several, and gradient descent takes the one downhill from where it starts. That is how it is for neural networks.",
    },
    demo: { kind: "descent", rate: 0.16, balls: [[-2.5, 1.3], [2.7, -1.2]] },
    after: {
      kind: "descent",
      rate: 0.16,
      balls: [[-2.6, 1.4], [-2.6, -1.4], [-0.3, 1.6], [0.3, -1.6], [2.7, 1.4], [2.7, -1.4]],
    },
  },
  {
    chapter: DESCENT,
    text: {
      no: "Stegene blir kortere og kortere mot bunnen, men læringsraten er den samme. Hvorfor?",
      en: "The steps get shorter towards the bottom, but the learning rate is the same. Why?",
    },
    options: {
      no: ["Gradienten blir mindre", "Batchen blir mindre", "Tapet blir negativt", "Vektene blir null"],
      en: ["The gradient gets smaller", "The batch gets smaller", "The loss turns negative", "The weights become zero"],
    },
    right: 0,
    why: {
      no: "Steget er læringsraten ganger gradienten. Nær et minimum er flaten nesten flat, så gradienten går mot null, og det gjør steget også.",
      en: "The step is the learning rate times the gradient. Near a minimum the surface is almost flat, so the gradient goes to zero, and so does the step.",
    },
    demo: { kind: "descent", rate: 0.3, balls: [[2.6, 1.5]] },
    after: { kind: "descent", rate: 0.12, balls: [[2.6, 1.5], [-2.6, 1.2]] },
  },
  {
    chapter: FIT,
    text: {
      no: "Kurven treffer nesten hvert treningspunkt, men bommer på de åpne. Hva kalles det?",
      en: "The curve hits almost every training point but misses the open ones. What is that called?",
    },
    options: {
      no: ["Undertilpasning", "Overtilpasning", "Kryssvalidering", "Bootstrap"],
      en: ["Underfitting", "Overfitting", "Cross-validation", "Bootstrap"],
    },
    right: 1,
    why: {
      no: "Modellen har lært støyen i treningsdataene. Treningsfeilen er nesten null, men valideringsfeilen er høy. En lavere grad gjør det bedre på nye data.",
      en: "The model has learned the noise in the training data. The training error is almost zero, but the validation error is high. A lower degree does better on new data.",
    },
    demo: { kind: "fit", degree: 11, lambda: 0 },
    after: { kind: "fit", degree: 4, lambda: 0 },
  },
  {
    chapter: FIT,
    text: {
      no: "En rett linje bommer på både trening og validering. Hva er problemet?",
      en: "A straight line misses both training and validation. What is the problem?",
    },
    options: {
      no: ["Høy varians", "Høy bias", "For lite støy", "Datalekkasje"],
      en: ["High variance", "High bias", "Too little noise", "Data leakage"],
    },
    right: 1,
    why: {
      no: "Linja er for enkel til å fange mønsteret. Det er undertilpasning: høy bias, og høy feil begge steder. Mer fleksibilitet hjelper.",
      en: "The line is too simple to catch the pattern. That is underfitting: high bias, and a high error in both places. More flexibility helps.",
    },
    demo: { kind: "fit", degree: 1, lambda: 0 },
    after: { kind: "fit", degree: 4, lambda: 0 },
  },
  {
    chapter: FIT,
    text: {
      no: "Graden er 11 igjen, men nå er λ skrudd opp og kurven er roligere. Hva gjør ridge?",
      en: "The degree is 11 again, but λ is turned up and the curve is calmer. What does ridge do?",
    },
    options: {
      no: ["Fjerner punkter", "Straffer store vekter", "Øker graden", "Deler opp datasettet"],
      en: ["Removes points", "Penalises large weights", "Raises the degree", "Splits the dataset"],
    },
    right: 1,
    why: {
      no: "Store vekter koster, så de ville svingene lønner seg ikke lenger. Du bytter litt høyere bias mot lavere varians.",
      en: "Large weights cost, so the wild swings no longer pay off. You trade slightly higher bias for lower variance.",
    },
    demo: { kind: "fit", degree: 11, lambda: 0.02 },
    after: { kind: "fit", degree: 11, lambda: 0.3 },
  },
];
