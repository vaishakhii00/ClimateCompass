import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Climate Explorer",
};

export default function CitiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
