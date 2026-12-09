import type { Timestamp } from 'firebase/firestore';

export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `৳ ${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateBn(ts: Timestamp | null | undefined, lang: 'bn' | 'en' = 'bn'): string {
  if (!ts) return lang === 'en' ? 'Just now' : 'এইমাত্র';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'bn-BD', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return lang === 'en' ? 'Unknown date' : 'অজানা তারিখ';
  }
}

export function formatDateTimeBn(ts: Timestamp | null | undefined, lang: 'bn' | 'en' = 'bn'): string {
  if (!ts) return lang === 'en' ? 'Just now' : 'এইমাত্র';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'bn-BD', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return lang === 'en' ? 'Unknown time' : 'অজানা সময়';
  }
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export const GENERATED_ASSETS = {
  homeBanner: '/assets/aistudio/file_00000000dbc881fa939e4acb73eff92a_561af926.png',
  hero: '/src/assets/images/hero_smart_earning_1796740218420.jpg',
  websiteVisit: '/src/assets/images/task_website_visit_1796740218487.jpg',
  survey: '/src/assets/images/task_survey_1796740220509.jpg',
  appTest: '/src/assets/images/task_app_test_1796740219458.jpg',
  article: '/src/assets/images/task_article_1796740226503.jpg',
  adBanner: '/src/assets/images/ad_banner_fintech_1796740220347.jpg',
} as const;
