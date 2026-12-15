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
      workspaceGroup: "Your Workspace",
      researchGroup: "Climate & Research",
    },
    topbar: {
      beginnerMode: "Beginner Mode",
      expertMode: "Expert Mode",
      beginnerHint: "Everyday words and simple comfort summaries",
      expertHint: "Full technical details, U-values, and heat-gain metrics",
      apiConnected: "Engine ready",
      apiOffline: "Offline mode",
      retryApi: "Try again",
      searchShortcut: "Search",
      onboardingBtn: "Setup guide",
    },
    dashboard: {
      title: "Your Studio Workspace",
      subtitleBeginner: "Design comfortable buildings for Indian cities, test real materials, and share clear client reports.",
      subtitleExpert: "Review tested passive designs, energy numbers, and active team projects across your cities.",
      kpiProjects: "Your Projects",
      kpiVerified: "Verified Designs",
      kpiCities: "Indian Cities Covered",
      kpiSimulations: "Simulations Studied",
      newProjectCta: "Start a new project",
      openStudioCta: "Open Design Studio",
      launchSurveyCta: "Answer shelter quiz",
      viewReportsCta: "Open client report",
      recentProjectsTitle: "Your Recent Projects",
      glossaryTitle: "Plain-English Design Terms",
      apiStatusTitle: "Simulation Server Status",
      modeBannerBeginner: "Simple view is on: we translate heat-flow numbers into plain comfort and savings advice.",
      modeBannerExpert: "Expert view is on: you can see full U-values, solar heat gain, and accuracy checks.",
    },
    states: {
      loading: "Getting your workspace ready...",
      simulating: "Checking comfort and cooling impact for your building...",
      retry: "Try again",
      emptyProjects: "No projects match that search. Clear a filter or start a new project.",
      notFoundTitle: "We couldn't find that page",
      notFoundBody: "This workspace page or project link doesn't exist or may have moved.",
      backToDashboard: "Go back to Dashboard",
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
      workspaceGroup: "आपका कार्यक्षेत्र",
      researchGroup: "जलवायु और अनुसंधान",
    },
    topbar: {
      beginnerMode: "सरल मोड",
      expertMode: "विशेषज्ञ मोड",
      beginnerHint: "आसान शब्द और सीधा आराम-बचत मार्गदर्शन",
      expertHint: "पूर्ण तकनीकी विवरण, U-वैल्यू और हीट-गेन आंकड़े",
      apiConnected: "इंजन तैयार है",
      apiOffline: "ऑफ़लाइन मोड",
      retryApi: "पुनः प्रयास करें",
      searchShortcut: "खोजें",
      onboardingBtn: "सेटअप गाइड",
    },
    dashboard: {
      title: "आपका स्टूडियो कार्यक्षेत्र",
      subtitleBeginner: "भारतीय शहरों के लिए ठंडे और आरामदायक घर डिज़ाइन करें, सामग्री जांचें और स्पष्ट क्लाइंट रिपोर्ट साझा करें।",
      subtitleExpert: "अपने प्रोजेक्ट्स में जांचे गए पैसिव डिज़ाइन, ऊर्जा बचत और टीम काम की स्थिति देखें।",
      kpiProjects: "आपके प्रोजेक्ट्स",
      kpiVerified: "सत्यापित डिज़ाइन",
      kpiCities: "कवर किए गए भारतीय शहर",
      kpiSimulations: "जांचे गए सिमुलेशन",
      newProjectCta: "नया प्रोजेक्ट शुरू करें",
      openStudioCta: "डिज़ाइन स्टूडियो खोलें",
      launchSurveyCta: "शेल्टर प्रश्नावली खोलें",
      viewReportsCta: "क्लाइंट रिपोर्ट देखें",
      recentProjectsTitle: "आपके हाल के प्रोजेक्ट्स",
      glossaryTitle: "डिज़ाइन शब्दों का आसान अर्थ",
      apiStatusTitle: "सिमुलेशन सर्वर स्थिति",
      modeBannerBeginner: "सरल दृश्य चालू है: हम तकनीकी आंकड़ों को आसान आराम और बचत सलाह में दिखाते हैं।",
      modeBannerExpert: "विशेषज्ञ दृश्य चालू है: अब आप पूर्ण U-वैल्यू, सोलर हीट गेन और सटीकता जांच देख सकते हैं।",
    },
    states: {
      loading: "आपका कार्यक्षेत्र तैयार हो रहा है...",
      simulating: "आपके भवन के आराम और कूलिंग असर की जांच हो रही है...",
      retry: "पुनः प्रयास करें",
      emptyProjects: "इस खोज से कोई प्रोजेक्ट नहीं मिला। फ़िल्टर हटाएं या नया प्रोजेक्ट शुरू करें।",
      notFoundTitle: "यह पेज नहीं मिला",
      notFoundBody: "आपने जो कार्यक्षेत्र पेज या प्रोजेक्ट लिंक खोला है, वह मौजूद नहीं है या हट गया है।",
      backToDashboard: "डैशबोर्ड पर वापस जाएं",
    },
  },
};
