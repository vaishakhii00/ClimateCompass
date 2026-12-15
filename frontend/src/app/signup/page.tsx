"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, AlertCircle } from "lucide-react";
import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import { useAppContext } from "@/context/AppContext";
import {
  getOrCreateCsrfToken,
  isValidEmailFormat,
  sanitizeNextPath,
  signupAccount,
  validatePasswordStrength,
} from "@/lib/auth/authService";

function SignupPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { language, setAuthSession, updateCompany, company } = useAppContext();
  const hi = language === "hi";

  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCsrfToken(getOrCreateCsrfToken());
  }, []);

  const safeNext = sanitizeNextPath(searchParams.get("next"));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const nextErrs: Record<string, string> = {};

    if (name.trim().length < 2) {
      nextErrs.name = hi ? "कृपया अपना पूरा नाम लिखें।" : "Please enter your full name (at least 2 letters).";
    }
    if (!isValidEmailFormat(email)) {
      nextErrs.email = hi
        ? "यह ईमेल पता सही नहीं लग रहा। कृपया जांचकर दोबारा लिखें।"
        : "That email doesn't look right. Check for typos and try again.";
    }
    const pwdIssue = validatePasswordStrength(password);
    if (pwdIssue) {
      nextErrs.password = pwdIssue;
    }
    if (password !== confirmPassword) {
      nextErrs.confirmPassword = hi
        ? "दोनों पासवर्ड एक जैसे होने चाहिए।"
        : "Those two passwords don't match. Check both boxes.";
    }

    setFieldErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) return;

    setSubmitting(true);
    try {
      const token = csrfToken || getOrCreateCsrfToken();
      const trimmedCompany = companyName.trim() || "My Design Studio";
      const res = await signupAccount({
        name,
        email,
        companyName: trimmedCompany,
        password,
        rememberMe,
        csrfToken: token,
      });

      if (!res.ok || !res.session) {
        setFormError(res.error || "Could not create your account right now. Please try again.");
        return;
      }

      updateCompany({
        ...company,
        companyName: trimmedCompany,
        contactEmail: email.trim().toLowerCase(),
      });
      setAuthSession(res.session);
      router.replace(safeNext);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title={hi ? "अपना खाता बनाएं" : "Create your account"}
      subtitle={
        hi
          ? "कुछ ही सेकंड में अपना स्टूडियो कार्यक्षेत्र शुरू करें।"
          : "Set up your workspace to design passive buildings for Indian cities."
      }
      footer={
        <p className="text-[var(--ink-2)]">
          {hi ? "पहले से खाता है?" : "Already have an account?"}{" "}
          <Link href="/login" className="font-semibold text-[var(--primary)] hover:underline">
            {hi ? "लॉग इन करें" : "Log in"}
          </Link>
        </p>
      }
    >
      {formError && (
        <div
          role="alert"
          className="p-3 rounded-[8px] border border-[var(--bad)]/40 bg-[var(--bad)]/10 text-xs text-[var(--bad)] flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label htmlFor="signup-name" className="block text-xs font-semibold text-[var(--ink)]">
            {hi ? "पूरा नाम" : "Your name"}
          </label>
          <input
            id="signup-name"
            name="name"
            type="text"
            autoFocus
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            placeholder="e.g. Priya Sharma"
            className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            required
          />
          {fieldErrors.name && (
            <p role="alert" className="text-xs text-[var(--bad)]">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="signup-company" className="block text-xs font-semibold text-[var(--ink)]">
            {hi ? "कंपनी या फर्म का नाम" : "Company or practice name"}
          </label>
          <input
            id="signup-company"
            name="organization"
            type="text"
            autoComplete="organization"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="e.g. SunShade Architects"
            className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="signup-email" className="block text-xs font-semibold text-[var(--ink)]">
            {hi ? "ईमेल पता" : "Work email"}
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            placeholder="priya@sunshade.in"
            className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            required
          />
          {fieldErrors.email && (
            <p role="alert" className="text-xs text-[var(--bad)]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="signup-password" className="block text-xs font-semibold text-[var(--ink)]">
            {hi ? "पासवर्ड चुनें" : "Create a password"}
          </label>
          <div className="relative">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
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
          {fieldErrors.password && (
            <p role="alert" className="text-xs text-[var(--bad)]">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="signup-confirm" className="block text-xs font-semibold text-[var(--ink)]">
            {hi ? "पासवर्ड फिर से लिखें" : "Confirm password"}
          </label>
          <input
            id="signup-confirm"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            placeholder="Re-enter your password"
            className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            required
          />
          {fieldErrors.confirmPassword && (
            <p role="alert" className="text-xs text-[var(--bad)]">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-2)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="rounded border-[var(--line)] accent-[var(--primary)]"
          />
          <span>{hi ? "मुझे इस डिवाइस पर लॉग इन रखें" : "Remember me on this device"}</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-[8px] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>
            {submitting
              ? hi
                ? "खाता बन रहा है..."
                : "Creating your account..."
              : hi
                ? "खाता बनाएं"
                : "Create account"}
          </span>
        </button>
      </form>
    </AuthCardLayout>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md mx-auto py-8 text-center text-xs text-[var(--ink-2)]">
          Loading registration form...
        </div>
      }
    >
      <SignupPageContent />
    </Suspense>
  );
}
