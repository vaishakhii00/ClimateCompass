import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Research Models",
};

export default function ModelsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
