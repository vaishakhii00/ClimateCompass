"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import { useAppContext } from "@/context/AppContext";
import {
  getOrCreateCsrfToken,
  isValidEmailFormat,
  resetPasswordWithCode,
  validatePasswordStrength,
} from "@/lib/auth/authService";

export default function ResetPasswordPage() {
  const { language } = useAppContext();
  const hi = language === "hi";

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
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
          ? "कृपया अपने खाते का सही ईमेल लिखें।"
          : "That email doesn't look right. Check for typos and try again."
      );
      return;
    }
    if (code.trim().length < 6) {
      setErrorMsg(hi ? "6 अंकों का रीसेट कोड लिखें।" : "Enter the 6-digit reset code.");
      return;
    }
    const pwdIssue = validatePasswordStrength(newPassword);
    if (pwdIssue) {
      setErrorMsg(pwdIssue);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(
        hi
          ? "दोनों पासवर्ड एक जैसे होने चाहिए।"
          : "Those two passwords don't match. Check both boxes."
      );
      return;
    }

    setSubmitting(true);
    try {
      const token = csrfToken || getOrCreateCsrfToken();
      const res = await resetPasswordWithCode({
        email,
        code,
        newPassword,
        csrfToken: token,
      });
      if (!res.ok) {
        setErrorMsg(res.error || "Could not update your password. Try requesting a new code.");
        return;
      }
      setSuccess(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title={hi ? "नया पासवर्ड सेट करें" : "Choose a new password"}
      subtitle={
        hi
          ? "अपना 6 अंकों का कोड और नया पासवर्ड लिखें।"
          : "Enter your 6-digit reset code and pick a new password."
      }
      footer={
        <Link href="/login" className="font-semibold text-[var(--primary)] hover:underline">
          {hi ? "लॉग इन पर वापस जाएं" : "Back to log in"}
        </Link>
      }
    >
      {success ? (
        <div className="space-y-4">
          <div
            role="status"
            className="p-4 rounded-[8px] border border-[var(--good)]/30 bg-[var(--good)]/10 text-xs text-[var(--ink)] flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[var(--good)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {hi
                ? "आपका पासवर्ड बदल दिया गया है। अब आप लॉग इन कर सकते हैं।"
                : "Your password is updated. You can log in now."}
            </span>
          </div>
          <Link
            href="/login"
            className="w-full min-h-[42px] px-4 py-2.5 rounded-[8px] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] text-sm font-semibold inline-flex items-center justify-center"
          >
            {hi ? "लॉग इन करें" : "Log in"}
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

          <div className="space-y-1">
            <label htmlFor="reset-email" className="block text-xs font-semibold text-[var(--ink)]">
              {hi ? "ईमेल पता" : "Email address"}
            </label>
            <input
              id="reset-email"
              name="email"
              type="email"
              autoFocus
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@studio.in"
              className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              required
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="reset-code" className="block text-xs font-semibold text-[var(--ink)]">
              {hi ? "6 अंकों का रीसेट कोड" : "6-digit reset code"}
            </label>
            <input
              id="reset-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm font-mono tracking-widest text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              required
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="reset-pwd" className="block text-xs font-semibold text-[var(--ink)]">
              {hi ? "नया पासवर्ड" : "New password"}
            </label>
            <div className="relative">
              <input
                id="reset-pwd"
                name="newPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 chars with a number"
                className="w-full min-h-[40px] pl-3 pr-10 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-[6px] text-[var(--ink-2)] hover:text-[var(--ink)]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="reset-confirm" className="block text-xs font-semibold text-[var(--ink)]">
              {hi ? "नया पासवर्ड फिर लिखें" : "Confirm new password"}
            </label>
            <input
              id="reset-confirm"
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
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
                  ? "सहेजा जा रहा है..."
                  : "Updating..."
                : hi
                  ? "नया पासवर्ड सहेजें"
                  : "Update password"}
            </span>
          </button>
        </form>
      )}
    </AuthCardLayout>
  );
}
