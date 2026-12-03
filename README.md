# EivindGeiran — Rampelys

Personlig nettside og mini-CV, redesignet etter designhandoffen i
`design_handoff_rampelys_portfolio/` («Rampelys»). Bygget med Next.js 15 + TypeScript,
deployes på Vercel.

## Kjøre lokalt

```bash
npm install
npm run dev        # http://localhost:3000
```

## Struktur

- `app/` — sider: `/` (hele siden), `/admin` (dataredigering), `/api/experiences`
- `components/` — én komponent per seksjon (hero, marquee, nå, prosjekter, erfaring med
  fire visninger, filmrull, kontakt)
- `lib/` — copy (NO/EN), datamodell-utledning, tidsverktøy (desimal-år), scramble-effekt
- `lib/light/` — hero-lyset: WebGPU (vgpu) med radiance cascades. Shaderne er `.wgsl`-moduler
  som løses opp av vgpu-loaderen i `next.config.ts`; valider dem med
  `npx vgpu check lib/light/<fil>.wgsl --require-validation`. Uten WebGPU faller heroen
  tilbake til CSS-spotlighten.
- `lib/desk/` og `components/desk/` — pulten på `/prosjekter`: three.js og cannon-es (lastes
  bare der), lyd laget i nettleseren, og HTML som legges nøyaktig på flaten til det man løfter.
  Tekster og spørsmål ligger i `lib/desk/copy.ts`
- `lib/cube.ts` — Rubiks-matematikken som både prosjektkuben på forsiden og kuben på pulten bruker
- `data/experiences.json` — **all erfaringsdata**; driver tidslinje, aktivitetskart,
  liste og git blame fra én kilde

## Redigere erfaringsdata

`/admin` (og `/api/experiences`) er gatet bak miljøvariabelen **`DEV=1`** — satt i
`.env.local` lokalt og på Vercel *preview*-deployments; uten flagget svarer siden 404.
Gå til `/admin` mens `npm run dev` kjører — endringer skrives rett til
`data/experiences.json`. Commit og deploy. På Vercel er admin-siden skrivebeskyttet,
men kan eksportere JSON du legger inn manuelt.

> Fra/til-datoene er verifisert på månedsnivå. Trenger du diskrete perioder
> (sesongarbeid), bruk `segments`-feltet via `/admin`.

## SEO

Målet er at søk på **«Eivind Geiran»** treffer eivindgeiran.no. Alt som er i koden:

- `lib/site.ts` — én kilde for navn, URL og `sameAs`-profiler. Navnet må skrives likt
  overalt; det er slik Google slår sammen signalene til én entitet.
- `app/layout.tsx` — tittel/description som starter med navnet, canonical,
  `robots`-direktiver, OG/Twitter, og **JSON-LD** (`Person` + `WebSite` + `ProfilePage`).
- `app/robots.ts` og `app/sitemap.ts` — genereres av Next. Sitemapet lister også
  subdomenene; det krever at hele domenet er verifisert som **domain property** i
  Google Search Console.
- `components/Hero.tsx` — sidens eneste `<h1>` er fullt navn + rolle (ordmerket er
  dekorativt og `aria-hidden`).
- `components/Footer.tsx` — synlige lenker til subdomenene på hver visning.

Gjenstår utenfor repoet: verifisere domenet i Search Console, sende inn sitemapet, og
lenke hit fra LinkedIn og GitHub-profilen.

## Deploy

Repoet er klart for Vercel: importer repoet, framework «Next.js», ingen ekstra config.
