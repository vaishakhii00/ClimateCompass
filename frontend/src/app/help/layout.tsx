import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Help & Tutorials",
  description: "Guided product tour, how-to guides, and FAQs for ClimateCompass.",
};

export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
