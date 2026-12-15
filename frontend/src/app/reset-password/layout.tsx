import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Set New Password — ClimateCompass",
  description: "Confirm your reset code and set a new ClimateCompass password.",
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
