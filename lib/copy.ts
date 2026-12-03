import type { Lang } from "./types";

export const TYPE_COLOR = {
  Betalt: "#d9ff63",
  Frivillig: "#ff8f5a",
  Utdanning: "#2a7fff",
} as const;

export interface CtaCopy {
  label: string;
  title: string;
  note: string;
}

export interface Copy {
  eyebrow: string;
  navNow: string;
  navWork: string;
  navExp: string;
  navLife: string;
  navContact: string;
  menuOpenLabel: string;
  menuCloseLabel: string;
  heroHeading: string;
  heroCta: string;
  nowTitle: string;
  workTitle: string;
  allProjects: string;
  cubeLabel: string;
  projectsTitle: string;
  projectsBack: string;
  expTitle: string;
  timelineHint: string;
  viewGantt: string;
  viewList: string;
  viewHeat: string;
  linesWord: string;
  commitsWord: string;
  roleCol: string;
  rolesWord: string;
  heatHint: string;
  pickHint: string;
  heatLede: string;
  blameHint: string;
  concurrent: string;
  ganttHint: string;
  scrubLabel: string;
  rollMeta: string;
  framesWord: string;
  lifeTitle: string;
  cta: CtaCopy;
  footerNote: string;
  footerSitesLabel: string;
  now: { tag: string; title: string; detail: string; since: string }[];
  nowNet: string[];
  roles: string[];
  filters: Record<string, string>;
  nowWord: string;
}

export const COPY: Record<Lang, Copy> = {
  no: {
    eyebrow: "Datateknologi · NTNU · Trondheim",
    navNow: "Nå",
    navWork: "Prosjekter",
    navExp: "Erfaring",
    navLife: "Bilder",
    navContact: "Ta kontakt",
    menuOpenLabel: "Åpne meny",
    menuCloseLabel: "Lukk meny",
    heroHeading: "Eivind Geiran — datateknologistudent ved NTNU i Trondheim",
    heroCta: "Se hva jeg har bygd",
    nowTitle: "Nå.",
    workTitle: "Prosjekter.",
    allProjects: "Alle prosjekter",
    cubeLabel: "Rubiks kube der hver side er et prosjekt",
    projectsTitle: "Prosjekter.",
    projectsBack: "Til forsiden",
    expTitle: "Erfaring.",
    timelineHint: "Rull for å følge tidslinjen",
    viewGantt: "tidslinje",
    viewList: "liste",
    viewHeat: "aktivitet",
    linesWord: "linjer",
    commitsWord: "commits",
    roleCol: "Rolle",
    rolesWord: "roller aktive",
    heatHint: "Hold over en måned",
    pickHint: "klikk en rolle for detaljer",
    heatLede:
      "Hver rute er én måned. Fargen viser hva som dominerte, tallet hvor mange roller som løp samtidig.",
    blameHint: "Hold over en linje for å se commiten",
    concurrent: "roller samtidig",
    ganttHint: "Rull eller dra for å spole gjennom årene",
    scrubLabel: "Tidspunkt i tidslinja",
    rollMeta: "Rull 01 · Trondheim · 2024–2026",
    framesWord: "bilder",
    lifeTitle: "Filmrull.",
    cta: {
      label: "Kontakt",
      title: "Ta gjerne kontakt",
      note: "Trondheim & Oslo",
    },
    footerNote: "Bygget i Trondheim",
    footerSitesLabel: "Mine sider og profiler",
    now: [
      {
        tag: "STUDIUM",
        title: "Datateknologi, NTNU",
        detail: "Master i Trondheim. Fordypning mot maskinlæring og AI.",
        since: "siden aug 2024",
      },
      {
        tag: "JOBB VED SIDEN AV",
        title: "Computas og Junior Consulting",
        detail: "20 % utvikler i Computas. Prosjektbasert tech-konsulent i Junior Consulting.",
        since: "Computas siden aug 2026, Junior Consulting siden aug 2025",
      },
    ],
    nowNet: ["INPUT", "SKJULT", "SKJULT", "UT"],
    roles: [
      "Utvikler, Computas",
      "Tech-konsulent, Junior Consulting",
      "Bygger av Kort Forklart",
    ],
    filters: { Alle: "Alle", Betalt: "Betalt", Frivillig: "Frivillig", Utdanning: "Utdanning" },
    nowWord: "Nå",
  },
  en: {
    eyebrow: "Computer Science · NTNU · Trondheim",
    navNow: "Now",
    navWork: "Work",
    navExp: "Experience",
    navLife: "Photos",
    navContact: "Get in touch",
    menuOpenLabel: "Open menu",
    menuCloseLabel: "Close menu",
    heroHeading: "Eivind Geiran — computer science student at NTNU in Trondheim",
    heroCta: "See what I've built",
    nowTitle: "Now.",
    workTitle: "Work.",
    allProjects: "All projects",
    cubeLabel: "Rubik's cube where every side is a project",
    projectsTitle: "Projects.",
    projectsBack: "To the front page",
    expTitle: "Experience.",
    timelineHint: "Scroll to follow the timeline",
    viewGantt: "timeline",
    viewList: "list",
    viewHeat: "activity",
    linesWord: "lines",
    commitsWord: "commits",
    roleCol: "Role",
    rolesWord: "roles active",
    heatHint: "Hover a month",
    pickHint: "click a role for details",
    heatLede:
      "Each square is one month. Colour shows what dominated, the number how many roles ran at once.",
    blameHint: "Hover a line to see the commit",
    concurrent: "roles at once",
    ganttHint: "Scroll or drag to sweep through the years",
    scrubLabel: "Point in the timeline",
    rollMeta: "Roll 01 · Trondheim · 2024–2026",
    framesWord: "frames",
    lifeTitle: "Film roll.",
    cta: {
      label: "Contact",
      title: "Feel free to reach out",
      note: "Trondheim & Oslo",
    },
    footerNote: "Built in Trondheim",
    footerSitesLabel: "My sites and profiles",
    now: [
      {
        tag: "STUDIES",
        title: "Computer Science, NTNU",
        detail: "MSc in Trondheim, majoring in machine learning and AI.",
        since: "since Aug 2024",
      },
      {
        tag: "ALONGSIDE STUDIES",
        title: "Computas and Junior Consulting",
        detail: "20% developer at Computas. Project-based tech consultant at Junior Consulting.",
        since: "Computas since Aug 2026, Junior Consulting since Aug 2025",
      },
    ],
    nowNet: ["INPUT", "HIDDEN", "HIDDEN", "OUT"],
    roles: [
      "Developer, Computas",
      "Tech consultant, Junior Consulting",
      "Building Kort Forklart",
    ],
    filters: { Alle: "All", Betalt: "Paid", Frivillig: "Volunteer", Utdanning: "Education" },
    nowWord: "Now",
  },
};

export interface GalleryItem {
  src: string;
  title: string;
  frame: string;
  file: string;
  objectPosition?: string;
}

export const GALLERY: GalleryItem[] = [
  { src: "/img/karusell/VentureCup.jpg", title: "Venture Cup", frame: "01", file: "IMG_2417.JPG" },
  { src: "/img/karusell/Newbies.jpg", title: "Arrkom!", frame: "02", file: "IMG_2653.JPG" },
  {
    src: "/img/karusell/Sigrid.jpg",
    title: "<3>",
    frame: "03",
    file: "IMG_3108.JPG",
    objectPosition: "50% 20%",
  },
  { src: "/img/karusell/Oscmas.jpg", title: "Gura", frame: "04", file: "IMG_3392.JPG" },
  { src: "/img/karusell/Lookout.jpg", title: "Amsterdam", frame: "05", file: "IMG_3744.JPG" },
  { src: "/img/karusell/Kragaluf.jpg", title: "Kragerø", frame: "06", file: "IMG_4021.JPG" },
  { src: "/img/karusell/SG.webp", title: "Slipsgutta", frame: "07", file: "IMG_4053.JPG" },
  { src: "/img/karusell/Falken.JPG", title: "Budapest", frame: "08", file: "IMG_4087.JPG" },
  { src: "/img/karusell/GJ.jpg", title: "Gründerjakten", frame: "09", file: "IMG_4134.JPG" },
  { src: "/img/karusell/Toralf.JPG", title: "Cruise", frame: "10", file: "IMG_4496.JPG" },
];

export const LINKS = {
  github: "https://github.com/egeiran",
  linkedin: "https://www.linkedin.com/in/eivind-systad-geiran-640231238/",
  email: "eivind.geiran@gmail.com",
} as const;
