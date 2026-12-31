import React, { createContext, useContext, useEffect, useState } from 'react';
import { en } from '@/i18n/en';
import { id } from '@/i18n/id';
import type { Translations } from '@/i18n/types';

export type AppLang = 'id' | 'en';
export type DetectionMethod = 'ip' | 'timezone' | 'locale' | 'manual' | 'default';

interface GeoCache {
  country: string;
  timestamp: number;
}

const LANG_STORAGE_KEY = 'docucraft_lang';
const GEO_CACHE_KEY = 'docucraft_geo_country';
const GEO_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const INDONESIAN_TIMEZONES = new Set([
  'Asia/Jakarta',
  'Asia/Pontianak',
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Ujung_Pandang',
]);

function detectIndonesianFallback(): { lang: AppLang; method: 'timezone' | 'locale'; countryGuess: string | null } {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && INDONESIAN_TIMEZONES.has(tz)) {
      return { lang: 'id', method: 'timezone', countryGuess: 'ID' };
    }
  } catch {
    // Ignore Intl errors
  }

  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const l of langs) {
      if (!l) continue;
      const normalized = l.toLowerCase();
      if (normalized === 'id' || normalized.startsWith('id-') || normalized.endsWith('-id')) {
        return { lang: 'id', method: 'locale', countryGuess: 'ID' };
      }
    }
  } catch {
    // Ignore navigator errors
  }

  return { lang: 'en', method: 'locale', countryGuess: null };
}

function readGeoCache(): GeoCache | null {
  try {
    const raw = localStorage.getItem(GEO_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GeoCache;
    if (parsed && typeof parsed.country === 'string' && Date.now() - parsed.timestamp < GEO_CACHE_TTL_MS) {
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeGeoCache(country: string): void {
  try {
    const payload: GeoCache = { country: country.toUpperCase(), timestamp: Date.now() };
    localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

async function fetchVercelGeoCountry(signal: AbortSignal): Promise<string | null> {
  try {
    const res = await fetch('/api/geo', { signal, cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { country?: string | null };
    if (data?.country && typeof data.country === 'string') {
      return data.country.toUpperCase();
    }
  } catch {
    // Offline, blocked, or local Vite dev without serverless API
  }
  return null;
}

function readStoredLang(): AppLang | null {
  try {
    const val = localStorage.getItem(LANG_STORAGE_KEY);
    if (val === 'en' || val === 'id') return val;
  } catch {
    // Ignore storage errors
  }
  return null;
}

interface I18nContextValue {
  lang: AppLang;
  isId: boolean;
  dict: Translations;
  countryCode: string | null;
  detectionMethod: DetectionMethod;
  isManualOverride: boolean;
  setLanguageMode: (mode: 'auto' | AppLang) => void;
  t: <T>(idText: T, enText: T) => T;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{
    lang: AppLang;
    countryCode: string | null;
    detectionMethod: DetectionMethod;
    isManualOverride: boolean;
  }>(() => {
    const stored = readStoredLang();
    if (stored) {
      return {
        lang: stored,
        countryCode: stored === 'id' ? 'ID' : null,
        detectionMethod: 'manual',
        isManualOverride: true,
      };
    }

    const cachedGeo = readGeoCache();
    if (cachedGeo) {
      return {
        lang: cachedGeo.country === 'ID' ? 'id' : 'en',
        countryCode: cachedGeo.country,
        detectionMethod: 'ip',
        isManualOverride: false,
      };
    }

    const fallback = detectIndonesianFallback();
    return {
      lang: fallback.lang,
      countryCode: fallback.countryGuess,
      detectionMethod: fallback.method,
      isManualOverride: false,
    };
  });

  // Sync <html lang="...">
  useEffect(() => {
    document.documentElement.lang = state.lang;
  }, [state.lang]);

  // Run non-blocking Vercel Geo check when in auto mode without fresh cache
  useEffect(() => {
    if (state.isManualOverride) return;
    const cachedGeo = readGeoCache();
    if (cachedGeo) return;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 2000);

    fetchVercelGeoCountry(controller.signal).then((country) => {
      window.clearTimeout(timeoutId);
      if (!country) return;
      writeGeoCache(country);
      setState((prev) => {
        if (prev.isManualOverride) return prev;
        return {
          lang: country === 'ID' ? 'id' : 'en',
          countryCode: country,
          detectionMethod: 'ip',
          isManualOverride: false,
        };
      });
    });

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [state.isManualOverride]);

  const setLanguageMode = (mode: 'auto' | AppLang) => {
    if (mode === 'auto') {
      try {
        localStorage.removeItem(LANG_STORAGE_KEY);
      } catch {
        // Ignore
      }
      const cachedGeo = readGeoCache();
      if (cachedGeo) {
        setState({
          lang: cachedGeo.country === 'ID' ? 'id' : 'en',
          countryCode: cachedGeo.country,
          detectionMethod: 'ip',
          isManualOverride: false,
        });
        return;
      }
      const fallback = detectIndonesianFallback();
      setState({
        lang: fallback.lang,
        countryCode: fallback.countryGuess,
        detectionMethod: fallback.method,
        isManualOverride: false,
      });
      return;
    }

    try {
      localStorage.setItem(LANG_STORAGE_KEY, mode);
    } catch {
      // Ignore
    }
    setState({
      lang: mode,
      countryCode: mode === 'id' ? 'ID' : null,
      detectionMethod: 'manual',
      isManualOverride: true,
    });
  };

  const dict = state.lang === 'id' ? id : en;
  const t = <T,>(idText: T, enText: T): T => (state.lang === 'id' ? idText : enText);

  return (
    <I18nContext.Provider
      value={{
        lang: state.lang,
        isId: state.lang === 'id',
        dict,
        countryCode: state.countryCode,
        detectionMethod: state.detectionMethod,
        isManualOverride: state.isManualOverride,
        setLanguageMode,
        t,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
