import { LanguageCode } from "@/types";

export interface B2BDictionary {
  nav: {
    dashboard: string;
    projects: string;
    designStudio: string;
    reports: string;
    team: string;
    help: string;
    billing: string;
    settings: string;
    overview: string;
    climateExplorer: string;
    survey: string;
    materials: string;
    pareto: string;
    explain: string;
    models: string;
    about: string;
    workspaceGroup: string;
    researchGroup: string;
  };
  topbar: {
    beginnerMode: string;
    expertMode: string;
    beginnerHint: string;
    expertHint: string;
    apiConnected: string;
    apiOffline: string;
    retryApi: string;
    searchShortcut: string;
    onboardingBtn: string;
  };
  dashboard: {
    title: string;
    subtitleBeginner: string;
    subtitleExpert: string;
    kpiProjects: string;
    kpiVerified: string;
    kpiCities: string;
    kpiSimulations: string;
    newProjectCta: string;
    openStudioCta: string;
    launchSurveyCta: string;
    viewReportsCta: string;
    recentProjectsTitle: string;
    glossaryTitle: string;
    apiStatusTitle: string;
    modeBannerBeginner: string;
    modeBannerExpert: string;
  };
  states: {
    loading: string;
    simulating: string;
    retry: string;
    emptyProjects: string;
    notFoundTitle: string;
    notFoundBody: string;
    backToDashboard: string;
  };
}

export const B2B_TEXT: Record<LanguageCode, B2BDictionary> = {
  en: {
    nav: {
      dashboard: "Dashboard",
      projects: "Projects",
      designStudio: "Design Studio",
      reports: "Results & Reports",
      team: "Team",
      help: "Help",
      billing: "Billing",
      settings: "Settings",
      overview: "Overview & Map",
      climateExplorer: "Climate Explorer",
      survey: "Comfort Survey",
      materials: "Materials",
      pareto: "Trade-offs",
      explain: "Why It Works",
      models: "Research Models",
      about: "About",
      workspaceGroup: "B2B Workspace",
      researchGroup: "Climate & Research Engine",
    },
    topbar: {
      beginnerMode: "Beginner Mode",
      expertMode: "Expert Mode",
      beginnerHint: "Simplified inputs and plain-language guidance",
      expertHint: "Full physics parameters, R², Spearman, and API diagnostics",
      apiConnected: "API Connected",
      apiOffline: "Offline Fallback",
      retryApi: "Reconnect",
      searchShortcut: "Search",
      onboardingBtn: "Setup Wizard",
    },
    dashboard: {
      title: "Studio Workspace Dashboard",
      subtitleBeginner: "Manage client building projects, test passive materials, and generate clear client reports.",
      subtitleExpert: "Monitor EnergyPlus-verified designs, surrogate diagnostics, and team projects across Indian climate zones.",
      kpiProjects: "Active Projects",
      kpiVerified: "EnergyPlus Verified",
      kpiCities: "Simulated Cities",
      kpiSimulations: "Backed Simulations",
      newProjectCta: "New Project",
      openStudioCta: "Open Design Studio",
      launchSurveyCta: "Comfort Survey",
      viewReportsCta: "Client Reports",
      recentProjectsTitle: "Recent Client Projects",
      glossaryTitle: "Building Physics Quick Glossary",
      apiStatusTitle: "Person 1 Backend Connection",
      modeBannerBeginner: "Beginner Mode active: technical metrics are simplified into plain-language summaries.",
      modeBannerExpert: "Expert Mode active: full thermal transmittance, surrogate R², and dual-judge metrics are visible.",
    },
    states: {
      loading: "Loading workspace data...",
      simulating: "Running fast surrogate evaluation...",
      retry: "Retry",
      emptyProjects: "No projects match your current filters.",
      notFoundTitle: "Page not found",
      notFoundBody: "The workspace page or project link you opened does not exist or may have moved.",
      backToDashboard: "Return to Dashboard",
    },
  },
  hi: {
    nav: {
      dashboard: "डैशबोर्ड",
      projects: "प्रोजेक्ट्स",
      designStudio: "डिज़ाइन स्टूडियो",
      reports: "परिणाम और रिपोर्ट",
      team: "टीम",
      help: "सहायता",
      billing: "बिलिंग",
      settings: "सेटिंग्स",
      overview: "अवलोकन और मानचित्र",
      climateExplorer: "जलवायु एक्सप्लोरर",
      survey: "आराम सर्वेक्षण",
      materials: "सामग्री",
      pareto: "ट्रेड-ऑफ़",
      explain: "यह कैसे काम करता है",
      models: "अनुसंधान मॉडल",
      about: "परिचय",
      workspaceGroup: "B2B कार्यक्षेत्र",
      researchGroup: "जलवायु और अनुसंधान इंजन",
    },
    topbar: {
      beginnerMode: "सरल मोड",
      expertMode: "विशेषज्ञ मोड",
      beginnerHint: "सरल इनपुट और आसान भाषा में परिणाम",
      expertHint: "पूर्ण भौतिकी पैरामीटर, R², स्पीयरमैन और API निदान",
      apiConnected: "API जुड़ा है",
      apiOffline: "ऑफ़लाइन डेटा",
      retryApi: "पुनः प्रयास",
      searchShortcut: "खोजें",
      onboardingBtn: "सेटअप विज़ार्ड",
    },
    dashboard: {
      title: "स्टूडियो कार्यक्षेत्र डैशबोर्ड",
      subtitleBeginner: "क्लाइंट भवन प्रोजेक्ट प्रबंधित करें, पैसिव सामग्री जांचें और स्पष्ट क्लाइंट रिपोर्ट बनाएं।",
      subtitleExpert: "भारतीय जलवायु क्षेत्रों में EnergyPlus-सत्यापित डिज़ाइन, सरोगेट मॉडल और टीम प्रोजेक्ट देखें।",
      kpiProjects: "सक्रिय प्रोजेक्ट्स",
      kpiVerified: "EnergyPlus सत्यापित",
      kpiCities: "सिम्युलेटेड शहर",
      kpiSimulations: "सिमुलेशन आधार",
      newProjectCta: "नया प्रोजेक्ट",
      openStudioCta: "डिज़ाइन स्टूडियो खोलें",
      launchSurveyCta: "आराम सर्वेक्षण",
      viewReportsCta: "क्लाइंट रिपोर्ट्स",
      recentProjectsTitle: "हाल के क्लाइंट प्रोजेक्ट्स",
      glossaryTitle: "भवन भौतिकी त्वरित शब्दावली",
      apiStatusTitle: "Person 1 बैकएंड स्थिति",
      modeBannerBeginner: "सरल मोड सक्रिय: तकनीकी आंकड़ों को आसान भाषा में दिखाया जा रहा है।",
      modeBannerExpert: "विशेषज्ञ मोड सक्रिय: सभी थर्मल ट्रांसमीटेंस, R² और डुअल-जज मेट्रिक्स दृश्यमान हैं।",
    },
    states: {
      loading: "कार्यक्षेत्र डेटा लोड हो रहा है...",
      simulating: "तेज़ सरोगेट मूल्यांकन चल रहा है...",
      retry: "पुनः प्रयास करें",
      emptyProjects: "आपके फ़िल्टर से कोई प्रोजेक्ट मेल नहीं खाया।",
      notFoundTitle: "पृष्ठ नहीं मिला",
      notFoundBody: "आपने जो कार्यक्षेत्र पृष्ठ या प्रोजेक्ट लिंक खोला है वह मौजूद नहीं है।",
      backToDashboard: "डैशबोर्ड पर लौटें",
    },
  },
};
