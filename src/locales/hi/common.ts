import type { TranslationDict } from '../en/common';

// Hindi localization structure ready for future translation completion.
// Note: Mathematical expressions, formulas, and source question text are never auto-translated.
export const hi: TranslationDict = {
  brand: {
    name: 'Easy Learns',
    tagline: 'वास्तविक परीक्षा की तरह अभ्यास करें।',
    disclaimer:
      'JEE Main Paper 1 (B.E./B.Tech.) के लिए स्वतंत्र अभ्यास मंच। NTA से आधिकारिक रूप से संबद्ध नहीं है।',
  },
  nav: {
    dashboard: 'डैशबोर्ड',
    mockTests: 'मॉक टेस्ट',
    pyqPapers: 'पिछले वर्ष के प्रश्नपत्र',
    subjectPractice: 'विषय अभ्यास',
    chapterPractice: 'अध्याय अभ्यास',
    bookmarks: 'बुकमार्क',
    analytics: 'विश्लेषण',
    history: 'परीक्षा इतिहास',
    profile: 'प्रोफ़ाइल',
    settings: 'सेटिंग्स',
    admin: 'एडमिन पैनल',
    login: 'लॉग इन',
    register: 'अभ्यास शुरू करें',
    logout: 'लॉग आउट',
  },
  common: {
    loading: 'लोड हो रहा है...',
    save: 'सहेजें',
    cancel: 'रद्द करें',
    submit: 'सबमिट करें',
    confirm: 'पुष्टि करें',
    delete: 'हटाएं',
    edit: 'संपादित करें',
    search: 'खोजें',
    filter: 'फ़िल्टर',
    reset: 'रीसेट',
    back: 'पीछे',
    next: 'अगला',
    previous: 'पिछला',
    retry: 'पुनः प्रयास करें',
    noData: 'कोई डेटा उपलब्ध नहीं है।',
    supabaseMissingTitle: 'Supabase बैकएंड कॉन्फ़िगर नहीं है',
    supabaseMissingBody:
      'प्रमाणीकरण और डेटाबेस सक्षम करने के लिए .env फ़ाइल में VITE_SUPABASE_URL और VITE_SUPABASE_ANON_KEY जोड़ें।',
  },
  exam: {
    timeLeft: 'शेष समय',
    submitTest: 'परीक्षा सबमिट करें',
    saveAndNext: 'सहेजें और आगे बढ़ें',
    markForReview: 'समीक्षा के लिए चिह्नित करें',
    clearResponse: 'उत्तर साफ़ करें',
    previousQuestion: 'पिछला',
    questionPalette: 'प्रश्न पैलेट',
    notVisited: 'देखा नहीं गया',
    notAnswered: 'उत्तर नहीं दिया',
    answered: 'उत्तर दिया गया',
    markedForReview: 'समीक्षा के लिए चिह्नित',
    answeredAndMarked: 'उत्तरित एवं समीक्षा हेतु चिह्नित',
    syncing: 'उत्तर सिंक हो रहे हैं...',
    synced: 'सभी उत्तर सहेजे गए',
    offlineBuffered: 'ऑफ़लाइन: स्थानीय रूप से सहेजा गया',
    syncError: 'सिंक लंबित — पुनः प्रयास जारी',
    confirmSubmitTitle: 'अंतिम सबमिशन की पुष्टि करें',
    confirmSubmitWarning:
      'सबमिट करने के बाद, आपका प्रयास लॉक हो जाएगा और सर्वर पर मूल्यांकित किया जाएगा।',
  },
};
