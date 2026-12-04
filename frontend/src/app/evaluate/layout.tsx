import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Design Studio",
};

export default function EvaluateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
