import { ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n';
import { ITEM_SLOT_COUNT, LONG_MATCH_MINUTES, type ItemSwap } from '../utils/itemSwap';
import { ItemAvatar } from './ItemAvatar';

/** One item to give up for a better counter, shown while every item slot is full. */
function SwapSuggestion({ swap }: { swap: ItemSwap }) {
  const { tx } = useI18n();
  return (
    <div className="px-1.5 py-1.5 bg-dl-amber/10 border-b border-dl-border">
      <p className="text-[10.5px] font-semibold text-dl-amberLight leading-tight mb-1">
        {tx('枠が満杯：入れ替え候補', 'Slots full: possible swap')}
      </p>
      <div className="flex items-center gap-1.5">
        <ItemAvatar {...swap.out} sizeClass="w-7 h-7" />
        <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
        <ItemAvatar {...swap.in} sizeClass="w-8 h-8" />
        <div className="flex-1 min-w-0 leading-tight">
          <p className="text-[10.5px] text-slate-300 break-words">
            {tx(`${swap.out.name} から`, `From ${swap.out.name}`)}
          </p>
          <p className="text-[12px] font-bold break-words">{swap.in.name}</p>
          <p className="flex items-center justify-between gap-1 text-[10.5px]">
            <span className="text-slate-300 truncate">{swap.in.purposeLabel}</span>
            <span className="font-mono tabular-nums text-dl-amberLight shrink-0">
              {swap.in.cost.toLocaleString()}
            </span>
          </p>
        </div>
      </div>
      <p className="mt-1 text-[10px] text-slate-400 leading-snug">
        {swap.isUpgrade
          ? tx('強化なので、売らずに同じ枠で買えます。', 'An upgrade: nothing to sell, same slot.')
          : tx(
              `長い試合（${LONG_MATCH_MINUTES}分〜）では${swap.leaveRate}%の人が売却か強化`,
              `In ${LONG_MATCH_MINUTES}+ min games, ${swap.leaveRate}% sold or upgraded it.`
            )}
      </p>
    </div>
  );
}

/** The swap, or why there is none, while every item slot is full. */
export function SwapStatus({
  swap,
  fullSlotsRead,
  slotCount = ITEM_SLOT_COUNT,
}: {
  swap?: ItemSwap | null;
  fullSlotsRead?: number | null;
  slotCount?: number;
}) {
  const { tx } = useI18n();
  if (swap) return <SwapSuggestion swap={swap} />;
  if (fullSlotsRead === null || fullSlotsRead === undefined) return null;
  return (
    <p className="px-2 py-1 text-[10.5px] text-slate-300 leading-snug border-b border-dl-border">
      {fullSlotsRead === slotCount
        ? tx('枠が満杯：替えなくてOK', 'Slots full: nothing worth swapping')
        : tx(
            `枠を読み取り中（${fullSlotsRead}/${slotCount}）`,
            `Reading your slots (${fullSlotsRead}/${slotCount})`
          )}
    </p>
  );
}

/** Says which enemies on a kill streak moved their counters up. */
export function StreakLine({ names }: { names: readonly string[] }) {
  const { tx } = useI18n();
  if (names.length === 0) return null;
  return (
    <p className="px-2 py-1 text-[10.5px] text-emerald-200 bg-emerald-500/10 leading-snug border-b border-dl-border">
      {tx(`連続キル中：${names.join('・')}を優先`, `On a streak: ${names.join(', ')} first`)}
    </p>
  );
}
