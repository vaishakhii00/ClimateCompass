"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";
import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import { useAppContext } from "@/context/AppContext";
import {
  getOrCreateCsrfToken,
  isValidEmailFormat,
  requestPasswordReset,
} from "@/lib/auth/authService";

export default function ForgotPasswordPage() {
  const { language } = useAppContext();
  const hi = language === "hi";

  const [email, setEmail] = useState("");
  const [csrfToken, setCsrfToken] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentCode, setSentCode] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCsrfToken(getOrCreateCsrfToken());
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isValidEmailFormat(email)) {
      setErrorMsg(
        hi
          ? "यह ईमेल पता सही नहीं लग रहा। कृपया जांचकर दोबारा लिखें।"
          : "That email doesn't look right. Check for typos and try again."
      );
      return;
    }

    setSubmitting(true);
    try {
      const token = csrfToken || getOrCreateCsrfToken();
      const res = await requestPasswordReset({ email, csrfToken: token });
      if (!res.ok) {
        setErrorMsg(res.error || "Could not start password reset. Try again.");
        return;
      }
      setSentCode(res.previewCode || null);
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title={hi ? "पासवर्ड रीसेट करें" : "Reset your password"}
      subtitle={
        hi
          ? "अपना ईमेल लिखें और हम आपको 6 अंकों का रीसेट कोड देंगे।"
          : "Enter your work email and we'll send a 6-digit reset code."
      }
      footer={
        <Link href="/login" className="font-semibold text-[var(--primary)] hover:underline">
          {hi ? "लॉग इन पर वापस जाएं" : "Back to log in"}
        </Link>
      }
    >
      {submitted ? (
        <div className="space-y-4">
          <div
            role="status"
            className="p-4 rounded-[8px] border border-[var(--good)]/30 bg-[var(--good)]/10 text-xs text-[var(--ink)] space-y-2"
          >
            <div className="flex items-start gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-[var(--good)] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {hi
                  ? "यदि इस ईमेल से खाता जुड़ा है, तो आपका रीसेट कोड तैयार है।"
                  : "If an account exists for that email, a 6-digit reset code is ready."}
              </span>
            </div>
            {sentCode && (
              <p className="text-[11px] text-[var(--ink-2)]">
                {hi ? "अस्थायी प्रीव्यू कोड (15 मिनट मान्य):" : "Preview reset code (valid 15 min):"} {" "}
                <strong className="font-mono text-xs text-[var(--ink)]">{sentCode}</strong>
              </p>
            )}
          </div>

          <Link
            href="/reset-password"
            className="w-full min-h-[42px] px-4 py-2.5 rounded-[8px] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <span>{hi ? "नया पासवर्ड चुनें" : "Enter code & set new password"}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-[8px] border border-[var(--bad)]/40 bg-[var(--bad)]/10 text-xs text-[var(--bad)] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="forgot-email" className="block text-xs font-semibold text-[var(--ink)]">
              {hi ? "ईमेल पता" : "Email address"}
            </label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoFocus
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errorMsg)}
              placeholder="you@studio.in"
              className="w-full min-h-[42px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-[8px] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>
              {submitting
                ? hi
                  ? "कोड भेजा जा रहा है..."
                  : "Sending code..."
                : hi
                  ? "रीसेट कोड भेजें"
                  : "Send reset code"}
            </span>
          </button>
        </form>
      )}
    </AuthCardLayout>
  );
}
