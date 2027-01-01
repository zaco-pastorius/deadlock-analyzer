import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BUILTIN_HEROES } from '../data/heroes';
import { isTauriDesktop, publishSharedValue, subscribeSharedValue } from '../utils/desktopBridge';
import type { HeroRoleKey, ItemDictionaryEntry, ItemPurposeTag, MatchItemEntry } from '../types/deadlock';

export type Language = 'ja' | 'en';

export interface LanguageOption {
  code: Language;
  label: string;
  shortLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'ja', label: '日本語', shortLabel: '日本語' },
  { code: 'en', label: 'English', shortLabel: 'EN' },
];

const LANG_STORAGE_KEY = 'deadlock_analyzer_lang';

const HERO_JA_TO_EN: Record<string, string> = Object.fromEntries(
  BUILTIN_HEROES.flatMap((h) => [
    [h.ja, h.en],
    [`${h.ja} (${h.en})`, h.en],
  ])
);

const ROLE_SHORT_EN: Record<HeroRoleKey, string> = {
  gun_carry: 'M1 Carry',
  objective_pusher: 'Split Pusher',
  spirit_burst: 'Spirit Nuker / Carry',
  frontline_bruiser: 'Frontliner',
  assassin_pick: 'Assassin / Pick',
  support_initiator: 'Support / Init',
};

const ROLE_FULL_EN: Record<HeroRoleKey, string> = {
  gun_carry: 'M1 Carry (Sustained DPS)',
  objective_pusher: 'Split Pusher (Siege / Lane)',
  spirit_burst: 'Spirit Nuker / Carry (Ability Damage)',
  frontline_bruiser: 'Frontline Bruiser / Tank',
  assassin_pick: 'Assassin / Pickmaker',
  support_initiator: 'Support / Initiator',
};

const PURPOSE_TAG_EN: Record<ItemPurposeTag, string> = {
  アクティブ: 'Active',
  回復阻害: 'Anti-Heal',
  '回復・吸血': 'Heal / Lifesteal',
  'CC・妨害': 'CC / Disrupt',
  '対銃・物理防御': 'Bullet Resist',
  '対スキル・状態異常': 'Spirit / Debuff',
  '機動力・離脱': 'Mobility / Escape',
  'ファーム・序盤': 'Farm / Early',
  持続DPS: 'Sustained DPS',
  バースト火力: 'Burst Damage',
  味方支援: 'Team Utility',
};

export function formatHeroNameForLang(heroName: string, lang: Language): string {
  if (!heroName) return heroName;
  if (lang === 'ja') return heroName;
  const direct = HERO_JA_TO_EN[heroName];
  if (direct) return direct;
  const parenMatch = heroName.match(/\(([^()]+)\)\s*$/);
  if (parenMatch && /[A-Za-z]/.test(parenMatch[1])) {
    return parenMatch[1].trim();
  }
  return heroName;
}

export function formatHeroShortNameForLang(heroName: string, lang: Language): string {
  if (!heroName) return heroName;
  if (lang === 'en') return formatHeroNameForLang(heroName, 'en');
  return heroName.replace(/\s*\([^()]+\)\s*$/, '').trim() || heroName;
}

export function formatItemNameForLang(
  item: MatchItemEntry | ItemDictionaryEntry | { name: string; enName?: string } | string,
  lang: Language
): string {
  if (typeof item === 'string') {
    if (lang === 'ja') return item;
    const parenMatch = item.match(/\(([^()]+)\)\s*$/);
    if (parenMatch && /[A-Za-z]/.test(parenMatch[1])) {
      return parenMatch[1].trim();
    }
    return item;
  }
  if (lang === 'ja') {
    return item.name || item.enName || '';
  }
  if (item.enName && item.enName.trim()) {
    return item.enName.trim();
  }
  const raw = item.name || '';
  const parenMatch = raw.match(/\(([^()]+)\)\s*$/);
  if (parenMatch && /[A-Za-z]/.test(parenMatch[1])) {
    return parenMatch[1].trim();
  }
  return raw;
}

export function formatRoleShortForLang(role: HeroRoleKey, lang: Language, fallbackJa?: string): string {
  if (lang === 'en') return ROLE_SHORT_EN[role] || fallbackJa || role;
  return fallbackJa || role;
}

export function formatRoleFullForLang(role: HeroRoleKey, lang: Language, fallbackJa?: string): string {
  if (lang === 'en') return ROLE_FULL_EN[role] || fallbackJa || role;
  return fallbackJa || role;
}

export function formatPurposeTagForLang(tag: ItemPurposeTag, lang: Language): string {
  if (lang === 'en') return PURPOSE_TAG_EN[tag] || tag;
  return tag;
}

export function formatSlotLabelForLang(
  slot: string,
  lang: Language
): string {
  const s = (slot || '').toLowerCase();
  if (s === 'weapon' || s === 'mods_weapon') return lang === 'en' ? 'Weapon' : '武器';
  if (s === 'vitality' || s === 'mods_armor') return lang === 'en' ? 'Vitality' : 'バイタリティ';
  if (s === 'spirit' || s === 'mods_tech') return lang === 'en' ? 'Spirit' : 'スピリット';
  return lang === 'en' ? 'Other' : 'その他';
}

function detectInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'ja';
  try {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get('lang')?.toLowerCase();
    if (paramLang === 'en' || paramLang === 'ja') {
      return paramLang;
    }
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'ja') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'ja';
}

interface I18nContextValue {
  lang: Language;
  isEn: boolean;
  setLang: (next: Language) => void;
  tx: (ja: string, en: string) => string;
  formatHeroName: (heroName: string) => string;
  formatHeroShortName: (heroName: string) => string;
  formatItemName: (
    item: MatchItemEntry | ItemDictionaryEntry | { name: string; enName?: string } | string
  ) => string;
  formatRoleShort: (role: HeroRoleKey, fallbackJa?: string) => string;
  formatRoleFull: (role: HeroRoleKey, fallbackJa?: string) => string;
  formatPurposeTag: (tag: ItemPurposeTag) => string;
  formatSlotLabel: (slot: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => detectInitialLanguage());

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    publishSharedValue(LANG_STORAGE_KEY, next);
  }, []);

  // The overlay windows have no language switch of their own, so they follow the main window.
  // Browser tabs stay independent.
  useEffect(() => {
    if (!isTauriDesktop()) return;
    return subscribeSharedValue(LANG_STORAGE_KEY, (value) => {
      if (value === 'ja' || value === 'en') setLangState(value);
    });
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      isEn: lang === 'en',
      setLang,
      tx: (ja: string, en: string) => (lang === 'en' ? en : ja),
      formatHeroName: (heroName: string) => formatHeroNameForLang(heroName, lang),
      formatHeroShortName: (heroName: string) => formatHeroShortNameForLang(heroName, lang),
      formatItemName: (item) => formatItemNameForLang(item, lang),
      formatRoleShort: (role, fallbackJa) => formatRoleShortForLang(role, lang, fallbackJa),
      formatRoleFull: (role, fallbackJa) => formatRoleFullForLang(role, lang, fallbackJa),
      formatPurposeTag: (tag) => formatPurposeTagForLang(tag, lang),
      formatSlotLabel: (slot) => formatSlotLabelForLang(slot, lang),
    }),
    [lang, setLang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
