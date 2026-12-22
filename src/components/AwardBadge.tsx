import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AwardBadge, AwardScope, AwardTone } from '../utils/awards';
import { useI18n } from '../i18n';
import { AwardIcon } from './AwardIcon';

interface ToneStyle {
  pill: string;
  icon: string;
  popoverBorder: string;
  popoverIconBg: string;
  scopeChip: string;
  accentText: string;
}

const TONE_STYLES: Record<AwardTone, ToneStyle> = {
  gold: {
    pill: 'bg-dl-amber/15 border-dl-amber/50 text-dl-amberLight hover:bg-dl-amber/25 hover:border-dl-amber',
    icon: 'text-dl-amberLight',
    popoverBorder: 'border-dl-amber/60',
    popoverIconBg: 'bg-dl-amber/15 border-dl-amber/40 text-dl-amberLight',
    scopeChip: 'bg-dl-amber/15 text-dl-amberLight border-dl-amber/35',
    accentText: 'text-dl-amberLight',
  },
  vitality: {
    pill: 'bg-dl-vitality/15 border-dl-vitality/45 text-dl-vitality hover:bg-dl-vitality/25 hover:border-dl-vitality',
    icon: 'text-dl-vitality',
    popoverBorder: 'border-dl-vitality/60',
    popoverIconBg: 'bg-dl-vitality/15 border-dl-vitality/40 text-dl-vitality',
    scopeChip: 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/35',
    accentText: 'text-dl-vitality',
  },
  spirit: {
    pill: 'bg-dl-spirit/15 border-dl-spirit/45 text-dl-spirit hover:bg-dl-spirit/25 hover:border-dl-spirit',
    icon: 'text-dl-spirit',
    popoverBorder: 'border-dl-spirit/60',
    popoverIconBg: 'bg-dl-spirit/15 border-dl-spirit/40 text-dl-spirit',
    scopeChip: 'bg-dl-spirit/15 text-dl-spirit border-dl-spirit/35',
    accentText: 'text-dl-spirit',
  },
  weapon: {
    pill: 'bg-dl-weapon/15 border-dl-weapon/45 text-dl-weapon hover:bg-dl-weapon/25 hover:border-dl-weapon',
    icon: 'text-dl-weapon',
    popoverBorder: 'border-dl-weapon/60',
    popoverIconBg: 'bg-dl-weapon/15 border-dl-weapon/40 text-dl-weapon',
    scopeChip: 'bg-dl-weapon/15 text-dl-weapon border-dl-weapon/35',
    accentText: 'text-dl-weapon',
  },
  danger: {
    pill: 'bg-dl-danger/15 border-dl-danger/45 text-rose-200 hover:bg-dl-danger/25 hover:border-dl-danger',
    icon: 'text-dl-danger',
    popoverBorder: 'border-dl-danger/60',
    popoverIconBg: 'bg-dl-danger/15 border-dl-danger/40 text-dl-danger',
    scopeChip: 'bg-dl-danger/15 text-rose-200 border-dl-danger/35',
    accentText: 'text-dl-danger',
  },
  neutral: {
    pill: 'bg-dl-card border-dl-border text-slate-200 hover:bg-dl-panel hover:border-slate-400',
    icon: 'text-slate-300',
    popoverBorder: 'border-slate-500/60',
    popoverIconBg: 'bg-dl-card border-dl-border text-slate-200',
    scopeChip: 'bg-dl-card text-slate-300 border-dl-border',
    accentText: 'text-slate-200',
  },
};

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md', { pill: string; icon: string }> = {
  xs: {
    pill: 'px-1.5 py-0.5 text-[9.5px] gap-1 rounded',
    icon: 'w-3 h-3 shrink-0',
  },
  sm: {
    pill: 'px-2 py-0.5 text-[10.5px] gap-1.5 rounded-md',
    icon: 'w-3.5 h-3.5 shrink-0',
  },
  md: {
    pill: 'px-2.5 py-1 text-[11px] gap-1.5 rounded-md',
    icon: 'w-4 h-4 shrink-0',
  },
};

function getScopeLabel(scope: AwardScope, isEn: boolean): string {
  switch (scope) {
    case 'match':
      return isEn ? 'Match Title' : '試合称号';
    case 'profile':
      return isEn ? 'Profile Medal' : 'プロフィール勲章';
    case 'hero':
      return isEn ? 'Hero Medal' : 'ヒーロー勲章';
  }
}

interface PopoverCoords {
  left: number;
  top: number;
  width: number;
  placement: 'top' | 'bottom';
}

export interface AwardBadgePillProps {
  badge: AwardBadge;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export const AwardBadgePill: React.FC<AwardBadgePillProps> = ({
  badge,
  size = 'sm',
  className = '',
}) => {
  const { isEn } = useI18n();
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const isOpen = hovered || focused || pinned;
  const style = TONE_STYLES[badge.tone];
  const sz = SIZE_CLASSES[size];

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const width = Math.min(272, Math.max(200, vw - 24));
    const centerX = rect.left + rect.width / 2;
    const left = Math.max(12, Math.min(vw - width - 12, centerX - width / 2));
    const placement: 'top' | 'bottom' = rect.top >= 150 ? 'top' : 'bottom';
    const top = placement === 'top' ? rect.top - 8 : rect.bottom + 8;
    setCoords({ left, top, width, placement });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!pinned) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setPinned(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(false);
        setHovered(false);
        setFocused(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pinned]);

  const handleTogglePin = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setPinned((prev) => !prev);
  };

  return (
    <>
      <span
        ref={triggerRef}
        role="button"
        tabIndex={0}
        aria-label={`${badge.label}: ${badge.subtitle}`}
        aria-expanded={isOpen}
        data-award-id={badge.id}
        data-award-scope={badge.scope}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={handleTogglePin}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            handleTogglePin(e);
          } else if (e.key === 'Escape') {
            setPinned(false);
            setHovered(false);
            setFocused(false);
          }
        }}
        className={`inline-flex items-center border font-bold whitespace-nowrap select-none cursor-help transition focus:outline-none focus:ring-1 focus:ring-dl-amberLight ${style.pill} ${sz.pill} ${className}`}
      >
        <AwardIcon iconKey={badge.iconKey} className={`${sz.icon} ${style.icon}`} />
        <span>{badge.label}</span>
      </span>

      {isOpen &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="tooltip"
            data-award-tooltip={badge.id}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: `${coords.top}px`,
              width: `${coords.width}px`,
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'translateY(0)',
              zIndex: 9999,
            }}
            onClick={(e) => e.stopPropagation()}
            className={`rounded-xl border ${style.popoverBorder} bg-dl-bg/98 backdrop-blur-md shadow-2xl shadow-black/70 p-3 space-y-2 ${
              pinned ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${style.popoverIconBg}`}
              >
                <AwardIcon iconKey={badge.iconKey} className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`text-xs font-extrabold leading-tight ${style.accentText}`}>
                    {badge.label}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9.5px] font-semibold leading-none ${style.scopeChip}`}
                >
                  {getScopeLabel(badge.scope, isEn)}
                </span>
              </div>
            </div>

            <p className="text-[12px] text-slate-100 leading-relaxed font-medium">
              {badge.subtitle}
            </p>

            <div className="pt-1.5 border-t border-dl-border/80 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
              <span className="leading-snug">{badge.condition}</span>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

interface AwardBadgeListProps {
  badges: AwardBadge[];
  size?: 'xs' | 'sm' | 'md';
  maxMobile?: number;
  className?: string;
}

export const AwardBadgeList: React.FC<AwardBadgeListProps> = ({
  badges,
  size = 'sm',
  maxMobile,
  className = '',
}) => {
  if (!badges || badges.length === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {badges.map((badge, idx) => (
        <AwardBadgePill
          key={badge.id}
          badge={badge}
          size={size}
          className={maxMobile !== undefined && idx >= maxMobile ? 'hidden sm:inline-flex' : ''}
        />
      ))}
    </div>
  );
};
