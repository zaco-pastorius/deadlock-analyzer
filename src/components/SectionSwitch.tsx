import type { LucideIcon } from 'lucide-react';

export interface SwitchSection<K extends string = string> {
  key: K;
  Icon: LucideIcon;
  label: string;
  /** Short status under the label */
  note?: string;
  noteClass?: string;
}

const COLUMNS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

interface Props<K extends string> {
  /** Prefix of the button ids: `tab-play` gives `tab-play-damage` */
  idPrefix: string;
  ariaLabel: string;
  sections: SwitchSection<K>[];
  current: K;
  onChange: (key: K) => void;
  /** Two rows of two on phones, for four labels too long for one row */
  twoRowsOnPhone?: boolean;
}

/** The large buttons at the top of a diagnosis tab. They show one section at a time, so the tab stays short. */
export function SectionSwitch<K extends string>({ idPrefix, ariaLabel, sections, current, onChange, twoRowsOnPhone = false }: Props<K>) {
  if (sections.length < 2) return null;
  return (
    <div
      id={`${idPrefix}-switch`}
      role="tablist"
      aria-label={ariaLabel}
      className={`grid gap-1.5 ${
        twoRowsOnPhone && sections.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : COLUMNS[sections.length] ?? 'grid-cols-3'
      }`}
    >
      {sections.map(({ key, Icon, label, note, noteClass }) => {
        const isActive = key === current;
        return (
          <button
            key={key}
            id={`${idPrefix}-${key}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(key)}
            className={`min-w-0 rounded-lg border px-1 py-2.5 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-1 sm:gap-x-2 text-[12px] sm:text-[13px] font-bold whitespace-nowrap transition cursor-pointer ${
              isActive
                ? 'bg-dl-spirit border-dl-spirit text-black'
                : 'bg-dl-card border-dl-border text-slate-200 hover:text-white hover:border-dl-spirit/60'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
            {note && <span className={`text-[11px] sm:basis-full ${isActive ? 'text-black/80' : noteClass ?? 'text-slate-400'}`}>{note}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The chosen section, or the first one when the choice does not exist for this match. */
export function pickSection<K extends string>(sections: { key: K }[], wanted: string | null): K {
  return (sections.find((s) => s.key === wanted) ?? sections[0]).key;
}
