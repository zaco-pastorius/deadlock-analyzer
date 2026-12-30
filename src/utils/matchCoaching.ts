/**
 * Coaching picked from what happened in one match: when and how the player died, which fights were
 * won, what fell afterwards and how the souls moved. Needs all 12 players from the match metadata.
 * Each rule returns "what happened / why it matters / what to do next", and only the strongest are
 * shown. Thresholds were checked against 210 real matches so that no single rule dominates
 * (`npx tsx scripts/check-match-coaching.ts`).
 */
import { BUILTIN_HEROES } from '../data/heroes';
import { HERO_GUIDE_STATS } from '../data/heroGuideStats';
import { HERO_GUIDE_TEXT } from '../data/heroGuideText';
import type { HeroGuideSlot } from '../data/heroGuideTypes';
import type { MatchDeathEvent, MatchObjectiveEvent, MatchRecord } from '../types/deadlock';
import { formatSecondsMMSS } from './deadlockLogic';
import { BUILD_SLOT_LABELS, getTimingKind } from './heroGuide';

type Lang = 'ja' | 'en';
export type Phase = 'early' | 'mid' | 'late';

export interface CoachingInsight {
  id: string;
  tone: 'good' | 'improve';
  /** Insights that share a topic say similar things, so only the strongest is shown */
  topic: string;
  phase: Phase;
  score: number;
  title: string;
  what: string;
  why: string;
  next: string;
}

export interface MatchStory {
  id: string;
  title: string;
  body: string;
}

export interface MatchCoaching {
  story: MatchStory;
  best: CoachingInsight | null;
  focus: CoachingInsight | null;
  play: CoachingInsight[];
  team: CoachingInsight[];
  plan: { phase: Phase; text: string; fromHeroPlan: boolean }[];
}

const MIN = 60;
const EARLY_END_S = 10 * MIN;
const MID_END_S = 25 * MIN;
/** Deaths this close together belong to one fight */
const FIGHT_GAP_S = 15;
/** Something that falls this soon after a fight counts as won by it */
const CONVERT_S = 90;
const SPIKE = 4800;
export const DEEP = 2200;
const SHOWN_IMPROVE = 3;
const SHOWN_GOOD = 2;

const HERO_NAMES = new Map(BUILTIN_HEROES.map((h) => [h.id, h]));

export interface Death extends MatchDeathEvent {
  player: MatchRecord;
  mine: boolean;
}
export interface Fight {
  start: number;
  end: number;
  ally: Death[];
  enemy: Death[];
}
export interface Ctx {
  lang: Lang;
  me: MatchRecord;
  allies: MatchRecord[];
  enemies: MatchRecord[];
  myTeam: 0 | 1;
  won: boolean;
  durS: number;
  deaths: Death[];
  myDeaths: Death[];
  fights: Fight[];
  events: MatchObjectiveEvent[];
}
type Draft = Omit<CoachingInsight, 'id'>;
type Rule = (c: Ctx) => Draft | null;

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const mmss = (s: number) => formatSecondsMMSS(Math.round(s));
export const phaseOf = (s: number): Phase => (s < EARLY_END_S ? 'early' : s < MID_END_S ? 'mid' : 'late');
const num = (n: number) => Math.round(n).toLocaleString('en-US');
const pctOf = (part: number, whole: number) => Math.round((100 * part) / Math.max(1, whole));

export function heroNameById(id: number | null | undefined, lang: Lang): string {
  const hero = id == null ? undefined : HERO_NAMES.get(id);
  return hero ? hero[lang] : lang === 'ja' ? '敵' : 'an enemy';
}

/** First few times, so that long lists stay readable. */
export function times(list: number[], lang: Lang): string {
  const shown = list.slice(0, 3).map(mmss).join(lang === 'ja' ? '、' : ', ');
  if (list.length <= 3) return shown;
  return lang === 'ja' ? `${shown} など` : `${shown} and more`;
}

function mostCommonPhase(list: number[]): Phase {
  const count = { early: 0, mid: 0, late: 0 };
  for (const t of list) count[phaseOf(t)]++;
  return (['mid', 'late', 'early'] as const).reduce((a, b) => (count[b] > count[a] ? b : a));
}

type SnapshotValue = 'netWorth' | 'playerDamage' | 'bossDamage' | 'goldTreasure' | 'goldDeathLoss' | 'goldBreakable';

/** Value at a time, drawn as a straight line between the 3 to 5 minute snapshots. */
export function valueAt(m: MatchRecord, key: SnapshotValue, s: number): number {
  let prevT = 0;
  let prevV = 0;
  for (const snap of m.timelineSnapshots ?? []) {
    const v = snap[key] ?? 0;
    if (snap.timeStampS >= s) {
      const span = snap.timeStampS - prevT;
      return span > 0 ? prevV + ((v - prevV) * (s - prevT)) / span : v;
    }
    prevT = snap.timeStampS;
    prevV = v;
  }
  return prevV;
}

const teamAt = (team: MatchRecord[], key: SnapshotValue, s: number) => sum(team.map((p) => valueAt(p, key, s)));
const leadAt = (c: Ctx, s: number) => teamAt(c.allies, 'netWorth', s) - teamAt(c.enemies, 'netWorth', s);
const rankAt = (c: Ctx, key: SnapshotValue, s: number) =>
  1 + c.allies.filter((p) => p !== c.me && valueAt(p, key, s) > valueAt(c.me, key, s)).length;
const isDeadAt = (d: Death, s: number) => d.timeS <= s && s < d.timeS + d.respawnS;
const deadCount = (list: Death[], s: number, except?: Death) =>
  new Set(list.filter((d) => d !== except && isDeadAt(d, s)).map((d) => d.player)).size;
const allyDeaths = (c: Ctx) => c.deaths.filter((d) => d.player.team === c.myTeam);
const enemyDeaths = (c: Ctx) => c.deaths.filter((d) => d.player.team !== c.myTeam);
/** Two or more allies are down, and fewer enemies than that. */
export function isOutnumberedAt(c: Ctx, s: number, except: Death): boolean {
  const down = deadCount(allyDeaths(c), s, except);
  return down >= 2 && deadCount(enemyDeaths(c), s) < down;
}
const richest = (team: MatchRecord[]) => team.reduce((a, b) => (b.souls > a.souls ? b : a));

/** Structures the team lost, or a Mid Boss the other side claimed. */
const isLossFor = (e: MatchObjectiveEvent, team: 0 | 1) => (e.kind === 'midboss' ? e.team !== team : e.team === team);
const lossesFor = (c: Ctx, team: 0 | 1, from: number, to: number) =>
  c.events.filter((e) => e.timeS >= from && e.timeS <= to && isLossFor(e, team));
const other = (team: 0 | 1): 0 | 1 => (team === 0 ? 1 : 0);

function nameEvents(events: MatchObjectiveEvent[], lang: Lang): string {
  const parts: string[] = [];
  for (const [kind, ja, en] of [
    ['guardian', 'Guardian', 'Guardian'],
    ['walker', 'Walker', 'Walker'],
    ['midboss', 'ミッドボス', 'Mid Boss'],
  ] as const) {
    const n = events.filter((e) => e.kind === kind).length;
    if (n === 0) continue;
    if (lang === 'ja') parts.push(kind === 'midboss' ? (n > 1 ? `${ja}${n}回` : ja) : `${ja}${n}本`);
    else parts.push(kind === 'midboss' ? (n > 1 ? `the ${en} ${n} times` : `the ${en}`) : `${n} ${en}${n > 1 ? 's' : ''}`);
  }
  return parts.join(lang === 'ja' ? 'と' : ' and ');
}

function buildFights(deaths: Death[], myTeam: 0 | 1): Fight[] {
  const fights: Fight[] = [];
  for (const d of deaths) {
    let f = fights[fights.length - 1];
    if (!f || d.timeS - f.end > FIGHT_GAP_S) {
      f = { start: d.timeS, end: d.timeS, ally: [], enemy: [] };
      fights.push(f);
    }
    f.end = d.timeS;
    (d.player.team === myTeam ? f.ally : f.enemy).push(d);
  }
  return fights;
}

/** Souls held in one category over time: upgrades hand in their component. */
export function getSpikeTime(m: MatchRecord): { slot: HeroGuideSlot; timeS: number } | null {
  const changes: { t: number; slot: HeroGuideSlot; amount: number }[] = [];
  for (const item of m.items) {
    if (typeof item === 'string' || typeof item.buyTimeS !== 'number' || !item.cost) continue;
    const slot = item.slot as HeroGuideSlot;
    if (!(slot in BUILD_SLOT_LABELS)) continue;
    changes.push({ t: item.buyTimeS, slot, amount: item.cost });
    if (typeof item.soldTimeS === 'number') changes.push({ t: item.soldTimeS, slot, amount: -item.cost });
  }
  changes.sort((a, b) => a.t - b.t || a.amount - b.amount);
  const spent = { weapon: 0, vitality: 0, spirit: 0 };
  for (const { t, slot, amount } of changes) {
    spent[slot] += amount;
    if (spent[slot] >= SPIKE) return { slot, timeS: t };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Own play
// ---------------------------------------------------------------------------

const PLAY_RULES: Record<string, Rule> = {
  same_killer: (c) => {
    const by = new Map<number, number[]>();
    for (const d of c.myDeaths) if (d.killerHeroId) by.set(d.killerHeroId, [...(by.get(d.killerHeroId) ?? []), d.timeS]);
    const [id, at] = [...by].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
    if (!id || !at || at.length < 3 || at.length < c.myDeaths.length * 0.45) return null;
    const ja = c.lang === 'ja';
    const name = heroNameById(id, c.lang);
    const weak = HERO_GUIDE_TEXT[id]?.weaknesses[0];
    return {
      tone: 'improve',
      topic: 'killer',
      phase: mostCommonPhase(at),
      score: 50 + at.length * 6,
      title: ja ? `${name}に${at.length}回倒された` : `${name} killed you ${at.length} times`,
      what: ja
        ? `${c.myDeaths.length}回のデスのうち${at.length}回が${name}（${times(at, 'ja')}）。`
        : `${at.length} of your ${c.myDeaths.length} deaths were to ${name} (${times(at, 'en')}).`,
      why: ja
        ? '同じ相手を育てると、その1人が試合を動かせるようになります。逆に、この1人への対処だけでデスを大きく減らせます。'
        : 'Feeding one player lets them take over the game. Solving this single matchup would remove most of your deaths.',
      next: ja
        ? `${name}がマップに映っていない間は1人で前に出ない。${weak ? `相手の弱点は「${weak[0]}」。` : ''}対策アイテムは「敵対策」タブで確認を。`
        : `Do not step up alone while ${name} is missing from the map. ${weak ? `What ${name} players struggle with: “${weak[1]}”. ` : ''}See the Counters tab for items.`,
    };
  },

  solo_deaths: (c) => {
    const solo = c.myDeaths.filter(
      (d) => d.timeS > 8 * MIN && !d.alliesNear && !c.deaths.some((o) => o !== d && Math.abs(o.timeS - d.timeS) <= 20)
    );
    if (solo.length < 3 || solo.length < c.myDeaths.length * 0.4) return null;
    const ja = c.lang === 'ja';
    const at = solo.map((d) => d.timeS);
    return {
      tone: 'improve',
      topic: 'death-type',
      phase: mostCommonPhase(at),
      score: 46 + solo.length * 7,
      title: ja ? `1人でいるところを${solo.length}回倒された` : `Caught alone ${solo.length} times`,
      what: ja
        ? `${times(at, 'ja')}のデスは、前後20秒に敵も味方も倒れていません。集団戦ではなく、1人のところを捕まった形です。`
        : `Nobody else on either team died within 20 seconds of your deaths at ${times(at, 'en')}. These were picks, not team fights.`,
      why: ja
        ? '敵は何も失わずに1人減らせます。その後の5対6で次のタワーやキャンプまで取られやすくなります。'
        : 'The enemy removes you for free, then plays 6 against 5 for the next tower or camps.',
      next: ja
        ? 'ウェーブを押したら、敵が何人見えているか数える。2人以上見えなければ、先へ進まず自陣側のキャンプへ下がる。'
        : 'After pushing a wave, count the enemies you can see. If two or more are missing, go back to camps on your own side.',
    };
  },

  late_join: (c) => {
    const mine = c.myDeaths.filter((d) => isOutnumberedAt(c, d.timeS, d));
    if (mine.length < 3 || mine.length < c.myDeaths.length * 0.35) return null;
    const ja = c.lang === 'ja';
    const at = mine.map((d) => d.timeS);
    return {
      tone: 'improve',
      topic: 'death-type',
      phase: mostCommonPhase(at),
      score: 44 + mine.length * 6,
      title: ja ? `負けている戦いで${mine.length}回倒れた` : `Died ${mine.length} times in fights already lost`,
      what: ja
        ? `${times(at, 'ja')}は、味方がすでに2人以上倒れ、敵より人数が少ない状態でのデスでした。`
        : `At ${times(at, 'en')}, two or more allies were already dead and your team was outnumbered.`,
      why: ja
        ? '4人以下では、ほぼ勝ち返せません。生き残れば次のウェーブとタワーを守れるので、逃げるのも立派な仕事です。'
        : 'With four or fewer players the fight is rarely winnable. Staying alive lets you hold the next wave and tower.',
      next: ja
        ? '味方が2人倒れたら、その戦いは終わりと決める。スキルを逃げるために使い、自陣のタワーまで下がる。'
        : 'Treat two dead allies as the end of the fight. Use your abilities to escape and fall back to your tower.',
    };
  },

  first_down: (c) => {
    const big = c.fights.filter((f) => f.ally.length >= 2 && f.ally.length + f.enemy.length >= 4);
    const first = big.filter((f) => f.ally[0].mine);
    if (first.length < 3 || first.length < big.length * 0.35) return null;
    const lost = first.filter((f) => f.ally.length > f.enemy.length).length;
    const ja = c.lang === 'ja';
    const at = first.map((f) => f.start);
    return {
      tone: 'improve',
      topic: 'fight-position',
      phase: mostCommonPhase(at),
      score: 45 + first.length * 5 + lost * 3,
      title: ja ? `集団戦で最初に倒れたのが${first.length}回` : `First to fall in ${first.length} team fights`,
      what: ja
        ? `4人以上が倒れた集団戦${big.length}回のうち${first.length}回は、味方で最初に倒れたのがあなたでした（${times(at, 'ja')}）。${lost === first.length ? 'そのすべてで' : lost ? `そのうち${lost}回は` : 'それでも、どれも'}${lost ? '撃ち負けています' : '撃ち負けてはいません'}。`
        : `You were the first ally to die in ${first.length} of ${big.length} big fights (${times(at, 'en')}). Your team lost ${lost === first.length ? 'all' : lost || 'none'} of those.`,
      why: ja
        ? '最初の1人が倒れると、残りは5対6で戦うことになります。最初の数秒を生き残るだけで勝てる戦いが増えます。'
        : 'Once you fall, the rest fight five against six. Surviving the opening seconds alone wins more fights.',
      next: ja
        ? '敵の大技が1つ見えるまで、遮蔽物の近くで待つ。前に出る役なら、味方が2人以上すぐ後ろにいるのを見てから入る。'
        : 'Wait near cover until you see one big enemy ability. If your job is to go in, check that two allies are right behind you.',
    };
  },

  quick_redeath: (c) => {
    const again = c.myDeaths.filter((d, i) => {
      const prev = c.myDeaths[i - 1];
      return prev && d.timeS - (prev.timeS + prev.respawnS) <= 60;
    });
    if (again.length < 2) return null;
    const ja = c.lang === 'ja';
    const at = again.map((d) => d.timeS);
    return {
      tone: 'improve',
      topic: 'redeath',
      phase: mostCommonPhase(at),
      score: 44 + again.length * 9,
      title: ja ? `復活して1分以内のデスが${again.length}回` : `Died again within a minute of respawning ${again.length} times`,
      what: ja ? `${times(at, 'ja')}は、復活した直後の再デスでした。` : `Your deaths at ${times(at, 'en')} came right after a respawn.`,
      why: ja
        ? '敵はまだ近くに残っていて、体力もスキルも有利なままです。取り返しに行くほど差が広がります。'
        : 'The enemy is usually still nearby and ahead. Rushing back to get even widens the gap.',
      next: ja
        ? '復活したら、まずたまったソウルで買い物をし、自陣側のウェーブを1つ取る。味方が揃ってから前に出る。'
        : 'After a respawn, spend your souls and clear one wave on your side. Move up once your team is together.',
    };
  },

  deep_deaths: (c) => {
    const deep = c.myDeaths.filter((d) => (d.enemySideDepth ?? 0) >= DEEP);
    if (deep.length < 3 || deep.length < c.myDeaths.length * 0.5) return null;
    const ja = c.lang === 'ja';
    const at = deep.map((d) => d.timeS);
    return {
      tone: 'improve',
      topic: 'death-place',
      phase: mostCommonPhase(at),
      score: 42 + deep.length * 5,
      title: ja ? `${deep.length}回は敵陣の奥でのデス` : `${deep.length} deaths deep in enemy territory`,
      what: ja
        ? `${c.myDeaths.length}回のデスのうち${deep.length}回が、中央を大きく越えた敵側でした（${times(at, 'ja')}）。`
        : `${deep.length} of your ${c.myDeaths.length} deaths happened well past the middle of the map (${times(at, 'en')}).`,
      why: ja
        ? '敵は復活してすぐ戻れますが、味方の助けは遠い場所です。タワーを折った後に欲張ると起きやすいデスです。'
        : 'Enemies return quickly there while your help is far away. It often happens when staying too long after taking a tower.',
      next: ja
        ? '敵陣へ入る前に「何を取ったら帰るか」を1つ決める。取れたら、倒せそうな敵がいても一度下がる。'
        : 'Before entering, decide the one thing you will take. Once you have it, leave even if a kill looks close.',
    };
  },

  home_deaths: (c) => {
    const home = c.myDeaths.filter((d) => d.timeS > EARLY_END_S && (d.enemySideDepth ?? 0) <= -DEEP);
    if (home.length < 4 || home.length < c.myDeaths.length * 0.6) return null;
    const ja = c.lang === 'ja';
    const at = home.map((d) => d.timeS);
    return {
      tone: 'improve',
      topic: 'death-place',
      phase: mostCommonPhase(at),
      score: 38 + home.length * 4,
      title: ja ? `${home.length}回は自陣で守りながらのデス` : `${home.length} deaths while defending your own side`,
      what: ja
        ? `10分以降、自陣の深い位置で${home.length}回倒れています（${times(at, 'ja')}）。攻めすぎではなく、守りで崩れた形です。`
        : `After 10:00 you died ${home.length} times deep on your own side (${times(at, 'en')}). You were not overextending; the defence broke.`,
      why: ja
        ? '守る側が1人倒れると、そのままタワーが折られます。人数が足りないなら、タワー1本より生き残る方が得です。'
        : 'When a defender dies the tower falls anyway. If you are outnumbered, your life is worth more than one tower.',
      next: ja
        ? '守りは「敵と同じ人数が揃ってから」。揃わなければ、そのタワーは諦めて反対側のウェーブを押し返す。'
        : 'Defend only with equal numbers. Otherwise give up that tower and push the wave on the other side.',
    };
  },

  costly_deaths: (c) => {
    const costly = c.myDeaths
      .map((d) => ({ d, lost: lossesFor(c, c.myTeam, d.timeS, d.timeS + 60) }))
      .filter((x) => x.lost.some((e) => e.kind !== 'guardian'));
    if (costly.length < 2) return null;
    const lost = [...new Set(costly.flatMap((x) => x.lost))];
    const ja = c.lang === 'ja';
    const at = costly.map((x) => x.d.timeS);
    return {
      tone: 'improve',
      topic: 'death-cost',
      phase: mostCommonPhase(at),
      score: 46 + costly.length * 9,
      title: ja ? 'デスの直後に大きなものを取られた' : 'Big losses came right after your deaths',
      what: ja
        ? `${times(at, 'ja')}のデスから1分以内に、${nameEvents(lost, 'ja')}を取られています。`
        : `Within a minute of your deaths at ${times(at, 'en')}, the enemy took ${nameEvents(lost, 'en')}.`,
      why: ja
        ? 'Walkerは敵全員のソウルと装備1枠に、ミッドボスは次の攻めにつながります。デスの重さは、同じ1回でも時間と場所で変わります。'
        : 'A Walker gives the enemy team souls and an item slot; the Mid Boss powers their next push. When you die matters as much as how often.',
      next: ja
        ? 'Walkerが削られている時とミッドボスの周りに敵がいる時は、1人で仕掛けない。味方が揃うまで生きて待つ。'
        : 'While a Walker is under attack or enemies are near the Mid Boss, never fight alone. Stay alive until your team arrives.',
    };
  },

  dropped_souls: (c) => {
    const lost = valueAt(c.me, 'goldDeathLoss', c.durS);
    if (lost < 2500 || c.myDeaths.length < 3) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'souls',
      phase: mostCommonPhase(c.myDeaths.map((d) => d.timeS)),
      score: 34 + Math.min(30, lost / 200),
      title: ja ? `デスで${num(lost)}ソウルを落とした` : `Dropped ${num(lost)} souls by dying`,
      what: ja
        ? `${c.myDeaths.length}回のデスで、まだ確定していなかったソウルを合計${num(lost)}落としています。`
        : `Your ${c.myDeaths.length} deaths cost ${num(lost)} unsecured souls in total.`,
      why: ja
        ? `800ソウルのアイテム約${Math.floor(lost / 800)}個分です。キャンプや木箱のソウルは、買い物をするまで落とす危険があります。`
        : `That is about ${Math.floor(lost / 800)} items worth 800 souls. Camp and crate souls stay at risk until you spend them.`,
      next: ja
        ? 'キャンプを2〜3つ回ったら、戦う前に一度買い物をする。大きい買い物の直前ほど、戦いを避ける。'
        : 'After two or three camps, shop before you fight. Avoid fights most when you are about to afford a big item.',
    };
  },

  death_burst: (c) => {
    let best: Death[] = [];
    for (const d of c.myDeaths) {
      const run = c.myDeaths.filter((o) => o.timeS >= d.timeS && o.timeS <= d.timeS + 5 * MIN);
      if (run.length > best.length) best = run;
    }
    if (best.length < 3 || best.length < c.myDeaths.length * 0.5) return null;
    const from = best[0].timeS;
    const to = best[best.length - 1].timeS;
    const down = sum(best.map((d) => d.respawnS));
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'redeath',
      phase: phaseOf(from),
      score: 40 + best.length * 7,
      title: ja ? `${mmss(from)}〜${mmss(to)}に${best.length}回続けて倒れた` : `${best.length} deaths in a row, ${mmss(from)}–${mmss(to)}`,
      what: ja
        ? `全${c.myDeaths.length}回のデスのうち${best.length}回がこの時間に固まり、合わせて${Math.round(down)}秒間、復活を待っていました。`
        : `${best.length} of your ${c.myDeaths.length} deaths came in this window, costing ${Math.round(down)} seconds of respawn time.`,
      why: ja
        ? 'ほかの時間は安定していました。毎分気をつけるより、崩れ始めた時に立て直す方が効果があります。'
        : 'You were stable the rest of the game, so learning to reset when things go wrong pays off more than playing scared.',
      next: ja
        ? '続けて2回倒れたら、次の2分は戦わない。自陣側のウェーブとキャンプだけ取り、装備を1つ増やしてから戻る。'
        : 'After two deaths in a row, skip fights for two minutes. Take safe waves and camps, and return with one more item.',
    };
  },

  souls_stall: (c) => {
    const snaps = (c.me.timelineSnapshots ?? []).filter((s) => s.timeStampS >= 9 * MIN);
    let worst: { from: number; to: number; mine: number; avg: number } | null = null;
    for (let i = 1; i < snaps.length; i++) {
      const [from, to] = [snaps[i - 1].timeStampS, snaps[i].timeStampS];
      if (to - from < 150 || to > 35 * MIN) continue;
      const mins = (to - from) / MIN;
      const mine = (valueAt(c.me, 'netWorth', to) - valueAt(c.me, 'netWorth', from)) / mins;
      const mates = c.allies.filter((p) => p !== c.me);
      const avg = (teamAt(mates, 'netWorth', to) - teamAt(mates, 'netWorth', from)) / mins / Math.max(1, mates.length);
      if (!worst || mine / avg < worst.mine / worst.avg) worst = { from, to, mine, avg };
    }
    if (!worst || worst.mine > worst.avg * 0.6) return null;
    const { from, to, mine, avg } = worst;
    const died = c.myDeaths.filter((d) => d.timeS >= from && d.timeS <= to).length;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'souls',
      phase: phaseOf(from),
      score: 38 + (1 - mine / avg) * 45,
      title: ja ? `${Math.round(from / MIN)}〜${Math.round(to / MIN)}分にソウルが止まった` : `Your souls stalled from ${Math.round(from / MIN)} to ${Math.round(to / MIN)} min`,
      what: ja
        ? `この間の伸びは1分あたり${num(mine)}。ほかの味方の平均は${num(avg)}でした。${died ? `同じ時間に${died}回倒れています。` : '倒れてはいないので、移動や待ち時間が長かったと考えられます。'}`
        : `You gained ${num(mine)} per minute; your teammates averaged ${num(avg)}. ${died ? `You died ${died} time${died > 1 ? 's' : ''} in that window.` : 'You did not die, so the time likely went into walking or waiting.'}`,
      why: ja
        ? `この区間だけで約${num(((avg - mine) * (to - from)) / MIN)}ソウルの差がつきました。装備が遅れると、次の集団戦で力負けします。`
        : `This window alone put you about ${num(((avg - mine) * (to - from)) / MIN)} souls behind, so your items arrive late to the next fight.`,
      next: ja
        ? died
          ? '倒れた後は戦いに戻るより先に、いちばん近いウェーブを取る。ウェーブは30秒以内に次が来るので、確実に取り返せる。'
          : '戦いを待つ間は立ち止まらず、近くのウェーブかキャンプを1つ取る。「次にどこで何を取るか」を先に決めて動く。'
        : died
          ? 'After dying, take the nearest wave before looking for a fight. A new wave comes at least every 30 seconds, so it is the surest way back.'
          : 'Never stand still waiting for a fight: take one nearby wave or camp, and decide your next stop before you finish it.',
    };
  },

  few_crates: (c) => {
    const crates = valueAt(c.me, 'goldBreakable', c.durS);
    const others = c.allies.filter((p) => p !== c.me).map((p) => valueAt(p, 'goldBreakable', c.durS));
    const avg = sum(others) / Math.max(1, others.length);
    if (c.durS < 20 * MIN || avg < 1500 || crates > avg * 0.45) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'crates',
      phase: 'mid',
      score: 36 + Math.min(16, (avg - crates) / 200),
      title: ja ? '木箱と黄金像をあまり壊していない' : 'You skipped most crates and statues',
      what: ja
        ? `木箱や黄金像から得たのは${num(crates)}ソウル。ほかの味方の平均は${num(avg)}でした。`
        : `You earned ${num(crates)} souls from crates and statues. Your teammates averaged ${num(avg)}.`,
      why: ja
        ? `差の${num(avg - crates)}ソウルは、戦わず、敵とも取り合わずに拾えた分です。移動のついでに取れるので、時間もほとんどかかりません。`
        : `The ${num(avg - crates)} difference needed no fight. You can collect it while walking, at almost no cost in time.`,
      next: ja
        ? 'レーンを移るときは、建物の中や路地を通って途中の木箱を殴る。2〜3個壊してから次のウェーブに着くのが目安。'
        : 'When changing lanes, go through buildings and alleys and hit crates on the way. Aim for two or three per trip.',
    };
  },

  crates_good: (c) => {
    const crates = valueAt(c.me, 'goldBreakable', c.durS);
    const others = c.allies.filter((p) => p !== c.me).map((p) => valueAt(p, 'goldBreakable', c.durS));
    const avg = sum(others) / Math.max(1, others.length);
    if (c.durS < 20 * MIN || crates < 3000 || crates < avg * 1.7) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'good',
      topic: 'crates',
      phase: 'mid',
      score: 32 + Math.min(20, (crates - avg) / 250),
      title: ja ? '移動中のソウル回収がうまい' : 'Great at picking up souls on the move',
      what: ja
        ? `木箱と黄金像から${num(crates)}ソウル。ほかの味方の平均${num(avg)}を大きく上回りました。`
        : `${num(crates)} souls from crates and statues, far above your teammates’ average of ${num(avg)}.`,
      why: ja ? '戦わずに装備を早められる、安定した稼ぎ方です。' : 'It speeds up your items without risking a fight.',
      next: ja
        ? '木箱が復活する時間（2分45秒）を目安に、同じ道をもう一度通る。戦いが始まったら途中でもやめて合流する。'
        : 'They respawn after 2:45, so plan to pass the same route again. Drop it and join when a fight starts.',
    };
  },

  spike_late: (c) => spikeRule(c, 'late'),
  spike_early: (c) => spikeRule(c, 'early'),

  shopping_gap: (c) => {
    const buys = c.me.items
      .flatMap((i) => (typeof i === 'object' && typeof i.buyTimeS === 'number' ? [i.buyTimeS] : []))
      .filter((t) => t > 0)
      .sort((a, b) => a - b);
    let gap = { from: 0, to: 0 };
    for (let i = 1; i < buys.length; i++) {
      if (buys[i - 1] >= 5 * MIN && buys[i] - buys[i - 1] > gap.to - gap.from) gap = { from: buys[i - 1], to: buys[i] };
    }
    const earned = valueAt(c.me, 'netWorth', gap.to) - valueAt(c.me, 'netWorth', gap.from);
    const died = c.myDeaths.filter((d) => d.timeS > gap.from && d.timeS < gap.to).length;
    if (gap.to - gap.from < 6 * MIN || earned < 4000 || gap.from > 30 * MIN) return null;
    const ja = c.lang === 'ja';
    const len = Math.floor((gap.to - gap.from) / MIN);
    return {
      tone: 'improve',
      topic: 'items',
      phase: phaseOf(gap.from),
      score: 38 + len * 2 + died * 4,
      title: ja ? `${len}分間、買い物をしていない` : `${len} minutes without buying anything`,
      what: ja
        ? `${mmss(gap.from)}から${mmss(gap.to)}まで購入がなく、その間に約${num(earned)}ソウル増えています。${died ? `この間に${died}回倒れました。` : ''}`
        : `You bought nothing from ${mmss(gap.from)} to ${mmss(gap.to)} while gaining about ${num(earned)} souls.${died ? ` You died ${died} time${died > 1 ? 's' : ''} in between.` : ''}`,
      why: ja
        ? '持っているだけのソウルでは強くなりません。同じソウルの敵と戦っても、装備の分だけ負けます。'
        : 'Unspent souls give you nothing, so you fight at a disadvantage against an enemy with the same total.',
      next: ja
        ? '高いアイテムを待つ間も、その素材になる安いアイテムを先に買う。素材の値段は完成品から引かれるので損をしない。'
        : 'While saving for a big item, buy its cheaper component first. Its price is deducted from the final item, so nothing is wasted.',
    };
  },

  damage_fade: (c) => {
    const s = damageHalves(c);
    if (!s || s.first - s.second < 7) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'damage',
      phase: 'late',
      score: 34 + (s.first - s.second) * 2,
      title: ja ? '後半になるほど火力が落ちた' : 'Your damage faded in the second half',
      what: ja
        ? `ヒーローへのダメージは、前半はチームの${s.first}%、後半は${s.second}%でした。`
        : `You dealt ${s.first}% of your team’s hero damage in the first half and ${s.second}% in the second.`,
      why: ja
        ? '敵が耐久や対策の装備を買い始めると、序盤と同じ当て方では通りにくくなります。戦いに着くのが遅い場合にも起きます。'
        : 'Once enemies buy defences, what worked early stops working. Arriving late to fights has the same effect.',
      next: ja
        ? '20分を過ぎたら、敵が買った防御に合わせて装備を1つ変える。集団戦が始まりそうなら、ウェーブを押して先に着いておく。'
        : 'After 20:00, change one item to answer the defences they bought. When a fight is coming, push a wave and get there first.',
    };
  },

  damage_rise: (c) => {
    const s = damageHalves(c);
    if (!s || s.second - s.first < 7 || s.second < 18) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'good',
      topic: 'damage',
      phase: 'late',
      score: 34 + (s.second - s.first) * 2,
      title: ja ? '後半ほど火力が伸びた' : 'Your damage grew as the game went on',
      what: ja
        ? `ヒーローへのダメージは、前半のチームの${s.first}%から後半は${s.second}%に伸びました。`
        : `Your share of team hero damage rose from ${s.first}% in the first half to ${s.second}% in the second.`,
      why: ja
        ? '装備が力になり、集団戦で撃ち続けられています。後半の主役はあなたでした。'
        : 'Your items paid off and you kept dealing damage in fights. You carried the second half.',
      next: ja
        ? '後半に強い分、25分以降の1デスが重くなる。大きな戦いの前は1人でウェーブを取りに行かず、味方の近くにいる。'
        : 'That makes each death after 25:00 costlier. Stay near your team before big fights instead of farming alone.',
    };
  },

  rank_drop: (c) => {
    const [from, to] = [rankAt(c, 'netWorth', 9 * MIN), rankAt(c, 'netWorth', c.durS)];
    if (c.durS < 20 * MIN || to - from < 3) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'rank',
      phase: 'mid',
      score: 36 + (to - from) * 6,
      title: ja ? '序盤の貯金を中盤で失った' : 'Your early lead faded in the mid game',
      what: ja
        ? `ソウルは9分の時点でチーム${from}位でしたが、終了時は${to}位でした。`
        : `You were #${from} in souls on your team at 9:00 and #${to} at the end.`,
      why: ja
        ? 'レーンの戦い方はできています。差がついたのは、レーンが終わった後の動き方です。'
        : 'Your laning works. The gap opened after the lanes broke up.',
      next: ja
        ? 'レーンが終わったら「ウェーブを押す → 近くのキャンプ → 味方に合流」を1周として回す。どこへ行くか迷ったら、まずウェーブ。'
        : 'After laning, repeat one loop: push a wave, take a nearby camp, join your team. When unsure, go to a wave.',
    };
  },

  rank_rise: (c) => {
    const [from, to] = [rankAt(c, 'netWorth', 9 * MIN), rankAt(c, 'netWorth', c.durS)];
    if (c.durS < 20 * MIN || from - to < 3) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'good',
      topic: 'rank',
      phase: 'mid',
      score: 38 + (from - to) * 6,
      title: ja ? '出遅れから立て直した' : 'You recovered from a slow start',
      what: ja
        ? `ソウルは9分の時点でチーム${from}位でしたが、終了時は${to}位まで上げました。`
        : `You climbed from #${from} in souls on your team at 9:00 to #${to} at the end.`,
      why: ja
        ? 'レーンで負けても、その後の稼ぎ方で取り返せる証拠です。'
        : 'It shows you can make up for a lost lane with what you do afterwards.',
      next: ja
        ? 'あとは序盤の差を小さくするだけ。不利なレーンでは倒そうとせず、ウェーブを取りきることだけを目標にする。'
        : 'Now shrink the early gap. In a losing lane, forget kills and aim only to collect every wave.',
    };
  },

  lane_no_tower: (c) => {
    const lane = laneDiff(c);
    if (!lane || lane.diff < 1500) return null;
    const tower = c.events.find((e) => e.kind === 'guardian' && e.team !== c.myTeam && e.lane === c.me.assignedLane);
    const own = c.events.find((e) => e.kind === 'guardian' && e.team === c.myTeam && e.lane === c.me.assignedLane);
    if (tower && tower.timeS <= 12 * MIN) return null;
    if (!tower && !own) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'lane',
      phase: 'early',
      score: 44 + Math.min(18, lane.diff / 250),
      title: ja ? 'レーンで勝ったのにタワーが遅い' : 'You won lane but the tower fell late',
      what: ja
        ? `9分の時点で対面より${num(lane.diff)}ソウル多かったのに、相手のGuardianを折ったのは${tower ? mmss(tower.timeS) : '最後までありませんでした'}${tower ? 'でした' : ''}。`
        : `You were ${num(lane.diff)} souls ahead of the opposing lane at 9:00, but their Guardian ${tower ? `only fell at ${mmss(tower.timeS)}` : 'never fell'}.`,
      why: ja
        ? 'ソウルの差は時間が経つと薄まります。Guardianはチームに1,375ソウルが入り、折れば自由に動けるようになります。'
        : 'A soul lead fades with time. A Guardian pays your team 1,375 souls and frees you to move around the map.',
      next: ja
        ? '対面を倒すか帰らせたら、追わずにウェーブと一緒にGuardianを削る。10分までに折るのを目標にする。'
        : 'When you kill or force out your opponent, hit the Guardian with your wave instead of chasing. Aim to take it by 10:00.',
    };
  },

  lane_converted: (c) => {
    const lane = laneDiff(c);
    const tower = c.events.find((e) => e.kind === 'guardian' && e.team !== c.myTeam && e.lane === c.me.assignedLane);
    if (!lane || lane.diff < 1500 || !tower || tower.timeS > 9.5 * MIN) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'good',
      topic: 'lane',
      phase: 'early',
      score: 38 + Math.min(18, lane.diff / 250),
      title: ja ? 'レーンの勝ちをタワーにつなげた' : 'You turned a winning lane into a tower',
      what: ja
        ? `対面より${num(lane.diff)}ソウル多く稼ぎ、相手のGuardianを${mmss(tower.timeS)}に折りました。`
        : `You out-earned the opposing lane by ${num(lane.diff)} souls and their Guardian fell at ${mmss(tower.timeS)}.`,
      why: ja
        ? 'Guardianを早く折るほど、ほかのレーンを助けたりオブジェクトへ行ったりできる時間が増えます。'
        : 'The earlier it falls, the more time you have to help other lanes and take objectives.',
      next: ja
        ? '折った後は、次のウェーブを押してから負けているレーンへ行く。3人になれば、そこのタワーも折りやすい。'
        : 'Next, push one more wave, then visit a losing lane. Three players make that tower fall too.',
    };
  },

  hard_matchup: (c) => {
    const lane = laneDiff(c);
    const stats = HERO_GUIDE_STATS[c.me.heroId ?? 0];
    if (!lane || !stats) return null;
    const bad = stats.weakVs.find((w) => w.diff <= -1 && lane.foes.some((f) => f.heroId === w.id));
    if (!bad || Math.abs(lane.diff) < 800) return null;
    const ja = c.lang === 'ja';
    const me = heroNameById(c.me.heroId, c.lang);
    const foe = heroNameById(bad.id, c.lang);
    const weak = HERO_GUIDE_TEXT[bad.id]?.weaknesses[0];
    const good = lane.diff > 0;
    return {
      tone: good ? 'good' : 'improve',
      topic: 'lane',
      phase: 'early',
      score: 46 + Math.min(14, Math.abs(lane.diff) / 300),
      title: good
        ? ja ? `苦手な${foe}にレーンで勝った` : `You beat ${foe}, a hard matchup, in lane`
        : ja ? `苦手な${foe}とのレーンで差をつけられた` : `${foe} is a hard matchup and it showed in lane`,
      what: ja
        ? `実戦データで${me}は${foe}がいると勝率が下がります。9分の時点のソウル差は${lane.diff > 0 ? '+' : '−'}${num(Math.abs(lane.diff))}でした。`
        : `In real matches ${me} wins less often against ${foe}. The lane was ${lane.diff > 0 ? '+' : '−'}${num(Math.abs(lane.diff))} souls at 9:00.`,
      why: good
        ? ja ? '相性の悪い相手に差をつけたので、数字以上に価値のあるレーンです。' : 'Winning a bad matchup is worth more than the number suggests.'
        : ja ? '腕だけの問題ではなく、もともと不利な組み合わせです。勝つことより、差を広げないことが目標になります。' : 'This is not only about skill; the matchup is unfavourable. Aim to limit the gap, not to win.',
      next: good
        ? ja ? 'どうやって勝てたか（距離の取り方、スキルを使った順番）を覚えておき、次も同じ形を作る。' : 'Remember what worked (your spacing, the order of your abilities) and recreate it next time.'
        : ja
          ? `ウェーブだけ取って、撃ち合いは避ける。${weak ? `仕掛けるなら相手の弱点「${weak[0]}」を突ける時だけ。` : ''}`
          : `Collect waves and avoid trades. ${weak ? `Fight only when you can use what ${foe} players struggle with: “${weak[1]}”.` : ''}`,
    };
  },

  hero_timing: (c) => {
    const stats = HERO_GUIDE_STATS[c.me.heroId ?? 0];
    if (!stats || c.won) return null;
    const kind = getTimingKind(stats.winByLength);
    const early = kind === 'early' && c.durS >= 38 * MIN;
    const late = kind === 'late' && c.durS <= 28 * MIN;
    if (!early && !late) return null;
    const ja = c.lang === 'ja';
    const me = heroNameById(c.me.heroId, c.lang);
    const len = Math.round(c.durS / MIN);
    return {
      tone: 'improve',
      topic: 'hero',
      phase: early ? 'mid' : 'early',
      score: 48,
      title: early
        ? ja ? `${me}には長すぎる試合だった` : `The game ran too long for ${me}`
        : ja ? `${me}が強くなる前に終わった` : `It ended before ${me} came online`,
      what: early
        ? ja ? `${me}は短い試合ほど勝率が高いヒーローです。この試合は${len}分まで続きました。` : `${me} wins more in shorter matches. This one lasted ${len} minutes.`
        : ja ? `${me}は長い試合ほど勝率が高いヒーローです。この試合は${len}分で終わりました。` : `${me} wins more in longer matches. This one ended after ${len} minutes.`,
      why: early
        ? ja ? '時間が経つほど、後半に強い敵ヒーローとの差が埋まります。有利な時間のうちに終わらせる動きが必要です。' : 'Every minute lets late-game heroes catch up. You need to use your strong window to finish.'
        : ja ? '強い時間に入る前に押し切られました。序盤は勝つより「大きく負けない」ことが大事です。' : 'You were overrun before your strong window. Early on, not losing badly matters more than winning.',
      next: early
        ? ja ? '戦いに勝ったらキャンプへ戻らず、そのままWalkerかミッドボスへ行こうと味方に声をかける。' : 'After winning a fight, ping a Walker or the Mid Boss instead of going back to camps.'
        : ja ? '最初の15分は1人で前に出ない。タワーの近くでウェーブを受け、装備が揃うまで時間を稼ぐ。' : 'For the first 15 minutes do not step up alone. Take waves near your tower and buy time for your items.',
    };
  },

  late_mistake: (c) => {
    const last = c.myDeaths[c.myDeaths.length - 1];
    if (c.won || !last || c.durS < 28 * MIN || c.durS - last.timeS > 90) return null;
    const fight = c.fights.find((f) => last.timeS >= f.start && last.timeS <= f.end);
    if (!fight || !fight.ally[0].mine) return null;
    const before = leadAt(c, fight.start - 30) / Math.max(1, teamAt(c.enemies, 'netWorth', fight.start - 30));
    if (before < -0.12) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'death-cost',
      phase: 'late',
      score: 72,
      title: ja ? '最後の戦いで先に倒れた' : 'You fell first in the deciding fight',
      what: ja
        ? `${mmss(last.timeS)}に味方で最初に倒れ、その${Math.round(c.durS - last.timeS)}秒後に試合が終わりました。それまでソウルはほぼ互角か、追いつける差でした。`
        : `You died first at ${mmss(last.timeS)} and the match ended ${Math.round(c.durS - last.timeS)} seconds later. Until then souls were close enough to win.`,
      why: ja
        ? `終盤は復活に${Math.round(last.respawnS)}秒かかりました。1回のデスで、守りに戻る前に試合が終わります。`
        : `Your respawn took ${Math.round(last.respawnS)} seconds. Late in the game one death is enough to end it.`,
      next: ja
        ? '30分を過ぎたら、全員が揃うまで戦わない。先に見つかりやすい場所を歩かず、味方の後ろから入る。'
        : 'After 30:00, do not fight until everyone is together. Avoid walking in front, and enter behind your teammates.',
    };
  },

  long_life: (c) => {
    let best = { from: 0, to: 0 };
    let from = 0;
    for (const d of [...c.myDeaths, { timeS: c.durS, respawnS: 0 }]) {
      if (d.timeS - from > best.to - best.from) best = { from, to: d.timeS };
      from = d.timeS + d.respawnS;
    }
    const len = Math.floor((best.to - best.from) / MIN);
    if (len < 13 || c.myDeaths.length === 0) return null;
    const ja = c.lang === 'ja';
    const gained = valueAt(c.me, 'netWorth', best.to) - valueAt(c.me, 'netWorth', best.from);
    return {
      tone: 'good',
      topic: 'survival',
      phase: phaseOf(best.from),
      score: 26 + len,
      title: ja ? `${len}分間、一度も倒れなかった` : `${len} minutes without dying`,
      what: ja
        ? `${mmss(best.from)}から${mmss(best.to)}まで生き続け、その間に${num(gained)}ソウルを稼ぎました。`
        : `You stayed alive from ${mmss(best.from)} to ${mmss(best.to)} and gained ${num(gained)} souls.`,
      why: ja
        ? '倒れなければウェーブもタワーも取り続けられます。味方にとっても、常に人数が揃っている状態です。'
        : 'Alive, you keep collecting waves and towers, and your team is never a player short.',
      next: ja
        ? 'この時間に何を見て引いていたかを思い出し、ほかの時間でも同じ判断をする。'
        : 'Recall what made you back off during that stretch, and use the same judgement the rest of the game.',
    };
  },

  deathless: (c) => {
    if (c.myDeaths.length > 0 || c.durS < 15 * MIN) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'good',
      topic: 'survival',
      phase: 'late',
      score: 90,
      title: ja ? '一度も倒れなかった' : 'You never died',
      what: ja ? `${Math.round(c.durS / MIN)}分の試合でデス0でした。` : `Zero deaths in ${Math.round(c.durS / MIN)} minutes.`,
      why: ja ? '敵に1ソウルも渡さず、復活待ちの時間もありません。' : 'You gave the enemy nothing and lost no time to respawns.',
      next: ja ? '次は、死なない範囲でもう一歩前へ。味方が先に入った戦いでは、早めにスキルを使ってもよい。' : 'Next, step a little further forward. When allies go in first, you can afford to use abilities sooner.',
    };
  },

  good_trades: (c) => {
    const list = c.myDeaths.filter((d) => d.timeS > 8 * MIN);
    const traded = list.filter((d) => enemyDeaths(c).filter((e) => Math.abs(e.timeS - d.timeS) <= 15).length >= 2);
    if (list.length < 4 || traded.length < list.length * 0.6) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'good',
      topic: 'death-type',
      phase: mostCommonPhase(traded.map((d) => d.timeS)),
      score: 36 + traded.length * 4,
      title: ja ? 'デスが無駄になっていない' : 'Your deaths were not wasted',
      what: ja
        ? `8分以降のデス${list.length}回のうち${traded.length}回は、前後15秒に敵が2人以上倒れています。`
        : `In ${traded.length} of your ${list.length} deaths after 8:00, two or more enemies fell within 15 seconds.`,
      why: ja
        ? '1人で捕まったのではなく、味方と戦って交換できています。人数で得をしていれば、デスの数だけを気にする必要はありません。'
        : 'You fell in real fights, not to picks. When the trade favours your team, the death count alone means little.',
      next: ja
        ? '交換した後は、残った味方と一緒にタワーへ。先に倒れた時も、狙ってほしい場所をピンで伝える。'
        : 'After a trade, have the survivors hit a tower. Even while dead, ping what they should take.',
    };
  },

  ace_hunter: (c) => {
    const ace = richest(c.enemies);
    const at = c.deaths.filter((d) => d.player === ace && d.killerHeroId === c.me.heroId).map((d) => d.timeS);
    if (at.length < 3) return null;
    const ja = c.lang === 'ja';
    const name = heroNameById(ace.heroId, c.lang);
    return {
      tone: 'good',
      topic: 'kills',
      phase: mostCommonPhase(at),
      score: 44 + at.length * 6,
      title: ja ? `敵の稼ぎ頭${name}を${at.length}回倒した` : `You killed their richest player ${at.length} times`,
      what: ja
        ? `敵でいちばんソウルを持つ${name}を、${times(at, 'ja')}に倒しました。`
        : `You killed ${name}, the enemy with the most souls, at ${times(at, 'en')}.`,
      why: ja ? '敵の火力の中心が減ると、残りの戦いは一気に楽になります。同じ1キルでも価値の高いキルです。' : 'Without their main source of damage the rest of the fight is easy, so these are the most valuable kills.',
      next: ja ? `${name}を倒した直後の30秒は攻め時。ウェーブを押してタワーかミッドボスへ。` : `The 30 seconds after ${name} dies are your window: push a wave into a tower or go to the Mid Boss.`,
    };
  },

  steadied: (c) => {
    const early = c.myDeaths.filter((d) => d.timeS < EARLY_END_S).length;
    const later = c.myDeaths.length - early;
    if (early < 3 || later > 2 || c.durS < 22 * MIN) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'good',
      topic: 'survival',
      phase: 'mid',
      score: 48,
      title: ja ? '苦しい序盤から落ち着きを取り戻した' : 'You settled down after a rough start',
      what: ja
        ? `最初の10分で${early}回倒れましたが、その後${Math.round((c.durS - EARLY_END_S) / MIN)}分間は${later}回だけでした。`
        : `You died ${early} times in the first 10 minutes, then only ${later} in the next ${Math.round((c.durS - EARLY_END_S) / MIN)}.`,
      why: ja ? '崩れた後に無理をしないのは、いちばん難しい判断の1つです。' : 'Not forcing things after a bad start is one of the hardest skills.',
      next: ja ? '序盤は、体力が半分を切ったらタワーの後ろへ下がる。これだけで最初のデスが1つ減る。' : 'Early on, step behind your tower below half health. That alone removes one of those deaths.',
    };
  },

  early_deaths: (c) => {
    const at = c.myDeaths.filter((d) => d.timeS < EARLY_END_S).map((d) => d.timeS);
    if (at.length < 3) return null;
    const ja = c.lang === 'ja';
    const lane = laneDiff(c);
    return {
      tone: 'improve',
      topic: 'lane',
      phase: 'early',
      score: 40 + at.length * 6,
      title: ja ? `最初の10分で${at.length}回倒れた` : `${at.length} deaths in the first 10 minutes`,
      what: ja
        ? `${times(at, 'ja')}に倒れています。${lane ? `9分の対面とのソウル差は${lane.diff >= 0 ? '+' : '−'}${num(Math.abs(lane.diff))}でした。` : ''}`
        : `You died at ${times(at, 'en')}. ${lane ? `The lane was ${lane.diff >= 0 ? '+' : '−'}${num(Math.abs(lane.diff))} souls at 9:00.` : ''}`,
      why: ja
        ? '序盤の復活は早くても、その間のウェーブと、倒された分のソウルが相手に入ります。相手の装備が1つ早く完成します。'
        : 'Respawns are short early, but the enemy gets your bounty and the waves you miss, so their next item comes sooner.',
      next: ja
        ? '1回倒れたら、次は回復できる800ソウルのアイテムを買ってから戻る。体力が半分なら、ウェーブが来ても前に出ない。'
        : 'After the first death, buy an 800-soul healing item before returning. At half health, do not step up even for a wave.',
    };
  },

  siege_leader: (c) => {
    const team = teamAt(c.allies, 'bossDamage', c.durS);
    const share = pctOf(valueAt(c.me, 'bossDamage', c.durS), team);
    if (team < 8000 || share < 32) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'good',
      topic: 'siege',
      phase: 'late',
      score: 24 + share * 0.6,
      title: ja ? `タワー削りの${share}%を担当した` : `You did ${share}% of the tower damage`,
      what: ja ? `6人チームなので、平均は1人17%ほど。その約${(share / 17).toFixed(1)}倍です。` : `An even split is about 17% each, so you did roughly ${(share / 17).toFixed(1)} times your part.`,
      why: ja ? 'この試合に勝つ条件はタワーを折ることです。キル数に出ない、大きな貢献です。' : 'Matches are won by destroying structures. This is a big contribution that the kill count hides.',
      next: ja ? '1人で削る時は、敵が3人以上反対側に見えている間だけ。見えなくなったら途中でも離れる。' : 'When sieging alone, stay only while three or more enemies are visible elsewhere. Leave once they vanish.',
    };
  },
};

function spikeRule(c: Ctx, side: 'early' | 'late'): Draft | null {
  const mine = getSpikeTime(c.me);
  const usual = HERO_GUIDE_STATS[c.me.heroId ?? 0]?.spikes.find((s) => s.slot === mine?.slot);
  if (!mine || !usual) return null;
  const at = mine.timeS / MIN;
  const diff = at - usual.minute;
  if (side === 'late' ? diff < 4 : diff > -3) return null;
  const ja = c.lang === 'ja';
  const me = heroNameById(c.me.heroId, c.lang);
  const slot = BUILD_SLOT_LABELS[mine.slot][ja ? 0 : 1];
  const late = side === 'late';
  return {
    tone: late ? 'improve' : 'good',
    topic: 'items',
    phase: at < 10 ? 'early' : 'mid',
    score: 38 + Math.min(20, Math.abs(diff) * 3),
    title: late
      ? ja ? `4,800ソウルの節目が${Math.round(diff)}分遅い` : `Your 4,800 spike came ${Math.round(diff)} minutes late`
      : ja ? `4,800ソウルの節目が${Math.round(-diff)}分早い` : `Your 4,800 spike came ${Math.round(-diff)} minutes early`,
    what: ja
      ? `最初に${slot}へ4,800ソウル使い終えたのは${mmss(mine.timeS)}。同じ買い方の${me}は${usual.minute}分ごろです。`
      : `You had spent 4,800 on ${slot} by ${mmss(mine.timeS)}. ${me} players who start with ${slot} get there around minute ${usual.minute}.`,
    why: late
      ? ja ? '1つの種類に4,800ソウル使うと、ボーナスが大きく伸びます。遅れている間は、周りより一段弱い状態で戦うことになります。' : 'Spending 4,800 in one category gives a big jump in its bonus. Until then you fight a step behind everyone else.'
      : ja ? '1つの種類に4,800ソウル使うと、ボーナスが大きく伸びます。敵が届く前の数分は、あなたが有利な時間です。' : 'Spending 4,800 in one category gives a big jump in its bonus. The minutes before the enemy gets there belong to you.',
    next: late
      ? ja ? `最初の数個は、いろいろな種類を混ぜずに${slot}へ寄せる。4,800に届くまでは無理に戦わず、ウェーブを優先する。` : `Put your first few items into ${slot} instead of mixing. Until you reach 4,800, choose waves over fights.`
      : ja ? '届いたらすぐ味方に合わせて仕掛ける。ウェーブを押して、敵のタワー前で人数の多い戦いを作る。' : 'As soon as you get there, start something with your team: push a wave and outnumber them at their tower.',
  };
}

function damageHalves(c: Ctx): { first: number; second: number } | null {
  if (c.durS < 24 * MIN) return null;
  const half = c.durS / 2;
  const [mine, team] = [valueAt(c.me, 'playerDamage', half), teamAt(c.allies, 'playerDamage', half)];
  const [mineEnd, teamEnd] = [valueAt(c.me, 'playerDamage', c.durS), teamAt(c.allies, 'playerDamage', c.durS)];
  if (team < 5000 || teamEnd - team < 5000) return null;
  return { first: pctOf(mine, team), second: pctOf(mineEnd - mine, teamEnd - team) };
}

function laneDiffFor(c: Ctx, lane: number | null | undefined) {
  if (!lane) return null;
  const mine = c.allies.filter((p) => p.assignedLane === lane);
  const foes = c.enemies.filter((p) => p.assignedLane === lane);
  if (mine.length === 0 || mine.length !== foes.length) return null;
  return { diff: teamAt(mine, 'netWorth', 9 * MIN) - teamAt(foes, 'netWorth', 9 * MIN), foes };
}
const laneDiff = (c: Ctx) => laneDiffFor(c, c.me.assignedLane);

// ---------------------------------------------------------------------------
// Team
// ---------------------------------------------------------------------------

const wonFights = (c: Ctx) => c.fights.filter((f) => f.enemy.length >= 3 && f.enemy.length - f.ally.length >= 2);
const lostFights = (c: Ctx) => c.fights.filter((f) => f.ally.length >= 3 && f.ally.length - f.enemy.length >= 2);
const gainsAfter = (c: Ctx, f: Fight) => lossesFor(c, other(c.myTeam), f.start, f.end + CONVERT_S);

const TEAM_RULES: Record<string, Rule> = {
  wins_not_converted: (c) => {
    // The fight that ends the match needs no tower
    const wins = wonFights(c).filter((f) => f.end + CONVERT_S < c.durS);
    const empty = wins.filter((f) => gainsAfter(c, f).length === 0);
    if (wins.length < 3 || empty.length < wins.length * 0.65) return null;
    const ja = c.lang === 'ja';
    const at = empty.map((f) => f.end);
    return {
      tone: 'improve',
      topic: 'convert',
      phase: mostCommonPhase(at),
      score: 44 + empty.length * 6,
      title: ja ? '戦いに勝った後、何も取れていない' : 'Fights won, nothing taken afterwards',
      what: ja
        ? `大きく勝った戦い${wins.length}回のうち${empty.length}回（${times(at, 'ja')}）は、その後90秒でGuardianもWalkerもミッドボスも取っていません。`
        : `After ${empty.length} of ${wins.length} clear fight wins (${times(at, 'en')}), no Guardian, Walker or Mid Boss followed within 90 seconds.`,
      why: ja
        ? '倒した敵は数十秒で戻ってきます。その間に何か取らなければ、勝った分はほとんど消えてしまいます。'
        : 'The enemies you killed are back within a minute. If you take nothing in that time, most of the win is gone.',
      next: ja
        ? '敵が3人倒れたら、残りを追わずにいちばん近いタワーへピンを出す。ウェーブがなければミッドボスか、敵陣のキャンプを取る。'
        : 'When three enemies are down, stop chasing and ping the nearest tower. With no wave there, take the Mid Boss or their camps.',
    };
  },

  wins_converted: (c) => {
    const wins = wonFights(c).filter((f) => f.end + CONVERT_S < c.durS);
    const paid = wins.filter((f) => gainsAfter(c, f).length > 0);
    if (wins.length < 3 || paid.length < wins.length * 0.65) return null;
    const ja = c.lang === 'ja';
    const got = [...new Set(paid.flatMap((f) => gainsAfter(c, f)))];
    return {
      tone: 'good',
      topic: 'convert',
      phase: mostCommonPhase(paid.map((f) => f.end)),
      score: 38 + paid.length * 6,
      title: ja ? '勝った戦いを得点に変えられた' : 'Your team cashed in its fight wins',
      what: ja
        ? `大きく勝った戦い${wins.length}回のうち${paid.length}回で、直後に${nameEvents(got, 'ja')}を取っています。`
        : `After ${paid.length} of ${wins.length} clear fight wins your team took ${nameEvents(got, 'en')}.`,
      why: ja ? 'キルは手段で、試合を決めるのはタワーです。勝ち方として理想の形です。' : 'Kills are the means; structures decide the match. This is how games should be won.',
      next: ja ? '次は戦う前に「勝ったらどこを取るか」を決め、その場所の近くで戦う。' : 'Next, choose the target before the fight and start it near that place.',
    };
  },

  wipe_cost: (c) => {
    const worst = lostFights(c)
      .map((f) => ({ f, lost: lossesFor(c, c.myTeam, f.start, f.end + CONVERT_S) }))
      .filter((x) => x.f.ally.length >= 4 && x.lost.length > 0)
      .sort((a, b) => b.lost.length - a.lost.length || b.f.ally.length - a.f.ally.length)[0];
    if (!worst) return null;
    const ja = c.lang === 'ja';
    const { f, lost } = worst;
    return {
      tone: 'improve',
      topic: 'big-loss',
      phase: phaseOf(f.start),
      score: 40 + lost.length * 6 + f.ally.length * 2,
      title: ja ? `${mmss(f.start)}の集団戦が高くついた` : `The fight at ${mmss(f.start)} was expensive`,
      what: ja
        ? `味方がのべ${f.ally.length}回倒れ（敵は${f.enemy.length}回）、その直後に${nameEvents(lost, 'ja')}を失いました。`
        : `Your team suffered ${f.ally.length} deaths to their ${f.enemy.length}, then lost ${nameEvents(lost, 'en')}.`,
      why: ja
        ? '全員で負けると守る人が残りません。1人か2人でも生き残っていれば、タワーを削る速さは大きく落ちます。'
        : 'When everyone falls nobody can defend. Even one or two survivors slow the siege down a lot.',
      next: ja
        ? '味方が2人倒れたら「引く」のピンを出す。戦う前には、自分たちのウェーブが敵側まで押せているかも見る。'
        : 'Ping retreat when two allies are down. Before a fight, also check that your waves are pushed toward the enemy.',
    };
  },

  staggered: (c) => {
    const late = allyDeaths(c).filter((d) => d.timeS > EARLY_END_S);
    const after = late.filter((d) => isOutnumberedAt(c, d.timeS - FIGHT_GAP_S, d));
    if (after.length < 7 || after.length < late.length * 0.28) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'grouping',
      phase: mostCommonPhase(after.map((d) => d.timeS)),
      score: 36 + after.length * 2,
      title: ja ? '1人ずつ順番に倒されている' : 'Your team died one after another',
      what: ja
        ? `10分以降の味方のデス${late.length}回のうち${after.length}回は、味方2人以上が倒れて人数が減ったまま、15秒以上たってから起きています。`
        : `${after.length} of your team’s ${late.length} deaths after 10:00 came while your team had been two or more players down for at least 15 seconds.`,
      why: ja
        ? '復活した人から順に戦うと、ずっと人数が少ないまま負け続けます。6人で1回戦う方が、勝てる見込みはずっと高くなります。'
        : 'Fighting as each player respawns keeps you outnumbered forever. One fight with all six is far more winnable.',
      next: ja
        ? '画面上部で味方の復活時間を確認する。全員戻るまでは、自陣側のウェーブを取りながら待つ。'
        : 'Check the respawn timers at the top of the screen. Clear waves on your side until everyone is back.',
    };
  },

  kills_not_towers: (c) => {
    const kills = enemyDeaths(c).length - allyDeaths(c).length;
    const ours = c.events.filter((e) => e.kind !== 'midboss' && e.team !== c.myTeam).length;
    const theirs = c.events.filter((e) => e.kind !== 'midboss' && e.team === c.myTeam).length;
    if (kills < 4 || theirs - ours < 1) return null;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'convert',
      phase: 'mid',
      score: 58 + (theirs - ours) * 5,
      title: ja ? 'キルでは勝ち、タワーでは負けた' : 'Ahead in kills, behind in towers',
      what: ja
        ? `倒した数は${kills}多いのに、折ったGuardianとWalkerは${ours}本。敵には${theirs}本折られています。`
        : `You had ${kills} more kills but took ${ours} Guardians and Walkers to their ${theirs}.`,
      why: ja
        ? '敵は戦わずにタワーを選んでいました。Walkerは装備の枠も増えるので、キル数より差が残ります。'
        : 'The enemy chose towers over fights. Walkers also unlock item slots, so that lead lasts longer than kills.',
      next: ja
        ? '集まって戦う前に、サイドのウェーブを1つ押しておく。戦っている間に兵隊がタワーを削ってくれる。'
        : 'Push one side wave before grouping. Troopers will work on the tower while you fight.',
    };
  },

  walker_race: (c) => {
    const first = (team: 0 | 1) => c.events.find((e) => e.kind === 'walker' && e.team === team)?.timeS;
    const ours = first(other(c.myTeam));
    const theirs = first(c.myTeam);
    const lead = (theirs ?? c.durS) - (ours ?? c.durS);
    if (Math.abs(lead) < 5 * MIN) return null;
    const ja = c.lang === 'ja';
    const good = lead > 0;
    const t = good ? ours! : theirs!;
    const gap = Math.floor(Math.abs(lead) / MIN);
    const never = (good ? theirs : ours) === undefined;
    return {
      tone: good ? 'good' : 'improve',
      topic: 'walker',
      phase: phaseOf(t),
      score: 34 + Math.min(20, gap * 1.5),
      title: good
        ? ja ? `Walkerを先に折った（${mmss(t)}）` : `Your team took the first Walker (${mmss(t)})`
        : ja ? `Walkerを先に折られた（${mmss(t)}）` : `The enemy took the first Walker (${mmss(t)})`,
      what: never
        ? good
          ? ja ? '敵には最後まで1本も折らせませんでした。' : 'The enemy never took one of yours.'
          : ja ? '味方は最後まで1本も折れませんでした。' : 'Your team never took one back.'
        : ja ? `${good ? '敵' : '味方'}の1本目は、その${gap}分後でした。` : `${good ? 'Their' : 'Your'} first came ${gap} minutes later.`,
      why: ja
        ? `Walker1本で3,675ソウルと装備1枠が入ります。${good ? 'その間、味方全員が敵より1つ多く装備を持てました。' : 'その間、敵全員が味方より1つ多く装備を持てました。'}`
        : `A Walker is worth 3,675 souls and an item slot. ${good ? 'Until then your whole team could hold one more item.' : 'Until then the whole enemy team could hold one more item.'}`,
      next: good
        ? ja ? '増えた枠を空けたままにしない。安いアイテムでもすぐ埋めて、差があるうちに2本目を狙う。' : 'Do not leave the new slot empty. Fill it even with a cheap item and go for the second while you are ahead.'
        : ja ? 'Guardianを折られたレーンは次にWalkerが狙われる。そのレーンのウェーブを、誰か1人が必ず押し返す。' : 'Once a Guardian falls, that lane’s Walker is next. Make sure one player always clears that wave.',
    };
  },

  midboss_wasted: (c) => {
    const ours = c.events.filter((e) => e.kind === 'midboss' && e.team === c.myTeam && e.timeS + 180 < c.durS);
    const wasted = ours.filter((b) => !c.events.some((e) => e.kind === 'walker' && e.team !== c.myTeam && e.timeS >= b.timeS && e.timeS <= b.timeS + 180));
    const left = c.events.filter((e) => e.kind === 'walker' && e.team !== c.myTeam && e.timeS > (wasted[0]?.timeS ?? 0)).length;
    if (wasted.length === 0 || (left === 0 && c.won)) return null;
    const t = wasted[0].timeS;
    const ja = c.lang === 'ja';
    return {
      tone: 'improve',
      topic: 'midboss',
      phase: phaseOf(t),
      score: 46 + wasted.length * 5,
      title: ja ? 'ミッドボスの後に攻めきれなかった' : 'The Mid Boss did not lead to a push',
      what: ja
        ? `${mmss(t)}にミッドボスを取りましたが、その後3分間、Walkerを折れていません。`
        : `Your team took the Mid Boss at ${mmss(t)}, but no Walker fell in the next three minutes.`,
      why: ja
        ? 'ミッドボスの価値は、取った後の攻めで決まります。効果が切れるまでにキャンプを回っていると、普通に過ごしたのと変わりません。'
        : 'Its value is the push that follows. Farm camps until the effect ends and you might as well not have taken it.',
      next: ja
        ? '取ったら30秒以内に買い物を済ませ、全員で同じレーンを押す。どのレーンへ行くかは、倒す前に決めておく。'
        : 'Shop within 30 seconds, then push one lane together. Choose that lane before you kill the boss.',
    };
  },

  midboss_lost: (c) => {
    const taken = c.events.filter((e) => e.kind === 'midboss' && e.team !== c.myTeam);
    const down = taken.map((b) => ({ b, dead: deadCount(allyDeaths(c), b.timeS - 20) })).sort((x, y) => y.dead - x.dead)[0];
    if (!down || (down.dead < 4 && taken.length < 2)) return null;
    const ja = c.lang === 'ja';
    const t = down.b.timeS;
    return {
      tone: 'improve',
      topic: 'midboss',
      phase: phaseOf(t),
      score: 42 + down.dead * 4 + taken.length * 3,
      title: ja ? `ミッドボスを${taken.length > 1 ? `${taken.length}回` : ''}敵に取られた` : `The enemy took the Mid Boss${taken.length > 1 ? ` ${taken.length} times` : ''}`,
      what: ja
        ? `${mmss(t)}に取られた時、${down.dead >= 1 ? `味方は${down.dead}人倒れていました。` : '味方は全員生きていました。'}`
        : `When it fell at ${mmss(t)}, ${down.dead >= 1 ? `${down.dead} of your team were dead.` : 'your whole team was alive.'}`,
      why: ja
        ? down.dead >= 3
          ? '取られた原因はミッドボスの前の集団戦です。負けた時点で、ほぼ止められなくなっていました。'
          : '人数は足りていたのに気づくのが遅れた形です。敵が見えない時間が長い時ほど危険です。'
        : down.dead >= 3
          ? 'The cause was the fight before it. Once that was lost there was little you could do.'
          : 'You had the numbers but noticed too late. The longer the enemy is out of sight, the more likely it is.',
      next: ja
        ? down.dead >= 3
          ? 'ミッドボスが出ている間は、大きな戦いをする前に全員を集める。負けたら追わず、次に攻められるレーンへ先に戻る。'
          : '敵が4人以上見えなくなったら、まずミッドボスを確認する。間に合わないなら、空いているレーンのタワーを折って交換する。'
        : down.dead >= 3
          ? 'While the Mid Boss is up, group before any big fight. If you lose it, skip the chase and set up in the lane they will push.'
          : 'When four or more enemies vanish, check the Mid Boss first. If you are too late, trade it for a tower in an empty lane.',
    };
  },

  treasure: (c) => {
    const ours = teamAt(c.allies, 'goldTreasure', c.durS);
    const theirs = teamAt(c.enemies, 'goldTreasure', c.durS);
    const diff = ours - theirs;
    if (Math.abs(diff) < 7000) return null;
    const ja = c.lang === 'ja';
    const good = diff > 0;
    return {
      tone: good ? 'good' : 'improve',
      topic: 'treasure',
      phase: 'mid',
      score: 34 + Math.min(20, Math.abs(diff) / 900),
      title: good
        ? ja ? '壺と裂け目を多く取れた' : 'Your team won the Urns and Rifts'
        : ja ? '壺と裂け目を敵に多く取られた' : 'The enemy won the Urns and Rifts',
      what: ja
        ? `壺と裂け目で得たソウルは、味方${num(ours)}、敵${num(theirs)}でした。`
        : `Urns and Rifts gave your team ${num(ours)} souls and the enemy ${num(theirs)}.`,
      why: ja
        ? `差の${num(Math.abs(diff))}ソウルは、Walker約${(Math.abs(diff) / 3675).toFixed(1)}本分です。戦わなくても開く差なので、負けている側ほど見落としがちです。`
        : `The ${num(Math.abs(diff))} difference equals about ${(Math.abs(diff) / 3675).toFixed(1)} Walkers. It builds up without a single fight, so it is easy to miss.`,
      next: good
        ? ja ? '取った後は、そのソウルで買い物をしてから次の戦いへ。敵が取り返しに来る所で待つのも有効。' : 'Spend those souls before the next fight. Waiting where the enemy will come to contest also works.'
        : ja ? '出る30秒前に自分のウェーブを押しておく。取りに行けない時は、敵が集まっている間に反対側のタワーを削る。' : 'Push your wave 30 seconds before they appear. If you cannot contest, hit a tower on the other side meanwhile.',
    };
  },

  fed_enemy: (c) => {
    const all = allyDeaths(c).filter((d) => d.killerHeroId);
    const by = new Map<number, number>();
    for (const d of all) by.set(d.killerHeroId!, (by.get(d.killerHeroId!) ?? 0) + 1);
    const [id, n] = [...by].sort((a, b) => b[1] - a[1])[0] ?? [];
    if (!id || !n || n < 12 || n < all.length * 0.36) return null;
    const ja = c.lang === 'ja';
    const name = heroNameById(id, c.lang);
    const weak = HERO_GUIDE_TEXT[id]?.weaknesses[1] ?? HERO_GUIDE_TEXT[id]?.weaknesses[0];
    const died = c.deaths.filter((d) => d.player.heroId === id).length;
    return {
      tone: 'improve',
      topic: 'enemy-ace',
      phase: 'late',
      score: 40 + pctOf(n, all.length) * 0.5,
      title: ja ? `${name}1人にやられた試合` : `${name} did most of the killing`,
      what: ja
        ? `敵のキル${all.length}回のうち${n}回が${name}。${name}自身は${died}回しか倒れていません。`.replace('しか倒れていません', died >= 7 ? '倒れています' : 'しか倒れていません')
        : `${name} got ${n} of the enemy’s ${all.length} kills and died ${died} time${died === 1 ? '' : 's'}.`,
      why: ja ? 'ほかの敵より先にこの1人を止められれば、残りの戦いはほぼ互角になります。' : 'Stop this one player first and the rest of the fight is close to even.',
      next: ja
        ? `${name}に使うスタンや足止めを1つ残しておく。${weak ? `弱点は「${weak[0]}」。` : ''}対策アイテムを2人以上で買う。`
        : `Save one stun or slow for ${name}. ${weak ? `What ${name} players struggle with: “${weak[1]}”. ` : ''}Have two or more players buy a counter item.`,
    };
  },

  enemy_ace_free: (c) => {
    const ace = richest(c.enemies);
    const died = c.deaths.filter((d) => d.player === ace).length;
    if (c.won || c.durS < 25 * MIN || died > 3) return null;
    const ja = c.lang === 'ja';
    const name = heroNameById(ace.heroId, c.lang);
    const next = [...c.enemies].sort((a, b) => b.souls - a.souls)[1];
    return {
      tone: 'improve',
      topic: 'enemy-ace',
      phase: 'mid',
      score: 48 - died * 4,
      title: ja ? `敵の稼ぎ頭${name}を自由にさせた` : `${name}, their richest player, was left alone`,
      what: ja
        ? `敵で最多の${num(ace.souls)}ソウルを持つ${name}は、${Math.round(c.durS / MIN)}分で${died}回しか倒れていません（2番目は${num(next.souls)}）。`
        : `${name} led the enemy with ${num(ace.souls)} souls (second: ${num(next.souls)}) and died only ${died} time${died === 1 ? '' : 's'} in ${Math.round(c.durS / MIN)} minutes.`,
      why: ja ? '1人で稼いでいる時間を邪魔されなかったので、後半に止められなくなりました。' : 'Nobody disturbed their farming, so there was no stopping them later.',
      next: ja ? `10〜20分に、${name}がウェーブを1人で押している所へ2人で行く。倒せなくても、帰らせるだけで稼ぎは止まる。` : `Between 10:00 and 20:00, send two players when ${name} pushes a wave alone. Forcing a retreat is enough to stop the farming.`,
    };
  },

  enemy_ace_shut: (c) => {
    const start = c.enemies.reduce((a, b) => (valueAt(b, 'netWorth', 9 * MIN) > valueAt(a, 'netWorth', 9 * MIN) ? b : a));
    const rank = 1 + c.enemies.filter((p) => p.souls > start.souls).length;
    const died = c.deaths.filter((d) => d.player === start).length;
    if (rank < 4 || died < 6) return null;
    const ja = c.lang === 'ja';
    const name = heroNameById(start.heroId, c.lang);
    return {
      tone: 'good',
      topic: 'enemy-ace',
      phase: 'mid',
      score: 44 + rank * 2,
      title: ja ? `序盤に強かった${name}を抑えた` : `Your team shut down ${name}`,
      what: ja
        ? `${name}は9分の時点で敵のソウル1位でしたが、${died}回倒して最後は${rank}位まで落としました。`
        : `${name} had the most souls on the enemy team at 9:00. After ${died} deaths they finished #${rank}.`,
      why: ja ? 'いちばん育った敵を止めると、敵チーム全体の伸びが止まります。' : 'Stopping the strongest enemy slows down their whole team.',
      next: ja ? '次も9分ごろにスコアを開き、いちばんソウルの多い敵を全員で確認する。' : 'Open the scoreboard around 9:00 next time too, and agree on who their strongest player is.',
    };
  },

  ally_ace_dies: (c) => {
    const ace = richest(c.allies);
    const list = c.deaths.filter((d) => d.player === ace);
    const mostOther = Math.max(...c.allies.filter((p) => p !== ace).map((p) => c.deaths.filter((d) => d.player === p).length));
    if (ace === c.me || list.length < 7 || list.length < mostOther) return null;
    const ja = c.lang === 'ja';
    const name = heroNameById(ace.heroId, c.lang);
    return {
      tone: 'improve',
      topic: 'ally-ace',
      phase: mostCommonPhase(list.map((d) => d.timeS)),
      score: 42 + list.length,
      title: ja ? `味方の稼ぎ頭${name}を守れなかった` : `${name}, your richest ally, kept dying`,
      what: ja
        ? `味方でいちばんソウルを持つ${name}が、チーム最多の${list.length}回倒れています。`
        : `${name} had the most souls on your team and also the most deaths, ${list.length}.`,
      why: ja ? 'いちばん装備の強い人がいない間は、集団戦でまず勝てません。守るだけでチームの火力が増えます。' : 'Without your best-equipped player, fights are hard to win. Keeping them alive adds more damage than any item.',
      next: ja ? `集団戦では${name}の近くに立ち、飛び込んできた敵を先に狙う。${name}がいない時は大きな戦いを始めない。` : `Stand near ${name} in fights and hit whoever dives in. Do not start a big fight while ${name} is away.`,
    };
  },

  lanes: (c) => {
    const lanes = [1, 4, 6].map((l) => ({ l, d: laneDiffFor(c, l)?.diff ?? null }));
    if (lanes.some((x) => x.d === null)) return null;
    const mine = lanes.find((x) => x.l === c.me.assignedLane)?.d ?? 0;
    const lost = lanes.filter((x) => x.d! <= -1000);
    const won = lanes.filter((x) => x.d! >= 1000);
    const ja = c.lang === 'ja';
    const total = sum(lanes.map((x) => x.d!));
    const list = `${mine >= 0 ? '+' : '−'}${num(Math.abs(mine))}`;
    if (mine >= 1000 && lost.length >= 2) {
      return {
        tone: 'improve',
        topic: 'lanes',
        phase: 'early',
        score: 56,
        title: ja ? '自分のレーンは勝ち、残り2つが負けた' : 'Your lane won, the other two lost',
        what: ja ? `9分の時点で自分のレーンは${list}ソウル。ほかの2レーンは合計−${num(Math.abs(total - mine))}でした。` : `At 9:00 your lane was ${list} souls; the other two were −${num(Math.abs(total - mine))} combined.`,
        why: ja ? '自分のレーンで勝ち続けても、全体では差が縮まりません。勝っている人が動くのがいちばん効きます。' : 'Winning your own lane harder will not close the gap. The player who is ahead has the most impact by moving.',
        next: ja ? '8分以降、ウェーブを敵のタワーまで押したら、負けている隣のレーンへ1回行く。3対2なら倒せなくてもタワーを守れる。' : 'After 8:00, push your wave to their tower, then visit the losing lane next to you. Three against two saves the tower even without a kill.',
      };
    }
    if (lost.length === 3 || (total <= -6000 && won.length === 0)) {
      return {
        tone: 'improve',
        topic: 'lanes',
        phase: 'early',
        score: 48,
        title: ja ? 'どのレーンも勝てなかった' : 'No lane went your way',
        what: ja ? `9分の時点で、3レーン合計のソウル差は−${num(Math.abs(total))}でした。` : `The three lanes were −${num(Math.abs(total))} souls combined at 9:00.`,
        why: ja ? '自分1人の問題ではありません。ただし、このまま正面から戦うと装備の差で負けるため、戦い方を変える必要がありました。' : 'This was not about you alone. But fighting head-on from here loses to better items, so the plan had to change.',
        next: ja ? '10〜20分は6人で戦わない。タワーの近くで守り、1人で来た敵だけを倒す。その間にウェーブを取って差を縮める。' : 'Avoid full fights from 10:00 to 20:00. Defend near towers, punish lone enemies and catch up on waves.',
      };
    }
    if (won.length === 3) {
      return {
        tone: 'good',
        topic: 'lanes',
        phase: 'early',
        score: 48,
        title: ja ? '3レーンすべてで勝った' : 'All three lanes won',
        what: ja ? `9分の時点で、3レーン合計のソウル差は+${num(total)}でした。` : `The three lanes were +${num(total)} souls combined at 9:00.`,
        why: ja ? '敵はどこにも逃げ場がありません。早く終わらせられる形です。' : 'The enemy has nowhere safe to recover, so you can finish early.',
        next: ja ? 'この差は時間とともに薄まる。15分までにWalkerを1本折ることをチームの目標にする。' : 'This lead shrinks with time. Make one Walker by 15:00 the team’s goal.',
      };
    }
    return null;
  },

  fight_record: (c) => {
    const w = wonFights(c).length;
    const l = lostFights(c).length;
    if (w + l < 5) return null;
    const good = w >= (w + l) * 0.75;
    const bad = l >= (w + l) * 0.75;
    if (!good && !bad) return null;
    const ja = c.lang === 'ja';
    return {
      tone: good ? 'good' : 'improve',
      topic: 'fights',
      phase: mostCommonPhase((good ? wonFights(c) : lostFights(c)).map((f) => f.start)),
      score: 36 + Math.abs(w - l) * 2,
      title: ja ? `大きな集団戦は${w}勝${l}敗` : `${w}–${l} in big fights`,
      what: ja ? '3人以上が倒れ、2人以上の差がついた戦いを数えています。' : 'Counting fights where one side lost three or more and at least two more than the other.',
      why: good
        ? ja ? '集まって戦えば勝てるチームでした。戦う回数を増やすほど有利になります。' : 'Your team won when grouped, so more fights meant a bigger lead.'
        : ja ? '集まって戦うほど差が広がっています。人数や装備が足りない時に、相手の望む場所で戦っていた可能性があります。' : 'Every group fight widened the gap. You were probably fighting on their terms, short on players or items.',
      next: good
        ? ja ? '勝った後に全員で帰らず、2人はタワー、残りはウェーブと、取るものを分担する。' : 'After a win, split the work: two hit the tower while the others push waves.'
        : ja ? '正面で勝てない日は、反対側のウェーブを押して敵を分ける。5人以上を引きつけた側の逆でタワーを折る。' : 'When you cannot win head-on, push the opposite side to split them, and take a tower where they are not.',
    };
  },
};

// ---------------------------------------------------------------------------
// Story, selection and next-match plan
// ---------------------------------------------------------------------------

/** The stretch between two snapshots in which the soul gap moved most toward the winner. */
function describeStory(c: Ctx): MatchStory {
  const ja = c.lang === 'ja';
  const at = [...new Set((c.me.timelineSnapshots ?? []).map((s) => s.timeStampS))].filter((t) => t >= 9 * MIN).sort((a, b) => a - b);
  const rel = (t: number) => (100 * leadAt(c, t)) / Math.max(1, Math.min(teamAt(c.allies, 'netWorth', t), teamAt(c.enemies, 'netWorth', t)));
  const sign = c.won ? 1 : -1;
  const pts = at.map((t) => ({ t, lead: leadAt(c, t), pct: sign * rel(t) }));
  const start = pts[0]?.pct ?? 0;
  const worst = pts.reduce((a, b) => (b.pct < a.pct ? b : a), pts[0] ?? { t: 0, lead: 0, pct: 0 });
  const best = pts.reduce((a, b) => (b.pct > a.pct ? b : a), pts[0] ?? { t: 0, lead: 0, pct: 0 });

  let swing: { from: number; to: number; before: number; after: number } | null = null;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].t - pts[i - 1].t < 150) continue;
    const move = sign * (pts[i].lead - pts[i - 1].lead);
    if (move > (swing ? sign * (swing.after - swing.before) : 2500)) {
      swing = { from: pts[i - 1].t, to: pts[i].t, before: pts[i - 1].lead, after: pts[i].lead };
    }
  }

  /** When the eventual loser was furthest ahead in souls */
  const peak = pts.reduce((a, b) => (sign * b.lead < sign * a.lead ? b : a), worst);

  let id: string;
  let title: string;
  let lesson: string;
  const w = c.won;
  if (worst.pct <= -7) {
    id = w ? 'comeback' : 'thrown';
    title = w
      ? ja ? `${mmss(peak.t)}の劣勢からひっくり返した試合` : `A comeback from behind at ${mmss(peak.t)}`
      : ja ? `${mmss(peak.t)}までの優勢を守れなかった試合` : `A lead at ${mmss(peak.t)} that slipped away`;
    lesson = w
      ? ja ? '不利でも、1回の戦いに勝ってタワーまでつなげれば戻せます。' : 'Even from behind, one won fight turned into a tower can bring you back.'
      : ja ? '勝っている側が無理に攻めると、1回の負けで差が消えます。有利な時ほど、全員が揃ってから仕掛けましょう。' : 'When you are ahead, one forced fight can erase it all. The bigger the lead, the more it pays to wait for all six.';
  } else if (start >= 9 && best.pct >= 15) {
    id = w ? 'snowball-win' : 'snowball-loss';
    title = w
      ? ja ? '序盤のリードを広げきった試合' : 'An early lead that kept growing'
      : ja ? '序盤の差が最後まで広がった試合' : 'An early gap that never closed';
    lesson = w
      ? ja ? '早く作った差を、止めずにオブジェクトへ変えられました。' : 'You kept turning the early lead into objectives.'
      : ja ? 'レーンの差が原因です。中盤の戦い方より、最初の10分で倒れる回数を減らす方が効きます。' : 'The lanes decided this one. Fewer deaths in the first 10 minutes would help more than better mid-game fights.';
  } else if (pts.filter((p) => p.t < c.durS - 5 * MIN).every((p) => Math.abs(p.pct) < 8)) {
    id = w ? 'close-win' : 'close-loss';
    title = w
      ? ja ? '最後まで差がつかず、終盤の戦いで勝った試合' : 'A close match won in the final fights'
      : ja ? '最後まで互角で、終盤の戦いで負けた試合' : 'A close match lost in the final fights';
    lesson = w
      ? ja ? 'ソウルが互角の試合は、誰が先に倒れるかで決まります。その数回をチームで取れました。' : 'Even games come down to who falls first, and your team won those moments.'
      : ja ? '稼ぎでは負けていません。直すのは、30分以降に全員が揃ってから戦うことだけです。' : 'You were not out-farmed. The one thing to fix is fighting with all six after 30:00.';
  } else {
    id = w ? 'midgame-win' : 'midgame-loss';
    title = swing
      ? w
        ? ja ? `${mmss(swing.from)}〜${mmss(swing.to)}で決めた試合` : `Won between ${mmss(swing.from)} and ${mmss(swing.to)}`
        : ja ? `${mmss(swing.from)}〜${mmss(swing.to)}で崩れた試合` : `Lost between ${mmss(swing.from)} and ${mmss(swing.to)}`
      : w
        ? ja ? '少しずつ差を広げて勝った試合' : 'Won by steadily pulling ahead'
        : ja ? '少しずつ差を広げられた試合' : 'Lost by slowly falling behind';
    lesson = swing && swing.from >= 28 * MIN
      ? w
        ? ja ? '30分以降は1回の集団戦で試合が決まります。次も、大きな戦いは全員が揃ってから始めましょう。' : 'After 30:00 a single fight can decide the match. Keep starting the big ones only with all six.'
        : ja ? '30分以降は1回の集団戦で試合が決まります。復活待ちの味方がいる間は、敵が見えても仕掛けないようにしましょう。' : 'After 30:00 a single fight can decide the match. Do not start one while a teammate is still respawning.'
      : w
      ? ja ? 'レーンの後の動きで差がつきました。この時間の攻め方を次も再現しましょう。' : 'What you did after laning made the difference. Repeat that push next time.'
      : ja ? 'レーンはほぼ互角でした。見直すのは、レーンが終わった後の集まり方です。' : 'Laning was close. What needs work is how the team grouped afterwards.';
  }

  const parts: string[] = [];
  if (swing) {
    const inside = c.deaths.filter((d) => d.timeS >= swing.from && d.timeS <= swing.to);
    const allyN = inside.filter((d) => d.player.team === c.myTeam).length;
    const mineN = inside.filter((d) => d.mine).length;
    const taken = lossesFor(c, w ? other(c.myTeam) : c.myTeam, swing.from, swing.to);
    const s = (n: number) => `${n >= 0 ? '+' : '−'}${num(Math.abs(n))}`;
    parts.push(
      ja
        ? `いちばん大きく動いたのは${mmss(swing.from)}〜${mmss(swing.to)}。ソウル差が${s(swing.before)}から${s(swing.after)}になりました。`
        : `The biggest swing came from ${mmss(swing.from)} to ${mmss(swing.to)}: the soul gap went from ${s(swing.before)} to ${s(swing.after)}.`
    );
    parts.push(
      ja
        ? `この間のデスは味方${allyN}回${mineN ? `（あなた${mineN}回）` : ''}、敵${inside.length - allyN}回。${taken.length ? `${nameEvents(taken, 'ja')}を${w ? '取りました' : '取られました'}。` : ''}`
        : `Deaths: ${allyN} on your team${mineN ? ` (${mineN} yours)` : ''}, ${inside.length - allyN} on theirs.${taken.length ? ` ${w ? 'Your team' : 'The enemy'} took ${nameEvents(taken, 'en')}.` : ''}`
    );
  }
  parts.push(lesson);
  return { id, title, body: parts.join(ja ? '' : ' ') };
}

function run(rules: Record<string, Rule>, c: Ctx): CoachingInsight[] {
  const topics = new Set<string>();
  return Object.entries(rules)
    .flatMap(([id, rule]) => {
      const draft = rule(c);
      return draft ? [{ id, ...draft }] : [];
    })
    .sort((a, b) => b.score - a.score)
    .filter((x) => {
      const key = `${x.tone}:${x.topic}`;
      return !topics.has(key) && topics.add(key);
    });
}

const pick = (list: CoachingInsight[], tone: CoachingInsight['tone'], n: number) => list.filter((x) => x.tone === tone).slice(0, n);

export function buildContext(match: MatchRecord, roster: MatchRecord[] | null | undefined, lang: Lang): Ctx | null {
  if (!roster) return null;
  const me = roster.find((r) => (match.accountId ? r.accountId === match.accountId : r.id === match.id));
  if (!me || (me.team !== 0 && me.team !== 1) || !me.timelineSnapshots?.length) return null;
  if (roster.some((r) => !r.deathEvents) || !me.objectiveEvents?.length) return null;
  const allies = roster.filter((r) => r.team === me.team);
  const enemies = roster.filter((r) => r.team === other(me.team as 0 | 1));
  if (allies.length < 4 || enemies.length < 4) return null;
  const deaths = roster
    .flatMap((player) => player.deathEvents!.map((d) => ({ ...d, player, mine: player === me })))
    .sort((a, b) => a.timeS - b.timeS);
  return {
    lang,
    me,
    allies,
    enemies,
    myTeam: me.team,
    won: me.result === 'Win',
    durS: me.durationSec,
    deaths,
    myDeaths: deaths.filter((d) => d.mine),
    fights: buildFights(deaths, me.team),
    events: me.objectiveEvents,
  };
}

/** null when the match has no 12-player metadata, so the caller keeps its simpler summary. */
export function computeMatchCoaching(
  match: MatchRecord,
  roster: MatchRecord[] | null | undefined,
  lang: Lang
): MatchCoaching | null {
  const c = buildContext(match, roster, lang);
  if (!c) return null;
  const play = run(PLAY_RULES, c);
  const team = run(TEAM_RULES, c);
  // The damage card in the Details tab covers that enemy in more depth
  const listed = c.me.damageFrom?.length ? play.filter((x) => x.id !== 'same_killer') : play;
  const playShown = [...pick(listed, 'improve', SHOWN_IMPROVE), ...pick(listed, 'good', SHOWN_GOOD)];
  const teamShown = [...pick(team, 'improve', SHOWN_IMPROVE), ...pick(team, 'good', SHOWN_GOOD)];
  // Own play comes first: it is what the player can change
  const top = (tone: CoachingInsight['tone']) => pick(play, tone, 1)[0] ?? pick(team, tone, 1)[0] ?? null;
  const focus = top('improve');

  const heroPlan = HERO_GUIDE_TEXT[c.me.heroId ?? 0]?.plan;
  const heroStep = { early: heroPlan?.lane, mid: heroPlan?.mid, late: heroPlan?.late };
  const plan = (['early', 'mid', 'late'] as const).flatMap((phase) => {
    // The focus is already spelled out above the plan
    const own = playShown.find((x) => x.tone === 'improve' && x.phase === phase && x !== focus);
    if (own) return [{ phase, text: own.next, fromHeroPlan: false }];
    const step = heroStep[phase];
    return step ? [{ phase, text: step[lang === 'ja' ? 0 : 1], fromHeroPlan: true }] : [];
  });

  return { story: describeStory(c), best: top('good'), focus, play: playShown, team: teamShown, plan };
}

export const COACHING_RULE_IDS = { play: Object.keys(PLAY_RULES), team: Object.keys(TEAM_RULES) };
