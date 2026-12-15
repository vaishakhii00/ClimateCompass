import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Team & Roles",
  description: "Manage team members, invitations, and role-based permissions.",
};

export default function TeamLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
