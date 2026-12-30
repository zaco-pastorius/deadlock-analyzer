import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../i18n';
import {
  COUNTER_WINDOW_WIDTH,
  DEFAULT_OVERLAY_STATE,
  DESKTOP_COUNTER_POSITION_KEY,
  DESKTOP_OVERLAY_OPACITY_KEY,
  getOverlayState,
  isTauriDesktop,
  listenOverlayStateChanged,
  keepWindowPosition,
  setCounterVisible,
  setCounterWindowHeight,
  setOverlayVisible,
  type OverlayState,
} from '../utils/desktopBridge';
import {
  COUNTER_MINI_KEY,
  nextMiniStage,
  parseMiniPayload,
  useCounterMiniStage,
  usePurchasedItems,
  useSharedValue,
} from '../utils/overlayMini';
import { HoverTip } from './HoverTip';
import { ItemAvatar } from './ItemAvatar';
import { StreakLine, SwapStatus } from './SwapSuggestion';

/** Space around the card so its rounded corners are not cut off by the window edge. */
const WINDOW_PADDING = 2;

/**
 * The small always-on window of the desktop overlay: the next few counter items and nothing else.
 * The overlay panel works out the list; this window shows it and records what was bought.
 */
export default function CounterMiniApp() {
  const { tx } = useI18n();
  const isDesktop = isTauriDesktop();
  const [overlayState, setOverlayState] = useState<OverlayState>(DEFAULT_OVERLAY_STATE);
  const [payloadJson] = useSharedValue(COUNTER_MINI_KEY);
  const payload = useMemo(() => parseMiniPayload(payloadJson), [payloadJson]);
  const [opacityRaw] = useSharedValue(DESKTOP_OVERLAY_OPACITY_KEY);
  const [miniStage, setMiniStage] = useCounterMiniStage();
  const { togglePurchased } = usePurchasedItems();
  const cardRef = useRef<HTMLDivElement>(null);
  const lastHeightRef = useRef(0);

  const savedOpacity = Number(opacityRaw);
  const opacity = savedOpacity >= 0.4 && savedOpacity <= 1 ? savedOpacity : 0.94;

  useEffect(() => {
    if (!isDesktop) return;
    let disposed = false;
    const unlisteners: (() => void)[] = [];
    const keep = (fn: () => void) => {
      if (disposed) fn();
      else unlisteners.push(fn);
    };
    void getOverlayState().then((state) => {
      if (!disposed) setOverlayState(state);
    });
    void listenOverlayStateChanged(setOverlayState).then(keep);
    const stopKeepingPosition = keepWindowPosition(DESKTOP_COUNTER_POSITION_KEY);
    return () => {
      disposed = true;
      stopKeepingPosition();
      unlisteners.forEach((fn) => fn());
    };
  }, [isDesktop]);

  // The window is exactly as tall as its content, so it never covers more of the game than needed
  useLayoutEffect(() => {
    const height = (cardRef.current?.offsetHeight ?? 0) + WINDOW_PADDING * 2;
    if (height === lastHeightRef.current) return;
    lastHeightRef.current = height;
    void setCounterWindowHeight(height);
  });

  const handleTogglePanel = useCallback(() => {
    void setOverlayVisible(!overlayState.visible);
  }, [overlayState.visible]);

  const stageLabel = {
    early: tx('序盤', 'Early'),
    mid: tx('中盤', 'Mid'),
    late: tx('終盤', 'Late'),
  }[payload?.stage ?? 'early'];
  const hasNothingToSwap = !!payload?.fullSlotsRead && payload.fullSlotsRead === payload.slotCount && !payload.swap;
  const title = payload?.focusNames.length
    ? tx(`対 ${payload.focusNames.join('・')}`, `vs ${payload.focusNames.join(', ')}`)
    : tx('次に買う', 'Buy next');

  return (
    <div style={{ padding: WINDOW_PADDING, width: COUNTER_WINDOW_WIDTH }} className="select-none">
      <div
        ref={cardRef}
        style={{ opacity }}
        className={`rounded-lg border bg-dl-bg/90 text-slate-100 overflow-hidden ${
          overlayState.clickThrough ? 'border-dl-spirit/65' : 'border-dl-border'
        }`}
      >
        <header
          data-tauri-drag-region
          className="flex items-center gap-1 pl-2 pr-1 h-6 bg-dl-panel border-b border-dl-border cursor-move"
        >
          <span
            data-tauri-drag-region
            className={`text-[11px] font-bold truncate flex-1 min-w-0 ${
              payload?.readNote ? 'text-dl-vitality' : ''
            }`}
          >
            {payload?.readNote ? `✓ ${payload.readNote}` : title}
          </span>
          <button
            type="button"
            onClick={() => setMiniStage(nextMiniStage(miniStage))}
            data-tip={tx(
              '押すと 自動 → 序盤 → 中盤 → 終盤 に切り替え（3分たつと自動に戻ります）',
              'Click for Auto, Early, Mid, Late (goes back to Auto after 3 minutes)'
            )}
            className="px-1.5 rounded border border-dl-border bg-dl-card text-[10px] font-semibold text-dl-amberLight hover:border-dl-amber/60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {miniStage === 'auto' ? tx(`自動・${stageLabel}`, `Auto·${stageLabel}`) : tx(`手動・${stageLabel}`, `Set·${stageLabel}`)}
          </button>
          <button
            type="button"
            onClick={handleTogglePanel}
            data-tip={tx('構成・相性・設定をひらく / しまう', 'Open / close lineup, matchups and settings')}
            aria-pressed={overlayState.visible}
            className={`px-1.5 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              overlayState.visible
                ? 'border-dl-border bg-dl-card text-slate-300 hover:text-white'
                : 'border-dl-amber bg-dl-amber text-black hover:bg-dl-amberLight'
            }`}
          >
            {overlayState.visible ? tx('閉じる', 'Less') : tx('詳細', 'More')}
          </button>
          <button
            type="button"
            onClick={() => void setCounterVisible(false)}
            data-tip={tx('隠す', 'Hide')}
            aria-label={tx('隠す', 'Hide')}
            className="p-0.5 rounded text-slate-400 hover:text-white hover:bg-dl-card shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </header>

        {payload?.notice && (
          <button
            type="button"
            onClick={() => void setOverlayVisible(true)}
            data-tip={payload.notice}
            className="block w-full px-2 py-0.5 text-left text-[10px] text-dl-amberLight bg-dl-amber/10 truncate cursor-pointer"
          >
            {payload.notice}
          </button>
        )}

        <StreakLine names={payload?.streakNames ?? []} />
        <SwapStatus
          swap={payload?.swap}
          fullSlotsRead={payload?.fullSlotsRead}
          slotCount={payload?.slotCount}
        />

        {!payload?.hasEnemies ? (
          <p className="px-2 py-2 text-[11px] text-slate-300 leading-snug">
            {tx(
              '試合が始まると、敵に合わせたおすすめが出ます。',
              'Counter items appear here once a match starts.'
            )}
          </p>
        ) : hasNothingToSwap ? null : payload.items.length === 0 ? (
          <p className="px-2 py-2 text-[11px] text-slate-300 leading-snug">
            {tx('おすすめは全部購入済みです。', 'You own every suggested item.')}
          </p>
        ) : (
          <ul>
            {payload.items.map((item) => (
              <li key={item.enName}>
                <button
                  type="button"
                  onClick={() => togglePurchased(item.enName)}
                  title={tx('買ったら押すと消えます', 'Click once bought to hide it')}
                  className="w-full flex items-center gap-2 px-1.5 py-1 text-left hover:bg-dl-card cursor-pointer"
                >
                  <ItemAvatar {...item} sizeClass="w-8 h-8" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12px] font-bold leading-tight truncate">
                      {item.name}
                    </span>
                    <span className="flex items-center justify-between gap-1 text-[10.5px] leading-tight">
                      <span className="text-slate-300 truncate">{item.purposeLabel}</span>
                      <span className="font-mono tabular-nums text-dl-amberLight shrink-0">
                        {item.cost.toLocaleString()}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {payload && payload.purchased.length > 0 && (
          <div className="flex items-start gap-1 px-1.5 py-1 border-t border-dl-border">
            <span className="text-[10px] leading-5 text-slate-400 whitespace-nowrap shrink-0">
              {tx('購入済み', 'Bought')}
            </span>
            <div className="flex flex-wrap gap-1">
              {payload.purchased.map((item) => (
                <button
                  key={item.enName}
                  type="button"
                  onClick={() => togglePurchased(item.enName)}
                  data-tip={tx(`${item.name} を戻す`, `Put ${item.name} back`)}
                  aria-label={tx(`${item.name} を戻す`, `Put ${item.name} back`)}
                  className="rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <ItemAvatar {...item} sizeClass="w-5 h-5" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <HoverTip key={String(overlayState.counterVisible)} />
    </div>
  );
}
