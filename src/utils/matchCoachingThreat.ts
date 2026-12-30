/**
 * Who hurt the player most, with what, and whether items or positioning would have helped.
 * Damage per enemy and skill is exact. The verdict is an estimate from when a protective item was
 * bought and how each death happened: the data does not say whether a skill was dodged.
 */
import { HERO_ABILITY_PROFILES } from '../data/heroAbilityProfiles';
import { ABILITY_IMAGE_BASE, HERO_GUIDE_SKILLS } from '../data/heroGuideSkills';
import { HERO_GUIDE_TEXT } from '../data/heroGuideText';
import type { DamagePartKey, MatchDamageFrom, MatchRecord } from '../types/deadlock';
import { formatSecondsMMSS } from './deadlockLogic';
import { buildContext, DEEP, heroNameById, isOutnumberedAt, times, valueAt, type Ctx, type Death } from './matchCoaching';
import { getDefenseItems, type DefenseItem } from './overlayCounter';

type Lang = 'ja' | 'en';
export type ThreatVerdict = 'handled' | 'build' | 'position' | 'both' | 'unclear';

export interface ThreatPart {
  key: DamagePartKey;
  /** Name to show. Skills start with their in-game number, 1 to 4 */
  label: string;
  damage: number;
  /** Share of this enemy's damage, 0 to 100 */
  pct: number;
  icon?: string;
  /** What the skill does */
  text?: string;
}
export interface ThreatEnemy {
  heroId: number;
  name: string;
  total: number;
  /** Share of all the damage the player took from heroes, 0 to 100 */
  pct: number;
  healthBars: number;
  kills: number;
  parts: ThreatPart[];
}
export interface ThreatReport {
  main: ThreatEnemy;
  verdict: ThreatVerdict;
  title: string;
  what: string;
  why: string;
  next: string;
  enemies: ThreatEnemy[];
}

/** An enemy who spreads damage evenly puts 17% on each of the six players */
const FOCUSED = 0.3;
/** Souls ahead of the player by this much, the enemy wins even fights */
const RICHER = 1.15;
/** Time that must be left after buying an item before "no more deaths" means anything */
const PROOF_S = 5 * 60;
/** Bought longer than this after the last death, the item is not what stopped the deaths */
const CREDIT_S = 5 * 60;
/** From here on, one early item no longer keeps up with enemy damage */
const LATER_S = 20 * 60;

const mmss = (s: number) => formatSecondsMMSS(Math.round(s));

function partsOf(row: MatchDamageFrom, dealer: MatchRecord | undefined, lang: Lang): ThreatPart[] {
  const bought = dealer?.items.find((i) => typeof i !== 'string' && i.className !== undefined && i.className === row.topItem);
  const itemName = typeof bought === 'object' ? (lang === 'ja' ? bought.name.replace(/\s*\([^)]*\)$/, '') : bought.enName) : undefined;
  const other: Record<string, readonly [string, string]> = {
    gun: ['銃', 'Gun'],
    melee: ['近接攻撃', 'Melee'],
    item: itemName ? [`アイテム（${itemName}など）`, `Items (mainly ${itemName})`] : ['アイテムの効果', 'Item effects'],
    other: ['その他', 'Other'],
  };
  const i = lang === 'ja' ? 0 : 1;
  return (Object.entries(row.parts) as [string, number][])
    .map(([k, damage]) => {
      const pct = Math.round((100 * damage) / row.total);
      const slot = Number(k);
      if (!slot) return { key: k as DamagePartKey, label: other[k][i], damage, pct };
      const ability = HERO_ABILITY_PROFILES[row.heroId]?.abilities[slot - 1];
      const guide = HERO_GUIDE_SKILLS[row.heroId]?.[slot - 1];
      const name = lang === 'ja' ? ability?.nameJa : ability?.nameEn;
      return {
        key: slot as DamagePartKey,
        label: name ? (lang === 'ja' ? `${slot}番「${name}」` : `Skill ${slot} “${name}”`) : other.other[i],
        damage,
        pct,
        icon: guide && `${ABILITY_IMAGE_BASE}${guide.icon}`,
        text: guide?.text[i],
      };
    })
    .sort((a, b) => b.damage - a.damage);
}

/** The first item bought that protects against this kind of damage. */
function firstDefense(me: MatchRecord, items: DefenseItem[]): { item: DefenseItem; timeS: number } | null {
  let first: { item: DefenseItem; timeS: number } | null = null;
  for (const bought of me.items) {
    if (typeof bought === 'string' || typeof bought.buyTimeS !== 'number') continue;
    const item = items.find((x) => bought.enName !== undefined && x.enNames.includes(bought.enName));
    if (item && (!first || bought.buyTimeS < first.timeS)) first = { item, timeS: bought.buyTimeS };
  }
  return first;
}

const guardSouls = (me: MatchRecord, items: DefenseItem[]) =>
  me.items.reduce((a, i) => {
    const item = typeof i === 'string' ? undefined : items.find((x) => i.enName !== undefined && x.enNames.includes(i.enName));
    return a + (item?.cost ?? 0);
  }, 0);

type Spot = 'alone' | 'outnumbered' | 'deep';
function spotOf(c: Ctx, d: Death): Spot | null {
  if (isOutnumberedAt(c, d.timeS, d)) return 'outnumbered';
  if (d.timeS > 8 * 60 && !d.alliesNear && !c.deaths.some((o) => o !== d && Math.abs(o.timeS - d.timeS) <= 20)) return 'alone';
  return (d.enemySideDepth ?? 0) >= DEEP ? 'deep' : null;
}

/** null when the match has no 12-player data or no damage breakdown. */
export function computeThreatReport(
  match: MatchRecord,
  roster: MatchRecord[] | null | undefined,
  lang: Lang
): ThreatReport | null {
  const c = buildContext(match, roster, lang);
  const rows = c?.me.damageFrom;
  if (!c || !rows?.length) return null;
  const ja = lang === 'ja';
  const all = rows.reduce((a, r) => a + r.total, 0);
  const killsBy = (heroId: number) => c.myDeaths.filter((d) => d.killerHeroId === heroId);
  const enemies: ThreatEnemy[] = rows.map((r) => ({
    heroId: r.heroId,
    name: heroNameById(r.heroId, lang),
    total: r.total,
    pct: Math.round((100 * r.total) / all),
    healthBars: r.healthBars,
    kills: killsBy(r.heroId).length,
    parts: partsOf(r, c.enemies.find((e) => e.heroId === r.heroId), lang),
  }));

  // Someone who killed the player twice matters more than someone who only did damage
  const repeat = enemies.filter((e) => e.kills >= 2);
  const weight = (e: ThreatEnemy) => e.total / all + e.kills / Math.max(1, c.myDeaths.length);
  const main = repeat.length ? repeat.reduce((a, b) => (weight(b) > weight(a) ? b : a)) : enemies[0];
  const row = rows.find((r) => r.heroId === main.heroId)!;
  const mine = killsBy(main.heroId);
  const at = mine.map((d) => d.timeS);

  const kind = (['bullet', 'ability', 'melee'] as const).reduce((a, b) => (row.kinds[b] > row.kinds[a] ? b : a));
  const guard = getDefenseItems(kind === 'bullet' ? 'weapon' : kind === 'ability' ? 'spirit' : 'melee', c.me.heroId, main.heroId, lang);
  const kindName = { bullet: ja ? '銃ダメージ' : 'bullet damage', ability: ja ? 'スピリットダメージ（スキル）' : 'spirit damage', melee: ja ? '近接ダメージ' : 'melee damage' }[kind];
  /** Some skills deal bullet damage too, which would otherwise look like a mistake */
  const bySkill = kind === 'bullet' && (row.parts.gun ?? 0) < row.kinds.bullet / 2;
  const mainKind = ja ? `ダメージの中心は${kindName}${bySkill ? '（銃ダメージ扱いのスキルを含む）' : ''}` : `Most of it was ${kindName}${bySkill ? ' (some skills count as bullets)' : ''}`;
  const bought = firstDefense(c.me, guard.owned);
  /** Only early, cheap protection, while the deaths kept coming later in the match */
  const thin =
    bought !== null &&
    guardSouls(c.me, guard.owned) <= 1600 &&
    at.filter((t) => t >= LATER_S && t > bought.timeS).length >= 2;
  const before = bought ? at.filter((t) => t < bought.timeS).length : at.length;
  const after = at.length - before;
  /** This enemy had already stopped killing the player well before the item was bought */
  const stoppedBefore = bought !== null && at.length > 0 && after === 0 && bought.timeS - Math.max(...at) > CREDIT_S;

  // Once an item was there, only the deaths after it say something about positioning
  const spots = mine.filter((d) => before > after || !bought || d.timeS >= bought.timeS).map((d) => spotOf(c, d));
  const count = (s: Spot) => spots.filter((x) => x === s).length;
  const bad = spots.filter(Boolean).length;
  const worst = (['outnumbered', 'alone', 'deep'] as const).reduce((a, b) => (count(b) > count(a) ? b : a));
  const enemy = c.enemies.find((e) => e.heroId === main.heroId);
  const richer = enemy
    ? mine.filter((d) => valueAt(enemy, 'netWorth', d.timeS) >= RICHER * valueAt(c.me, 'netWorth', d.timeS)).length
    : 0;

  // ---- What happened ----
  const top = main.parts.filter((p) => p.key !== 'other').slice(0, 2).filter((p, i) => i === 0 || p.pct >= 15);
  const teamTotal = c.allies.reduce((a, p) => a + (p.damageFrom?.find((r) => r.heroId === main.heroId)?.total ?? 0), 0);
  const focus = teamTotal > 0 ? main.total / teamTotal : 0;
  const topText = top.map((p) => (ja ? `${p.label}（${p.pct}%）` : `${p.label} (${p.pct}%)`)).join(ja ? 'と' : ' and ');
  const bars = main.healthBars.toFixed(1);
  const what = ja
    ? `敵ヒーローから受けたダメージの${main.pct}%が${main.name}で、体力ゲージ約${bars}本分です。内訳で多いのは${topText}。` +
      (focus >= FOCUSED ? `${main.name}が味方6人に与えたダメージのうち${Math.round(focus * 100)}%があなた1人に集中していました。` : '') +
      (at.length ? `${c.myDeaths.length}回のデスのうち${at.length}回が${main.name}です（${times(at, 'ja')}）。` : '')
    : `${main.pct}% of the damage you took from heroes came from ${main.name}, about ${bars} full health bars. Mostly ${topText}. ` +
      (focus >= FOCUSED ? `You took ${Math.round(focus * 100)}% of everything ${main.name} dealt to your team of six. ` : '') +
      (at.length ? `${at.length} of your ${c.myDeaths.length} deaths ${at.length === 1 ? 'was' : 'were'} to ${main.name} (${times(at, 'en')}).` : '');

  // ---- What to do ----
  const owned = new Set(c.me.items.flatMap((i) => (typeof i === 'string' || !i.enName ? [] : [i.enName])));
  const second = at[1] ?? 0;
  const useful = guard.suggest.filter((i) => i.cost <= 3200 && !i.enNames.some((n) => owned.has(n)));
  // A second death in lane leaves no souls for a 3,200 item
  const buy = (second < 10 * 60 && useful.find((i) => i.cost <= 1600)) || useful[0];
  const buyText = buy
    ? ja
      ? `同じ相手に2回倒されたら（この試合では${mmss(second)}）、次の買い物で「${buy.name}」（${buy.cost.toLocaleString('en-US')}ソウル）を買う。効果は「${buy.reason}」。`
      : `Once the same enemy has killed you twice (${mmss(second)} here), buy ${buy.name} (${buy.cost.toLocaleString('en-US')} souls) on your next shop visit. ${buy.reason}. `
    : ja
      ? '同じ相手に2回倒されたら、次の買い物は火力より耐久を優先する。'
      : 'Once the same enemy has killed you twice, put your next purchase into survivability instead of damage. ';
  const spotTexts = {
    outnumbered: ja
      ? (n: number) => `味方が先に2人以上倒れて人数で負けていた時が${n}回`
      : (n: number) => `${n} with two or more allies already down`,
    alone: ja ? (n: number) => `周りで誰も倒れていない1人の時が${n}回` : (n: number) => `${n} while you were alone`,
    deep: ja ? (n: number) => `敵陣の奥が${n}回` : (n: number) => `${n} deep in enemy territory`,
  };
  const spotFact = (['outnumbered', 'alone', 'deep'] as const)
    .filter((k) => count(k) > 0)
    .map((k) => spotTexts[k](count(k)))
    .join(ja ? '、' : ', ');
  const spotNext = {
    outnumbered: ja
      ? `味方が2人倒れたら戦いは終わりと決め、${main.name}に追われる前に自陣のタワーまで下がる。`
      : `Treat two dead allies as the end of the fight, and reach your tower before ${main.name} can chase you.`,
    alone: ja
      ? `${main.name}がマップに見えない間は、味方が助けに来られる場所でだけファームする。`
      : `While ${main.name} is missing from the map, farm only where a teammate can reach you.`,
    deep: ja
      ? `敵陣へ入る前に${main.name}の位置を確認する。見えなければ、タワーを1本取った時点で帰る。`
      : `Check where ${main.name} is before entering enemy territory. If you cannot see them, leave after one tower.`,
  }[worst];
  const weak = HERO_GUIDE_TEXT[main.heroId]?.weaknesses[0];
  const skill = main.parts.find((p) => p.text);
  const fightNext = ja
    ? `${main.name}の弱点は「${weak?.[0] ?? '1人で孤立した時'}」。${skill ? `よく受けている${skill.label}は、こういうスキルです：${skill.text}` : '遮蔽物のそばで戦い、先に撃たせない。'}`
    : `What ${main.name} players struggle with: “${weak?.[1] ?? 'being caught alone'}”. ${skill ? `The skill that hit you most, ${skill.label}: ${skill.text}` : 'Stay near cover and do not let them shoot first.'}`;

  // ---- Items or positioning ----
  let verdict: ThreatVerdict;
  let title: string;
  let why: string;
  let next: string;
  const boughtText = bought && (ja ? `「${bought.item.name}」（${mmss(bought.timeS)}）` : `${bought.item.name} (${mmss(bought.timeS)})`);
  if (at.length <= 1) {
    verdict = 'handled';
    title = ja ? `${main.name}の攻撃には対処できている` : `You handled ${main.name}`;
    why = ja
      ? `いちばんダメージを受けた相手ですが、${at.length === 0 ? '1回も倒されていません' : '倒されたのは1回だけです'}。つまり、${c.myDeaths.length >= 4 ? 'デスは特定の1人のせいではありません。原因は下の「この試合の自分の動き」で見つけられます' : '攻撃を受けても、倒される前に対応できています'}。`
      : `They hurt you the most but ${at.length === 0 ? 'never killed you' : 'killed you only once'}. ${c.myDeaths.length >= 4 ? 'No single enemy explains your deaths, so look at “What you did in this match” below' : 'You reacted before it became fatal'}.`;
    next = ja
      ? `この距離感のままで大丈夫。${main.name}のソウルが伸びてきたら、${kindName}を減らすアイテムを1つ足すと安心です。`
      : `Keep the same spacing. If ${main.name} gets rich, add one item against ${kindName}.`;
  } else if (bought && before >= 2 && after === 0 && !stoppedBefore && c.durS - bought.timeS >= PROOF_S) {
    verdict = 'handled';
    title = ja ? `${main.name}には、途中から対応できた` : `You adapted to ${main.name}`;
    why = ja
      ? `${before}回倒されましたが、${boughtText}を買った後は1回も倒されていません。つまり、対策が間に合った試合です。`
      : `They killed you ${before} times, but never again after you bought ${boughtText}. The answer came in time.`;
    next = ja
      ? `次は、2回目に倒された${mmss(second)}の後、すぐ次の買い物で買う。早いほど、その後のデスが減ります。`
      : `Next time, buy it right after the second death (${mmss(second)} here). The earlier, the fewer deaths follow.`;
  } else if (!bought || (before >= 2 && before > after)) {
    const both = bad >= Math.max(2, at.length * 0.6);
    verdict = both ? 'both' : 'build';
    title = bought
      ? ja ? `${main.name}への対策が遅かった` : `The answer to ${main.name} came late`
      : ja ? `${main.name}への対策がないまま倒され続けた` : `${main.name} kept killing you with no answer`;
    const itemFact = bought
      ? ja
        ? `${mainKind}ですが、それを防ぐ${boughtText}を買う前に${before}回倒されています。`
        : `${mainKind}, and they killed you ${before} times before you bought ${boughtText} against it.`
      : ja
        ? `${mainKind}ですが、それを防ぐ代表的なアイテムを最後まで買っていません。`
        : `${mainKind}, and you never bought one of the usual items against it.`;
    const lastDeath = mmss(Math.max(...at));
    const notTheItem = !stoppedBefore
      ? ''
      : ja
        ? `最後に倒されたのは${lastDeath}で、買うよりかなり前です。その後倒されていないのは、このアイテムのおかげとは言えません。`
        : ` Your last death to them was at ${lastDeath}, well before you bought it, so the item is not why the deaths stopped.`;
    why = both
      ? ja ? `${itemFact}さらに、${at.length}回のデスのうち、${spotFact}でした。つまり、ビルドと立ち回りの両方で減らせたデスです。` : `${itemFact} Of the ${at.length} deaths: ${spotFact}. Both items and positioning would have helped.`
      : ja ? `${itemFact}つまり、まずビルドで減らせたデスです。` : `${itemFact} Items are the first thing to fix here.`;
    why += notTheItem;
    next = bought && bought.item.cost <= (second < 10 * 60 ? 1600 : 3200)
      ? ja ? `次は、2回目に倒された${mmss(second)}の後、すぐ次の買い物で買う。` : `Next time, buy it right after the second death (${mmss(second)} here). `
      : buyText;
    if (both) next += spotNext;
  } else if (thin) {
    const both = bad >= Math.max(2, after * 0.6);
    verdict = both ? 'both' : 'build';
    title = ja ? `${main.name}への対策が序盤のまま止まっていた` : `Your answer to ${main.name} stopped at an early item`;
    why = ja
      ? `${boughtText}は買えていますが、それ以上の備えがないまま、20分以降も倒されています。${both ? `買った後のデス${after}回のうち、${spotFact}でした。` : ''}つまり、敵の火力が伸びる中盤以降に${both ? 'ビルドと立ち回りの両方で' : 'もう1つ'}備えが必要でした。`
      : `You had ${boughtText}, but added nothing more and kept dying after 20:00. ${both ? `Of the ${after} deaths after it: ${spotFact}. Both a stronger item and better positioning would have helped.` : 'Enemy damage grows, so you needed one more item from the mid game on.'}`;
    const upgrade = useful.find((i) => i.cost > 1600);
    next = upgrade
      ? ja ? `中盤のうちに「${upgrade.name}」（${upgrade.cost.toLocaleString('en-US')}ソウル）を足す。効果は「${upgrade.reason}」。` : `Add ${upgrade.name} (${upgrade.cost.toLocaleString('en-US')} souls) during the mid game. ${upgrade.reason}. `
      : ja ? '中盤の買い物を1つ、火力ではなく耐久に回す。' : 'Spend one mid-game purchase on survivability instead of damage. ';
    if (both) next += spotNext;
  } else if (after >= 2 && bad >= after / 2) {
    verdict = 'position';
    title = ja ? `${main.name}への対策は買えている。直すのは戦う場所` : `You had the item for ${main.name}. Fix where you fight`;
    why = ja
      ? `${boughtText}を買った後も${after}回倒されています。そのうち、${spotFact}でした。つまり、ビルドより立ち回りの問題です。`
      : `You still died ${after} time${after === 1 ? '' : 's'} after buying ${boughtText}. Of those: ${spotFact}. This is positioning, not your build.`;
    next = spotNext;
  } else if (richer >= at.length / 2) {
    verdict = 'position';
    title = ja ? `育った${main.name}と戦いすぎた` : `You fought a richer ${main.name} too often`;
    why = ja
      ? `${boughtText}は買えています。ただ、${at.length}回のうち${richer}回は、相手のソウルがあなたより15%以上多い時でした。つまり、装備の差で撃ち負けやすい戦いを選んでいます。`
      : `You did buy ${boughtText}. But in ${richer} of the ${at.length} deaths they had at least 15% more souls than you, so you were taking fights their gear wins.`;
    next = ja
      ? `ソウルで負けている間は、${main.name}と1対1で戦わない。味方と2人以上で狙うか、反対側のウェーブで差を縮める。`
      : `While you are behind in souls, do not duel ${main.name}. Go in with a teammate, or catch up on the opposite wave.`;
  } else {
    verdict = 'unclear';
    title = ja ? `${main.name}に、対策を買った後も倒された` : `${main.name} still killed you after you bought an answer`;
    why = ja
      ? `${boughtText}を買った後も${after}回倒されています。${after === 1 ? '1回だけでは' : '1人の時や人数で負けている時に偏ってもいないので'}、ビルドと立ち回りのどちらが原因かはデータだけでは言えません。`
      : `You still died ${after} time${after === 1 ? '' : 's'} after buying ${boughtText}. ${after === 1 ? 'One death is' : 'Few of those were alone or outnumbered, which is'} not enough to tell items from positioning.`;
    next = fightNext;
  }

  return { main, verdict, title, what: what.trim(), why, next: next.trim(), enemies };
}
