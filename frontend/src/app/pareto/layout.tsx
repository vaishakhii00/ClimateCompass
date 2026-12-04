import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trade-offs Explorer",
};

export default function ParetoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
