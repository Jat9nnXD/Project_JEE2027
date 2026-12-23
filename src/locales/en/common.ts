export const en = {
  brand: {
    name: 'Easy Learns',
    tagline: 'Practice Like the Real Examination.',
    disclaimer:
      'Independent examination practice platform for JEE Main Paper 1 (B.E./B.Tech.). Not officially affiliated with NTA.',
  },
  nav: {
    dashboard: 'Dashboard',
    mockTests: 'Mock Tests',
    pyqPapers: 'PYQ Papers',
    subjectPractice: 'Subject Practice',
    chapterPractice: 'Chapter Practice',
    bookmarks: 'Bookmarks',
    analytics: 'Analytics',
    history: 'Test History',
    profile: 'Profile',
    settings: 'Settings',
    admin: 'Admin Panel',
    login: 'Log In',
    register: 'Start Practicing',
    logout: 'Log Out',
  },
  common: {
    loading: 'Loading...',
    save: 'Save',
    cancel: 'Cancel',
    submit: 'Submit',
    confirm: 'Confirm',
    delete: 'Delete',
    edit: 'Edit',
    search: 'Search',
    filter: 'Filter',
    reset: 'Reset',
    back: 'Back',
    next: 'Next',
    previous: 'Previous',
    retry: 'Retry',
    noData: 'No records found.',
    supabaseMissingTitle: 'Supabase Backend Not Configured',
    supabaseMissingBody:
      'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file and apply the migrations in supabase/migrations/ to enable authentication, database persistence, and server-side scoring.',
  },
  exam: {
    timeLeft: 'Time Left',
    submitTest: 'Submit Test',
    saveAndNext: 'Save & Next',
    markForReview: 'Mark for Review & Next',
    clearResponse: 'Clear Response',
    previousQuestion: 'Previous',
    questionPalette: 'Question Palette',
    notVisited: 'Not Visited',
    notAnswered: 'Not Answered',
    answered: 'Answered',
    markedForReview: 'Marked for Review',
    answeredAndMarked: 'Answered & Marked for Review',
    syncing: 'Syncing responses...',
    synced: 'All responses saved',
    offlineBuffered: 'Offline: buffered locally, will sync on reconnect',
    syncError: 'Sync pending — retrying',
    confirmSubmitTitle: 'Confirm Final Submission',
    confirmSubmitWarning:
      'Once submitted, your attempt will be locked and evaluated on the server. You cannot modify responses afterward.',
  },
};

export type TranslationDict = {
  [K in keyof typeof en]: {
    [P in keyof (typeof en)[K]]: string;
  };
};
