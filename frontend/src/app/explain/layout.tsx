import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Why It Works",
};

export default function ExplainLayout({ children }: { children: React.ReactNode }) {
  return children;
}
