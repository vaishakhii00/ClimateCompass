import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Company Onboarding",
  description: "Register your architecture or engineering firm, customize report branding, and launch your first project.",
};

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
