"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { LanguageCode } from "@/types";
import {
  ApiHealthInfo,
  BillingState,
  CompanyBranding,
  ExperienceMode,
  ProjectRecord,
  TeamMember,
  UserRole,
} from "@/types/b2b";
import { B2B_TEXT, B2BDictionary } from "@/lib/b2b_i18n";
import { checkBackendHealth } from "@/lib/api/client";
import {
  DEFAULT_BILLING,
  DEFAULT_COMPANY,
  loadActiveRole,
  loadBillingState,
  loadCompanyBranding,
  loadProjects,
  loadTeamMembers,
  saveActiveRole,
  saveBillingState,
  saveCompanyBranding,
  saveProjects,
  saveTeamMembers,
} from "@/lib/api/mock_b2b";

import {
  AuthSession,
  AuthUser,
  clearAuthSession,
  loadActiveSession,
} from "@/lib/auth/authService";

interface AppContextValue {
  mode: ExperienceMode;
  setMode: (mode: ExperienceMode) => void;
  toggleMode: () => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  toggleLanguage: () => void;
  t: B2BDictionary;
  company: CompanyBranding;
  updateCompany: (next: CompanyBranding) => void;
  projects: ProjectRecord[];
  updateProjects: (next: ProjectRecord[]) => void;
  team: TeamMember[];
  updateTeam: (next: TeamMember[]) => void;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  billing: BillingState;
  updateBilling: (next: BillingState) => void;
  apiHealth: ApiHealthInfo;
  refreshApiHealth: () => Promise<void>;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  hydrated: boolean;
  authSession: AuthSession | null;
  currentUser: AuthUser | null;
  isAuthenticated: boolean;
  setAuthSession: (session: AuthSession | null) => void;
  logout: () => void;
}

const DEFAULT_HEALTH: ApiHealthInfo = {
  reachable: false,
  status: "uninitialized",
  version: "2.0.0",
  manifestChecksum: null,
  cachedArtifactsCount: 0,
  liveEnergyPlusRuntime: false,
  checkedAt: "",
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ExperienceMode>("beginner");
  const [language, setLanguageState] = useState<LanguageCode>("en");
  const [company, setCompany] = useState<CompanyBranding>(DEFAULT_COMPANY);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [activeRole, setActiveRoleState] = useState<UserRole>("Admin");
  const [billing, setBilling] = useState<BillingState>(DEFAULT_BILLING);
  const [apiHealth, setApiHealth] = useState<ApiHealthInfo>(DEFAULT_HEALTH);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);

  const refreshApiHealth = useCallback(async () => {
    const info = await checkBackendHealth();
    setApiHealth(info);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedSimple = window.localStorage.getItem("comfort_simple_mode");
        if (savedSimple !== null) {
          setModeState(savedSimple === "true" ? "beginner" : "expert");
        }
        const savedLang = window.localStorage.getItem("cc_language");
        if (savedLang === "en" || savedLang === "hi") {
          setLanguageState(savedLang);
          document.documentElement.lang = savedLang;
        }
      } catch {}

      setCompany(loadCompanyBranding());
      setProjects(loadProjects());
      setTeam(loadTeamMembers());
      setActiveRoleState(loadActiveRole());
      setBilling(loadBillingState());
      setAuthSession(loadActiveSession());
      setHydrated(true);
    }, 0);

    refreshApiHealth();
    return () => clearTimeout(timer);
  }, [refreshApiHealth]);

  const setMode = useCallback((next: ExperienceMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem("comfort_simple_mode", String(next === "beginner"));
    } catch {}
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === "beginner" ? "expert" : "beginner");
  }, [mode, setMode]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem("cc_language", lang);
      document.documentElement.lang = lang;
    } catch {}
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "en" ? "hi" : "en");
  }, [language, setLanguage]);

  const updateCompany = useCallback((next: CompanyBranding) => {
    setCompany(saveCompanyBranding(next));
  }, []);

  const updateProjects = useCallback((next: ProjectRecord[]) => {
    setProjects(saveProjects(next));
  }, []);

  const updateTeam = useCallback((next: TeamMember[]) => {
    setTeam(saveTeamMembers(next));
  }, []);

  const setActiveRole = useCallback((role: UserRole) => {
    setActiveRoleState(saveActiveRole(role));
  }, []);

  const updateBilling = useCallback((next: BillingState) => {
    setBilling(saveBillingState(next));
  }, []);

  const logout = useCallback(() => {
    clearAuthSession();
    setAuthSession(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        mode,
        setMode,
        toggleMode,
        language,
        setLanguage,
        toggleLanguage,
        t: B2B_TEXT[language],
        company,
        updateCompany,
        projects,
        updateProjects,
        team,
        updateTeam,
        activeRole,
        setActiveRole,
        billing,
        updateBilling,
        apiHealth,
        refreshApiHealth,
        sidebarOpen,
        setSidebarOpen,
        hydrated,
        authSession,
        currentUser: authSession?.user || null,
        isAuthenticated: Boolean(authSession),
        setAuthSession,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside <AppProvider>");
  }
  return ctx;
}
