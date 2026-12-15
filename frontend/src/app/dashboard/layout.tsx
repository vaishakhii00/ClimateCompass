import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "B2B Studio workspace dashboard for ClimateCompass passive building projects.",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
