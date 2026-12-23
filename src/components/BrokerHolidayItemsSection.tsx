import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Gift,
  HelpCircle,
  Search,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  BROKER_HOLIDAY_ITEMS,
  BROKER_TIER_UNLOCK_MIN,
  getBrokerImageUrl,
  type BrokerHolidayItem,
  type BrokerSlotType,
  type BrokerTier,
} from '../data/brokerHolidayItems';
import { useI18n } from '../i18n';

type TierFilter = 'ALL' | BrokerTier;
type SlotFilter = 'ALL' | BrokerSlotType;
type ModeFilter = 'ALL' | 'active' | 'passive' | 'brawl_ok' | 'one_per_team';

function getSlotMeta(slot: BrokerSlotType) {
  switch (slot) {
    case 'weapon':
      return {
        labelEn: 'Weapon',
        labelJa: '武器',
        badge: 'bg-dl-weapon/15 text-dl-weapon border-dl-weapon/45',
        borderAccent: 'border-l-dl-weapon',
      };
    case 'vitality':
      return {
        labelEn: 'Vitality',
        labelJa: 'バイタリティ',
        badge: 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/45',
        borderAccent: 'border-l-dl-vitality',
      };
    case 'spirit':
      return {
        labelEn: 'Spirit',
        labelJa: 'スピリット',
        badge: 'bg-dl-spirit/15 text-dl-spirit border-dl-spirit/45',
        borderAccent: 'border-l-dl-spirit',
      };
  }
}

const BrokerIcon: React.FC<{ item: BrokerHolidayItem; size?: 'md' | 'lg' }> = ({
  item,
  size = 'md',
}) => {
  const [failed, setFailed] = useState(false);
  const dim = size === 'lg' ? 'w-14 h-14' : 'w-11 h-11';
  if (failed) {
    return (
      <div
        className={`${dim} rounded-lg bg-gradient-to-br from-emerald-500/20 to-rose-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0`}
      >
        <Gift className={size === 'lg' ? 'w-6 h-6 text-rose-300' : 'w-5 h-5 text-rose-300'} />
      </div>
    );
  }
  return (
    <img
      src={getBrokerImageUrl(item)}
      alt={item.enName}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${dim} rounded-lg object-cover border border-emerald-400/35 bg-dl-panel shrink-0`}
    />
  );
};

export const BrokerHolidayItemsSection: React.FC = () => {
  const { isEn, tx } = useI18n();
  const [tierFilter, setTierFilter] = useState<TierFilter>('ALL');
  const [slotFilter, setSlotFilter] = useState<SlotFilter>('ALL');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [faqOpen, setFaqOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<BrokerHolidayItem | null>(null);

  useEffect(() => {
    if (!selectedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem]);

  const counts = useMemo(() => {
    const byTier: Record<BrokerTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    const bySlot: Record<BrokerSlotType, number> = { weapon: 0, vitality: 0, spirit: 0 };
    let active = 0;
    let passive = 0;
    let brawlOk = 0;
    let onePerTeam = 0;
    for (const it of BROKER_HOLIDAY_ITEMS) {
      byTier[it.tier] += 1;
      bySlot[it.slot] += 1;
      if (it.isActive) active += 1;
      else passive += 1;
      if (!it.unavailableInBrawl) brawlOk += 1;
      if (it.onePerTeam) onePerTeam += 1;
    }
    return { byTier, bySlot, active, passive, brawlOk, onePerTeam };
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BROKER_HOLIDAY_ITEMS.filter((it) => {
      if (tierFilter !== 'ALL' && it.tier !== tierFilter) return false;
      if (slotFilter !== 'ALL' && it.slot !== slotFilter) return false;
      if (modeFilter === 'active' && !it.isActive) return false;
      if (modeFilter === 'passive' && it.isActive) return false;
      if (modeFilter === 'brawl_ok' && it.unavailableInBrawl) return false;
      if (modeFilter === 'one_per_team' && !it.onePerTeam) return false;
      if (q) {
        const hay = [
          it.jaName,
          it.enName,
          it.jaSummary,
          it.enSummary,
          it.statsJa,
          it.statsEn,
          it.catchJa || '',
          it.catchEn || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tierFilter, slotFilter, modeFilter, searchQuery]);

  const groupedByTier = useMemo(() => {
    const tiers: BrokerTier[] = [1, 2, 3, 4];
    return tiers
      .map((tier) => ({
        tier,
        unlockMin: BROKER_TIER_UNLOCK_MIN[tier],
        items: filteredItems.filter((it) => it.tier === tier),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredItems]);

  const faqs = isEn
    ? [
        {
          q: 'Why is the shop locking me into a single Tier 3 item?',
          a: 'An opponent on the trailing team chose you as their Secret Santa. Buy that Tier 3 item to unlock the shop — your opponent gets it free in their Broker slot, and you receive a random Tier 3 item.',
        },
        {
          q: 'Why are three quarters of my minimap flashing red?',
          a: 'An enemy cast Ghost of Christmas Yet To Come on you. Move into the unmarked safe quarter before the 120-second timer hits zero or you die instantly. Red zones also block healing and lower Bullet Resist.',
        },
        {
          q: 'Why did my active item turn into a present?',
          a: 'White Elephant stole your most expensive non-holiday active item. It returns after 35 seconds or sooner if the thief dies. In the meantime, you can activate the gift for a small Spirit Power boost.',
        },
        {
          q: 'How long does Letter to Santa take to arrive?',
          a: 'Delivery takes 6 full minutes from the moment you place your order — not necessarily from 28:00. Choosing it earlier leaves more time to actually fight with your Legendary.',
        },
      ]
    : [
        {
          q: 'ショップで特定のT3アイテムしか買えなくなりました',
          a: '不利チーム側の敵に「シークレットサンタ」の対象（ソウル1位）に指名されています。そのT3アイテムを購入するとロック解除され、敵にはその装備が無料で渡り、自分はランダムなT3アイテムを獲得します。',
        },
        {
          q: 'ミニマップの3/4が赤く点滅しているのは何？',
          a: '「未来のクリスマスの亡霊」の対象にされています。赤エリア内は回復不可＆銃弾耐性低下となり、120秒の判定時に赤エリア内にいると即死します。安全地帯の1/4区画へ退避してください。',
        },
        {
          q: 'アクティブ装備が勝手にプレゼントに変わりました',
          a: '「ホワイトエレファント」で最も高価なアクティブ装備（ホリデー品以外）を盗まれています。35秒経過するか窃盗した敵が倒されると戻ってきます。一時プレゼントは発動で少しスピリットが上がります。',
        },
        {
          q: '「サンタへの手紙」はいつ届きますか？',
          a: '取得時刻（28:00）ではなく、実際に投函（アイテム選択）してから6分後に届きます。終盤戦に間に合うよう早めに決断しましょう。',
        },
      ];

  const renderCard = (item: BrokerHolidayItem) => {
    const slotMeta = getSlotMeta(item.slot);
    const primaryName = isEn ? item.enName : item.jaName;
    const secondaryName = isEn ? null : item.enName;
    const summary = isEn ? item.enSummary : item.jaSummary;
    const stats = isEn ? item.statsEn : item.statsJa;
    const catchText = isEn ? item.catchEn : item.catchJa;

    return (
      <article
        key={item.id}
        id={`broker-item-${item.id}`}
        onClick={() => setSelectedItem(item)}
        className={`min-w-0 bg-dl-card/90 hover:bg-dl-card border border-dl-border hover:border-emerald-400/55 border-l-4 ${slotMeta.borderAccent} rounded-xl p-3.5 sm:p-4 space-y-2.5 transition cursor-pointer flex flex-col justify-between`}
      >
        <div className="space-y-2.5">
          <div className="flex items-start gap-3 min-w-0">
            <BrokerIcon item={item} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <h4 className="text-sm font-bold text-white leading-snug">{primaryName}</h4>
                {secondaryName && (
                  <span className="text-[10.5px] font-mono text-slate-400">({secondaryName})</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px] font-mono">
                <span className={`px-1.5 py-0.5 rounded border font-semibold ${slotMeta.badge}`}>
                  {isEn ? slotMeta.labelEn : slotMeta.labelJa} · T{item.tier} ({BROKER_TIER_UNLOCK_MIN[item.tier]})
                </span>
                <span className="px-1.5 py-0.5 rounded border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 font-semibold">
                  {tx('0ソウル', '0 Souls')}
                </span>
                {item.isActive ? (
                  <span className="px-1.5 py-0.5 rounded border border-dl-amber/45 bg-dl-amber/15 text-dl-amber font-semibold inline-flex items-center gap-0.5">
                    <Zap className="w-2.5 h-2.5" />
                    {tx('アクティブ', 'Active')}
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded border border-dl-border bg-dl-panel text-slate-400">
                    {tx('パッシブ', 'Passive')}
                  </span>
                )}
                {item.onePerTeam && (
                  <span className="px-1.5 py-0.5 rounded border border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-300 font-semibold inline-flex items-center gap-0.5">
                    <Users className="w-2.5 h-2.5" />
                    {tx('1人限定', '1/Team')}
                  </span>
                )}
                {item.unavailableInBrawl && (
                  <span className="px-1.5 py-0.5 rounded border border-slate-500/60 bg-slate-700/50 text-slate-300">
                    {tx('Brawl対象外', 'No Brawl')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-200 leading-relaxed">{summary}</p>
        </div>

        <div className="space-y-2 pt-1">
          <div className="rounded-lg bg-dl-panel/90 border border-dl-border/75 px-2.5 py-1.5 text-[11px] font-mono text-dl-amberLight leading-snug">
            {stats}
          </div>
          {catchText && (
            <div className="rounded-lg bg-rose-500/10 border border-rose-400/30 px-2.5 py-1.5 text-[11px] text-rose-200 leading-snug flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
              <span>{catchText}</span>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div id="broker-holiday-section" className="space-y-5">
      {/* Event Hero Banner */}
      <div className="rounded-xl border border-emerald-400/35 bg-gradient-to-br from-emerald-500/12 via-dl-panel to-rose-500/10 p-4 sm:p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Gift className="w-4 h-4 text-rose-300 shrink-0" />
              <h3 className="text-base sm:text-lg font-bold text-white">
                {tx(
                  'ホリデー・ブローカー限定アイテム図鑑（全67種）',
                  'Holiday Broker Items Guide (All 67 Items)'
                )}
              </h3>
              <span className="px-2 py-0.5 rounded-full border border-emerald-400/45 bg-emerald-500/20 text-emerald-200 text-[10px] font-bold">
                {tx('期間限定 · Dec 2026', 'Limited Event · Dec 2026')}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {tx(
                '2026年ホリデーアプデ「The Broker Arrives」で登場する全67種の無料ギフトを日英完全対応で掲載。通常・ランク戦では7分ごとに3択から1つ取得でき、専用4枠に格納されます（イベント期間中はアクティブ枠も+1）。',
                'Complete bilingual guide to all 67 free Holiday Broker items from the December 2026 update. In Standard and Ranked, draft 1 of 3 gifts every 7 minutes into 4 dedicated Broker slots (plus +1 temporary active item slot).'
              )}
            </p>
          </div>
        </div>

        {/* Schedule Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
          {([1, 2, 3, 4] as BrokerTier[]).map((tier) => (
            <button
              key={`sched-t${tier}`}
              type="button"
              onClick={() => setTierFilter((prev) => (prev === tier ? 'ALL' : tier))}
              className={`rounded-lg border px-2.5 py-2 text-left transition cursor-pointer ${
                tierFilter === tier
                  ? 'border-emerald-400 bg-emerald-500/20 text-white'
                  : 'border-dl-border/80 bg-dl-card/80 text-slate-200 hover:border-emerald-400/45'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-emerald-300 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {BROKER_TIER_UNLOCK_MIN[tier]}
                </span>
                <span className="text-slate-400">{tx(`${counts.byTier[tier]}種`, `${counts.byTier[tier]}`)}</span>
              </div>
              <div className="text-[10.5px] font-sans text-slate-300 mt-0.5">
                {tx(`Tier ${tier} 解放`, `Tier ${tier} Pool`)}
              </div>
            </button>
          ))}
        </div>

        {/* Rule Tags */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
          <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-emerald-300 font-semibold">
            {tx('全品 0ソウル', 'All 0 Souls')}
          </span>
          <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-slate-200">
            {tx('専用4枠（通常12枠とは別）', '4 Dedicated Slots')}
          </span>
          <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-dl-amberLight">
            {tx('期間限定でアクティブ枠+1', '+1 Temp Active Slot')}
          </span>
          <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-slate-300">
            {tx('Street Brawl対象外: 11種', '11 Excluded in Brawl')}
          </span>
        </div>
      </div>

      {/* Collapsible Mechanics FAQ */}
      <div className="rounded-xl border border-dl-border bg-dl-card/70 overflow-hidden">
        <button
          id="broker-faq-toggle"
          type="button"
          aria-expanded={faqOpen}
          onClick={() => setFaqOpen((prev) => !prev)}
          className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-dl-card transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-xs font-bold text-white">
            <HelpCircle className="w-4 h-4 text-dl-amber shrink-0" />
            {tx(
              'よく聞かれるギミックQ&A（ショップロック・赤点滅マップ等）',
              'Quick Mechanics FAQ (Shop Lock, Red Minimap Zones, etc.)'
            )}
          </span>
          {faqOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>
        {faqOpen && (
          <div className="px-4 pb-4 pt-2 border-t border-dl-border/70 grid grid-cols-1 md:grid-cols-2 gap-3">
            {faqs.map((faq, idx) => (
              <div
                key={`bfaq-${idx}`}
                className="rounded-lg bg-dl-panel/90 border border-dl-border/70 p-3 space-y-1"
              >
                <div className="text-xs font-bold text-dl-amberLight">Q. {faq.q}</div>
                <p className="text-[11.5px] text-slate-300 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filters & Search */}
      <div className="rounded-xl border border-dl-border bg-dl-card/60 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="broker-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tx(
                'アイテム名・効果・注意点で検索（例：サンタ / 凍結 / 反射 / Secret Santa）',
                'Search name, effect, or catch (e.g. Secret Santa, freeze, parry)...'
              )}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-dl-panel border border-dl-border text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>
          <span className="text-[11px] font-mono text-slate-400 shrink-0">
            {tx(
              `${filteredItems.length}件表示（全${BROKER_HOLIDAY_ITEMS.length}種）`,
              `Showing ${filteredItems.length} of ${BROKER_HOLIDAY_ITEMS.length}`
            )}
          </span>
        </div>

        {/* Tier & Slot Buttons */}
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 1, 2, 3, 4] as TierFilter[]).map((t) => (
            <button
              key={`tier-btn-${t}`}
              type="button"
              onClick={() => setTierFilter(t)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition cursor-pointer ${
                tierFilter === t
                  ? 'bg-emerald-400 text-black border-emerald-400'
                  : 'bg-dl-panel border-dl-border text-slate-300 hover:border-slate-500'
              }`}
            >
              {t === 'ALL'
                ? tx(`すべて (${BROKER_HOLIDAY_ITEMS.length})`, `All (${BROKER_HOLIDAY_ITEMS.length})`)
                : tx(
                    `T${t} · ${BROKER_TIER_UNLOCK_MIN[t]} (${counts.byTier[t]})`,
                    `T${t} · ${BROKER_TIER_UNLOCK_MIN[t]} (${counts.byTier[t]})`
                  )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'ALL' as const, ja: '全カテゴリ', en: 'All Categories', activeClass: 'bg-dl-amber text-black border-dl-amber' },
              { key: 'weapon' as const, ja: `武器 (${counts.bySlot.weapon})`, en: `Weapon (${counts.bySlot.weapon})`, activeClass: 'bg-dl-weapon/25 text-dl-weapon border-dl-weapon' },
              { key: 'vitality' as const, ja: `バイタリティ (${counts.bySlot.vitality})`, en: `Vitality (${counts.bySlot.vitality})`, activeClass: 'bg-dl-vitality/25 text-dl-vitality border-dl-vitality' },
              { key: 'spirit' as const, ja: `スピリット (${counts.bySlot.spirit})`, en: `Spirit (${counts.bySlot.spirit})`, activeClass: 'bg-dl-spirit/25 text-dl-spirit border-dl-spirit' },
            ]
          ).map((opt) => (
            <button
              key={`slot-btn-${opt.key}`}
              type="button"
              onClick={() => setSlotFilter(opt.key)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition cursor-pointer ${
                slotFilter === opt.key
                  ? opt.activeClass
                  : 'bg-dl-panel border-dl-border text-slate-300 hover:border-slate-500'
              }`}
            >
              {isEn ? opt.en : opt.ja}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'ALL' as const, ja: '全タイプ', en: 'All Types' },
              { key: 'active' as const, ja: `アクティブ (${counts.active})`, en: `Active (${counts.active})` },
              { key: 'passive' as const, ja: `パッシブ (${counts.passive})`, en: `Passive (${counts.passive})` },
              { key: 'brawl_ok' as const, ja: `Street Brawl可 (${counts.brawlOk})`, en: `Brawl Enabled (${counts.brawlOk})` },
              { key: 'one_per_team' as const, ja: `チーム1人限定 (${counts.onePerTeam})`, en: `1 per Team (${counts.onePerTeam})` },
            ]
          ).map((opt) => (
            <button
              key={`mode-btn-${opt.key}`}
              type="button"
              onClick={() => setModeFilter(opt.key)}
              className={`px-2 py-0.5 rounded-full border text-[10.5px] font-medium transition cursor-pointer ${
                modeFilter === opt.key
                  ? 'bg-rose-400/20 border-rose-400 text-rose-200'
                  : 'bg-dl-panel border-dl-border text-slate-400 hover:text-slate-200'
              }`}
            >
              {isEn ? opt.en : opt.ja}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Cards */}
      {groupedByTier.length === 0 ? (
        <div className="rounded-xl border border-dl-border bg-dl-card/50 p-10 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-300">
            {tx('条件に一致するブローカーアイテムがありません。', 'No Holiday Broker items match your filters.')}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByTier.map((group) => (
            <div key={`broker-group-t${group.tier}`} className="space-y-3">
              <div className="flex items-center justify-between border-b border-dl-border/80 pb-1.5">
                <h4 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-mono text-xs">
                    {group.unlockMin}
                  </span>
                  <span>
                    {tx(
                      `Tier ${group.tier} — ${group.items.length}種`,
                      `Tier ${group.tier} Pool — ${group.items.length} items`
                    )}
                  </span>
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {group.items.map((item) => renderCard(item))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selectedItem && (() => {
        const slotMeta = getSlotMeta(selectedItem.slot);
        const primary = isEn ? selectedItem.enName : selectedItem.jaName;
        const secondary = isEn ? null : selectedItem.enName;
        const summary = isEn ? selectedItem.enSummary : selectedItem.jaSummary;
        const stats = isEn ? selectedItem.statsEn : selectedItem.statsJa;
        const catchText = isEn ? selectedItem.catchEn : selectedItem.catchJa;
        return (
          <div
            id="broker-item-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label={primary}
            onClick={() => setSelectedItem(null)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-[2px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-xl bg-dl-panel border border-emerald-400/40 shadow-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <BrokerIcon item={selectedItem} size="lg" />
                  <div className="min-w-0">
                    <h4 className="text-base sm:text-lg font-bold text-white leading-snug break-words">
                      {primary}
                    </h4>
                    {secondary && (
                      <p className="text-xs font-mono text-slate-400">{secondary}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono">
                      <span className={`px-1.5 py-0.5 rounded border font-semibold ${slotMeta.badge}`}>
                        {isEn ? slotMeta.labelEn : slotMeta.labelJa} · T{selectedItem.tier} ({BROKER_TIER_UNLOCK_MIN[selectedItem.tier]})
                      </span>
                      <span className="px-1.5 py-0.5 rounded border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 font-semibold">
                        {tx('🎁 0ソウル', '🎁 0 Souls')}
                      </span>
                      <span className="px-1.5 py-0.5 rounded border border-dl-border bg-dl-card text-slate-200">
                        {selectedItem.isActive ? tx('アクティブ', 'Active') : tx('パッシブ', 'Passive')}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={tx('閉じる', 'Close')}
                  onClick={() => setSelectedItem(null)}
                  className="p-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-lg bg-dl-card/85 border border-dl-border p-3 space-y-2">
                <div className="text-[10.5px] font-bold text-slate-400">
                  {tx('効果解説', 'Effect')}
                </div>
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">{summary}</p>
              </div>

              <div className="rounded-lg bg-dl-card/85 border border-emerald-500/30 p-3 space-y-1">
                <div className="text-[10.5px] font-bold text-emerald-300">
                  {tx('基礎数値（Build 6938）', 'Base Stats (Build 6938)')}
                </div>
                <p className="text-xs font-mono text-dl-amberLight">{stats}</p>
              </div>

              {catchText && (
                <div className="rounded-lg bg-rose-500/10 border border-rose-400/35 p-3 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-[10.5px] font-bold text-rose-300">
                      {tx('代償・注意点', 'Catch / Restriction')}
                    </div>
                    <p className="text-xs text-rose-100 leading-relaxed">{catchText}</p>
                  </div>
                </div>
              )}

              {(selectedItem.unavailableInBrawl || selectedItem.onePerTeam) && (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {selectedItem.onePerTeam && (
                    <span className="px-2 py-1 rounded-md border border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-200">
                      {tx('チーム内で1人のみに提示', 'Offered to only 1 player per team')}
                    </span>
                  )}
                  {selectedItem.unavailableInBrawl && (
                    <span className="px-2 py-1 rounded-md border border-slate-500/60 bg-slate-700/50 text-slate-200">
                      {tx('Street Brawlでは出現しません', 'Unavailable in Street Brawl')}
                    </span>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="px-4 py-1.5 rounded-lg bg-dl-card border border-dl-border text-xs font-semibold text-slate-200 hover:text-white transition cursor-pointer"
                >
                  {tx('閉じる', 'Close')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
