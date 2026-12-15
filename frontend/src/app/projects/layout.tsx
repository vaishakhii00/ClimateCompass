import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Projects",
  description: "Manage climate-adaptive building projects, templates, versions, and side-by-side comparisons.",
};

export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
