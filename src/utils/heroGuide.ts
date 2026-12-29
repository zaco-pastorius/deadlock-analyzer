import type { HeroBuildStyle, HeroGuideStats, StatDiff } from '../data/heroGuideTypes';

type Lang = 'ja' | 'en';

/** Standard errors a difference must clear before the guide calls it real; it makes many comparisons. */
const CLEAR_SE = 2.5;
const MIN_BUCKET_MATCHES = 1000;

export const MATCH_LENGTH_LABELS: readonly (readonly [string, string])[] = [
  ['25分未満', 'Under 25 min'],
  ['25〜35分', '25–35 min'],
  ['35〜45分', '35–45 min'],
  ['45分以上', '45+ min'],
];
export const PHASE_LABELS: readonly (readonly [string, string])[] = [
  ['0〜9分', '0–9 min'],
  ['9〜18分', '9–18 min'],
  ['18〜27分', '18–27 min'],
  ['27〜36分', '27–36 min'],
];
export const BUILD_STYLE_LABELS: Record<HeroBuildStyle, readonly [string, string]> = {
  weapon: ['武器中心', 'Weapon-heavy'],
  vitality: ['耐久中心', 'Vitality-heavy'],
  spirit: ['スピリット中心', 'Spirit-heavy'],
  weapon_vitality: ['武器＋耐久', 'Weapon + Vitality'],
  weapon_spirit: ['武器＋スピリット', 'Weapon + Spirit'],
  vitality_spirit: ['耐久＋スピリット', 'Vitality + Spirit'],
};

export type TimingKind = 'early' | 'late' | 'steady';
type LengthRow = HeroGuideStats['winByLength'][number];

function pooled(rows: LengthRow[]) {
  const matches = rows.reduce((sum, r) => sum + r.matches, 0);
  const winPct = matches ? rows.reduce((sum, r) => sum + r.matches * r.winPct, 0) / matches : 50;
  return { winPct, variance: matches ? 2500 / matches : Infinity };
}

/** Whether the hero wins more in matches that end before or after 35 minutes. */
export function getTimingKind(winByLength: LengthRow[]): TimingKind {
  const short = pooled(winByLength.slice(0, 2));
  const long = pooled(winByLength.slice(2));
  const diff = short.winPct - long.winPct;
  if (Math.abs(diff) < 1.5 || Math.abs(diff) < CLEAR_SE * Math.sqrt(short.variance + long.variance)) {
    return 'steady';
  }
  return diff > 0 ? 'early' : 'late';
}

/** Index of the match length with the best win rate, ignoring lengths with few matches. */
export function getBestLengthIndex(winByLength: LengthRow[]): number {
  let best = -1;
  winByLength.forEach((r, i) => {
    if (r.matches >= MIN_BUCKET_MATCHES && (best < 0 || r.winPct > winByLength[best].winPct)) best = i;
  });
  return Math.max(best, 0);
}

export type Verdict = 'up' | 'down' | 'unclear';
const judge = (diff: number, se: number, floor: number): Verdict =>
  Math.abs(diff) < Math.max(floor, CLEAR_SE * se) ? 'unclear' : diff > 0 ? 'up' : 'down';

export function judgeEffect(effect: StatDiff | null): { win: Verdict; kills: Verdict } {
  if (!effect) return { win: 'unclear', kills: 'unclear' };
  return { win: judge(effect.win, effect.winSe, 1), kills: judge(effect.kills, effect.killsSe, 5) };
}

/** The build that clearly beats the most common one, if there is one. */
export function getBetterBuild(builds: HeroGuideStats['builds']) {
  const [common, ...rest] = builds;
  if (!common) return null;
  const better = rest
    .filter((b) => judge(b.winPct - common.winPct, Math.hypot(b.winSe, common.winSe), 1) === 'up')
    .sort((a, b) => b.winPct - a.winPct);
  return better[0] ?? null;
}

/** Order in which the four abilities receive their last upgrade, e.g. [3, 1, 2, 4]. */
export function getMaxOrder(skillOrder: number[]): number[] {
  const slots = [1, 2, 3, 4];
  const finishedAt = (slot: number) => {
    let points = 0;
    const at = skillOrder.findIndex((s) => s === slot && ++points === 4);
    // Not finished in the recorded order: rank by how far it got
    return at >= 0 ? at : 100 - points;
  };
  return slots.sort((a, b) => finishedAt(a) - finishedAt(b));
}

/** A match length whose win rate clearly stands apart from the hero's usual one. */
export function getOddLength(winByLength: LengthRow[]): { index: number; verdict: 'up' | 'down' } | null {
  const usual = pooled(winByLength).winPct;
  let odd: { index: number; verdict: 'up' | 'down'; size: number } | null = null;
  winByLength.forEach((r, index) => {
    const verdict = judge(r.winPct - usual, 50 / Math.sqrt(r.matches || 1), 2.5);
    const size = Math.abs(r.winPct - usual);
    if (verdict !== 'unclear' && (!odd || size > odd.size)) odd = { index, verdict, size };
  });
  return odd;
}

export function describeTiming(stats: HeroGuideStats, lang: Lang): { headline: string; soWhat: string } {
  const kind = getTimingKind(stats.winByLength);
  const best = MATCH_LENGTH_LABELS[getBestLengthIndex(stats.winByLength)];
  const odd = kind === 'steady' ? getOddLength(stats.winByLength) : null;
  if (odd) {
    const label = MATCH_LENGTH_LABELS[odd.index];
    const low = odd.verdict === 'down';
    if (lang === 'en') {
      return {
        headline: `Steady, but ${low ? 'weaker' : 'stronger'} in matches of ${label[1].toLowerCase()}`,
        soWhat: low
          ? `Win rate is similar at most lengths, except in matches of ${label[1].toLowerCase()}. ${odd.index === 0 ? 'Avoid early deaths and play safe until your items arrive.' : 'Try to finish before the game gets there.'}`
          : `Win rate is similar at most lengths, with a peak in matches of ${label[1].toLowerCase()}. ${odd.index === 0 ? 'When you get ahead early, push to end the game quickly.' : 'There is no need to rush when the game runs long.'}`,
      };
    }
    return {
      headline: `ほぼ安定。${label[0]}の試合だけ${low ? '苦手' : '得意'}`,
      soWhat: low
        ? `ほかの長さでは勝率があまり変わりませんが、${label[0]}の試合では下がります。つまり、${odd.index === 0 ? 'アイテムが揃うまでデスを減らし、早く負けないことが大事です。' : 'そこまで長引く前に決めるのがおすすめです。'}`
        : `ほかの長さでは勝率があまり変わりませんが、${label[0]}の試合では上がります。つまり、${odd.index === 0 ? '早めに有利を取れたら、そのまま一気に終わらせるのがおすすめです。' : '試合が長引いても焦る必要はありません。'}`,
    };
  }
  if (lang === 'en') {
    return {
      early: {
        headline: 'Better in short matches',
        soWhat: `Win rate peaks in matches of ${best[1].toLowerCase()} and drops as games drag on. When you are ahead, take objectives and end it.`,
      },
      late: {
        headline: 'Better in long matches',
        soWhat: `Win rate peaks in matches of ${best[1].toLowerCase()}. Being a little behind early is fine: avoid deaths, keep farming and play for later.`,
      },
      steady: {
        headline: 'Steady at any length',
        soWhat: 'Match length changes little. Rather than waiting for a phase, fight when you reach the soul spikes below.',
      },
    }[kind];
  }
  return {
    early: {
      headline: '短い試合に強い',
      soWhat: `いちばん勝てているのは${best[0]}の試合で、長引くと勝率が下がります。つまり、有利なうちにオブジェクトを取って試合を終わらせるのが近道です。`,
    },
    late: {
      headline: '長い試合に強い',
      soWhat: `いちばん勝てているのは${best[0]}の試合です。つまり、序盤に少し負けていても焦らず、デスを減らしてソウルを稼げば後半に取り返せます。`,
    },
    steady: {
      headline: '時間帯に左右されにくい',
      soWhat: '試合の長さで勝率があまり変わりません。つまり、時間を待つより、下の「4,800ソウル」に届いたときに仕掛けるのがおすすめです。',
    },
  }[kind];
}

export function describeEffect(effect: StatDiff | null, lang: Lang): string {
  const { win, kills } = judgeEffect(effect);
  const en = lang === 'en';
  if (!effect || (win === 'unclear' && kills === 'unclear')) {
    return en ? 'No clear difference' : 'はっきりした差なし';
  }
  const parts: string[] = [];
  const amount = (n: number) => Math.abs(n);
  if (win !== 'unclear') {
    parts.push(
      en
        ? `Win rate ${win === 'up' ? '+' : '−'}${amount(effect.win)} pts`
        : `勝率 ${win === 'up' ? '+' : '−'}${amount(effect.win)}ポイント`
    );
  }
  if (kills !== 'unclear') {
    parts.push(
      en
        ? `kills ${kills === 'up' ? '+' : '−'}${amount(effect.kills)}%`
        : `キル ${kills === 'up' ? '+' : '−'}${amount(effect.kills)}%`
    );
  }
  const text = parts.join(en ? ', ' : '・');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** What to do about the category most players bring to 4,800 souls first. */
export function describeMainSpike(stats: HeroGuideStats, lang: Lang): string {
  const main = stats.spikes[0];
  if (!main) return '';
  const { win, kills } = judgeEffect(main.effect);
  const slot = BUILD_SLOT_LABELS[main.slot];
  if (lang === 'en') {
    const lead = `${main.sharePct}% of players reach 4,800 in ${slot[1]} first, usually around minute ${main.minute}.`;
    if (kills === 'up' && win !== 'down') {
      return `${lead} Those who have it get ${main.effect!.kills}% more kills over the next five minutes than others with the same time and spend. That makes it your cue to start a fight.`;
    }
    if (win === 'up') return `${lead} Those who have it win more than others with the same time and spend, so go for it first.`;
    return `${lead} On its own it does not change results clearly, so do not force a fight just because you reached it.`;
  }
  const lead = `${main.sharePct}%の人が最初に${slot[0]}へ4,800ソウル使い、${main.minute}分ごろに届いています。`;
  if (kills === 'up' && win !== 'down') {
    return `${lead}届いた人は、同じ時間に同じだけソウルを使った人より、次の5分間のキルが${main.effect!.kills}%多くなっています。つまり、ここが仕掛ける合図です。`;
  }
  if (win === 'up') {
    return `${lead}届いた人は、同じ時間に同じだけソウルを使った人より勝っています。つまり、まずここを目指すのがおすすめです。`;
  }
  return `${lead}ただし、届いただけでは結果にはっきりした差が出ていません。つまり、届いたからといって無理に戦う必要はありません。`;
}

export const BUILD_SLOT_LABELS = {
  weapon: ['武器', 'Weapon'],
  vitality: ['耐久', 'Vitality'],
  spirit: ['スピリット', 'Spirit'],
} as const;

/** Win rate gained between the first 19 matches and 100+ on the hero. */
export function describeExperience(stats: HeroGuideStats, lang: Lang): string {
  const [first, , veteran] = stats.winByExperience;
  const gain = Math.round(veteran.winPct - first.winPct);
  const se = Math.hypot(50 / Math.sqrt(first.matches || 1), 50 / Math.sqrt(veteran.matches || 1));
  const clear = judge(gain, se, 1) === 'up';
  if (lang === 'en') {
    if (gain < 3) return 'Practice changes the win rate little, so this hero works even when you are new.';
    const lead = `Veterans win ${gain} pts more than newcomers`;
    const soWhat =
      gain >= 7
        ? `${lead}. This hero rewards practice, so do not worry about results for the first 20 matches or so.`
        : `${lead}, a normal learning curve.`;
    return clear ? soWhat : `${soWhat} We have few newcomer matches, so treat this as a rough guide.`;
  }
  if (gain < 3) return '慣れても勝率があまり変わりません。つまり、使い始めでも力を出しやすいヒーローです。';
  const lead = `使い込んだ人は、始めたばかりの人より勝率が${gain}ポイント高くなっています。`;
  const soWhat =
    gain >= 7
      ? `${lead}つまり、使うほど強くなるヒーローです。最初の20試合くらいは、結果を気にせず慣れましょう。`
      : `${lead}ふつうの伸び方です。`;
  return clear ? soWhat : `${soWhat}始めたばかりの人の試合が少ないので、目安として見てください。`;
}
