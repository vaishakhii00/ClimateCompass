/**
 * Client-side auth service layer with security controls and mock persistence.
 * TODO(Person-1-API): Replace mock functions below with FastAPI REST calls using
 * HttpOnly, Secure, SameSite=Strict session cookies and server-verified CSRF tokens.
 */

import { UserRole } from "@/types/b2b";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  companyName: string;
}

export interface AuthSession {
  user: AuthUser;
  issuedAt: number;
  expiresAt: number;
  rememberMe: boolean;
  csrfToken: string;
}

export interface AuthResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
  locked?: boolean;
  lockedMinutesRemaining?: number;
  remainingAttempts?: number;
}

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  companyName: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface LoginAttemptRecord {
  count: number;
  firstFailedAt: number;
  lockedUntil: number | null;
}

interface PasswordResetChallenge {
  email: string;
  codeHash: string;
  expiresAt: number;
}

const ACCOUNTS_KEY = "cc_auth_accounts_v1";
const SESSION_KEY = "cc_auth_session_v1";
const ATTEMPTS_KEY = "cc_auth_attempts_v1";
const CSRF_KEY = "cc_auth_csrf_v1";
const RESET_CHALLENGE_KEY = "cc_auth_reset_v1";

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 5 * 60 * 1000;
export const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
export const STANDARD_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
export const REMEMBER_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export const PROTECTED_ROUTE_PREFIXES = [
  "/dashboard",
  "/projects",
  "/reports",
  "/team",
  "/billing",
  "/settings",
  "/onboarding",
] as const;

export const AUTH_ROUTE_PATHS = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
] as const;

let memoryCsrfToken = "";
let memoryAccounts: StoredAccount[] | null = null;
let memoryAttempts: Record<string, LoginAttemptRecord> = {};
let memorySession: AuthSession | null = null;
let memoryResetChallenge: PasswordResetChallenge | null = null;

function canUseDom(): boolean {
  return typeof window !== "undefined";
}

function readStorage(kind: "local" | "session", key: string): string | null {
  if (!canUseDom()) return null;
  try {
    const store = kind === "local" ? window.localStorage : window.sessionStorage;
    return store.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(kind: "local" | "session", key: string, value: string): void {
  if (!canUseDom()) return;
  try {
    const store = kind === "local" ? window.localStorage : window.sessionStorage;
    store.setItem(key, value);
  } catch {
    // Ignore storage quota / private mode restrictions safely
  }
}

function removeStorage(kind: "local" | "session", key: string): void {
  if (!canUseDom()) return;
  try {
    const store = kind === "local" ? window.localStorage : window.sessionStorage;
    store.removeItem(key);
  } catch {
    // Ignore
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return "Use at least 8 characters for your password.";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Include at least one letter and one number in your password.";
  }
  return null;
}

export function sanitizeNextPath(rawNext: string | null | undefined): string {
  if (!rawNext) return "/dashboard";
  const trimmed = rawNext.trim();
  // Prevent open redirects (must start with single '/' and not '//' or auth pages)
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/dashboard";
  }
  const basePath = trimmed.split("?")[0];
  if ((AUTH_ROUTE_PATHS as readonly string[]).includes(basePath)) {
    return "/dashboard";
  }
  return trimmed;
}

export function isProtectedRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return PROTECTED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isAuthRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return AUTH_ROUTE_PATHS.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export function generateRandomHex(bytes = 16): string {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.getRandomValues) {
    const arr = new Uint8Array(bytes);
    globalThis.crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  let out = "";
  for (let i = 0; i < bytes * 2; i++) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

/**
 * Generates a salted SHA-256 digest without ever storing or returning plain-text credentials.
 * Falls back cleanly in constrained test runtimes without WebCrypto.
 */
export async function hashSecret(secret: string, salt: string): Promise<string> {
  const payload = `${salt}:${secret}:ClimateCompassAuthV1`;
  if (typeof globalThis !== "undefined" && globalThis.crypto?.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Keyed FNV/Murmur-style iterative fallback when subtle crypto is unavailable in headless unit tests
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < payload.length; i++) {
      const ch = payload.charCodeAt(i);
      h1 ^= ch + round;
      h1 = Math.imul(h1, 0x01000193);
      h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export function getOrCreateCsrfToken(): string {
  if (memoryCsrfToken) return memoryCsrfToken;
  const fromSession = readStorage("session", CSRF_KEY);
  if (fromSession && fromSession.length >= 16) {
    memoryCsrfToken = fromSession;
    return fromSession;
  }
  const fresh = generateRandomHex(16);
  memoryCsrfToken = fresh;
  writeStorage("session", CSRF_KEY, fresh);
  return fresh;
}

export function validateCsrfToken(submitted: string | undefined): boolean {
  if (!submitted) return false;
  const expected = getOrCreateCsrfToken();
  if (submitted.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ submitted.charCodeAt(i);
  }
  return diff === 0;
}

function syncSecureSessionCookie(active: boolean, maxAgeSeconds = 0): void {
  if (typeof document === "undefined") return;
  // TODO(Person-1-API): Real session JWT/token must be set server-side via Set-Cookie (HttpOnly; Secure; SameSite=Strict).
  const isHttps = typeof window !== "undefined" && window.location.protocol === "https:";
  const secureFlag = isHttps ? "; Secure" : "";
  if (active) {
    document.cookie = `cc_session_active=1; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Strict${secureFlag}`;
  } else {
    document.cookie = `cc_session_active=; Path=/; Max-Age=0; SameSite=Strict${secureFlag}`;
  }
}

async function getSeededAccounts(): Promise<StoredAccount[]> {
  if (memoryAccounts) return memoryAccounts;
  const raw = readStorage("local", ACCOUNTS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as StoredAccount[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        memoryAccounts = parsed;
        return parsed;
      }
    } catch {
      // Corrupt store falls back cleanly to seed
    }
  }

  // TODO(Person-1-API): Accounts live in backend database with bcrypt/argon2id hashes.
  const defaultSalt = "cc-demo-salt-2026";
  const defaultHash = await hashSecret("Comfort@2026", defaultSalt);
  const seeded: StoredAccount[] = [
    {
      id: "usr-1",
      name: "Aarav Mehta",
      email: "aarav@climatecompass.in",
      role: "Admin",
      companyName: "ClimateCompass Studio",
      salt: defaultSalt,
      passwordHash: defaultHash,
      createdAt: "2026-01-15T09:00:00.000Z",
    },
  ];
  memoryAccounts = seeded;
  writeStorage("local", ACCOUNTS_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveAccounts(next: StoredAccount[]): void {
  memoryAccounts = next;
  writeStorage("local", ACCOUNTS_KEY, JSON.stringify(next));
}

function loadAttemptsMap(): Record<string, LoginAttemptRecord> {
  const raw = readStorage("local", ATTEMPTS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, LoginAttemptRecord>;
      if (parsed && typeof parsed === "object") {
        memoryAttempts = parsed;
        return parsed;
      }
    } catch {
      // Ignore parse error
    }
  }
  return memoryAttempts;
}

function saveAttemptsMap(next: Record<string, LoginAttemptRecord>): void {
  memoryAttempts = next;
  writeStorage("local", ATTEMPTS_KEY, JSON.stringify(next));
}

export function loadActiveSession(now = Date.now()): AuthSession | null {
  const candidates = [
    readStorage("session", SESSION_KEY),
    readStorage("local", SESSION_KEY),
  ].filter(Boolean) as string[];

  for (const raw of candidates) {
    try {
      const parsed = JSON.parse(raw) as AuthSession;
      if (parsed?.user?.email && typeof parsed.expiresAt === "number") {
        if (now >= parsed.expiresAt) {
          clearAuthSession();
          return null;
        }
        memorySession = parsed;
        return parsed;
      }
    } catch {
      // Ignore malformed session
    }
  }

  if (memorySession) {
    if (now >= memorySession.expiresAt) {
      clearAuthSession();
      return null;
    }
    return memorySession;
  }

  return null;
}

function persistSession(session: AuthSession): void {
  memorySession = session;
  const serialized = JSON.stringify(session);
  removeStorage("local", SESSION_KEY);
  removeStorage("session", SESSION_KEY);
  if (session.rememberMe) {
    writeStorage("local", SESSION_KEY, serialized);
  } else {
    writeStorage("session", SESSION_KEY, serialized);
  }
  const ttlSec = Math.max(60, Math.floor((session.expiresAt - Date.now()) / 1000));
  syncSecureSessionCookie(true, ttlSec);
}

export function clearAuthSession(): void {
  memorySession = null;
  memoryCsrfToken = "";
  removeStorage("local", SESSION_KEY);
  removeStorage("session", SESSION_KEY);
  removeStorage("session", CSRF_KEY);
  syncSecureSessionCookie(false, 0);
}

export async function loginWithEmail(params: {
  email: string;
  password: string;
  rememberMe: boolean;
  csrfToken: string;
  now?: number;
}): Promise<AuthResult> {
  const now = params.now ?? Date.now();
  // TODO(Person-1-API): POST /api/v1/auth/login with CSRF header & HttpOnly cookie response
  if (!validateCsrfToken(params.csrfToken)) {
    return {
      ok: false,
      error: "Your security check expired. Refresh the page and try again.",
    };
  }

  const emailKey = normalizeEmail(params.email);
  if (!isValidEmailFormat(emailKey) || !params.password) {
    return {
      ok: false,
      error: "That email or password didn't match. Check both and try again.",
    };
  }

  const attemptsMap = loadAttemptsMap();
  const attempt = attemptsMap[emailKey];
  if (attempt?.lockedUntil && now < attempt.lockedUntil) {
    const mins = Math.max(1, Math.ceil((attempt.lockedUntil - now) / 60000));
    return {
      ok: false,
      locked: true,
      lockedMinutesRemaining: mins,
      error: `Too many wrong password tries. Wait ${mins} minute${mins > 1 ? "s" : ""} or reset your password.`,
    };
  }

  const accounts = await getSeededAccounts();
  const account = accounts.find((a) => normalizeEmail(a.email) === emailKey);
  const candidateHash = account ? await hashSecret(params.password, account.salt) : "";

  if (!account || candidateHash !== account.passwordHash) {
    const withinWindow = attempt && now - attempt.firstFailedAt < ATTEMPT_WINDOW_MS;
    const nextCount = withinWindow ? attempt.count + 1 : 1;
    const isNowLocked = nextCount >= MAX_FAILED_LOGIN_ATTEMPTS;
    const lockedUntil = isNowLocked ? now + LOCKOUT_DURATION_MS : null;

    saveAttemptsMap({
      ...attemptsMap,
      [emailKey]: {
        count: nextCount,
        firstFailedAt: withinWindow ? attempt.firstFailedAt : now,
        lockedUntil,
      },
    });

    if (isNowLocked) {
      return {
        ok: false,
        locked: true,
        lockedMinutesRemaining: 5,
        error: "Too many wrong password tries. We paused sign-in for 5 minutes to protect your account.",
      };
    }

    const remainingAttempts = MAX_FAILED_LOGIN_ATTEMPTS - nextCount;
    return {
      ok: false,
      remainingAttempts,
      error: "That email or password didn't match. Check both and try again.",
    };
  }

  // Successful login resets attempt counter
  if (attemptsMap[emailKey]) {
    const cleaned = { ...attemptsMap };
    delete cleaned[emailKey];
    saveAttemptsMap(cleaned);
  }

  const ttlMs = params.rememberMe ? REMEMBER_SESSION_TTL_MS : STANDARD_SESSION_TTL_MS;
  const session: AuthSession = {
    user: {
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      companyName: account.companyName,
    },
    issuedAt: now,
    expiresAt: now + ttlMs,
    rememberMe: params.rememberMe,
    csrfToken: getOrCreateCsrfToken(),
  };

  persistSession(session);
  return { ok: true, session };
}

export async function signupAccount(params: {
  name: string;
  email: string;
  companyName: string;
  password: string;
  rememberMe: boolean;
  csrfToken: string;
  now?: number;
}): Promise<AuthResult> {
  const now = params.now ?? Date.now();
  // TODO(Person-1-API): POST /api/v1/auth/signup
  if (!validateCsrfToken(params.csrfToken)) {
    return {
      ok: false,
      error: "Your security check expired. Refresh the page and try again.",
    };
  }

  if (params.name.trim().length < 2) {
    return { ok: false, error: "Enter your full name (at least 2 letters)." };
  }
  const emailKey = normalizeEmail(params.email);
  if (!isValidEmailFormat(emailKey)) {
    return { ok: false, error: "That email doesn't look right. Check for typos and try again." };
  }
  const pwdError = validatePasswordStrength(params.password);
  if (pwdError) {
    return { ok: false, error: pwdError };
  }

  const accounts = await getSeededAccounts();
  if (accounts.some((a) => normalizeEmail(a.email) === emailKey)) {
    return {
      ok: false,
      error: "An account with that email already exists. Try logging in or resetting your password.",
    };
  }

  const salt = generateRandomHex(12);
  const passwordHash = await hashSecret(params.password, salt);
  const newAccount: StoredAccount = {
    id: `usr-${now}`,
    name: params.name.trim(),
    email: emailKey,
    role: "Admin",
    companyName: params.companyName.trim() || "My Design Studio",
    salt,
    passwordHash,
    createdAt: new Date(now).toISOString(),
  };

  saveAccounts([...accounts, newAccount]);

  const ttlMs = params.rememberMe ? REMEMBER_SESSION_TTL_MS : STANDARD_SESSION_TTL_MS;
  const session: AuthSession = {
    user: {
      id: newAccount.id,
      name: newAccount.name,
      email: newAccount.email,
      role: newAccount.role,
      companyName: newAccount.companyName,
    },
    issuedAt: now,
    expiresAt: now + ttlMs,
    rememberMe: params.rememberMe,
    csrfToken: getOrCreateCsrfToken(),
  };

  persistSession(session);
  return { ok: true, session };
}

export async function requestPasswordReset(params: {
  email: string;
  csrfToken: string;
  now?: number;
}): Promise<{ ok: boolean; error?: string; previewCode?: string }> {
  const now = params.now ?? Date.now();
  // TODO(Person-1-API): POST /api/v1/auth/forgot-password sends an emailed reset code/link.
  if (!validateCsrfToken(params.csrfToken)) {
    return {
      ok: false,
      error: "Your security check expired. Refresh the page and try again.",
    };
  }
  const emailKey = normalizeEmail(params.email);
  if (!isValidEmailFormat(emailKey)) {
    return {
      ok: false,
      error: "That email doesn't look right. Check for typos and try again.",
    };
  }

  // Generate 6-digit numeric reset code stored hashed in sessionStorage (never in URL)
  const code = String(100000 + Math.floor(Math.random() * 900000));
  const codeHash = await hashSecret(code, emailKey);
  const challenge: PasswordResetChallenge = {
    email: emailKey,
    codeHash,
    expiresAt: now + 15 * 60 * 1000,
  };
  memoryResetChallenge = challenge;
  writeStorage("session", RESET_CHALLENGE_KEY, JSON.stringify(challenge));

  return { ok: true, previewCode: code };
}

export async function resetPasswordWithCode(params: {
  email: string;
  code: string;
  newPassword: string;
  csrfToken: string;
  now?: number;
}): Promise<{ ok: boolean; error?: string }> {
  const now = params.now ?? Date.now();
  // TODO(Person-1-API): POST /api/v1/auth/reset-password
  if (!validateCsrfToken(params.csrfToken)) {
    return {
      ok: false,
      error: "Your security check expired. Refresh the page and try again.",
    };
  }
  const emailKey = normalizeEmail(params.email);
  if (!isValidEmailFormat(emailKey)) {
    return {
      ok: false,
      error: "Enter the email address for your account.",
    };
  }
  const pwdError = validatePasswordStrength(params.newPassword);
  if (pwdError) {
    return { ok: false, error: pwdError };
  }

  let challenge = memoryResetChallenge;
  if (!challenge) {
    const raw = readStorage("session", RESET_CHALLENGE_KEY);
    if (raw) {
      try {
        challenge = JSON.parse(raw) as PasswordResetChallenge;
      } catch {
        challenge = null;
      }
    }
  }

  if (!challenge || challenge.email !== emailKey || now > challenge.expiresAt) {
    return {
      ok: false,
      error: "That reset code is missing or expired. Request a new code first.",
    };
  }

  const submittedHash = await hashSecret(params.code.trim(), emailKey);
  if (submittedHash !== challenge.codeHash) {
    return {
      ok: false,
      error: "That reset code doesn't match. Check the 6-digit code and try again.",
    };
  }

  const accounts = await getSeededAccounts();
  const idx = accounts.findIndex((a) => normalizeEmail(a.email) === emailKey);
  if (idx >= 0) {
    const newSalt = generateRandomHex(12);
    const newHash = await hashSecret(params.newPassword, newSalt);
    const updated = accounts.map((a, i) =>
      i === idx ? { ...a, salt: newSalt, passwordHash: newHash } : a
    );
    saveAccounts(updated);

    // Clear failed login lockouts on successful reset
    const attempts = loadAttemptsMap();
    if (attempts[emailKey]) {
      const nextAttempts = { ...attempts };
      delete nextAttempts[emailKey];
      saveAttemptsMap(nextAttempts);
    }
  }

  memoryResetChallenge = null;
  removeStorage("session", RESET_CHALLENGE_KEY);
  return { ok: true };
}

export function resetMockAuthForTests(): void {
  memoryCsrfToken = "";
  memoryAccounts = null;
  memoryAttempts = {};
  memorySession = null;
  memoryResetChallenge = null;
  removeStorage("local", ACCOUNTS_KEY);
  removeStorage("local", SESSION_KEY);
  removeStorage("session", SESSION_KEY);
  removeStorage("local", ATTEMPTS_KEY);
  removeStorage("session", CSRF_KEY);
  removeStorage("session", RESET_CHALLENGE_KEY);
}
