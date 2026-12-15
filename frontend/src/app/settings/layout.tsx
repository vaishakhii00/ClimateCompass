import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings",
  description: "Workspace branding, language, Beginner/Expert mode, and Person 1 API settings.",
};

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
