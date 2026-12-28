import React, { useMemo, useState } from 'react';
import { resolveBuiltinHeroId } from '../data/heroProfiles';
import type { ItemDictionaryEntry } from '../types/deadlock';

export function findHeroImageUrl(
  heroImageMap: Record<number, string> | null | undefined,
  heroId?: number | null,
  heroName?: string | null
): string | undefined {
  if (!heroImageMap) return undefined;
  const resolvedId = resolveBuiltinHeroId(heroId, heroName || undefined);
  if (resolvedId && heroImageMap[resolvedId]) {
    return heroImageMap[resolvedId];
  }
  return undefined;
}

export function findItemImageUrl(
  itemMap: Record<string, ItemDictionaryEntry> | null | undefined,
  itemId?: number | null,
  itemName?: string | null
): string | undefined {
  if (!itemMap) return undefined;
  if (itemId !== undefined && itemId !== null && itemId !== 0) {
    const direct = itemMap[String(itemId)] || itemMap[String(Number(itemId) >>> 0)];
    if (direct?.imageUrl) return direct.imageUrl;
  }

  if (!itemName) return undefined;
  const target = itemName.trim().toLowerCase();
  if (!target) return undefined;

  // Match either full bilingual string "日本語 (English)", Japanese part, or English inside parens
  const parenMatch = /\(([^)]+)\)/.exec(target);
  const enCandidate = parenMatch ? parenMatch[1].trim() : target;
  const jaCandidate = target.split('(')[0].trim();

  for (const entry of Object.values(itemMap)) {
    if (!entry?.imageUrl) continue;
    const entryName = (entry.name || '').toLowerCase();
    const entryEn = (entry.enName || '').toLowerCase();
    if (
      entryName === target ||
      entryEn === target ||
      (enCandidate && (entryEn === enCandidate || entryName.includes(`(${enCandidate})`))) ||
      (jaCandidate && entryName.split('(')[0].trim() === jaCandidate)
    ) {
      return entry.imageUrl;
    }
  }
  return undefined;
}

function getHeroInitials(heroName: string): string {
  const paren = /\(([^)]+)\)/.exec(heroName || '');
  const src = (paren ? paren[1] : heroName || '?').trim();
  const words = src.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase() || '?';
}

interface HeroIconProps {
  heroId?: number | null;
  heroName: string;
  heroImageMap?: Record<number, string> | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const HeroIcon: React.FC<HeroIconProps> = ({
  heroId,
  heroName,
  heroImageMap,
  size = 'sm',
  className = '',
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageUrl = useMemo(
    () => findHeroImageUrl(heroImageMap, heroId, heroName),
    [heroImageMap, heroId, heroName]
  );

  const sizeClasses =
    size === 'xs'
      ? 'w-5 h-5 text-[9px] rounded'
      : size === 'sm'
        ? 'w-7 h-7 text-[10px] rounded-md'
        : size === 'md'
          ? 'w-9 h-9 text-xs rounded-md'
          : 'w-11 h-11 text-sm rounded-lg';

  const showImg = Boolean(imageUrl && failedUrl !== imageUrl);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden bg-dl-bg border border-dl-border font-mono font-bold text-dl-amber select-none ${sizeClasses} ${className}`}
      title={heroName}
    >
      {showImg ? (
        <img
          src={imageUrl}
          alt={heroName}
          loading="lazy"
          onError={() => setFailedUrl(imageUrl || null)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{getHeroInitials(heroName)}</span>
      )}
    </span>
  );
};

interface ItemIconProps {
  itemMap?: Record<string, ItemDictionaryEntry> | null;
  itemId?: number | null;
  name: string;
  imageUrl?: string;
  slot?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const ItemIcon: React.FC<ItemIconProps> = ({
  itemMap,
  itemId,
  name,
  imageUrl: directUrl,
  slot = '',
  size = 'sm',
  className = '',
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const resolvedUrl = useMemo(
    () => directUrl || findItemImageUrl(itemMap, itemId, name),
    [directUrl, itemMap, itemId, name]
  );

  const normalizedSlot = (slot || '').toLowerCase();
  const slotBorder =
    normalizedSlot === 'weapon' || normalizedSlot === 'mods_weapon'
      ? 'border-dl-weapon/55 bg-dl-weapon/12 text-dl-weapon'
      : normalizedSlot === 'vitality' || normalizedSlot === 'mods_armor'
        ? 'border-dl-vitality/55 bg-dl-vitality/12 text-dl-vitality'
        : normalizedSlot === 'spirit' || normalizedSlot === 'mods_tech'
          ? 'border-dl-spirit/55 bg-dl-spirit/12 text-dl-spirit'
          : 'border-dl-border bg-dl-bg text-dl-amber';

  const sizeClasses =
    size === 'xs'
      ? 'w-4 h-4 text-[8px] rounded-[3px]'
      : size === 'sm'
        ? 'w-5 h-5 text-[9px] rounded'
        : size === 'md'
          ? 'w-7 h-7 text-[10px] rounded-md'
          : 'w-11 h-11 text-xs rounded-lg';

  const showImg = Boolean(resolvedUrl && failedUrl !== resolvedUrl);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden border font-mono font-bold select-none ${slotBorder} ${sizeClasses} ${className}`}
      title={name}
    >
      {showImg ? (
        <img
          src={resolvedUrl}
          alt={name}
          onError={() => setFailedUrl(resolvedUrl || null)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{(name || '?').trim().slice(0, 1).toUpperCase()}</span>
      )}
    </span>
  );
};

export type ObjectiveIconId =
  | 'trooper'
  | 'small-camp'
  | 'crates-statues'
  | 'bridge-buff'
  | 'medium-large-camp'
  | 'sinners-sacrifice'
  | 'soul-urn'
  | 'unstable-rift'
  | 'mid-boss'
  | 'guardian'
  | 'walker'
  | 'shrine'
  | 'patron';

interface ObjectiveIconProps {
  objectiveId: ObjectiveIconId;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function getObjectiveToneClasses(id: ObjectiveIconId): string {
  switch (id) {
    case 'trooper':
      return 'border-dl-vitality/45 bg-dl-vitality/10 text-dl-vitality';
    case 'small-camp':
    case 'medium-large-camp':
      return 'border-dl-amber/45 bg-dl-amber/10 text-dl-amber';
    case 'crates-statues':
      return 'border-amber-400/50 bg-amber-400/10 text-amber-300';
    case 'bridge-buff':
    case 'soul-urn':
    case 'unstable-rift':
      return 'border-dl-spirit/50 bg-dl-spirit/12 text-dl-spirit';
    case 'sinners-sacrifice':
    case 'mid-boss':
      return 'border-dl-danger/50 bg-dl-danger/12 text-dl-danger';
    case 'guardian':
    case 'walker':
    case 'shrine':
    case 'patron':
      return 'border-dl-weapon/50 bg-dl-weapon/12 text-dl-weapon';
  }
}

function renderObjectiveSvg(id: ObjectiveIconId): React.ReactNode {
  switch (id) {
    case 'trooper':
      // Candle-helmet lane trooper silhouette
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v2.5" />
          <path d="M10.5 3.5c0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5" />
          <path d="M7.5 10.5a4.5 4.5 0 0 1 9 0v3.5a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-3.5Z" fill="currentColor" fillOpacity="0.16" />
          <circle cx="10" cy="11.5" r="0.8" fill="currentColor" />
          <circle cx="14" cy="11.5" r="0.8" fill="currentColor" />
          <path d="M6.5 20.5c.8-2.4 2.8-3.5 5.5-3.5s4.7 1.1 5.5 3.5" />
        </svg>
      );
    case 'small-camp':
      // Neutral Denizen camp triangle & claw marks
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 4 4.5 18.5h15L12 4Z" fill="currentColor" fillOpacity="0.14" />
          <circle cx="12" cy="13.5" r="2.1" fill="currentColor" />
        </svg>
      );
    case 'medium-large-camp':
      // Tier 2/3 large neutral camp dual-chevron horned emblem
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 6.5c0 2.5 2 4 6 4s6-1.5 6-4" />
          <path d="M7.5 11.5a4.5 4.5 0 0 0 9 0v2.5a4.5 4.5 0 0 1-9 0v-2.5Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M9.5 19.5h5" />
          <circle cx="10.2" cy="13.5" r="0.8" fill="currentColor" />
          <circle cx="13.8" cy="13.5" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'crates-statues':
      // Breakable crate & golden idol silhouette
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4.5" y="7" width="10.5" height="11.5" rx="1.5" fill="currentColor" fillOpacity="0.14" />
          <path d="M4.5 11h10.5M7 18.5l5.5-7.5" />
          <path d="M17.5 5.5l2 2.5-1.2 4.5h-1.6L15.5 8l2-2.5Z" fill="currentColor" fillOpacity="0.28" />
          <path d="M16 18.5h3.5" />
        </svg>
      );
    case 'bridge-buff':
      // Bridge Powerup rune crystal
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3 18.5 12 12 21 5.5 12 12 3Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M12 7.5v9M8.5 12h7" />
        </svg>
      );
    case 'sinners-sacrifice':
      // Sinner's Sacrifice punch machine with 3 top indicator lights
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="5" y="4" width="14" height="16" rx="2" fill="currentColor" fillOpacity="0.14" />
          <circle cx="8.5" cy="7.5" r="0.85" fill="currentColor" />
          <circle cx="12" cy="7.5" r="0.85" fill="currentColor" />
          <circle cx="15.5" cy="7.5" r="0.85" fill="currentColor" />
          <rect x="7.5" y="10.5" width="9" height="4.5" rx="0.8" />
          <path d="M10 17.5h4" />
        </svg>
      );
    case 'soul-urn':
      // Soul Urn amphora jar with soul wisp
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 4.5h6l-1 2.5c2.2 1.2 3.5 3.3 3.5 5.8 0 3.7-2.2 6.7-5.5 6.7s-5.5-3-5.5-6.7c0-2.5 1.3-4.6 3.5-5.8L9 4.5Z" fill="currentColor" fillOpacity="0.18" />
          <path d="M6.5 9.5c-1.5 0-2 1.1-2 2.2s.8 2 2 2.2M17.5 9.5c1.5 0 2 1.1 2 2.2s-.8 2-2 2.2" />
          <path d="M12 10.5c1 1.2 1.4 2.2 1 3.3-.4.9-1.6.9-2 0-.4-1.1 0-2.1 1-3.3Z" fill="currentColor" />
        </svg>
      );
    case 'unstable-rift':
      // Unstable Rift capture circle
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="currentColor" fillOpacity="0.12" />
          <path d="M13 6.5 9.5 12h5L11 17.5" />
        </svg>
      );
    case 'mid-boss':
      // Mid-Boss & Rejuvenator crystal emblem
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 6.5c0 2.5 1.6 4.2 3.5 4.8l1.2 6.2h4.6l1.2-6.2c1.9-.6 3.5-2.3 3.5-4.8" />
          <path d="M12 3.5 15.5 9 12 14.5 8.5 9 12 3.5Z" fill="currentColor" fillOpacity="0.22" />
          <path d="M8.5 20.5h7" />
        </svg>
      );
    case 'guardian':
      // Lane Guardian defense spire
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8.5 20h7l-1-9.5h-5L8.5 20Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M7.5 10.5 12 4l4.5 6.5H7.5Z" fill="currentColor" fillOpacity="0.25" />
          <circle cx="12" cy="8.2" r="0.9" fill="currentColor" />
        </svg>
      );
    case 'walker':
      // 4-legged Mech Walker
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="7" y="5" width="10" height="7" rx="2" fill="currentColor" fillOpacity="0.18" />
          <circle cx="12" cy="8.5" r="1.2" fill="currentColor" />
          <path d="M8.5 12 5.5 20M15.5 12l3 8M10.5 12l-1 6.5M13.5 12l1 6.5" />
        </svg>
      );
    case 'shrine':
      // Twin Base Shrines
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5.5 19.5h5L9.2 6.5 8 4.5 6.8 6.5 5.5 19.5Z" fill="currentColor" fillOpacity="0.18" />
          <path d="M13.5 19.5h5l-1.3-13-1.2-2-1.2 2-1.3 13Z" fill="currentColor" fillOpacity="0.18" />
        </svg>
      );
    case 'patron':
      // Final Core Patron emblem
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" fill="currentColor" fillOpacity="0.12" />
          <path d="M12 4.5 15.5 12 12 19.5 8.5 12 12 4.5Z" fill="currentColor" fillOpacity="0.24" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        </svg>
      );
  }
}

interface ObjectiveAssetSpec {
  url: string;
  altUrl?: string;
  brightenOnDark?: boolean;
}

const OBJECTIVE_OFFICIAL_ICONS: Record<ObjectiveIconId, ObjectiveAssetSpec> = {
  trooper: {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/hud/icons/icon_souls.svg',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/post_game/attributes/icon_souls.svg',
  },
  'small-camp': {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/neutral_small_psd.png',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/neutral_small.png',
    brightenOnDark: true,
  },
  'medium-large-camp': {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/neutral_large_psd.png',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/neutral_large.png',
    brightenOnDark: true,
  },
  'crates-statues': {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/gold_crate_marker.png',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/gold_crate_marker_psd.png',
  },
  'bridge-buff': {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/hud/modifiers/icon_powerup.svg',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/powerup_souls.png',
  },
  'sinners-sacrifice': {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/neutral_vault_psd.png',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/neutral_vault.png',
    brightenOnDark: true,
  },
  'soul-urn': {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/soul_jar_marker_psd.png',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/soul_jar_marker_return_psd.png',
  },
  'unstable-rift': {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/minimap_icon_koth.png',
  },
  'mid-boss': {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/super_neutral_marker_psd.png',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/super_neutral_marker.png',
  },
  guardian: {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/objective_icon_t1.svg',
  },
  walker: {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/objective_icon_t2.svg',
  },
  shrine: {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/boss_health_psd.png',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/boss_health.png',
    brightenOnDark: true,
  },
  patron: {
    url: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/minimap/boss_health_final_psd.png',
    altUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/boss_health_final.png',
    brightenOnDark: true,
  },
};

export const ObjectiveIcon: React.FC<ObjectiveIconProps> = ({
  objectiveId,
  name,
  size = 'md',
  className = '',
}) => {
  const [failedStage, setFailedStage] = useState<'none' | 'primary' | 'all'>('none');
  const assetSpec = OBJECTIVE_OFFICIAL_ICONS[objectiveId];

  React.useEffect(() => {
    setFailedStage('none');
  }, [objectiveId]);

  const activeUrl =
    failedStage === 'all'
      ? undefined
      : failedStage === 'primary'
        ? assetSpec.altUrl
        : assetSpec.url;

  const sizeClasses =
    size === 'sm'
      ? 'w-6 h-6 rounded-md p-0.5'
      : size === 'lg'
        ? 'w-10 h-10 rounded-lg p-1.5'
        : 'w-8 h-8 rounded-lg p-1';

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden border select-none ${getObjectiveToneClasses(
        objectiveId
      )} ${sizeClasses} ${className}`}
      title={name}
    >
      {activeUrl ? (
        <img
          key={activeUrl}
          src={activeUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            if (failedStage === 'none' && assetSpec.altUrl) {
              setFailedStage('primary');
            } else {
              setFailedStage('all');
            }
          }}
          className={`w-full h-full object-contain ${
            assetSpec.brightenOnDark ? 'brightness-[2.15] contrast-125' : ''
          }`}
        />
      ) : (
        renderObjectiveSvg(objectiveId)
      )}
    </span>
  );
};

