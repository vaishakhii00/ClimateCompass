"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, AlertCircle, Lock } from "lucide-react";
import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import { useAppContext } from "@/context/AppContext";
import {
  getOrCreateCsrfToken,
  isValidEmailFormat,
  loginWithEmail,
  sanitizeNextPath,
} from "@/lib/auth/authService";

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { language, setAuthSession } = useAppContext();
  const hi = language === "hi";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCsrfToken(getOrCreateCsrfToken());
  }, []);

  const rawNext = searchParams.get("next");
  const safeNext = sanitizeNextPath(rawNext);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setPasswordError(null);
    setFormError(null);

    let hasFieldError = false;
    if (!isValidEmailFormat(email)) {
      setEmailError(
        hi
          ? "यह ईमेल पता सही नहीं लग रहा। कृपया जांचकर दोबारा लिखें।"
          : "That email doesn't look right. Check for typos and try again."
      );
      hasFieldError = true;
    }
    if (!password) {
      setPasswordError(hi ? "कृपया अपना पासवर्ड लिखें।" : "Please enter your password.");
      hasFieldError = true;
    }
    if (hasFieldError) return;

    setSubmitting(true);
    try {
      const token = csrfToken || getOrCreateCsrfToken();
      const res = await loginWithEmail({
        email,
        password,
        rememberMe,
        csrfToken: token,
      });

      if (!res.ok || !res.session) {
        setLocked(Boolean(res.locked));
        setFormError(
          res.error ||
            (hi
              ? "ईमेल या पासवर्ड मेल नहीं खाया। दोनों जांचकर फिर से प्रयास करें।"
              : "That email or password didn't match. Check both and try again.")
        );
        return;
      }

      setAuthSession(res.session);
      router.replace(safeNext);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title={hi ? "वापसी पर स्वागत है" : "Welcome back"}
      subtitle={
        hi
          ? "अपने प्रोजेक्ट्स, 3D डिज़ाइन और क्लाइंट रिपोर्ट खोलने के लिए लॉग इन करें।"
          : "Sign in to open your building projects and client reports."
      }
      footer={
        <p className="text-[var(--ink-2)]">
          {hi ? "क्या आपका खाता नहीं है?" : "New to ClimateCompass?"}{" "}
          <Link
            href={rawNext ? `/signup?next=${encodeURIComponent(safeNext)}` : "/signup"}
            className="font-semibold text-[var(--primary)] hover:underline"
          >
            {hi ? "अपना खाता बनाएं" : "Create your account"}
          </Link>
        </p>
      }
    >
      {formError && (
        <div
          role="alert"
          className="p-3 rounded-[8px] border border-[var(--bad)]/40 bg-[var(--bad)]/10 text-xs text-[var(--bad)] flex items-start gap-2"
        >
          {locked ? (
            <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{formError}</span>
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-xs font-semibold text-[var(--ink)]">
            {hi ? "ईमेल पता" : "Email address"}
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoFocus
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(null);
            }}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "login-email-err" : undefined}
            placeholder="you@studio.in"
            className="w-full min-h-[42px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            required
          />
          {emailError && (
            <p id="login-email-err" role="alert" className="text-xs text-[var(--bad)]">
              {emailError}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[var(--ink)]">
              {hi ? "पासवर्ड" : "Password"}
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              {hi ? "पासवर्ड भूल गए?" : "Forgot password?"}
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError(null);
              }}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? "login-pwd-err" : undefined}
              placeholder="Enter your password"
              className="w-full min-h-[42px] pl-3 pr-10 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-[6px] text-[var(--ink-2)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {passwordError && (
            <p id="login-pwd-err" role="alert" className="text-xs text-[var(--bad)]">
              {passwordError}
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
          <span>{hi ? "मुझे 14 दिनों तक लॉग इन रखें" : "Remember me on this device"}</span>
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
                ? "लॉग इन हो रहा है..."
                : "Logging in..."
              : hi
                ? "लॉग इन करें"
                : "Log in"}
          </span>
        </button>

        {/* TODO(Person-1-API): Enable Google OAuth button when backend SSO endpoint is ready */}
        <button
          type="button"
          disabled
          title="Google sign-in is coming soon"
          className="w-full min-h-[40px] px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-medium text-[var(--ink-2)] opacity-60 cursor-not-allowed"
        >
          {hi ? "Google से साइन इन (जल्द उपलब्ध)" : "Continue with Google (Coming soon)"}
        </button>
      </form>
    </AuthCardLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md mx-auto py-8 text-center text-xs text-[var(--ink-2)]">
          Loading sign-in form...
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
