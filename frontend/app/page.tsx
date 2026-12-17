import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: "Sunphora - Smart Solar Agricultural Infrastructure",
  description:
    "Sunphora helps teams monitor and manage solar-powered cold storage and water-pumping infrastructure with real-time visibility, maintenance workflows, alerts, analytics, and financing tools.",
};

export default function Home() {
  return <LandingPage />;
}
