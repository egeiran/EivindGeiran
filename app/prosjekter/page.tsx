import type { Metadata } from "next";
import ProjectsPage from "@/components/ProjectsPage";

const DESCRIPTION =
  "Prosjektene til Eivind Geiran: Kort Forklart, Slipsgutta, Vane, Tilbud, MNIST fra bunnen og NHL-modellen.";

export const metadata: Metadata = {
  title: "Prosjekter",
  description: DESCRIPTION,
  alternates: { canonical: "/prosjekter" },
  openGraph: { title: "Prosjekter | Eivind Geiran", description: DESCRIPTION, url: "/prosjekter" },
};

export default function Page() {
  return <ProjectsPage />;
}
