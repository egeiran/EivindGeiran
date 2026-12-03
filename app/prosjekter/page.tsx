import type { Metadata } from "next";
import ProjectsPage from "@/components/ProjectsPage";
import { getOffers } from "@/lib/offers";

const DESCRIPTION =
  "Prosjektene til Eivind Geiran: Kort Forklart, Slipsgutta, Vane, Blålinja, Tilbud og MNIST fra bunnen.";

export const metadata: Metadata = {
  title: "Prosjekter",
  description: DESCRIPTION,
  alternates: { canonical: "/prosjekter" },
  openGraph: { title: "Prosjekter | Eivind Geiran", description: DESCRIPTION, url: "/prosjekter" },
};

export default async function Page() {
  return <ProjectsPage offers={await getOffers()} />;
}
