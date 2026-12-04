import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Comfort Survey",
};

export default function RecommenderLayout({ children }: { children: React.ReactNode }) {
  return children;
}
