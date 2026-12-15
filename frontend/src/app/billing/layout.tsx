import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Billing & Plans",
  description: "Manage subscription plans, workspace usage, invoices, and payment gateway stubs.",
};

export default function BillingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
