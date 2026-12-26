import React from 'react';
import type { AwardIconKey } from '../utils/awards';

interface AwardIconProps {
  iconKey: AwardIconKey;
  className?: string;
}

export const AwardIcon: React.FC<AwardIconProps> = ({ iconKey, className = 'w-4 h-4' }) => {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      data-award-icon={iconKey}
    >
      {renderIconPaths(iconKey)}
    </svg>
  );
};

function renderIconPaths(iconKey: AwardIconKey): React.ReactNode {
  switch (iconKey) {
    // 1. Spectator bench/seat + floating victory crown/star
    case 'tombstone_win':
      return (
        <>
          <rect x="4" y="10.2" width="16" height="3.8" rx="1" fill="currentColor" fillOpacity={0.22} />
          <path d="M3.5 16.5h17" />
          <path d="M5.8 14v2.5M18.2 14v2.5" />
          <path d="M5.8 16.5v4M18.2 16.5v4M5.8 18.8h12.4" />
          <path
            d="m12 2.2.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 4.3l2-.3Z"
            fill="currentColor"
            fillOpacity={0.38}
          />
        </>
      );

    // 2. Bus silhouette + gleaming shield spark
    case 'bus_passenger':
      return (
        <>
          <rect x="3" y="6.5" width="16" height="10.5" rx="2.5" fill="currentColor" fillOpacity={0.2} />
          <path d="M3 12h16" />
          <path d="M8.5 6.5V12M13.5 6.5V12" />
          <circle cx="7" cy="18.2" r="1.5" fill="currentColor" fillOpacity={0.3} />
          <circle cx="15" cy="18.2" r="1.5" fill="currentColor" fillOpacity={0.3} />
          <path d="M20.5 3.5v3M19 5h3" />
        </>
      );

    // 3. Cracked hexagonal shield holding bright 4-point star
    case 'solo_carry_limit':
      return (
        <>
          <path
            d="M12 2.8 19.5 6.6v6.2c0 4.2-3.1 7.1-7.5 8.5-4.4-1.4-7.5-4.3-7.5-8.5V6.6Z"
            fill="currentColor"
            fillOpacity={0.2}
          />
          <path d="M8 5.2 9.8 8.3 8.1 10.2" />
          <path
            d="m12 7.2 1.1 3.1 3.1 1.1-3.1 1.1L12 15.6l-1.1-3.1-3.1-1.1 3.1-1.1Z"
            fill="currentColor"
            fillOpacity={0.45}
          />
        </>
      );

    // 4. Shadowed jersey/badge with "7"
    case 'seventh_enemy':
      return (
        <>
          <path
            d="M5 4.5 9 3l3 2 3-2 4 1.5 2 3.5-2.5 1.8V19a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V9.8L3 8Z"
            fill="currentColor"
            fillOpacity={0.2}
          />
          <path d="M9.6 10h5.2l-3.4 7" />
        </>
      );

    // 5. Open donation box / jar pouring out floating soul orbs
    case 'soul_donor':
      return (
        <>
          <path d="M5.5 11h13v7a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 18Z" fill="currentColor" fillOpacity={0.2} />
          <path d="M4 11h16" />
          <path d="M8.5 15h7" />
          <circle cx="9" cy="6.2" r="1.5" fill="currentColor" fillOpacity={0.35} />
          <circle cx="14.5" cy="4.8" r="1.8" fill="currentColor" fillOpacity={0.35} />
          <path d="M12 11V7.6" />
        </>
      );

    // 6. Hard hat over crumbling tower silhouette
    case 'siege_foreman':
      return (
        <>
          <path d="M5 10.5a7 7 0 0 1 14 0Z" fill="currentColor" fillOpacity={0.25} />
          <path d="M10.5 3.8v4.2M13.5 3.8v4.2M3.5 10.5h17" />
          <path d="M7.5 20.5V14h3v2h3v-2h3v6.5" fill="currentColor" fillOpacity={0.18} />
          <path d="M5.5 20.5h13" />
        </>
      );

    // 7. Soul coin sack crowned with peace leaf
    case 'pacifist_tycoon':
      return (
        <>
          <path
            d="M8.5 9.5C5.5 11.4 4.5 15 5.8 18c1 2.2 3.2 2.8 6.2 2.8s5.2-.6 6.2-2.8c1.3-3 .3-6.6-2.7-8.5Z"
            fill="currentColor"
            fillOpacity={0.2}
          />
          <path d="M9.5 9.5 12 6.8l2.5 2.7" />
          <path d="M12 12.6v5.2M10.2 14.3h3.6M10.2 16.5h3.6" />
          <path d="M12 6.8c.2-2.5 2.1-3.8 4.4-3.7-.1 2.2-1.4 3.6-4.4 3.7Z" fill="currentColor" fillOpacity={0.35} />
        </>
      );

    // 8. Angled cracked cannon with muzzle burst
    case 'glass_cannon':
      return (
        <>
          <path
            d="M4.2 13.8 13.8 6.5l3.5 4.4-9.8 7.1a2.7 2.7 0 0 1-3.3-4.2Z"
            fill="currentColor"
            fillOpacity={0.2}
          />
          <path d="m9.2 10.1 1.4 1.8-.9 1.6" />
          <circle cx="6.2" cy="17.8" r="2.2" fill="currentColor" fillOpacity={0.25} />
          <path d="M18 4.5 20.5 3M19.8 7.8l2.2-.5M18.2 10.8l2.2 1.1" />
        </>
      );

    // 9. Fortress base engulfed in flames
    case 'house_on_fire':
      return (
        <>
          <path d="M4.5 20.5v-5h3v1.8h3v-1.8h3v1.8h3v-1.8h3v5Z" fill="currentColor" fillOpacity={0.22} />
          <path
            d="M12 14.5c3.5 0 5.5-2.1 5.5-5 0-2.5-1.7-4.5-2.8-5.5-.1 1.6-.9 2.4-1.8 2.6C12.7 4.6 11.4 3 9.7 2.5 9.9 5 7.4 6.6 6.8 9.2 6.3 12 8.2 14.5 12 14.5Z"
            fill="currentColor"
            fillOpacity={0.25}
          />
          <path d="M12 14.5c1.3 0 2.1-.9 2.1-2.1 0-1.1-.8-1.9-1.8-2.6-.7.8-1.8 1.5-1.8 2.7 0 1.2.6 2 1.5 2Z" />
        </>
      );

    // 10. Bandit mask + glowing soul orb with snatch lines
    case 'deny_thief':
      return (
        <>
          <path
            d="M2.8 13.8c2.2-2.6 5.2-3.4 9.2-3.4s7 .8 9.2 3.4l-1.7 3.7c-2.3.5-4.3.2-5.9-1.1L12 15.2l-1.6 1.2c-1.6 1.3-3.6 1.6-5.9 1.1Z"
            fill="currentColor"
            fillOpacity={0.25}
          />
          <circle cx="8.2" cy="14" r="1.2" fill="currentColor" fillOpacity={0.5} />
          <circle cx="15.8" cy="14" r="1.2" fill="currentColor" fillOpacity={0.5} />
          <circle cx="12" cy="5.5" r="2.6" fill="currentColor" fillOpacity={0.3} />
          <path d="M4.5 5.2h2.2M17.3 5.2h2.2" />
        </>
      );

    // 11. Hooded cowl framing watchful eye + puppet threads
    case 'shadow_mastermind':
      return (
        <>
          <path
            d="M12 3c4.6 0 8 4 8 9.2 0 3.6-1.9 6.6-4.4 8.2L12 18.2l-3.6 2.2C5.9 18.8 4 15.8 4 12.2 4 7 7.4 3 12 3Z"
            fill="currentColor"
            fillOpacity={0.2}
          />
          <path d="M7.5 11.8c1.3-1.8 2.9-2.5 4.5-2.5s3.2.7 4.5 2.5c-1.3 1.8-2.9 2.5-4.5 2.5s-3.2-.7-4.5-2.5Z" fill="currentColor" fillOpacity={0.25} />
          <circle cx="12" cy="11.8" r="1.2" fill="currentColor" />
          <path d="M8.5 18v3.2M15.5 18v3.2" />
        </>
      );

    // 12. Heavy battlement shield with vitality core
    case 'immortal_wall':
      return (
        <>
          <path
            d="M4.5 5.5h3v2.5h3V5.5h3v2.5h3V5.5h3v7.5c0 4.3-3.2 7.2-7.5 8.5C7.7 20.2 4.5 17.3 4.5 13Z"
            fill="currentColor"
            fillOpacity={0.22}
          />
          <path d="M12 10.6v5.2M9.4 13.2h5.2" />
        </>
      );

    // 13. Winged arcane Patron diamond crest
    case 'patron_guardian':
      return (
        <>
          <path d="M12 4.5 15.8 12 12 19.5 8.2 12Z" fill="currentColor" fillOpacity={0.3} />
          <path d="M8.5 10.5C5.8 9.8 4 8.2 2.8 6c0 3.7 1.7 6.3 5 7.5" fill="currentColor" fillOpacity={0.18} />
          <path d="M15.5 10.5c2.7-.7 4.5-2.3 5.7-4.5 0 3.7-1.7 6.3-5 7.5" fill="currentColor" fillOpacity={0.18} />
          <path d="M12 9.5v5" />
        </>
      );

    // 14. Crown over crossed swords
    case 'lane_tyrant':
      return (
        <>
          <path
            d="M5.5 10.5 4.2 4.8 8.7 7.8 12 3.8l3.3 4 4.5-3-1.3 5.7Z"
            fill="currentColor"
            fillOpacity={0.3}
          />
          <path d="m6 20 12-7.5M18 20 6 12.5" />
          <path d="M5 17.8l3.2 3.2M19 17.8l-3.2 3.2" />
        </>
      );

    // 15. Single diamond wrapped in twin laurel branches
    case 'one_trick':
      return (
        <>
          <path d="M12 5.2 16 12l-4 6.8L8 12Z" fill="currentColor" fillOpacity={0.3} />
          <path d="M7.5 19.5C4.2 17.6 3.1 13.5 4.5 9.2M5 13l-2-1M5.5 16.5l-2.3-.5" />
          <path d="M16.5 19.5c3.3-1.9 4.4-6 3-10.3M19 13l2-1M18.5 16.5l2.3-.5" />
        </>
      );

    // 16. 4-way arcane compass star / prism
    case 'flex_master':
      return (
        <>
          <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity={0.12} />
          <path
            d="m12 3.2 2.2 6.6L20.8 12l-6.6 2.2L12 20.8l-2.2-6.6L3.2 12l6.6-2.2Z"
            fill="currentColor"
            fillOpacity={0.3}
          />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" />
        </>
      );

    // 17. Notched VIP bus ticket with star punch
    case 'bus_regular':
      return (
        <>
          <path
            d="M3.2 8.2A1.8 1.8 0 0 1 5 6.4h14a1.8 1.8 0 0 1 1.8 1.8v2a1.8 1.8 0 1 0 0 3.6v2a1.8 1.8 0 0 1-1.8 1.8H5a1.8 1.8 0 0 1-1.8-1.8v-2a1.8 1.8 0 1 0 0-3.6Z"
            fill="currentColor"
            fillOpacity={0.2}
          />
          <path d="M9.5 6.4v11.2" strokeDasharray="2 2" />
          <path
            d="m15 9.4.8 1.6 1.8.3-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.3Z"
            fill="currentColor"
            fillOpacity={0.4}
          />
        </>
      );

    // 18. Notched ribbon medal with inner flame
    case 'hardship_veteran':
      return (
        <>
          <path d="M8.5 14.5 7 21.2l5-2.6 5 2.6-1.5-6.7" fill="currentColor" fillOpacity={0.22} />
          <circle cx="12" cy="9.6" r="6.1" fill="currentColor" fillOpacity={0.2} />
          <path
            d="M12 13.2c1.8 0 2.8-1.2 2.8-2.7 0-1.4-.9-2.5-1.6-3.2-.2.8-.6 1.2-1.1 1.4 0-1.1-.6-2-1.5-2.4.1 1.3-1.3 2.2-1.4 3.9-.1 1.8.9 3 2.8 3Z"
            fill="currentColor"
            fillOpacity={0.4}
          />
        </>
      );

    // 19. Pristine double-layered diamond buckler with glint
    case 'immortal_cautious':
      return (
        <>
          <path d="M12 2.6 20 12l-8 9.4L4 12Z" fill="currentColor" fillOpacity={0.18} />
          <path d="M12 6.4 16.5 12 12 17.6 7.5 12Z" fill="currentColor" fillOpacity={0.32} />
          <path d="M19.5 3.8v2.8M18.1 5.2h2.8" />
        </>
      );

    // 20. Crossed battle axes with lightning spark
    case 'brawl_maniac':
      return (
        <>
          <path d="m5 19.5 12-12M19 19.5 7 7.5" />
          <path d="M14.2 4.3c2.4-.2 4.3.7 5.5 2.9l-2.8 2.8c-.4-1.9-1.2-3.5-2.7-5.7Z" fill="currentColor" fillOpacity={0.3} />
          <path d="M9.8 4.3c-2.4-.2-4.3.7-5.5 2.9l2.8 2.8c.4-1.9 1.2-3.5 2.7-5.7Z" fill="currentColor" fillOpacity={0.3} />
          <path d="M12 15.2l-1.5 3h3l-1.5 3" />
        </>
      );

    // 21. Triple military chevron + star crest
    case 'career_veteran':
      return (
        <>
          <path d="m5 18 7-4 7 4" />
          <path d="m5 14 7-4 7 4" />
          <path d="m5 10 7-4 7 4" />
          <path d="m12 2.2.7 1.4 1.6.2-1.15 1.1.3 1.6L12 5.75l-1.45.75.3-1.6L9.7 3.8l1.6-.2Z" fill="currentColor" fillOpacity={0.45} />
        </>
      );

    // 22. Starred royal crest banner
    case 'hero_signature':
      return (
        <>
          <path
            d="M5.5 3.5h13v13.2L12 20.8l-6.5-4.1Z"
            fill="currentColor"
            fillOpacity={0.22}
          />
          <path
            d="m12 6.8 1.35 2.7 3 .45-2.15 2.1.5 3L12 13.6l-2.7 1.45.5-3-2.15-2.1 3-.45Z"
            fill="currentColor"
            fillOpacity={0.45}
          />
        </>
      );

    // 23. Cracked heart held together by a cross bandage strip
    case 'love_no_wins':
      return (
        <>
          <path
            d="M12 20.2S4 15.3 4 9.5A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8 3.1c0 5.8-8 10.7-8 10.7Z"
            fill="currentColor"
            fillOpacity={0.22}
          />
          <path d="m12 6.4-1.3 3.4 2 1.6-1.4 3.2" />
          <rect
            x="9"
            y="10.8"
            width="6"
            height="3"
            rx="1"
            transform="rotate(-28 12 12.3)"
            fill="currentColor"
            fillOpacity={0.4}
          />
        </>
      );

    // 24. Concealed dagger slicing lightning bolt
    case 'secret_weapon':
      return (
        <>
          <path
            d="M19.8 4.2 11 13l-2.6-2.6L15.4 3.4l4.4.8Z"
            fill="currentColor"
            fillOpacity={0.3}
          />
          <path d="M6.5 11.8 12.2 17.5M8.8 15.2l-3.8 3.8M3.8 20.2l1.8-1.8" />
          <path d="M17.5 12.5 15 16h3l-2.2 3.5" />
        </>
      );

    // 25. Crescent soul scythe over stacked coins
    case 'farm_demon':
      return (
        <>
          <path d="M6 20.5 16.5 4.2" />
          <path d="M16.5 4.2C10.8 4 6.5 6.8 5 11.2c3-1.6 6.4-1.8 9.8-.5" fill="currentColor" fillOpacity={0.25} />
          <ellipse cx="16.5" cy="18.8" rx="3.8" ry="1.6" fill="currentColor" fillOpacity={0.32} />
          <ellipse cx="16.5" cy="16" rx="3.8" ry="1.6" fill="currentColor" fillOpacity={0.22} />
        </>
      );

    // 26. Heavy ship anchor backed by shield rim
    case 'unsinkable':
      return (
        <>
          <circle cx="12" cy="5.8" r="2" fill="currentColor" fillOpacity={0.28} />
          <path d="M12 7.8v12.4M8.5 10.6h7" />
          <path d="M5.2 13.8a6.8 6.8 0 0 0 13.6 0" />
          <path d="m4.2 15.2 1-1.4 1.8.8M19.8 15.2l-1-1.4-1.8.8" />
        </>
      );

    // 27. Demolition sledgehammer striking tower
    case 'siege_specialist':
      return (
        <>
          <path d="M13 20.5v-8h5.5v8Z" fill="currentColor" fillOpacity={0.2} />
          <path d="M11.5 20.5h8.5M14.5 15.5h2.5" />
          <path d="m4.8 16.8 6.2-8.2" />
          <rect
            x="8"
            y="4"
            width="6.8"
            height="4"
            rx="1"
            transform="rotate(36 11.4 6)"
            fill="currentColor"
            fillOpacity={0.35}
          />
          <path d="M16.2 7.2l2.2-1.8M17.2 9.8l2.5-.2" />
        </>
      );

    // 28. ATM cabinet spurting bills and soul orbs
    case 'walking_atm':
      return (
        <>
          <rect x="4" y="3.5" width="16" height="17" rx="2" fill="currentColor" fillOpacity={0.18} />
          <rect x="7" y="6.5" width="10" height="4.2" rx="1" fill="currentColor" fillOpacity={0.28} />
          <path d="M7.5 13.5h9" />
          <path d="M9.5 13.5v4.5h5v-4.5" fill="currentColor" fillOpacity={0.35} />
          <path d="M12 14.5v2.5M10.5 16h3" />
          <circle cx="19.8" cy="4.2" r="1.3" fill="currentColor" fillOpacity={0.45} />
        </>
      );

    // 29. Tower silhouette with diagonal prohibition sign
    case 'building_allergy':
      return (
        <>
          <path d="M8.5 18.5v-8.5h7v8.5Z" fill="currentColor" fillOpacity={0.2} />
          <path d="M9.5 10V7.5h1.8V9h1.4V7.5h1.8V10" />
          <circle cx="12" cy="12" r="9" />
          <path d="m5.8 5.8 12.4 12.4" />
        </>
      );

    // 30. Farming hoe crossing a sprouted soul field row
    case 'solo_farming_sim':
      return (
        <>
          <path d="M3.5 19.5c2.2-1.2 4.3-1.2 6.5 0s4.3 1.2 6.5 0c1.4-.8 2.8-1 4-.5" />
          <path d="M12 16.5V10" />
          <path d="M12 12.5c-2.5-.2-4-1.8-4.2-3.8 2.2.1 3.8 1.5 4.2 3.8Z" fill="currentColor" fillOpacity={0.32} />
          <path d="M12 11c2.4-.2 3.8-1.7 4-3.7-2.2.1-3.6 1.4-4 3.7Z" fill="currentColor" fillOpacity={0.32} />
          <path d="m5 15.5 11.5-11.5" />
          <path d="M16.5 4h3.5l-1.5 3.5" fill="currentColor" fillOpacity={0.28} />
        </>
      );

    // 31. Erratic compass with spinning arrows pointing off-course
    case 'lost_wanderer':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity={0.16} />
          <path d="m12 6.5 2 5.2-2 1.8-2-1.8Z" fill="currentColor" fillOpacity={0.38} />
          <path d="m16.5 14.5-4.5-.8 1.2-2.6Z" fill="currentColor" fillOpacity={0.28} />
          <path d="M6.8 15.8c-.4-1-.4-2 .2-3" />
          <path d="M18.6 6.2c1.1 1.3 1.6 3 1.4 4.8" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" />
        </>
      );

    // 32. Respawn hourglass framing a tiny skull inside
    case 'grey_screen_regular':
      return (
        <>
          <path d="M6 3.5h12M6 20.5h12" />
          <path
            d="M7.5 3.5c0 4 2.2 6.5 4.5 8.5 2.3-2 4.5-4.5 4.5-8.5"
            fill="currentColor"
            fillOpacity={0.18}
          />
          <path
            d="M7.5 20.5c0-4 2.2-6.5 4.5-8.5 2.3 2 4.5 4.5 4.5 8.5"
            fill="currentColor"
            fillOpacity={0.22}
          />
          <circle cx="12" cy="6.8" r="1.8" fill="currentColor" fillOpacity={0.42} />
          <path d="M9.8 18.8c1.2-1 3.2-1 4.4 0" />
        </>
      );

    // 33. Warning triangle/badge bound with chain links and padlock
    case 'seal_recommended':
      return (
        <>
          <path d="M12 3.2 20.5 18.5H3.5Z" fill="currentColor" fillOpacity={0.2} />
          <path d="M4.5 10.5 19.5 14M19.5 10.5 4.5 14" strokeDasharray="2 1.5" />
          <rect x="9" y="12.2" width="6" height="4.8" rx="1" fill="currentColor" fillOpacity={0.4} />
          <path d="M10.2 12.2v-1.4a1.8 1.8 0 0 1 3.6 0v1.4" />
        </>
      );

    // 34. Ribbon-wrapped gift box with a cheeky skull tag
    case 'walking_bonus_stage':
      return (
        <>
          <rect x="4" y="9.5" width="16" height="10.5" rx="1.5" fill="currentColor" fillOpacity={0.2} />
          <rect x="3" y="6.8" width="18" height="3.2" rx="1" fill="currentColor" fillOpacity={0.28} />
          <path d="M12 6.8V20" />
          <path d="M12 6.8c-1.8-2.6-5-2.6-5-.5 0 1.4 2.2 1.4 5 .5Z" fill="currentColor" fillOpacity={0.35} />
          <path d="M12 6.8c1.8-2.6 5-2.6 5-.5 0 1.4-2.2 1.4-5 .5Z" fill="currentColor" fillOpacity={0.35} />
          <circle cx="15.8" cy="14.8" r="2" fill="currentColor" fillOpacity={0.38} />
        </>
      );

    // 35. Bullseye target rings pierced by an incoming arrow
    case 'skill_practice_dummy':
      return (
        <>
          <circle cx="11" cy="13" r="7.5" fill="currentColor" fillOpacity={0.14} />
          <circle cx="11" cy="13" r="4.5" fill="currentColor" fillOpacity={0.22} />
          <circle cx="11" cy="13" r="1.6" fill="currentColor" fillOpacity={0.5} />
          <path d="m11 13 8.5-8.5" />
          <path d="M16.5 4.5h3v3" />
          <path d="m11 13 .5-2.5 2 2Z" fill="currentColor" />
        </>
      );

    // 36. Upside-down empty wallet with air puffs
    case 'window_shopper':
      return (
        <>
          <path
            d="M4.5 5.5h15a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2Z"
            fill="currentColor"
            fillOpacity={0.2}
          />
          <path d="M2.5 10.5h19" />
          <path d="M8.5 15v2.2M12 15v3.2M15.5 15v2.2" />
          <circle cx="9.2" cy="19.5" r="0.9" fill="currentColor" />
          <circle cx="14.8" cy="19.2" r="0.9" fill="currentColor" />
        </>
      );

    // 37. Twin binoculars lenses with scenic glint
    case 'tourist':
      return (
        <>
          <circle cx="7.2" cy="15.2" r="3.8" fill="currentColor" fillOpacity={0.24} />
          <circle cx="16.8" cy="15.2" r="3.8" fill="currentColor" fillOpacity={0.24} />
          <path d="M5.2 12 7.2 6h3v5.5M18.8 12 16.8 6h-3v5.5" />
          <path d="M10.2 10.2h3.6M10.2 14h3.6" />
          <path d="m12 2.2.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5Z" fill="currentColor" fillOpacity={0.45} />
        </>
      );

    // 38. Dynamite bundle with lit fuse blasting next to crumbling tower
    case 'kamikaze_demolition':
      return (
        <>
          <rect x="4" y="10.5" width="4" height="9.5" rx="1" fill="currentColor" fillOpacity={0.28} />
          <rect x="8" y="10.5" width="4" height="9.5" rx="1" fill="currentColor" fillOpacity={0.2} />
          <path d="M3.5 13.5h9M3.5 17h9" />
          <path d="M8 10.5c0-2.8 1.8-4.5 4.2-4.8" />
          <path
            d="m14.8 3.2.7 1.6 1.7.4-1.3 1.2.3 1.7-1.4-.9-1.4.9.3-1.7-1.3-1.2 1.7-.4Z"
            fill="currentColor"
            fillOpacity={0.45}
          />
          <path d="M15 20v-7.5l2.5 1.5L20 12.5V20Z" fill="currentColor" fillOpacity={0.2} />
          <path d="M13.5 20h7.5" />
        </>
      );

    // 39. Opposing twin reversal arrows encircling a chaotic star
    case 'reverse_karma':
      return (
        <>
          <path d="M4.5 9.5a8 8 0 0 1 13.6-2.5" />
          <path d="M15.2 7h3.3V3.7" />
          <path d="M19.5 14.5a8 8 0 0 1-13.6 2.5" />
          <path d="M8.8 17H5.5v3.3" />
          <path
            d="m12 8.2 1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1Z"
            fill="currentColor"
            fillOpacity={0.38}
          />
        </>
      );

    // 40. Four-leaf lucky clover with sparkling question glint
    case 'cursed_lucky_charm':
      return (
        <>
          <circle cx="9.2" cy="8.8" r="3" fill="currentColor" fillOpacity={0.24} />
          <circle cx="14.8" cy="8.8" r="3" fill="currentColor" fillOpacity={0.24} />
          <circle cx="9.2" cy="14.2" r="3" fill="currentColor" fillOpacity={0.24} />
          <circle cx="14.8" cy="14.2" r="3" fill="currentColor" fillOpacity={0.24} />
          <path d="M12 14.2c0 3-.8 4.8-2.8 6.2" />
          <circle cx="12" cy="11.5" r="1.2" fill="currentColor" />
          <path d="M19.5 3.2v2.6M18.2 4.5h2.6" />
        </>
      );

    // 41. Crowned star crest wrapped in ghostly curse wisps
    case 'cursed_ace':
      return (
        <>
          <path
            d="m12 5.2 1.6 3.2 3.5.5-2.55 2.5.6 3.5L12 13.25 8.85 14.9l.6-3.5L6.9 8.9l3.5-.5Z"
            fill="currentColor"
            fillOpacity={0.35}
          />
          <path d="M4.2 14.5c0 4 3.4 6.3 7.8 6.3s7.8-2.3 7.8-6.3" />
          <path d="M3.5 9.5c.4-2.5 2-4.6 4.2-5.7M20.5 9.5c-.4-2.5-2-4.6-4.2-5.7" />
          <path d="m7.5 18.2 1.5-1.4 1.5 1.4 1.5-1.4 1.5 1.4 1.5-1.4 1.5 1.4" />
        </>
      );

    // 42. Playmaker tactical hub: connected teammate nodes radiating from central star
    case 'game_maker':
      return (
        <>
          <circle cx="12" cy="12" r="8.2" strokeDasharray="3 2" />
          <path d="M12 6.8v10.4M6.8 12h10.4" opacity={0.45} />
          <circle cx="12" cy="5.2" r="1.5" fill="currentColor" fillOpacity={0.35} />
          <circle cx="18.8" cy="12" r="1.5" fill="currentColor" fillOpacity={0.35} />
          <circle cx="12" cy="18.8" r="1.5" fill="currentColor" fillOpacity={0.35} />
          <circle cx="5.2" cy="12" r="1.5" fill="currentColor" fillOpacity={0.35} />
          <path
            d="m12 8.4 1.05 2.55 2.55 1.05-2.55 1.05L12 15.6l-1.05-2.55L8.4 12l2.55-1.05Z"
            fill="currentColor"
            fillOpacity={0.45}
          />
        </>
      );
  }
}
