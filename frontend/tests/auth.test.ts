import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  clearAuthSession,
  getOrCreateCsrfToken,
  isProtectedRoute,
  loadActiveSession,
  loginWithEmail,
  MAX_FAILED_LOGIN_ATTEMPTS,
  requestPasswordReset,
  resetMockAuthForTests,
  resetPasswordWithCode,
  sanitizeNextPath,
  signupAccount,
} from "../src/lib/auth/authService";

const FRONTEND_ROOT = path.resolve(__dirname, "..");

test("Auth routes exist: login, signup, forgot-password, reset-password", () => {
  for (const rel of [
    "src/app/login/page.tsx",
    "src/app/signup/page.tsx",
    "src/app/forgot-password/page.tsx",
    "src/app/reset-password/page.tsx",
  ]) {
    assert.ok(fs.existsSync(path.join(FRONTEND_ROOT, rel)), `Missing ${rel}`);
  }
});

test("Auth guards: protected workspace routes and open-redirect sanitization", () => {
  assert.equal(isProtectedRoute("/dashboard"), true);
  assert.equal(isProtectedRoute("/projects"), true);
  assert.equal(isProtectedRoute("/reports"), true);
  assert.equal(isProtectedRoute("/team"), true);
  assert.equal(isProtectedRoute("/billing"), true);
  assert.equal(isProtectedRoute("/settings"), true);
  assert.equal(isProtectedRoute("/onboarding"), true);
  assert.equal(isProtectedRoute("/login"), false);
  assert.equal(isProtectedRoute("/share/marwar-jodhpur-2026"), false);

  assert.equal(sanitizeNextPath("/projects?create=1"), "/projects?create=1");
  assert.equal(sanitizeNextPath("https://evil.example"), "/dashboard");
  assert.equal(sanitizeNextPath("//evil.example"), "/dashboard");
  assert.equal(sanitizeNextPath("/login"), "/dashboard");
});

test("Auth lifecycle: signup, generic wrong-credential error, lockout, expiry, reset, logout", async () => {
  resetMockAuthForTests();
  const csrf = getOrCreateCsrfToken();

  // CSRF check rejects mismatched token
  const badCsrf = await signupAccount({
    name: "Test User",
    email: "tester@studio.in",
    companyName: "Test Studio",
    password: "Password1",
    rememberMe: false,
    csrfToken: "invalid-token",
  });
  assert.equal(badCsrf.ok, false);

  // Valid signup creates session without storing plaintext password
  const signedUp = await signupAccount({
    name: "Kavita Rao",
    email: "kavita@studio.in",
    companyName: "SunShade Studio",
    password: "Password1",
    rememberMe: true,
    csrfToken: csrf,
    now: 1_000_000,
  });
  assert.equal(signedUp.ok, true);
  assert.equal(signedUp.session?.user.email, "kavita@studio.in");
  assert.equal("password" in (signedUp.session?.user || {}), false);

  // Logout ends active session cleanly
  clearAuthSession();
  assert.equal(loadActiveSession(1_000_100), null);

  // Fresh CSRF token after logout
  const csrf2 = getOrCreateCsrfToken();

  // Generic wrong-credential message never reveals whether email or password was wrong
  const wrongEmail = await loginWithEmail({
    email: "nobody@studio.in",
    password: "Password1",
    rememberMe: false,
    csrfToken: csrf2,
    now: 1_001_000,
  });
  const wrongPwd = await loginWithEmail({
    email: "kavita@studio.in",
    password: "WrongPassword9",
    rememberMe: false,
    csrfToken: csrf2,
    now: 1_002_000,
  });
  assert.equal(wrongEmail.error, wrongPwd.error);

  // Remaining attempts trigger temporary lockout
  let lastFail = wrongPwd;
  for (let i = 1; i < MAX_FAILED_LOGIN_ATTEMPTS; i++) {
    lastFail = await loginWithEmail({
      email: "kavita@studio.in",
      password: "WrongPassword9",
      rememberMe: false,
      csrfToken: csrf2,
      now: 1_002_000 + i * 1000,
    });
  }
  assert.equal(lastFail.locked, true);

  // Password reset clears lockout and updates hash
  const resetReq = await requestPasswordReset({
    email: "kavita@studio.in",
    csrfToken: csrf2,
    now: 1_010_000,
  });
  assert.equal(resetReq.ok, true);
  assert.ok(resetReq.previewCode);

  const resetDone = await resetPasswordWithCode({
    email: "kavita@studio.in",
    code: resetReq.previewCode!,
    newPassword: "NewPassword2",
    csrfToken: csrf2,
    now: 1_011_000,
  });
  assert.equal(resetDone.ok, true);

  const loggedIn = await loginWithEmail({
    email: "kavita@studio.in",
    password: "NewPassword2",
    rememberMe: false,
    csrfToken: csrf2,
    now: 1_012_000,
  });
  assert.equal(loggedIn.ok, true);

  // Session expiry enforced cleanly
  assert.equal(loadActiveSession(1_012_000 + 25 * 60 * 60 * 1000), null);
});
