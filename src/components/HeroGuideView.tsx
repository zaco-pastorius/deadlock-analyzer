import React, { useMemo, useState } from 'react';
import { ArrowLeft, Clock, Hammer, Search, Swords, ThumbsDown, ThumbsUp, User } from 'lucide-react';
import { getHeroAbilityProfile } from '../data/heroAbilityProfiles';
import { formatHeroRoleTag, getHeroRoleTags, HERO_ROLE_TAGS, type HeroRoleTag } from '../data/heroRoleTags';
import { HERO_GUIDE_ITEMS, HERO_GUIDE_PERIOD, HERO_GUIDE_STATS } from '../data/heroGuideStats';
import { ABILITY_IMAGE_BASE, HERO_GUIDE_SKILLS } from '../data/heroGuideSkills';
import { HERO_GUIDE_TEXT, type Bilingual } from '../data/heroGuideText';
import { BUILTIN_HEROES, type HeroDefinition } from '../data/heroes';
import { buildRelativePageUrl } from '../seo/routes';
import { useI18n } from '../i18n';
import type { ItemDictionaryEntry } from '../types/deadlock';
import { lookupItemInCache } from '../utils/deadlockLogic';
import {
  BUILD_SLOT_LABELS,
  BUILD_STYLE_LABELS,
  MATCH_LENGTH_LABELS,
  PHASE_LABELS,
  describeEffect,
  describeExperience,
  describeMainSpike,
  describeTiming,
  getBetterBuild,
  getMaxOrder,
  getTimingKind,
  judgeEffect,
  type TimingKind,
} from '../utils/heroGuide';
import { computeHeroMatchups } from '../utils/overlayMatchups';
import { HeroIcon, ItemIcon } from './DeadlockIcons';

interface HeroGuideViewProps {
  hero: HeroDefinition | null;
  heroImageMap: Record<number, string>;
  itemMap: Record<string, ItemDictionaryEntry>;
  onSelectHero: (hero: HeroDefinition | null) => void;
}

type GuideTab = 'about' | 'builds' | 'matchups';

const GUIDE_TABS = [
  { key: 'about', icon: User, ja: 'どんなキャラ', en: 'How to play' },
  { key: 'builds', icon: Hammer, ja: '強い時間とビルド', en: 'Timing & builds' },
  { key: 'matchups', icon: Swords, ja: '相性・スキル順', en: 'Matchups & skill order' },
] as const;

const SLOT_TEXT = {
  weapon: 'text-dl-weapon',
  vitality: 'text-dl-vitality',
  spirit: 'text-dl-spirit',
} as const;

const TIMING_BADGE: Record<TimingKind, Bilingual> = {
  early: ['短い試合向き', 'Short matches'],
  late: ['長い試合向き', 'Long matches'],
  steady: ['時間を選ばない', 'Any length'],
};

const DIFFICULTY: readonly Bilingual[] = [
  ['やさしい', 'Easy'],
  ['ふつう', 'Medium'],
  ['むずかしい', 'Hard'],
  ['とてもむずかしい', 'Very hard'],
];

const card = 'bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-5 space-y-3';

const Section: React.FC<{ title: string; lead?: string; children: React.ReactNode }> = ({ title, lead, children }) => (
  <section className={card}>
    <h2 className="text-sm sm:text-base font-bold text-white">{title}</h2>
    {lead && <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{lead}</p>}
    {children}
  </section>
);

/** A bar that grows right of the middle when the value is above `center`, left when below. */
const DivergingRow: React.FC<{ label: string; value: number; center: number; span: number; text: string }> = ({
  label,
  value,
  center,
  span,
  text,
}) => {
  const width = (Math.min(Math.abs(value - center), span) / span) * 50;
  const above = value >= center;
  return (
    <div className="grid grid-cols-[6.5rem_1fr_3.5rem] sm:grid-cols-[8rem_1fr_4rem] items-center gap-2 text-xs">
      <span className="text-slate-300">{label}</span>
      <span className="relative h-3 rounded bg-dl-bg overflow-hidden" aria-hidden="true">
        <span
          className={`absolute inset-y-0 ${above ? 'bg-dl-amber' : 'bg-slate-500'}`}
          style={above ? { left: '50%', width: `${width}%` } : { right: '50%', width: `${width}%` }}
        />
        <span className="absolute inset-y-0 left-1/2 w-px bg-slate-300/60" />
      </span>
      <span className="text-right font-mono tabular-nums text-slate-100">{text}</span>
    </div>
  );
};

export const HeroGuideView: React.FC<HeroGuideViewProps> = ({ hero, heroImageMap, itemMap, onSelectHero }) =>
  hero ? (
    <HeroGuideDetail
      key={hero.id}
      hero={hero}
      heroImageMap={heroImageMap}
      itemMap={itemMap}
      onSelectHero={onSelectHero}
    />
  ) : (
    <HeroGuideList heroImageMap={heroImageMap} onSelectHero={onSelectHero} />
  );

/** A real link, so that it can be opened in a new tab and followed by search engines. */
const HeroLink: React.FC<{
  hero: HeroDefinition | null;
  onSelectHero: (hero: HeroDefinition | null) => void;
  className: string;
  children: React.ReactNode;
}> = ({ hero, onSelectHero, className, children }) => {
  const { lang } = useI18n();
  return (
    <a
      href={buildRelativePageUrl('heroes', lang, '', hero)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        onSelectHero(hero);
      }}
      className={className}
    >
      {children}
    </a>
  );
};

const HeroGuideList: React.FC<Pick<HeroGuideViewProps, 'heroImageMap' | 'onSelectHero'>> = ({
  heroImageMap,
  onSelectHero,
}) => {
  const { isEn, tx } = useI18n();
  const t = (pair: Bilingual) => tx(pair[0], pair[1]);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<HeroRoleTag | 'ALL'>('ALL');
  const [easyOnly, setEasyOnly] = useState(false);

  const heroes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BUILTIN_HEROES.filter(
      (h) =>
        (!q || h.ja.toLowerCase().includes(q) || h.en.toLowerCase().includes(q)) &&
        (role === 'ALL' || getHeroRoleTags(h.id).includes(role)) &&
        (!easyOnly || HERO_GUIDE_STATS[h.id].complexity === 1)
    ).sort((a, b) => (isEn ? a.en.localeCompare(b.en, 'en') : a.ja.localeCompare(b.ja, 'ja')));
  }, [query, role, easyOnly, isEn]);

  const roleInfo = HERO_ROLE_TAGS.find((r) => r.key === role);
  const chip = (active: boolean) =>
    `px-2.5 py-1.5 rounded-lg border text-xs transition cursor-pointer ${
      active
        ? 'bg-dl-amber text-black border-dl-amber font-bold'
        : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
    }`;

  return (
    <section id="hero-guide-list" className="space-y-4">
      <div className={card}>
        <h1 className="text-base sm:text-lg font-bold text-white">{tx('ヒーロー解説', 'Hero Guides')}</h1>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          {tx(
            '強み、立ち回り、強い時間帯、ビルド別の勝率、相性をヒーローごとにまとめました。気になるヒーローを選んでください。',
            'Strengths, game plan, power spikes, win rate by build and matchups for every hero. Pick one to start.'
          )}
        </p>
        <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-dl-bg border border-dl-border focus-within:border-dl-amber">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            id="hero-guide-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tx('ヒーロー名で探す', 'Search heroes')}
            aria-label={tx('ヒーロー名で探す', 'Search heroes')}
            className="w-full min-w-0 bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={role === 'ALL'} onClick={() => setRole('ALL')} className={chip(role === 'ALL')}>
            {tx('全ロール', 'All roles')}
          </button>
          {HERO_ROLE_TAGS.map(({ key }) => (
            <button key={key} type="button" aria-pressed={role === key} onClick={() => setRole(key)} className={chip(role === key)}>
              {formatHeroRoleTag(key, isEn)}
            </button>
          ))}
          <button type="button" aria-pressed={easyOnly} onClick={() => setEasyOnly((v) => !v)} className={chip(easyOnly)}>
            {tx('やさしいヒーローだけ', 'Easy heroes only')}
          </button>
        </div>
        {roleInfo && (
          <p className="text-xs text-slate-300 leading-relaxed">
            <span className="font-bold text-dl-amberLight">{tx(roleInfo.ja, roleInfo.en)}</span>
            {tx(`: ${roleInfo.descJa}`, `: ${roleInfo.descEn}`)}
          </p>
        )}
      </div>

      {heroes.length === 0 && (
        <p className="text-sm text-slate-400 text-center py-8">
          {tx('条件に合うヒーローがいません。', 'No heroes match these filters.')}
        </p>
      )}
      <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {heroes.map((h) => {
          const stats = HERO_GUIDE_STATS[h.id];
          const tagline = HERO_GUIDE_TEXT[h.id].tagline;
          return (
            <li key={h.id}>
              <HeroLink
                hero={h}
                onSelectHero={onSelectHero}
                className="flex items-start gap-3 h-full p-3 rounded-xl bg-dl-panel border border-dl-border hover:border-dl-amber transition"
              >
                <HeroIcon heroId={h.id} heroName={isEn ? h.en : h.ja} heroImageMap={heroImageMap} size="lg" />
                <span className="min-w-0 space-y-1">
                  <span className="block text-sm font-bold text-white">{isEn ? h.en : h.ja}</span>
                  <span className="block text-[11px] text-dl-amberLight">
                    {getHeroRoleTags(h.id).map((r) => formatHeroRoleTag(r, isEn)).join(' / ')}
                  </span>
                  <span className="block text-xs text-slate-300 leading-relaxed">{tx(tagline[0], tagline[1])}</span>
                  <span className="block text-[11px] text-slate-400">
                    {tx('勝率', 'Win rate')} {stats.winPct}%{tx(' ・ ', ' · ')}
                    {t(DIFFICULTY[stats.complexity - 1])}
                    {tx(' ・ ', ' · ')}
                    {t(TIMING_BADGE[getTimingKind(stats.winByLength)])}
                  </span>
                </span>
              </HeroLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const HeroGuideDetail: React.FC<HeroGuideViewProps & { hero: HeroDefinition }> = ({
  hero,
  heroImageMap,
  itemMap,
  onSelectHero,
}) => {
  const { lang, isEn, tx, formatItemName } = useI18n();
  const [tab, setTab] = useState<GuideTab>('about');

  const stats = HERO_GUIDE_STATS[hero.id];
  const text = HERO_GUIDE_TEXT[hero.id];
  const abilities = getHeroAbilityProfile(hero.id)?.abilities ?? [];
  const t = (pair: Bilingual) => tx(pair[0], pair[1]);
  const name = isEn ? hero.en : hero.ja;
  const roles = getHeroRoleTags(hero.id);
  const timing = describeTiming(stats, lang);
  const betterBuild = getBetterBuild(stats.builds);

  const matchups = useMemo(
    () =>
      new Map(
        computeHeroMatchups({
          selfHeroId: hero.id,
          enemyHeroIds: [...stats.strongVs, ...stats.weakVs].map((x) => x.id),
          lang,
        }).entries.map((e) => [e.enemyId, e])
      ),
    [hero.id, stats, lang]
  );

  const item = (id: number) => {
    const live = lookupItemInCache(id, itemMap);
    const known = HERO_GUIDE_ITEMS[id];
    const label = live ? formatItemName(live).replace(/\s*\([^()]+\)\s*$/, '') : known.en;
    return {
      name: label,
      icon: <ItemIcon itemMap={itemMap} itemId={id} name={label} slot={known.slot} size="md" />,
    };
  };
  const abilityName = (slot: number) => {
    const a = abilities[slot - 1];
    return a ? tx(a.nameJa, a.nameEn) : `${slot}`;
  };

  const heroRow = (x: { id: number; diff: number }, note?: React.ReactNode) => {
    const other = BUILTIN_HEROES.find((h) => h.id === x.id)!;
    return (
      <li key={x.id} className="py-2.5 first:pt-0 last:pb-0">
        <div className="flex items-center gap-2.5">
          <HeroIcon heroId={x.id} heroName={isEn ? other.en : other.ja} heroImageMap={heroImageMap} size="md" />
          <HeroLink hero={other} onSelectHero={onSelectHero} className="text-sm font-bold text-white hover:text-dl-amber">
            {isEn ? other.en : other.ja}
          </HeroLink>
          <span className="ml-auto font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap">
            {x.diff > 0 ? '+' : '−'}
            {Math.abs(x.diff)}
            {tx('ポイント', ' pts')}
          </span>
        </div>
        {note && <div className="mt-1 text-xs text-slate-300 leading-relaxed">{note}</div>}
      </li>
    );
  };

  const effectColor = (effect: Parameters<typeof judgeEffect>[0]) => {
    const { win, kills } = judgeEffect(effect);
    if (win !== 'unclear') return win === 'up' ? 'text-dl-vitality' : 'text-dl-danger';
    // Fewer kills alone is not a bad sign: defensive and support items do that
    return kills === 'up' ? 'text-dl-vitality' : 'text-slate-300';
  };

  return (
    <article id="hero-guide-detail" className="space-y-4">
      <header className={card}>
        <HeroLink
          hero={null}
          onSelectHero={onSelectHero}
          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {tx('ヒーロー一覧', 'All heroes')}
        </HeroLink>
        <div className="flex items-start gap-3 sm:gap-4">
          <HeroIcon
            heroId={hero.id}
            heroName={name}
            heroImageMap={heroImageMap}
            size="lg"
            className="!w-16 !h-16 sm:!w-20 sm:!h-20"
          />
          <div className="min-w-0 space-y-1">
            <h1 className="text-lg sm:text-2xl font-bold text-white">
              {name}
              {!isEn && <span className="ml-2 text-xs sm:text-sm font-normal text-slate-400">{hero.en}</span>}
            </h1>
            <p className="text-sm text-dl-amberLight leading-relaxed">{t(text.tagline)}</p>
            <p className="text-xs text-slate-400">
              {roles.map((r) => formatHeroRoleTag(r, isEn)).join(' / ')}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {[
            [tx('勝率', 'Win rate'), `${stats.winPct}%`],
            [tx('登場する試合', 'Seen in matches'), `${stats.pickPct}%`],
            [tx('平均キル/デス/アシスト', 'Average K/D/A'), stats.kda.join(' / ')],
            [tx('難しさ', 'Difficulty'), t(DIFFICULTY[stats.complexity - 1])],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg bg-dl-card border border-dl-border px-3 py-2">
              <dt className="text-slate-400">{label}</dt>
              <dd className="mt-0.5 text-sm font-bold text-white tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid grid-cols-3 gap-2" role="tablist" aria-label={tx('解説の種類', 'Guide sections')}>
        {GUIDE_TABS.map((g) => {
          const Icon = g.icon;
          return (
            <button
              key={g.key}
              id={`hero-guide-tab-${g.key}`}
              type="button"
              role="tab"
              aria-selected={tab === g.key}
              onClick={() => setTab(g.key)}
              className={`flex items-center justify-center gap-1.5 px-1.5 py-2.5 rounded-lg border text-xs sm:text-sm font-bold transition cursor-pointer ${
                tab === g.key
                  ? 'bg-dl-amber text-black border-dl-amber'
                  : 'bg-dl-panel border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              <Icon className="hidden sm:block w-4 h-4 shrink-0" />
              {tx(g.ja, g.en)}
            </button>
          );
        })}
      </div>

      {tab === 'about' && (
        <div className="space-y-4">
          <Section
            title={tx('4つのスキル', 'The 4 abilities')}
            lead={tx('ゲーム画面と同じ1〜4の順番です。', 'In the same 1–4 order as in the game.')}
          >
            <ol className="grid md:grid-cols-2 gap-3">
              {abilities.map((a) => {
                const skill = HERO_GUIDE_SKILLS[hero.id][a.slot - 1];
                return (
                  <li key={a.slot} className="flex gap-3 rounded-lg bg-dl-card border border-dl-border p-3">
                    <img
                      src={ABILITY_IMAGE_BASE + skill.icon}
                      alt=""
                      width={48}
                      height={48}
                      loading="lazy"
                      className="w-12 h-12 shrink-0 rounded-lg bg-dl-bg border border-dl-border p-1 object-contain"
                    />
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-bold text-white">
                        <span className="mr-1.5 text-dl-amber font-mono">{a.slot}</span>
                        {tx(a.nameJa, a.nameEn)}
                        {a.slot === 4 && (
                          <span className="ml-2 text-[11px] font-normal text-slate-400">{tx('ウルト', 'Ultimate')}</span>
                        )}
                      </h3>
                      <p className="text-sm text-slate-200 leading-relaxed">{t(skill.text)}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Section>
          <div className="grid md:grid-cols-2 gap-4">
            {(
              [
                [tx('強み', 'Strengths'), text.strengths, ThumbsUp, 'text-dl-vitality'],
                [tx('弱み', 'Weaknesses'), text.weaknesses, ThumbsDown, 'text-dl-danger'],
              ] as const
            ).map(([title, list, Icon, color]) => (
              <Section key={title} title={title}>
                <ul className="space-y-2.5">
                  {list.map((line) => (
                    <li key={line[1]} className="flex gap-2 text-sm text-slate-200 leading-relaxed">
                      <Icon className={`w-4 h-4 mt-1 shrink-0 ${color}`} />
                      {t(line)}
                    </li>
                  ))}
                </ul>
              </Section>
            ))}
          </div>
          <Section title={tx('立ち回り', 'Game plan')}>
            <ol className="grid md:grid-cols-3 gap-3">
              {(
                [
                  [tx('序盤（レーン）', 'Early (lane)'), text.plan.lane],
                  [tx('中盤（移動と小競り合い）', 'Mid (rotations)'), text.plan.mid],
                  [tx('終盤（集団戦）', 'Late (team fights)'), text.plan.late],
                ] as const
              ).map(([title, line]) => (
                <li key={title} className="rounded-lg bg-dl-card border border-dl-border p-3 space-y-1">
                  <h3 className="text-xs font-bold text-dl-amber">{title}</h3>
                  <p className="text-sm text-slate-200 leading-relaxed">{t(line)}</p>
                </li>
              ))}
            </ol>
          </Section>
          <Section title={tx('慣れるとどれだけ勝てる？', 'How much does practice help?')} lead={describeExperience(stats, lang)}>
            <div className="space-y-2">
              {[tx('1〜19試合', '1–19 matches'), tx('20〜99試合', '20–99 matches'), tx('100試合以上', '100+ matches')].map(
                (label, i) => (
                  <DivergingRow
                    key={label}
                    label={label}
                    value={stats.winByExperience[i].winPct}
                    center={50}
                    span={15}
                    text={`${stats.winByExperience[i].winPct}%`}
                  />
                )
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              {tx('このヒーローを使った試合数別の勝率。中央の線が50%です。', 'Win rate by matches played on this hero. The centre line is 50%.')}
            </p>
          </Section>
        </div>
      )}

      {tab === 'builds' && (
        <div className="space-y-4">
          <Section title={`${tx('強い時間帯', 'Strongest phase')}: ${timing.headline}`} lead={timing.soWhat}>
            <div className="grid md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-300">{tx('試合の長さ別の勝率', 'Win rate by match length')}</h3>
                {MATCH_LENGTH_LABELS.map((label, i) => (
                  <DivergingRow
                    key={label[1]}
                    label={t(label)}
                    value={stats.winByLength[i].winPct}
                    center={50}
                    span={15}
                    text={`${stats.winByLength[i].winPct}%`}
                  />
                ))}
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-300">
                  {tx('敵に与えるダメージ（全ヒーロー平均=100）', 'Damage to heroes (average hero = 100)')}
                </h3>
                {PHASE_LABELS.map((label, i) => (
                  <DivergingRow
                    key={label[1]}
                    label={t(label)}
                    value={stats.damageByPhase[i]}
                    center={100}
                    span={60}
                    text={`${stats.damageByPhase[i]}`}
                  />
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              {tx(
                `中央の線が50%（ダメージは平均）です。9分時点のソウルは平均の${stats.laneSouls}%。ダメージが少なくても、足止めや回復が仕事のヒーローなら問題ありません。`,
                `The centre line is 50% (or the average hero). Souls at 9 minutes: ${stats.laneSouls}% of average. Low damage is fine for heroes whose job is control or healing.`
              )}
            </p>
          </Section>

          <Section title={tx('4,800ソウルのタイミング', 'The 4,800-soul spike')} lead={describeMainSpike(stats, lang)}>
            <p className="text-xs text-slate-400 leading-relaxed">
              {tx(
                '同じ種類（武器・耐久・スピリット）のアイテムに合計4,800ソウル使うと、おまけの能力アップが一気に大きくなります。',
                'Spending 4,800 souls in one category (Weapon, Vitality or Spirit) gives a big jump in its bonus stats.'
              )}
            </p>
            <div className="grid md:grid-cols-3 gap-3">
              {stats.spikes.map((s) => (
                <div key={s.slot} className="rounded-lg bg-dl-card border border-dl-border p-3 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className={`text-sm font-bold ${SLOT_TEXT[s.slot]}`}>{t(BUILD_SLOT_LABELS[s.slot])}</h3>
                    <span className="flex items-center gap-1 text-xs text-slate-300">
                      <Clock className="w-3.5 h-3.5" />
                      {tx(`${s.minute}分ごろ`, `~${s.minute} min`)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {tx(`${s.sharePct}%の人が最初に到達`, `First spike for ${s.sharePct}% of players`)}
                  </p>
                  <p className={`text-xs font-bold ${effectColor(s.effect)}`}>{describeEffect(s.effect, lang)}</p>
                  <ul className="space-y-1.5">
                    {s.items.map((x) => {
                      const it = item(x.id);
                      return (
                        <li key={x.id} className="flex items-center gap-2 text-xs text-slate-200">
                          {it.icon}
                          <span className="min-w-0">{it.name}</span>
                          <span className="ml-auto tabular-nums text-slate-400">{x.pct}%</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              {tx('アイテムの%は、届いた時点で持っていた人の割合です。', 'Item percentages show who owned the item when they reached the spike.')}
            </p>
            {stats.powerItems.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-300">
                  {tx('よく買う3,200ソウル以上のアイテムと、持っている人の結果', 'Popular 3,200+ soul items and how owners do')}
                </h3>
                <ul className="divide-y divide-dl-border">
                  {stats.powerItems.map((x) => {
                    const it = item(x.id);
                    return (
                      <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2 text-xs">
                        <span className="flex items-center gap-2 text-slate-100 min-w-0">
                          {it.icon}
                          {it.name}
                        </span>
                        <span className="text-slate-400">
                          {tx(`${x.minute}分ごろ・${x.pickPct}%が購入`, `~${x.minute} min, bought by ${x.pickPct}%`)}
                        </span>
                        <span className={`ml-auto font-bold ${effectColor(x.effect)}`}>{describeEffect(x.effect, lang)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {tx(
                '同じヒーロー・同じ時間・同じくらいソウルを使った人どうしの比較で、キルは次の5分間のものです。もともと攻めるのが好きな人が選ぶアイテムはキルが多く出るので、アイテムだけの力とは限りません。',
                'Compared with players of the same hero at the same minute and similar spend; kills cover the next five minutes. Aggressive players pick aggressive items, so the item is not always the whole reason.'
              )}
            </p>
          </Section>

          <Section
            title={tx('ビルド別の勝率', 'Win rate by build')}
            lead={
              betterBuild
                ? tx(
                    `いちばん多いのは「${BUILD_STYLE_LABELS[stats.builds[0].style][0]}」ですが、勝率は「${BUILD_STYLE_LABELS[betterBuild.style][0]}」のほうが高くなっています。つまり、いつもの買い方で勝てないときに試す価値があります。`,
                    `"${BUILD_STYLE_LABELS[stats.builds[0].style][1]}" is the most common, but "${BUILD_STYLE_LABELS[betterBuild.style][1]}" wins more. Try it when your usual build is not working.`
                  )
                : tx(
                    `いちばん多い「${BUILD_STYLE_LABELS[stats.builds[0].style][0]}」より、はっきり勝てているビルドはありません。つまり、迷ったら多数派の買い方で大丈夫です。`,
                    `No build clearly beats the most common one, "${BUILD_STYLE_LABELS[stats.builds[0].style][1]}". When in doubt, follow the crowd.`
                  )
            }
          >
            <ul className="divide-y divide-dl-border">
              {stats.builds.map((b) => (
                <li key={b.style} className="py-3 first:pt-0 last:pb-0 space-y-2">
                  <DivergingRow
                    label={t(BUILD_STYLE_LABELS[b.style])}
                    value={b.winPct}
                    center={50}
                    span={15}
                    text={`${b.winPct}%`}
                  />
                  <p className="text-[11px] text-slate-400">
                    {tx(`使用率 ${b.sharePct}%・誤差 ±${Math.round(b.winSe * 20) / 10}ポイント`, `Used by ${b.sharePct}%, margin ±${Math.round(b.winSe * 20) / 10} pts`)}
                  </p>
                  <ul className="flex flex-wrap gap-1.5">
                    {b.items.map((x) => {
                      const it = item(x.id);
                      return (
                        <li
                          key={x.id}
                          className="flex items-center gap-1.5 pr-2 rounded-md bg-dl-card border border-dl-border text-[11px] text-slate-200"
                        >
                          {it.icon}
                          {it.name}
                          <span className="text-slate-400 tabular-nums">{tx(`${x.minute}分`, `${x.minute}m`)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {tx(
                '20分時点でソウルの半分以上を使った種類（なければ上位2種類）で分け、使ったソウルの量をそろえて比べています。アイテムは、そのビルドでよく買われる1,600ソウル以上のものを買う順に並べました。',
                'Grouped by the category holding half or more of the souls spent by 20 minutes (or else the top two), compared at equal spend. Items are the most common ones of 1,600+ souls, in buying order.'
              )}
            </p>
          </Section>
        </div>
      )}

      {tab === 'matchups' && (
        <div className="space-y-4">
          <div className="grid lg:grid-cols-3 gap-4">
            <Section title={tx('苦手な相手と対策', 'Tough matchups')}>
              <ul className="divide-y divide-dl-border">
                {stats.weakVs.map((x) => {
                  const m = matchups.get(x.id);
                  return heroRow(
                    x,
                    <>
                      {m?.verdict === 'hard' && <p>{m.reason}</p>}
                      {m?.keyCounterName && (
                        <p className="text-slate-400">
                          {tx('対策アイテム: ', 'Counter item: ')}
                          <span className="text-dl-amberLight">{m.keyCounterName}</span>
                        </p>
                      )}
                    </>
                  );
                })}
              </ul>
            </Section>
            <Section title={tx('得意な相手', 'Good matchups')}>
              <ul className="divide-y divide-dl-border">
                {stats.strongVs.map((x) => {
                  const m = matchups.get(x.id);
                  return heroRow(x, m?.verdict === 'favored' ? m.reason : undefined);
                })}
              </ul>
            </Section>
            <Section title={tx('相性の良い味方', 'Good teammates')}>
              <ul className="divide-y divide-dl-border">{stats.mates.map((x) => heroRow(x))}</ul>
            </Section>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed px-1">
            {tx(
              '数字は、2人の普段の勝率から予想される値との差です。1〜3ポイントの差なので、苦手な相手でも立ち回りと対策アイテムで十分に勝てます。',
              'Numbers show the gap from what both win rates predict. They are only 1–3 points, so good play and the counter item can easily beat a tough matchup.'
            )}
          </p>

          <Section
            title={tx('スキルを上げる順番', 'Skill order')}
            lead={tx(
              `迷ったら${getMaxOrder(stats.skillOrder).map((s) => `「${abilityName(s)}」`).join('→')}の順に最大まで上げましょう。いちばん多く選ばれている順番です。`,
              `When unsure, max ${getMaxOrder(stats.skillOrder).map(abilityName).join(', then ')}. It is the most popular order.`
            )}
          >
            <ul className="grid sm:grid-cols-2 gap-3">
              {abilities.map((a) => {
                const first = stats.maxFirst.find((m) => m.slot === a.slot);
                return (
                  <li key={a.slot} className="rounded-lg bg-dl-card border border-dl-border p-3 space-y-1">
                    <h3 className="text-sm font-bold text-white">
                      <span className="mr-1.5 text-dl-amber font-mono">{a.slot}</span>
                      {tx(a.nameJa, a.nameEn)}
                    </h3>
                    {first && (
                      <p className="text-[11px] text-slate-400">
                        {tx(
                          `最初に最大にする人 ${first.sharePct}%・勝率 ${first.winPct}%`,
                          `Maxed first by ${first.sharePct}%, win rate ${first.winPct}%`
                        )}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold text-slate-300">{tx('いちばん多い取り方', 'Most common point order')}</h3>
              <ol className="flex flex-wrap gap-1">
                {stats.skillOrder.map((s, i) => (
                  <li
                    key={i}
                    title={abilityName(s)}
                    className="w-6 h-6 flex items-center justify-center rounded bg-dl-bg border border-dl-border text-xs font-mono text-slate-200"
                  >
                    {s}
                  </li>
                ))}
              </ol>
            </div>
          </Section>
        </div>
      )}

      <p className="text-[11px] text-slate-500 leading-relaxed">
        {tx(
          `データ: Deadlock API、${HERO_GUIDE_PERIOD.from}〜${HERO_GUIDE_PERIOD.to}、平均ランクRitualist以上の試合。4,800ソウルとビルドは、そのうち${HERO_GUIDE_PERIOD.sampleMatches.toLocaleString('en-US')}試合から集計。`,
          `Data: Deadlock API, ${HERO_GUIDE_PERIOD.from} to ${HERO_GUIDE_PERIOD.to}, matches with an average rank of Ritualist or higher. Spikes and builds use a sample of ${HERO_GUIDE_PERIOD.sampleMatches.toLocaleString('en-US')} of them.`
        )}
      </p>
    </article>
  );
};
