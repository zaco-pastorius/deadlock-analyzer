import React from 'react';
import { ExternalLink, Instagram } from 'lucide-react';
import { useI18n } from '../i18n';

export const OFFICIAL_INSTAGRAM_URL = 'https://www.instagram.com/dlaz_zacopastorius/';
export const OFFICIAL_INSTAGRAM_HANDLE = '@dlaz_zacopastorius';

interface InstagramFollowButtonProps {
  id?: string;
  variant?: 'compact' | 'default' | 'full';
  className?: string;
  /** Extra classes for the text label (compact variant only) */
  labelClassName?: string;
}

export const InstagramFollowButton: React.FC<InstagramFollowButtonProps> = ({
  id,
  variant = 'default',
  className = '',
  labelClassName = '',
}) => {
  const { tx } = useI18n();

  if (variant === 'compact') {
    return (
      <a
        id={id}
        href={OFFICIAL_INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        title={tx(
          `公式Instagramをフォロー (${OFFICIAL_INSTAGRAM_HANDLE})`,
          `Follow official Instagram (${OFFICIAL_INSTAGRAM_HANDLE})`
        )}
        aria-label={tx(
          `公式Instagramをフォロー (${OFFICIAL_INSTAGRAM_HANDLE})`,
          `Follow official Instagram (${OFFICIAL_INSTAGRAM_HANDLE})`
        )}
        className={`px-2.5 py-1 rounded-lg border border-pink-400/45 bg-gradient-to-r from-fuchsia-500/20 via-pink-500/20 to-amber-500/20 hover:from-fuchsia-500/35 hover:via-pink-500/35 hover:to-amber-500/35 text-pink-100 hover:text-white text-[11px] font-semibold transition inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${className}`}
      >
        <Instagram className="w-3.5 h-3.5 text-pink-300 shrink-0" />
        <span className={labelClassName}>{tx('フォロー', 'Follow')}</span>
      </a>
    );
  }

  if (variant === 'full') {
    return (
      <a
        id={id}
        href={OFFICIAL_INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`w-full py-2 px-3 rounded-lg border border-pink-400/45 bg-gradient-to-r from-fuchsia-500/20 via-pink-500/20 to-amber-500/20 hover:from-fuchsia-500/35 hover:via-pink-500/35 hover:to-amber-500/35 text-[11.5px] font-semibold text-pink-100 hover:text-white transition inline-flex items-center justify-center gap-1.5 cursor-pointer ${className}`}
      >
        <Instagram className="w-3.5 h-3.5 text-pink-300 shrink-0" />
        <span>
          {tx(
            `Instagramをフォロー (${OFFICIAL_INSTAGRAM_HANDLE})`,
            `Follow on Instagram (${OFFICIAL_INSTAGRAM_HANDLE})`
          )}
        </span>
        <ExternalLink className="w-3 h-3 opacity-75 shrink-0" />
      </a>
    );
  }

  return (
    <a
      id={id}
      href={OFFICIAL_INSTAGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      title={OFFICIAL_INSTAGRAM_HANDLE}
      className={`px-3 py-1.5 rounded-lg border border-pink-400/45 bg-gradient-to-r from-fuchsia-500/20 via-pink-500/20 to-amber-500/20 hover:from-fuchsia-500/35 hover:via-pink-500/35 hover:to-amber-500/35 text-pink-100 hover:text-white font-semibold transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${className}`}
    >
      <Instagram className="w-3.5 h-3.5 text-pink-300 shrink-0" />
      <span>{tx('Instagramをフォロー', 'Follow on Instagram')}</span>
    </a>
  );
};
