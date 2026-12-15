import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Results & Reports",
  description: "Client-ready passive building energy, comfort, ROI, and PDF reports.",
};

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
