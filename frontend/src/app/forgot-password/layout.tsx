import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forgot Password — ClimateCompass",
  description: "Request a reset code to update your ClimateCompass password.",
};

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
