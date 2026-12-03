import type { Metadata } from "next";
import PortfolioPage from "@/components/portfolio/PortfolioPage";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  // Shared by link only: never indexed (phase E, 3 Dec 2026).
  return { title: t("Portfolio · Junior Hub"), robots: { index: false, follow: false } };
}

export default async function PublicPortfolioPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PortfolioPage slug={decodeURIComponent(slug)} />;
}
