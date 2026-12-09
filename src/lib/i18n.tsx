import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import type { AdType, TaskCategory } from '../types';

export type AppLang = 'bn' | 'en';

interface LanguageContextValue {
  lang: AppLang;
  setLang: (next: AppLang) => void;
  tx: (bn: string, en: string) => string;
}

const STORAGE_KEY = 'smart_earning_lang';

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'bn',
  setLang: () => {},
  tx: (bn) => bn,
});

function readStoredLang(): AppLang {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(() => readStoredLang());

  const setLang = (next: AppLang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage failure
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'bn';
  }, [lang]);

  const tx = (bn: string, en: string) => (lang === 'en' ? en : bn);

  return (
    <LanguageContext.Provider value={{ lang, setLang, tx }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

const TASK_CAT_EN: Record<TaskCategory, string> = {
  telegram: 'Telegram Task',
  website_visit: 'Telegram Task',
  survey: 'Telegram Task',
  data_entry: 'Telegram Task',
  app_testing: 'Telegram Task',
  article_reading: 'Telegram Task',
  sponsored_content: 'Telegram Task',
  other: 'Telegram Task',
};

const TASK_CAT_BN: Record<TaskCategory, string> = {
  telegram: 'টেলিগ্রাম টাস্ক',
  website_visit: 'টেলিগ্রাম টাস্ক',
  survey: 'টেলিগ্রাম টাস্ক',
  data_entry: 'টেলিগ্রাম টাস্ক',
  app_testing: 'টেলিগ্রাম টাস্ক',
  article_reading: 'টেলিগ্রাম টাস্ক',
  sponsored_content: 'টেলিগ্রাম টাস্ক',
  other: 'টেলিগ্রাম টাস্ক',
};

const AD_TYPE_EN: Record<AdType, string> = {
  image_ad: 'Image Ad',
  banner_ad: 'Banner Ad',
  video_ad: 'Video Ad',
  text_ad: 'Text Ad',
  sponsored_ad: 'Sponsored Ad',
};

const AD_TYPE_BN: Record<AdType, string> = {
  image_ad: 'ছবি বিজ্ঞাপন',
  banner_ad: 'ব্যানার বিজ্ঞাপন',
  video_ad: 'ভিডিও বিজ্ঞাপন',
  text_ad: 'টেক্সট বিজ্ঞাপন',
  sponsored_ad: 'স্পনসরড বিজ্ঞাপন',
};

export function getTaskCategoryLabel(cat: TaskCategory, lang: AppLang): string {
  return lang === 'en' ? TASK_CAT_EN[cat] || 'Telegram Task' : TASK_CAT_BN[cat] || 'টেলিগ্রাম টাস্ক';
}

export function getAdTypeLabel(type: AdType, lang: AppLang): string {
  return lang === 'en' ? AD_TYPE_EN[type] : AD_TYPE_BN[type];
}
