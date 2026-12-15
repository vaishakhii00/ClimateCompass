import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log In — ClimateCompass",
  description: "Sign in to manage passive cooling building projects and client reports.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
