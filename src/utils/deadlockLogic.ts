import { BUILTIN_HERO_ID_MAP, HERO_ALIAS_MAP } from '../data/heroes';
import { getHeroCommunityBenchmark, getHeroRoleProfile, resolveBuiltinHeroId } from '../data/heroProfiles';
import { getMainRole } from '../data/heroRoleTags';
import { isBrokerHolidayItem, lookupBrokerHolidayItem } from '../data/brokerHolidayItems';
import { summarizeObjectivesForPrompt } from './objectives';
import type {
  BuildCorrectnessPillar,
  BuildEvaluation,
  BuildEvaluationInsight,
  BuildItem,
  BuildReplacementOption,
  BuildReplacementSuggestion,
  BuildTimelineItem,
  BuildTimelinePhase,
  BuildTimelineSummary,
  CombatPostureKey,
  ContributionVerdictCode,
  DiagnosticCard,
  DiagnosticGradeLevel,
  DiagnosticSubMetric,
  EnemyCounterItem,
  EnemyThreatRecommendation,
  EvaluatedEquippedItemStat,
  HeroCommunityBenchmark,
  HeroItemStatEntry,
  HeroItemStatsSnapshot,
  HeroRoleKey,
  HeroStatsRow,
  ItemDictionaryEntry,
  KpiSummary,
  LaneMatchupPlayerRow,
  LaneMatchupSummary,
  MatchAccountabilityBreakdown,
  MatchCoachingSummary,
  MatchContributionAssessment,
  MatchEnvironmentKey,
  MatchEvaluation,
  MatchItemEntry,
  MatchRecord,
  MatchResult,
  MatchSituationalAxis,
  MatchTimelinePoint,
  MatchTimelineSummary,
  MatchTimeSnapshot,
  RawItemEntry,
  RosterAccountabilityRole,
  RosterMatchContext,
  RosterPlayerAccountability,
  SteamPlayerSearchCandidate,
  TeamCompositionAnalysis,
  TeamCompositionPhaseAdvantage,
  TeamCompositionTeamProfile,
  TeamTotalsSummary,
} from '../types/deadlock';

export interface SteamAccountParseResult {
  valid: boolean;
  accountId: string;
  wasConverted: boolean;
  error?: string;
}

const STEAM64_BASE = 76561197960265728n;
const STEAM64_MIN = STEAM64_BASE + 1n;
const STEAM64_MAX = STEAM64_BASE + 0xffffffffn;

export function normalizeSteamAccountId(raw: string): SteamAccountParseResult {
  const halfWidth = String(raw || '')
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .trim();

  if (!halfWidth) {
    return {
      valid: false,
      accountId: '',
      wasConverted: false,
      error: 'Steam Account ID（32-bit または 64-bit）を入力してください。',
    };
  }

  // Handle Steam3 format: [U:1:1227875613] or U:1:1227875613
  const steam3Match = /\[?U:1:(\d+)\]?/i.exec(halfWidth);
  if (steam3Match) {
    const id32 = String(Number(steam3Match[1]));
    if (Number(id32) > 0 && Number(id32) <= 0xffffffff) {
      return { valid: true, accountId: id32, wasConverted: halfWidth !== id32 };
    }
  }

  // Handle Steam Community profiles URL: https://steamcommunity.com/profiles/76561198...
  const profileUrlMatch = /steamcommunity\.com\/profiles\/(\d{17})/i.exec(halfWidth);
  const candidateDigits = profileUrlMatch ? profileUrlMatch[1] : halfWidth;

  if (/steamcommunity\.com\/id\//i.test(halfWidth)) {
    return {
      valid: false,
      accountId: '',
      wasConverted: false,
      error: 'カスタムURL (/id/...) ではなく、数値の Steam ID（32-bit / 64-bit）または /profiles/数値 URL を入力してください。',
    };
  }

  if (!/^\d+$/.test(candidateDigits)) {
    return {
      valid: false,
      accountId: '',
      wasConverted: false,
      error: '数値の Steam Account ID（32-bit または 17桁の 64-bit Steam ID）を入力してください。',
    };
  }

  try {
    const bigVal = BigInt(candidateDigits);
    if (bigVal >= STEAM64_MIN && bigVal <= STEAM64_MAX) {
      const id32 = (bigVal - STEAM64_BASE).toString();
      return { valid: true, accountId: id32, wasConverted: true };
    }
    if (bigVal > 0n && bigVal <= 0xffffffffn) {
      const id32 = bigVal.toString();
      return { valid: true, accountId: id32, wasConverted: Boolean(profileUrlMatch) };
    }
  } catch {
    // fall through to invalid error
  }

  return {
    valid: false,
    accountId: '',
    wasConverted: false,
    error: '有効な 32-bit Account ID または 64-bit Steam ID として認識できませんでした。',
  };
}

export function isLikelySteamIdInput(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return false;
  if (normalizeSteamAccountId(trimmed).valid) return true;
  if (/steamcommunity\.com\/(?:id|profiles)\//i.test(trimmed)) return true;
  if (/^\[?U:1:\d+\]?$/i.test(trimmed)) return true;
  return false;
}

export function rankSteamSearchCandidates(
  candidates: SteamPlayerSearchCandidate[],
  rawQuery: string
): SteamPlayerSearchCandidate[] {
  const q = String(rawQuery || '').trim().toLowerCase();
  const deduped = new Map<string, SteamPlayerSearchCandidate>();
  for (const item of candidates) {
    if (!item?.accountId) continue;
    const prev = deduped.get(item.accountId);
    if (!prev || item.matchesPlayedLast30d > prev.matchesPlayedLast30d) {
      deduped.set(item.accountId, item);
    }
  }

  const getTier = (name: string): number => {
    if (!q) return 3;
    const lc = name.trim().toLowerCase();
    if (lc === q) return 0;
    if (lc.startsWith(q)) return 1;
    if (lc.includes(q)) return 2;
    return 3;
  };

  return [...deduped.values()].sort((a, b) => {
    const tierDiff = getTier(a.personaName) - getTier(b.personaName);
    if (tierDiff !== 0) return tierDiff;
    const matchDiff = (b.matchesPlayedLast30d || 0) - (a.matchesPlayedLast30d || 0);
    if (matchDiff !== 0) return matchDiff;
    const lenDiff = a.personaName.length - b.personaName.length;
    if (lenDiff !== 0) return lenDiff;
    return Number(a.accountId) - Number(b.accountId);
  });
}

export interface MatchIdParseResult {
  valid: boolean;
  matchId: string;
  error?: string;
}

export function normalizeMatchId(raw: string): MatchIdParseResult {
  const halfWidth = String(raw || '')
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .trim();

  if (!halfWidth) {
    return {
      valid: false,
      matchId: '',
      error: '数値形式の Match ID（例: 152981296）を入力してください。',
    };
  }

  const urlOrLabelMatch = /(?:match(?:es)?[\/:=#\s]+|^#?)(\d{5,15})/i.exec(halfWidth);
  if (urlOrLabelMatch) {
    return { valid: true, matchId: urlOrLabelMatch[1] };
  }

  if (/^\d{5,15}$/.test(halfWidth)) {
    return { valid: true, matchId: halfWidth };
  }

  return {
    valid: false,
    matchId: '',
    error: 'Match ID は数値（例: 152981296）または試合URLで入力してください。',
  };
}

export function formatSecondsMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export interface DurationParseResult {
  valid: boolean;
  durationSec: number;
  error?: string;
}

export function parseDurationInput(val: string | number): DurationParseResult {
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val <= 0) {
      return { valid: false, durationSec: 0, error: '試合時間は正の数値で入力してください。' };
    }
    return { valid: true, durationSec: Math.max(60, Math.round(val * 60)) };
  }

  const str = String(val || '').trim();
  if (!str) {
    return { valid: false, durationSec: 0, error: '試合時間を入力してください（例: 51:03 または 51）。' };
  }

  if (str.includes(':')) {
    const match = /^(\d+):(\d{1,2})$/.exec(str);
    if (!match) {
      return { valid: false, durationSec: 0, error: '試合時間は「分:秒」（例: 51:03）の形式で入力してください。' };
    }
    const mins = parseInt(match[1], 10);
    const secs = parseInt(match[2], 10);
    if (secs >= 60) {
      return { valid: false, durationSec: 0, error: '秒の部分は 00〜59 の範囲で入力してください。' };
    }
    const total = mins * 60 + secs;
    if (total < 60) {
      return { valid: false, durationSec: 0, error: '試合時間は1分（1:00）以上で入力してください。' };
    }
    return { valid: true, durationSec: total };
  }

  if (!/^\d+(\.\d+)?$/.test(str)) {
    return { valid: false, durationSec: 0, error: '試合時間は「分:秒」または数値（分）で入力してください。' };
  }

  const mins = parseFloat(str);
  if (!Number.isFinite(mins) || mins < 1) {
    return { valid: false, durationSec: 0, error: '試合時間は1分以上で入力してください。' };
  }
  return { valid: true, durationSec: Math.round(mins * 60) };
}

export function getDurationSeconds(m: Pick<MatchRecord, 'durationSec' | 'duration'>): number {
  if (typeof m.durationSec === 'number' && m.durationSec > 0) return m.durationSec;
  return Math.max(60, Math.round((m.duration || 30) * 60));
}

export function getDurationMinutesFloat(m: Pick<MatchRecord, 'durationSec' | 'duration'>): number {
  return Math.max(1, getDurationSeconds(m) / 60);
}

export function formatDurationMMSS(m: Pick<MatchRecord, 'durationSec' | 'duration'>): string {
  return formatSecondsMMSS(getDurationSeconds(m));
}

export function getItemName(item: MatchItemEntry | null | undefined): string {
  if (!item) return '';
  return typeof item === 'string' ? item : item.name || '';
}

export function isRawClassName(name: string): boolean {
  const s = (name || '').trim();
  if (!s) return true;
  if (/^(upgrade|item|citadel|ability|hero|weapon)_[a-z0-9_]+$/i.test(s)) return true;
  if (/^[a-z]+(?:_[a-z0-9]+){1,}$/.test(s)) return true;
  return false;
}

export function prettifyClassName(className: string | undefined): string {
  if (!className) return '';
  return String(className)
    .replace(/^(upgrade_|item_|citadel_item_|ability_|hero_)/i, '')
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function formatBilingualHeroName(jaRaw?: string, enRaw?: string): string {
  const ja = (jaRaw || '').toString().trim();
  const en = (enRaw || '').toString().trim();

  const aliasFromEn = en ? HERO_ALIAS_MAP[en.toLowerCase()] : undefined;
  const aliasFromJa = ja ? HERO_ALIAS_MAP[ja.toLowerCase()] : undefined;

  if (ja && en && ja.toLowerCase() !== en.toLowerCase() && !isRawClassName(ja) && !isRawClassName(en)) {
    return `${ja} (${en})`;
  }
  if (aliasFromJa) return aliasFromJa;
  if (aliasFromEn) return aliasFromEn;
  if (ja && !isRawClassName(ja)) return ja;
  if (en && !isRawClassName(en)) return en;
  return prettifyClassName(en || ja);
}

export function resolveHeroName(
  opts: {
    heroName?: string | null;
    heroId?: number | string | null;
    fallbackSelectValue?: string | null;
  },
  heroMapCache: Record<number, string> = BUILTIN_HERO_ID_MAP
): string {
  const { heroName, heroId, fallbackSelectValue } = opts;

  if (heroId !== undefined && heroId !== null && String(heroId).trim() !== '' && !heroName) {
    const numericId = Number(String(heroId).replace(/^hero\s*#?/i, '').trim());
    if (!Number.isNaN(numericId) && numericId > 0) {
      if (heroMapCache[numericId]) return heroMapCache[numericId];
      if (BUILTIN_HERO_ID_MAP[numericId]) return BUILTIN_HERO_ID_MAP[numericId];
      return `Hero #${numericId}`;
    }
  }

  if (heroName && String(heroName).trim() !== '') {
    const trimmed = String(heroName).trim();
    const aliasHit = HERO_ALIAS_MAP[trimmed.toLowerCase()];
    if (aliasHit) return aliasHit;
    return trimmed;
  }

  if (fallbackSelectValue && String(fallbackSelectValue).trim() !== '') {
    const trimmedFallback = String(fallbackSelectValue).trim();
    const aliasHit = HERO_ALIAS_MAP[trimmedFallback.toLowerCase()];
    return aliasHit || trimmedFallback;
  }

  return 'ウォーデン (Warden)';
}

function normalizeTeamValue(val: unknown): number | null {
  if (val === undefined || val === null) return null;
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  const s = String(val).trim().toLowerCase();
  if (s === '0' || s.endsWith('team0') || s === 'amber') return 0;
  if (s === '1' || s.endsWith('team1') || s === 'sapphire') return 1;
  return null;
}

export function determineMatchWin(
  playerOrHistory: Record<string, unknown>,
  winningTeamFromMeta: unknown = null
): boolean {
  if (typeof playerOrHistory.won === 'boolean') return playerOrHistory.won;

  // Player-level outcome in Deadlock API: 1 = Win, 2 = Loss (if numeric)
  const pOutcome = playerOrHistory.player_match_outcome;
  if (typeof pOutcome === 'number') {
    if (pOutcome === 1) return true;
    if (pOutcome === 2) return false;
  }

  const mOutcome = playerOrHistory.match_outcome;
  if (typeof mOutcome === 'string') {
    if (mOutcome.toLowerCase() === 'win') return true;
    if (mOutcome.toLowerCase() === 'loss') return false;
  }

  const metaWinTeam = normalizeTeamValue(winningTeamFromMeta);
  const pTeam = normalizeTeamValue(playerOrHistory.player_team ?? playerOrHistory.team);

  if (metaWinTeam !== null && pTeam !== null) {
    return metaWinTeam === pTeam;
  }

  const histResultTeam = normalizeTeamValue(playerOrHistory.match_result);
  if (histResultTeam !== null && pTeam !== null) {
    return histResultTeam === pTeam;
  }

  return false;
}

export function parseStartTimeMs(startTime: unknown, fallbackIndex = 0): number {
  if (typeof startTime === 'number' && startTime > 0) {
    return startTime < 1e12 ? startTime * 1000 : startTime;
  }
  if (typeof startTime === 'string' && startTime.trim() !== '') {
    const asNum = Number(startTime);
    if (!Number.isNaN(asNum) && asNum > 0) {
      return asNum < 1e12 ? asNum * 1000 : asNum;
    }
    const parsed = Date.parse(startTime);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now() - fallbackIndex * 120000;
}

export interface ExtractedCombatStats {
  playerDamage: number;
  objectiveDamage: number;
  healing: number;
  damageMitigated: number;
  damageTaken: number;
}

export function extractPlayerCombatStats(
  metaPlayer: Record<string, unknown> | null | undefined,
  historyMatch?: Record<string, unknown> | null
): ExtractedCombatStats {
  const statsArr = Array.isArray(metaPlayer?.stats) ? (metaPlayer.stats as Record<string, unknown>[]) : [];
  const lastStat = statsArr.length > 0 ? statsArr[statsArr.length - 1] : null;

  const num = (...vals: unknown[]): number => {
    for (const v of vals) {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
    }
    return 0;
  };

  return {
    playerDamage: num(lastStat?.player_damage, metaPlayer?.player_damage, historyMatch?.player_damage),
    objectiveDamage: num(
      lastStat?.boss_damage,
      metaPlayer?.boss_damage,
      historyMatch?.boss_damage,
      historyMatch?.objective_damage
    ),
    healing: num(lastStat?.player_healing, metaPlayer?.player_healing, historyMatch?.player_healing),
    damageMitigated: num(lastStat?.damage_mitigated, metaPlayer?.damage_mitigated),
    damageTaken: num(lastStat?.player_damage_taken, metaPlayer?.player_damage_taken),
  };
}

export function lookupItemInCache(
  rawId: number | string | undefined | null,
  itemMapCache: Record<string, ItemDictionaryEntry>
): ItemDictionaryEntry | null {
  if (rawId === undefined || rawId === null) return null;
  const num = Number(rawId);
  if (Number.isNaN(num)) return null;
  const uintKey = String(num >>> 0);
  return itemMapCache[String(num)] || itemMapCache[uintKey] || null;
}

export function extractPurchasedItems(
  rawList: RawItemEntry[] | number[] | undefined | null,
  itemMapCache: Record<string, ItemDictionaryEntry>
): BuildItem[] {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return [];
  }

  // First pass: detect IDs that clearly represent hero abilities (multiple ability-upgrade hashes)
  const abilityIds = new Set<number>();
  for (const entry of rawList) {
    if (entry && typeof entry === 'object') {
      const id = Number(entry.item_id ?? entry.id);
      if (!Number.isNaN(id) && id > 0 && entry.upgrade_id !== undefined && entry.upgrade_id !== 1 && entry.upgrade_id !== 0) {
        abilityIds.add(id);
      }
    }
  }

  const resolved: BuildItem[] = [];
  const seenKeys = new Set<string>();

  for (const entry of rawList) {
    const isObj = entry !== null && typeof entry === 'object';
    const id = isObj
      ? Number(entry.item_id ?? entry.id)
      : Number(entry);

    if (Number.isNaN(id) || id <= 0) continue;

    // In Deadlock metadata, ability unlocks/upgrades either have upgrade_id > 1
    // or match an abilityId with upgrade_id === 0. Shop items have upgrade_id === 1.
    if (isObj) {
      if (entry.upgrade_id !== undefined && entry.upgrade_id !== 1) {
        const cached = lookupItemInCache(id, itemMapCache);
        if (!cached || !cached.isUpgrade) {
          continue;
        }
      }
      if (abilityIds.has(id)) continue;
    }

    const info = lookupItemInCache(id, itemMapCache);
    if (info && !info.isUpgrade) {
      continue;
    }

    const buyTimeS = isObj && typeof entry.game_time_s === 'number' ? entry.game_time_s : null;
    const soldTimeS =
      isObj && typeof entry.sold_time_s === 'number' && entry.sold_time_s > 0
        ? entry.sold_time_s
        : null;
    const isSold = soldTimeS !== null;
    const isUpgraded = isSold && isObj && entry.flags === 1;

    const entryClassName = info?.className || (isObj ? entry.class_name : undefined);
    const isBroker = Boolean(
      info?.isBroker ||
        isBrokerHolidayItem({
          id,
          className: entryClassName,
          imageUrl: info?.imageUrl,
        })
    );
    const brokerMeta = isBroker
      ? lookupBrokerHolidayItem({ id, className: entryClassName })
      : null;

    const rawFallbackName = isObj ? entry.item_name || entry.name || prettifyClassName(entry.class_name) : '';
    const displayName =
      (brokerMeta && (!info || isRawClassName(info.name))
        ? `${brokerMeta.jaName} (${brokerMeta.enName})`
        : info?.name) ||
      (brokerMeta ? `${brokerMeta.jaName} (${brokerMeta.enName})` : '') ||
      (rawFallbackName && !isRawClassName(rawFallbackName) ? rawFallbackName : '') ||
      `Item #${id}`;

    const dedupeKey = `${id}-${isSold ? `sold-${soldTimeS}` : 'active'}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    resolved.push({
      id,
      name: displayName,
      enName: info?.enName || brokerMeta?.enName,
      className: entryClassName,
      slot: info?.slot || brokerMeta?.slot || '',
      tier: info?.tier || brokerMeta?.tier,
      cost: isBroker ? 0 : info?.cost || 0,
      isActive: info?.isActive ?? brokerMeta?.isActive,
      buyTimeS,
      soldTimeS,
      sold: isSold,
      upgraded: isUpgraded,
      isBroker: isBroker || undefined,
    });
  }

  resolved.sort((a, b) => {
    const aSold = Boolean(a.sold);
    const bSold = Boolean(b.sold);
    if (aSold !== bSold) return aSold ? 1 : -1;
    if (!aSold) {
      if ((b.cost || 0) !== (a.cost || 0)) return (b.cost || 0) - (a.cost || 0);
      return (a.buyTimeS ?? 0) - (b.buyTimeS ?? 0);
    }
    return (a.soldTimeS ?? 0) - (b.soldTimeS ?? 0);
  });

  return resolved;
}

export function sortMatchesNewestFirst(list: MatchRecord[]): MatchRecord[] {
  return [...list].sort((a, b) => {
    const tsA = typeof a.timestamp === 'number' ? a.timestamp : 0;
    const tsB = typeof b.timestamp === 'number' ? b.timestamp : 0;
    if (tsB !== tsA) return tsB - tsA;

    const mIdA = Number(a.matchId) || 0;
    const mIdB = Number(b.matchId) || 0;
    if (mIdB !== mIdA) return mIdB - mIdA;

    const orderA = typeof a.orderIndex === 'number' ? a.orderIndex : 0;
    const orderB = typeof b.orderIndex === 'number' ? b.orderIndex : 0;
    return orderB - orderA;
  });
}

function formatPctDiffLabel(ratio: number, invertBetter = false): string {
  const rawPct = Math.round((ratio - 1) * 100);
  if (!invertBetter) {
    return rawPct >= 0 ? `平均比 +${rawPct}%` : `平均比 ${rawPct}%`;
  }
  if (rawPct <= 0) {
    return `平均より ${Math.abs(rawPct)}% 少`;
  }
  return `平均より +${rawPct}% 多`;
}

function getRoleSoulTips(role: HeroRoleKey): { sTip: string; aTip: string; bTip: string } {
  switch (role) {
    case 'gun_carry':
      return {
        sTip: 'M1キャリーの強みである装備差が作れています。3,200/6,400枠の購入直前は単独キャッチを避け、ショップ更新直後に主導権を握りましょう。',
        aTip: 'キャリー帯で差を付けるには、10〜20分の交戦待機中に自陣Tier2キャンプと移動経路の木箱を確実に回収し分速+100の上積みを狙いましょう。',
        bTip: 'M1キャリーは装備完成が遅れると火力が伸びません。中央での目的ないにらみ合いを減らし、サイド押し→裏中立回収→合流を徹底してください。',
      };
    case 'objective_pusher':
      return {
        sTip: '高いファーム速度をそのままサイドプレッシャーに還元できています。敵が複数で寄る動きを見せたら即別レーンへ展開しましょう。',
        aTip: 'ウェーブ処理後に手前のジャングル1箇所と敵側の木箱を挟むだけで、スプリット圧を保ちながら分速を一段引き上げられます。',
        bTip: 'プッシャー枠はウェーブ管理が生命線です。Monster Roundsや機動力枠で素早くウェーブを押し切り、余った時間で中立を回しましょう。',
      };
    case 'spirit_burst':
      return {
        sTip: 'スキル主体の高いクリア速度で経済優位を確保できています。重要CDと6,400スピリット完成を合わせて集団戦を起こしましょう。',
        aTip: 'スキル範囲で中立キャンプをまとめて処理しやすいため、レーン押し上げ後の10秒で2〜3体の中立を並行回収すると効率が跳ね上がります。',
        bTip: 'スキル待ちの時間にレーン外で棒立ちになりがちです。CD中に安全なウェーブと壺・木箱を回収する動線を意識しましょう。',
      };
    case 'frontline_bruiser':
      return {
        sTip: '前線役の役割をこなしつつキャリー並みの経済を維持できています。得たソウル優位を耐久・CC枠に回し集団戦の先頭を張り続けましょう。',
        aTip: '小競り合いに顔を出しつつも、戦闘が起きない15秒で自陣キャンプ1箇所を挟めると終盤の耐久装備が1手早く完成します。',
        bTip: '前線で戦い続けてソウルが止まりがちです。ウェーブがタワーに押されている時は1度処理してからエンゲージに参加しましょう。',
      };
    case 'assassin_pick':
      return {
        sTip: 'ロームとファームの両立が見事です。経済リードを活かして孤立した敵キャリーへのワンピックを狙い続けましょう。',
        aTip: 'ロームに失敗した直後に手ぶらで戻らず、敵陣や橋周辺の木箱・中立を1つ奪ってからレーンへ戻るとソウル損失を防げます。',
        bTip: 'キル狙いの待機時間が長すぎると経済差で返り討ちに合います。次のウェーブ到着前に素早くジャングルを挟む癖を付けましょう。',
      };
    case 'support_initiator':
      return {
        sTip: '味方にレーンを譲りつつも必要な支援装備を最速で揃えられています。経済リードをRescue BeamやCC拡張へ繋げましょう。',
        aTip: '味方キャリーとウェーブを分け合う時間帯は、マップ移動中の壺・木箱回収とアシスト関与で不足分を補うと装備が遅れません。',
        bTip: '支援枠でもコアの3,200装備（Rescue Beam/Knockdown等）が遅れると集団戦に影響します。ウェーブ処理とアシスト関与の回数を増やしましょう。',
      };
  }
}

function getRoleSurvTips(role: HeroRoleKey): { sTip: string; aTip: string; bTip: string } {
  switch (role) {
    case 'frontline_bruiser':
      return {
        sTip: '前線で圧力を出しながらデスを極限まで抑えられています。この粘り強さがあれば味方の後衛が自由に火力を出し切れます。',
        aTip: '前衛の役割上ヘイトは集まりますが、敵の反撃CCが見えた瞬間に「引く一呼吸」を作れるとさらに盤面維持力が上がります。',
        bTip: '味方が寄る前に1人で突出しすぎています。Metal Skin / Fortitude / Warp Stone等の耐え・離脱枠を早め、味方の射線が通る位置で戦いましょう。',
      };
    case 'assassin_pick':
      return {
        sTip: 'キルを絡めながら一切隙を見せない完璧な生存管理です。高い賞金を渡さずプレッシャーを掛け続けられました。',
        aTip: '仕掛けた後の離脱ルート（壁・ジップライン・ブリンク先）をエントリー前に1つ決めておくと終盤の交換デスを減らせます。',
        bTip: '孤立狙いの飛び込み後に逃げ切れていません。Majestic Leap / Warp Stone / Veil Walker等の脱出手段か、敵人数確認後の仕掛けを徹底しましょう。',
      };
    case 'support_initiator':
      return {
        sTip: 'ほぼ落ちずに味方を支え続けた理想的なポジショニングです。常に生存して2回目・3回目のスキル回転を通せています。',
        aTip: '前衛の1歩後ろを維持し、自分が真っ先に落とされない距離感を守るだけで味方の生存率も同時に上がります。',
        bTip: '支援役が最初に落ちるとチーム全体が崩壊します。Debuff RemoverやRescue Beamを自分の自衛にも使い、視界外への単独移動を控えましょう。',
      };
    case 'objective_pusher':
      return {
        sTip: '深くプッシュしながら完璧な引き際でデスを回避できています。相手を振り回しつつ一度も捕まらない理想の展開です。',
        aTip: '敵がミニマップから2人消えたタイミングで即ブリンク・ジップライン離脱する基準を作ると、プッシュ死をさらに減らせます。',
        bTip: 'タワー削りに夢中になって囲まれるデスが多めです。プッシュ中の敵人数チェックを徹底し、移動・離脱枠（Fleetfoot / Warp Stone）を用意しましょう。',
      };
    case 'spirit_burst':
      return {
        sTip: '高火力を出しつつ被弾位置を徹底管理できています。スキルを撃ち切った後の引き際が極めて的確です。',
        aTip: 'スキル一式を吐いた直後のCD中は必ずカバー裏へ下がるリズムを意識すると、終盤のキャッチ死が激減します。',
        bTip: 'スキルを当てに行く際に前へ出すぎて返り討ちに遭っています。Greater ExpansionやEthereal Shift/Counterspellで射程と自衛を確保しましょう。',
      };
    case 'gun_carry':
      return {
        sTip: 'キャリーとして最高水準の生存率です。一度もリズムを崩さず終盤まで最高火力を維持できました。',
        aTip: '敵のエンゲージ役（Lash/Dynamo/Mo&Krill等）の位置が見えてから前に出て射撃を始めるだけで、勝率がさらに安定します。',
        bTip: '銃を撃ち続ける意識が強く引き際が遅れています。相手CCに対するDebuff Remover / Unstoppableや、立ち位置のリセットを最優先してください。',
      };
  }
}

function selectEarlyLaneSnapshot(m: MatchRecord): MatchTimeSnapshot | null {
  const snaps = Array.isArray(m.timelineSnapshots)
    ? m.timelineSnapshots.filter((s) => s && s.timeStampS >= 180).sort((a, b) => a.timeStampS - b.timeStampS)
    : [];
  if (snaps.length === 0) return null;

  const towerSec = m.firstGuardianFallSec;
  if (typeof towerSec === 'number' && towerSec >= 300 && towerSec <= 1080) {
    const capSec = Math.min(900, towerSec + 30);
    const beforeTower = snaps.filter((s) => s.timeStampS <= capSec);
    if (beforeTower.length > 0) {
      return beforeTower[beforeTower.length - 1];
    }
    return snaps[0];
  }

  const exact12 = snaps.find((s) => s.timeStampS === 720);
  if (exact12) return exact12;
  const exact9 = snaps.find((s) => s.timeStampS === 540);
  if (exact9) return exact9;
  const upTo12 = snaps.filter((s) => s.timeStampS <= 720);
  return upTo12.length > 0 ? upTo12[upTo12.length - 1] : snaps[0];
}

interface RosterEnvSnapshot {
  hasRosterContext: boolean;
  environmentKey: MatchEnvironmentKey;
  environmentLabel: string;
  environmentSummary: string;
  teamKills: number | null;
  teamDeaths: number | null;
  enemyKills: number | null;
  enemyDeaths: number | null;
  teamSoulDiff: number | null;
  teamSoulDiffPct: number | null;
  allyAvgDpm10: number | null;
  strugglingAlliesCount: number | null;
  myDeathSharePct: number | null;
  myDmgSharePct: number | null;
  myObjSharePct: number | null;
  myKillParticipationPct: number | null;
}

function computeRosterEnvironmentSnapshot(
  m: MatchRecord,
  mins: number,
  rosterRecords?: MatchRecord[] | null
): RosterEnvSnapshot {
  const empty: RosterEnvSnapshot = {
    hasRosterContext: false,
    environmentKey: 'solo_unknown',
    environmentLabel: '単体戦績基準（全12人未読込）',
    environmentSummary: '全12人スコアボード読込で味方・敵のK/D差や経済差を加味して補正評価します。',
    teamKills: null,
    teamDeaths: null,
    enemyKills: null,
    enemyDeaths: null,
    teamSoulDiff: null,
    teamSoulDiffPct: null,
    allyAvgDpm10: null,
    strugglingAlliesCount: null,
    myDeathSharePct: null,
    myDmgSharePct: null,
    myObjSharePct: null,
    myKillParticipationPct: null,
  };

  if (!Array.isArray(rosterRecords) || rosterRecords.length < 4) return empty;

  const myRecord =
    rosterRecords.find(
      (r) =>
        (m.accountId && r.accountId === m.accountId) ||
        r.id === m.id ||
        (r.heroId && m.heroId && r.heroId === m.heroId && r.result === m.result)
    ) || m;

  const myTeam = rosterRecords.filter((r) => r.result === myRecord.result);
  const enemies = rosterRecords.filter((r) => r.result !== myRecord.result);
  if (myTeam.length < 2 || enemies.length < 2) return empty;

  let teamKills = 0;
  let teamDeaths = 0;
  let teamSouls = 0;
  let teamPlayerDmg = 0;
  let teamObjDmg = 0;
  for (const p of myTeam) {
    teamKills += p.kills;
    teamDeaths += p.deaths;
    teamSouls += p.souls;
    teamPlayerDmg += p.playerDamage;
    teamObjDmg += p.objectiveDamage;
  }

  let enemyKills = 0;
  let enemyDeaths = 0;
  let enemySouls = 0;
  for (const p of enemies) {
    enemyKills += p.kills;
    enemyDeaths += p.deaths;
    enemySouls += p.souls;
  }

  const allies = myTeam.filter((r) => r !== myRecord);
  const enemyAvgSpm = enemySouls / Math.max(1, enemies.length) / mins;
  let allyDpm10Sum = 0;
  let strugglingAlliesCount = 0;
  for (const ally of allies) {
    const allyMins = Math.max(1, getDurationMinutesFloat(ally));
    const allySpm = ally.souls / allyMins;
    const allyDpm10 = ally.deaths / (allyMins / 10);
    const allyKda = (ally.kills + ally.assists) / Math.max(1, ally.deaths);
    allyDpm10Sum += allyDpm10;
    if (
      (allyDpm10 >= 2.5 && allyKda < 1.6) ||
      (allyDpm10 >= 2.05 && allyKda < 1.25) ||
      (allySpm < enemyAvgSpm * 0.78 && allyKda < 1.9) ||
      allyDpm10 >= 3.2
    ) {
      strugglingAlliesCount += 1;
    }
  }

  const allyAvgDpm10 = allies.length > 0 ? Number((allyDpm10Sum / allies.length).toFixed(2)) : null;
  const teamSoulDiff = teamSouls - enemySouls;
  const teamSoulDiffPct = enemySouls > 0 ? Math.round((teamSoulDiff / enemySouls) * 100) : 0;
  const teamKdRatio = teamKills / Math.max(1, teamDeaths);
  const myDeathSharePct =
    teamDeaths > 0 ? Math.round((myRecord.deaths / teamDeaths) * 100) : Math.round(100 / myTeam.length);
  const myDmgSharePct =
    teamPlayerDmg > 0 ? Math.round((myRecord.playerDamage / teamPlayerDmg) * 100) : Math.round(100 / myTeam.length);
  const myObjSharePct =
    teamObjDmg > 0 ? Math.round((myRecord.objectiveDamage / teamObjDmg) * 100) : 0;
  const myKillParticipationPct =
    teamKills > 0 ? Math.min(100, Math.round(((myRecord.kills + myRecord.assists) / teamKills) * 100)) : 0;

  let environmentKey: MatchEnvironmentKey;
  let environmentLabel: string;
  if (
    (myRecord.result === 'Loss' && (teamKdRatio <= 0.74 || teamSoulDiffPct <= -9)) ||
    (teamKills - enemyKills <= -12 && strugglingAlliesCount >= 2)
  ) {
    environmentKey = 'heavy_disadvantage';
    environmentLabel = `重度劣勢・防衛展開 (味方${teamKills}K/${teamDeaths}D · 経済差 ${teamSoulDiffPct >= 0 ? '+' : ''}${teamSoulDiffPct}%)`;
  } else if (
    teamKdRatio <= 0.90 ||
    teamSoulDiffPct <= -4 ||
    (myRecord.result === 'Loss' && strugglingAlliesCount >= 2)
  ) {
    environmentKey = 'moderate_disadvantage';
    environmentLabel = `劣勢展開 (味方${teamKills}K/${teamDeaths}D · 経済差 ${teamSoulDiffPct >= 0 ? '+' : ''}${teamSoulDiffPct}%)`;
  } else if (teamKdRatio >= 1.25 || teamSoulDiffPct >= 6) {
    environmentKey = 'advantage';
    environmentLabel = `優勢・主導権あり (味方${teamKills}K/${teamDeaths}D · 経済差 ${teamSoulDiffPct >= 0 ? '+' : ''}${teamSoulDiffPct}%)`;
  } else {
    environmentKey = 'even';
    environmentLabel = `互角・接戦 (味方${teamKills}K/${teamDeaths}D · 経済差 ${teamSoulDiffPct >= 0 ? '+' : ''}${teamSoulDiffPct}%)`;
  }

  const soulDiffStr = `${teamSoulDiff >= 0 ? '+' : ''}${teamSoulDiff.toLocaleString()}`;
  const environmentSummary = `味方合計 ${teamKills}K/${teamDeaths}D vs 敵合計 ${enemyKills}K/${enemyDeaths}D（経済差 ${soulDiffStr} / ${teamSoulDiffPct >= 0 ? '+' : ''}${teamSoulDiffPct}%）· 他味方平均 ${allyAvgDpm10 ?? '--'}死/10分（苦戦 ${strugglingAlliesCount}/${allies.length}人）`;

  return {
    hasRosterContext: true,
    environmentKey,
    environmentLabel,
    environmentSummary,
    teamKills,
    teamDeaths,
    enemyKills,
    enemyDeaths,
    teamSoulDiff,
    teamSoulDiffPct,
    allyAvgDpm10,
    strugglingAlliesCount,
    myDeathSharePct,
    myDmgSharePct,
    myObjSharePct,
    myKillParticipationPct,
  };
}

export function evaluateMatch(
  m: MatchRecord,
  heroStatsMap?: Record<number, HeroCommunityBenchmark> | null,
  rosterRecords?: MatchRecord[] | null
): MatchEvaluation {
  const mins = getDurationMinutesFloat(m);
  const spm = Math.round(m.souls / mins);
  const dpm10 = (m.deaths / mins) * 10;
  const totalDmg = m.playerDamage + m.objectiveDamage;
  const objRatio = totalDmg > 0 ? Math.round((m.objectiveDamage / totalDmg) * 100) : 0;
  const csPerMin = ((m.lastHits + m.denies) / mins).toFixed(1);
  const lhPerMin = Number((m.lastHits / mins).toFixed(1));
  const deniesPer10 = Number(((m.denies / mins) * 10).toFixed(1));
  const heroDmgPerMin = Math.round(m.playerDamage / mins);
  const dmgPerDeath = Math.round(m.playerDamage / Math.max(1, m.deaths));
  const kaPer10 = Number((((m.kills + m.assists) / mins) * 10).toFixed(1));
  const kdaRatio = Number(((m.kills + m.assists) / Math.max(1, m.deaths)).toFixed(2));
  const healPerMin = Math.round((m.healing || 0) / mins);

  const taken = m.damageTaken || 0;
  const mitigated = m.damageMitigated || 0;
  const mitigationPct =
    taken + mitigated > 0 ? Math.round((mitigated / (taken + mitigated)) * 100) : null;

  const isSupportHeuristic =
    (m.assists >= Math.max(8, m.kills * 2) && (m.healing >= 12000 || healPerMin >= 400)) ||
    (m.healing >= 20000 && m.assists >= 12);

  // Scores use `role`; the text uses the same role names as the hero guide and the tier list
  const roleProfile = getHeroRoleProfile(m.heroId, m.hero, isSupportHeuristic);
  const mainRole = getMainRole(m.heroId, false);
  const heroRole = mainRole
    ? { ...roleProfile, roleShortLabel: mainRole.name, roleDescription: mainRole.desc }
    : roleProfile;
  const heroBenchmark = getHeroCommunityBenchmark(m.heroId, m.hero, heroStatsMap, heroRole.role);
  const isSupportProfile = heroRole.role === 'support_initiator' || isSupportHeuristic;
  const heroShortName = m.hero.split(' (')[0];
  const rosterEnv = computeRosterEnvironmentSnapshot(m, mins, rosterRecords);
  const isDisadvantagedEnv =
    rosterEnv.environmentKey === 'heavy_disadvantage' || rosterEnv.environmentKey === 'moderate_disadvantage';
  const isHeavyDisadvantage = rosterEnv.environmentKey === 'heavy_disadvantage';
  const heroAvgKda = (heroBenchmark.avgKills + heroBenchmark.avgAssists) / Math.max(1, heroBenchmark.avgDeaths);
  const heroExpectedDmgPerDeath = Math.round(
    (heroBenchmark.heroDmgPerMinBenchmark * 40) / Math.max(1, heroBenchmark.avgDeaths)
  );
  const dmgPerDeathRatio = Number((dmgPerDeath / Math.max(800, heroExpectedDmgPerDeath)).toFixed(2));
  const isLowDeathDiscipline =
    dpm10 <= Math.min(1.45, heroBenchmark.dpm10Benchmark * 0.72) ||
    (rosterEnv.myDeathSharePct !== null && rosterEnv.myDeathSharePct <= 9 && dpm10 <= 1.65);

  // Precompute cross-card ratios so every axis can judge real conversion & tradeoffs
  const dmgBench = heroBenchmark.heroDmgPerMinBenchmark;
  const dmgRatio = heroDmgPerMin / Math.max(1, dmgBench);
  const dmgPctNote = formatPctDiffLabel(dmgRatio);
  const dmgPerDeathPctNote = formatPctDiffLabel(dmgPerDeathRatio);
  const expectedKillsByHero = Math.max(2, (heroBenchmark.avgKills / 40) * mins);
  const killConversionRatio = m.kills / expectedKillsByHero;
  const expectedObjDmg = Math.max(800, Math.round(heroBenchmark.objDmgPerMinBenchmark * mins));
  const objRatioVsHero = m.objectiveDamage / expectedObjDmg;
  const objPctNote = formatPctDiffLabel(objRatioVsHero);
  const kaBench = heroBenchmark.kaPer10Benchmark;
  const kaRatio = kaPer10 / Math.max(1, kaBench);
  const kdaVsHero = kdaRatio / Math.max(1.2, heroAvgKda);
  const lhBench = heroBenchmark.lhPerMinBenchmark;
  const denyBench = heroBenchmark.deniesPer10Benchmark;
  const lhRatio = lhPerMin / Math.max(1, lhBench);
  const denyRatio = deniesPer10 / Math.max(0.5, denyBench);

  const sortedSnaps = Array.isArray(m.timelineSnapshots)
    ? [...m.timelineSnapshots].filter((s) => s && s.timeStampS >= 0).sort((a, b) => a.timeStampS - b.timeStampS)
    : [];
  const earlySnap = selectEarlyLaneSnapshot(m);
  const finalSnap = sortedSnaps.length > 0 ? sortedSnaps[sortedSnaps.length - 1] : null;
  const earlyDeathsVal = earlySnap ? earlySnap.deaths : null;
  const earlyNeutralKillsVal = earlySnap?.neutralKills ?? 0;
  const finalNeutralKills =
    finalSnap && typeof finalSnap.neutralKills === 'number' ? finalSnap.neutralKills : null;
  const finalNeutralSouls =
    finalSnap && typeof finalSnap.goldNeutralCreep === 'number'
      ? (finalSnap.goldNeutralCreep || 0) + (finalSnap.goldNeutralCreepOrbs || 0)
      : null;
  const neutralSoulSharePct =
    finalNeutralSouls !== null && m.souls > 0 ? Math.round((finalNeutralSouls / m.souls) * 100) : null;
  const laneComparison = computeLaneMatchupComparison(m, rosterRecords);

  // Track severity gaps (higher score = bigger bottleneck)
  const gapScores: { key: string; severity: number; label: string; fix: string }[] = [];

  // 1. Soul Efficiency, Neutral Balance & Real-Match Conversion (Catches AFK Farming)
  const soulBenchmark = heroBenchmark.spmBenchmark;
  const soulRatio = spm / Math.max(1, soulBenchmark);
  const soulDelta = Math.round((spm - soulBenchmark) * mins);
  const soulDeltaLabel = soulDelta >= 0 ? `+${soulDelta.toLocaleString()}` : soulDelta.toLocaleString();
  const soulPctNote = formatPctDiffLabel(soulRatio);
  const soulTips = getRoleSoulTips(heroRole.role);
  const soulSThreshold =
    heroRole.role === 'support_initiator' ? 1.02 : heroRole.role === 'gun_carry' || heroRole.role === 'objective_pusher' ? 1.14 : 1.10;
  const soulAThreshold =
    heroRole.role === 'support_initiator' ? 0.86 : heroRole.role === 'gun_carry' || heroRole.role === 'objective_pusher' ? 0.95 : 0.93;
  const soulBThreshold =
    heroRole.role === 'support_initiator' ? 0.72 : heroRole.role === 'gun_carry' || heroRole.role === 'objective_pusher' ? 0.80 : 0.78;

  const isActiveSplitPusher =
    (heroRole.role === 'objective_pusher' || heroRole.siegeCapability === 'high') && objRatioVsHero >= 1.22;
  const myKpPct = rosterEnv.myKillParticipationPct;
  const lowKpSignal = myKpPct !== null ? myKpPct < 34 : kaRatio < 0.72;
  const veryLowKpSignal = myKpPct !== null ? myKpPct < 24 : kaRatio < 0.55;
  const isHeavyNeutralCage =
    neutralSoulSharePct !== null ? neutralSoulSharePct >= 22 : earlyNeutralKillsVal >= 7 && lhRatio < 0.96;
  const isDisadvantagedDisciplinedFarm =
    (isDisadvantagedEnv || (!rosterEnv.hasRosterContext && m.result === 'Loss')) &&
    isLowDeathDiscipline &&
    dmgPerDeathRatio >= 1.0 &&
    !veryLowKpSignal &&
    !isHeavyNeutralCage;

  const isSevereOverFarming =
    !isSupportProfile &&
    !isActiveSplitPusher &&
    !isDisadvantagedDisciplinedFarm &&
    ((soulRatio >= 0.96 &&
      (dmgRatio < 0.68 || (veryLowKpSignal && dmgRatio < 0.85)) &&
      objRatioVsHero < 0.84 &&
      (kaRatio < 0.75 || lowKpSignal || killConversionRatio < 0.55)) ||
      (isHeavyNeutralCage && soulRatio >= 0.90 && dmgRatio < 0.72 && kaRatio < 0.76 && objRatioVsHero < 0.86));

  const isModerateOverFarming =
    !isSevereOverFarming &&
    !isSupportProfile &&
    !isActiveSplitPusher &&
    !isDisadvantagedDisciplinedFarm &&
    soulRatio >= Math.min(soulSThreshold, 1.04) &&
    dmgRatio < 0.82 &&
    (kaRatio < 0.82 || lowKpSignal) &&
    objRatioVsHero < 1.02;

  const soulConversionPct = Math.round(
    (Math.min(1.5, dmgRatio) * 0.55 + Math.min(1.5, objRatioVsHero) * 0.25 + Math.min(1.5, kaRatio) * 0.20) * 100
  );
  const soulSubMetrics: DiagnosticSubMetric[] = [
    {
      label: '分速ソウル',
      value: `${spm.toLocaleString()}/分 (${soulPctNote})`,
      tone: isSevereOverFarming ? 'warn' : soulRatio >= soulAThreshold ? 'good' : soulRatio >= soulBThreshold ? 'warn' : 'bad',
    },
    {
      label: 'LH密度',
      value: `${lhPerMin}/分 (${m.lastHits})`,
      tone: lhRatio >= 0.92 ? 'good' : lhRatio >= 0.75 ? 'warn' : 'bad',
    },
    {
      label: '実戦還元率',
      value: `${soulConversionPct}%`,
      tone: isSevereOverFarming || soulConversionPct < 65 ? 'bad' : isModerateOverFarming || soulConversionPct < 82 ? 'warn' : 'good',
    },
  ];
  if (neutralSoulSharePct !== null) {
    soulSubMetrics.push({
      label: '中立比率',
      value: `${neutralSoulSharePct}% (${finalNeutralKills ?? 0}体)`,
      tone: neutralSoulSharePct >= 22 && lowKpSignal ? 'bad' : neutralSoulSharePct >= 20 ? 'warn' : 'neutral',
    });
  } else if (earlySnap) {
    soulSubMetrics.push({
      label: '序盤中立',
      value: `${earlyNeutralKillsVal}体`,
      tone: earlyNeutralKillsVal >= 7 && lowKpSignal ? 'warn' : 'neutral',
    });
  }

  let soulCard: DiagnosticCard;
  if (isSevereOverFarming) {
    const kpText = myKpPct !== null ? `KP ${myKpPct}%` : `K+A ${kaPer10}/10分`;
    soulCard = {
      title: '1. ソウル効率・ファーム速度',
      grade: isHeavyNeutralCage ? 'C (中立籠もり・実戦未還元)' : 'C (ファーム偏重・実戦未還元)',
      level: 'C',
      metricSummary: `${spm.toLocaleString()}/分 · 実戦還元 ${soulConversionPct}%`,
      benchmarkNote: `${heroShortName}平均 ${soulBenchmark.toLocaleString()}/分 (${soulPctNote}) · 対人${dmgPctNote} / 対物${objPctNote}`,
      desc: `分速 ${spm.toLocaleString()} ソウル（${soulPctNote}）を集められていますが、対人火力（${heroDmgPerMin.toLocaleString()}/分・${dmgPctNote}）・集団戦関与（${kpText}）・対物圧（${m.objectiveDamage.toLocaleString()} Dmg）へ全く還元できていません。${isHeavyNeutralCage ? '中立キャンプや裏レーンに籠もりすぎてチームを5v6の数的不利に晒しています。' : '装備差を作った時間帯に交戦・タワー圧へ変換できていない典型的オーバーファームです。'}`,
      coachingTip:
        '3,200/6,400装備の節目を買った直後は中立キャンプを打ち切り、必ず味方の交戦かWalkerプッシュへ1アクション繋いでから次のファームへ戻ってください。',
      subMetrics: soulSubMetrics,
      diagnosisFactors: [
        `ソウル収集は平均比 ${soulPctNote} なのに、対人(${dmgPctNote})・${kpText}・対物(${objPctNote})の実戦還元率 ${soulConversionPct}% が大幅不足`,
        isHeavyNeutralCage
          ? `中立比率${neutralSoulSharePct !== null ? ` ${neutralSoulSharePct}% (${finalNeutralKills}体)` : `序盤${earlyNeutralKillsVal}体`}と裏ファーム偏重が顕著`
          : '高ソウル帯を活かした集団戦合流やオブジェクト変換タイミングが遅れています',
        '稼いだソウル差を味方と共有・マップ主導権に変えないと、数値上のSPMが高くても試合に影響しません',
      ],
      actionChecklist: [
        '中盤の自陣Tier2/3キャンプを「全部狩ってから合流」せず、1箇所だけ取って即ウェーブ・集団戦へ寄る',
        '3,200または6,400コア購入直後の30秒は必ず前線・小規模戦かWalker圧に使うルールを固定する',
      ],
    };
    gapScores.push({
      key: 'farm_afk',
      severity: 9,
      label: `ファーム偏重・実戦未還元 (${spm.toLocaleString()}/分だが実戦還元${soulConversionPct}% / ${kpText})`,
      fix: 'コア購入直後は中立に籠もらず30秒以内に集団戦またはWalker削りへ参加し、稼いだソウルを盤面圧へ変換する',
    });
  } else if (isModerateOverFarming) {
    const kpText = myKpPct !== null ? `KP ${myKpPct}%` : `K+A ${kaPer10}/10分`;
    soulCard = {
      title: '1. ソウル効率・ファーム速度',
      grade: 'B (高ファーム・還元不足)',
      level: 'B',
      metricSummary: `${spm.toLocaleString()}/分 · 実戦還元 ${soulConversionPct}%`,
      benchmarkNote: `${heroShortName}平均 ${soulBenchmark.toLocaleString()}/分 (${soulPctNote}) · 対人${dmgPctNote}`,
      desc: `分速 ${spm.toLocaleString()} ソウル（${soulPctNote}）と資金面は順調な反面、対人火力（${dmgPctNote}）・${kpText}・対物（${objPctNote}）への変換が追いついていません。ファームの合間にもう一歩早く戦闘へ顔を出せていれば試合を支配できた水準です。`,
      coachingTip: soulTips.bTip,
      subMetrics: soulSubMetrics,
      diagnosisFactors: [
        `経済効率（${soulPctNote}）自体は合格以上だが、対人・対物還元率(${soulConversionPct}%)が伴っていません`,
        '味方が交戦を始めたタイミングでも自陣キャンプやサイド処理を終えるまで合流が遅れる傾向があります',
      ],
      actionChecklist: [
        'ミニマップで小競り合いが見えたら中立を途中で切り上げ、ジップラインで即合流する',
        '稼いだソウル優位で敵より先に3,200/6,400スパイクを叩き込み、小規模戦を強制する',
      ],
    };
    gapScores.push({
      key: 'farm_afk',
      severity: 6,
      label: `高ファームの盤面還元不足 (実戦還元 ${soulConversionPct}% / 対人${dmgPctNote})`,
      fix: '装備優位を作った直後の中立回りを控え、小規模戦・オブジェクト合流の優先度を上げる',
    });
  } else if (soulRatio >= soulSThreshold) {
    soulCard = {
      title: '1. ソウル効率・ファーム速度',
      grade: isActiveSplitPusher ? 'S (高経済×対物還元◎)' : 'S (同ヒーロー上位)',
      level: 'S',
      metricSummary: `${spm.toLocaleString()}/分 · 基準差 ${soulDeltaLabel}`,
      benchmarkNote: `${heroShortName}平均 ${soulBenchmark.toLocaleString()}/分 (${soulPctNote}) · ${heroRole.roleShortLabel}`,
      desc: `${heroShortName}の平均(${soulBenchmark.toLocaleString()}/分)を大きく上回る分速 ${spm.toLocaleString()} ソウル（${soulDeltaLabel}）を記録し、実戦還元率も ${soulConversionPct}% と${isActiveSplitPusher ? 'スプリット対物圧を含め' : '交戦・盤面圧へ'}しっかり繋げられています。`,
      coachingTip: soulTips.sTip,
      subMetrics: soulSubMetrics,
      diagnosisFactors: [
        `統計平均比 ${soulPctNote} の高速ファームと実戦還元 ${soulConversionPct}% を両立`,
        lhRatio >= 0.95 ? `LHペース ${lhPerMin}/分 とウェーブ処理の取りこぼしが少ない` : 'キル関与・中立回転で経済リードを構築',
      ],
      actionChecklist: [
        '6,400装備到達前の「端数抱え落ち」を避け、購入直前に無茶なキャッチを受けない',
        '築いたソウル差でMid Boss管理や敵陣ジャングル侵入の主導権を握り続ける',
      ],
    };
  } else if (soulRatio >= soulAThreshold) {
    soulCard = {
      title: '1. ソウル効率・ファーム速度',
      grade: 'A (ロール基準合格)',
      level: 'A',
      metricSummary: `${spm.toLocaleString()}/分 · 基準差 ${soulDeltaLabel}`,
      benchmarkNote: `${heroShortName}平均 ${soulBenchmark.toLocaleString()}/分 (${soulPctNote}) · ${heroRole.roleShortLabel}`,
      desc: `${heroShortName}の統計平均(${soulBenchmark.toLocaleString()}/分)に対して分速 ${spm.toLocaleString()} ソウル（${soulPctNote}）。${heroRole.roleShortLabel}として戦える資金は確保できています。`,
      coachingTip: soulTips.aTip,
      subMetrics: soulSubMetrics,
      diagnosisFactors: [
        `経済ペースは平均比 ${soulPctNote}、実戦還元率は ${soulConversionPct}%`,
        lhRatio < 0.85 ? `LH密度(${lhPerMin}/分 vs 平均${lhBench})を上げるとさらに安定します` : 'ウェーブ処理と合流バランスが安定圏内',
      ],
      actionChecklist: [
        '移動経路の木箱・壺・自陣小型中立を「通りがかり回収」してノーリスクで+80/分上積みする',
        '味方2人と同じレーンを過剰に分け合わず、空いているサイドウェーブを1人で回収する',
      ],
    };
    if (heroRole.role === 'gun_carry' || heroRole.role === 'objective_pusher') {
      gapScores.push({
        key: 'farm',
        severity: 2,
        label: `${heroRole.roleShortLabel}帯のソウル上積み余地 (${spm.toLocaleString()}/分 vs 平均${soulBenchmark.toLocaleString()}/分)`,
        fix: soulTips.aTip,
      });
    }
  } else if (soulRatio >= soulBThreshold) {
    soulCard = {
      title: '1. ソウル効率・ファーム速度',
      grade: 'B (経済差に注意)',
      level: 'B',
      metricSummary: `${spm.toLocaleString()}/分 · 基準差 ${soulDeltaLabel}`,
      benchmarkNote: `${heroShortName}平均 ${soulBenchmark.toLocaleString()}/分 (${soulPctNote}) · ${heroRole.roleShortLabel}`,
      desc: `${heroShortName}の平均（${soulBenchmark.toLocaleString()}/分）より約 ${Math.abs(soulDelta).toLocaleString()} ソウル（${soulPctNote}）遅れています。デスによる空白やサイドウェーブ取り逃しが影響しています。`,
      coachingTip: soulTips.bTip,
      subMetrics: soulSubMetrics,
      diagnosisFactors: [
        dpm10 >= 1.9 ? `10分あたり ${dpm10.toFixed(2)}デスの復帰空白がファーム速度を直撃` : '中盤の集団戦待機や移動ロスでウェーブ回収が止まっています',
        `LHペース ${lhPerMin}/分（${heroShortName}平均 ${lhBench}/分）でトルーパー収入が不足気味`,
      ],
      actionChecklist: [
        '中央レーンでの意味のない睨み合いを10秒で切り上げ、サイドの押し込みウェーブを回収する',
        'Monster Roundsや機動力枠を活用してウェーブ処理時間を半分に短縮する',
      ],
    };
    gapScores.push({
      key: 'farm',
      severity: isSupportProfile ? 3 : heroRole.role === 'gun_carry' || heroRole.role === 'objective_pusher' ? 7 : 5,
      label: `ソウル効率の伸び悩み (${spm.toLocaleString()}/分 / ${heroShortName}平均比 ${soulPctNote})`,
      fix: soulTips.bTip,
    });
  } else {
    const severeEconCollapse = soulRatio < 0.62;
    soulCard = {
      title: '1. ソウル効率・ファーム速度',
      grade: severeEconCollapse ? 'D (深刻な経済崩壊)' : 'C (大幅ファーム遅れ)',
      level: severeEconCollapse ? 'D' : 'C',
      metricSummary: `${spm.toLocaleString()}/分 · 基準差 ${soulDeltaLabel}`,
      benchmarkNote: `${heroShortName}平均 ${soulBenchmark.toLocaleString()}/分 (${soulPctNote}) · ${heroRole.roleShortLabel}`,
      desc: `${heroShortName}平均（${soulBenchmark.toLocaleString()}/分）から ${soulPctNote}（約 ${Math.abs(soulDelta).toLocaleString()} ソウル差）も引き離されており、装備更新が完全に止まっている状態です。`,
      coachingTip: soulTips.bTip,
      subMetrics: soulSubMetrics,
      diagnosisFactors: [
        `基準から約 ${Math.abs(soulDelta).toLocaleString()} ソウルの大差（コア装備1〜2個分遅れ）`,
        dpm10 >= 2.0 ? '頻繁なデスで安全地帯から押し出され、ファーム場所そのものを失っています' : 'ウェーブ処理と中立回収の動線が機能していません',
      ],
      actionChecklist: [
        '自陣タワー下まで流れてくるウェーブを1体も逃さず回収することを最優先にする',
        '不利な集団戦に毎回付き合わず、まず次の3,200装備完成まで安全側の資源回収を徹底する',
      ],
    };
    gapScores.push({
      key: 'farm',
      severity: severeEconCollapse ? 10 : 8,
      label: `深刻なファーム遅れ (${spm.toLocaleString()}/分 / ${heroShortName}平均比 ${soulPctNote})`,
      fix: soulTips.bTip,
    });
  }

  // 2. Survivability & Death Penalty (Strict multi-faceted evaluation: count, dpm10, value-per-death, early deaths, share)
  const estDeathDowntimeSec = Math.round(m.deaths * Math.min(60, 22 + mins * 0.75));
  const estDowntimeMin = (estDeathDowntimeSec / 60).toFixed(1);
  const estSoulLost = Math.round(m.deaths * (spm * 0.65 + 175));
  const mitigationSuffix = mitigationPct !== null ? `（被ダメ軽減率 ${mitigationPct}%）` : '';
  const deathBench = heroBenchmark.dpm10Benchmark;
  const deathRatio = dpm10 / Math.max(0.5, deathBench);
  const deathPctNote = formatPctDiffLabel(deathRatio, true);
  const survTips = getRoleSurvTips(heroRole.role);
  const deathSThreshold = heroRole.role === 'frontline_bruiser' ? 0.78 : heroRole.role === 'assassin_pick' ? 0.68 : 0.72;
  const lowValueDeathPenalty =
    m.deaths >= 5 && ((dmgPerDeathRatio < 0.72 && !isSupportProfile) || kdaRatio < 1.35);
  const heavyDeathCountPenalty = m.deaths >= 7 && mins <= 38;

  const survSubMetrics: DiagnosticSubMetric[] = [
    {
      label: 'デス数 / 10分',
      value: `${m.deaths}回 (${dpm10.toFixed(2)}/10m)`,
      tone: dpm10 <= 1.52 && m.deaths <= 6 ? 'good' : dpm10 <= 1.98 && !lowValueDeathPenalty ? 'warn' : 'bad',
    },
    {
      label: '1死あたり与ダメ',
      value: `${dmgPerDeath.toLocaleString()} (${dmgPerDeathPctNote})`,
      tone: dmgPerDeathRatio >= 1.0 ? 'good' : dmgPerDeathRatio >= 0.68 ? 'warn' : 'bad',
    },
    {
      label: '空白・推定損失',
      value: `約${estDowntimeMin}分 / ${estSoulLost.toLocaleString()}s`,
      tone: m.deaths <= 4 ? 'good' : m.deaths <= 6 ? 'warn' : 'bad',
    },
  ];
  if (earlyDeathsVal !== null) {
    survSubMetrics.push({
      label: '序盤デス',
      value: `${earlyDeathsVal}回`,
      tone: earlyDeathsVal === 0 ? 'good' : earlyDeathsVal <= 2 ? 'warn' : 'bad',
    });
  } else if (rosterEnv.myDeathSharePct !== null) {
    survSubMetrics.push({
      label: 'デス占有率',
      value: `${rosterEnv.myDeathSharePct}%`,
      tone: rosterEnv.myDeathSharePct <= 14 ? 'good' : rosterEnv.myDeathSharePct <= 20 ? 'warn' : 'bad',
    });
  } else if (mitigationPct !== null) {
    survSubMetrics.push({
      label: '被ダメ軽減率',
      value: `${mitigationPct}%`,
      tone: mitigationPct >= 28 ? 'good' : mitigationPct >= 15 ? 'warn' : 'neutral',
    });
  }

  let survCard: DiagnosticCard;
  const isSurvS =
    (deathRatio <= deathSThreshold &&
      dpm10 <= 1.52 &&
      (dmgPerDeathRatio >= 0.80 || isSupportProfile || m.deaths <= 2) &&
      kdaRatio >= 1.8) ||
    (dpm10 <= 0.90 && (kdaRatio >= 1.5 || m.deaths <= 3));
  const isSurvA =
    !isSurvS &&
    deathRatio <= 0.88 &&
    dpm10 <= 1.65 &&
    m.deaths <= 6 &&
    !lowValueDeathPenalty &&
    (earlyDeathsVal === null || earlyDeathsVal <= 2 || dpm10 <= 1.45);
  const isSurvB =
    !isSurvS &&
    !isSurvA &&
    !heavyDeathCountPenalty &&
    ((deathRatio <= 1.05 && dpm10 <= 1.98 && !lowValueDeathPenalty) ||
      (heroRole.role === 'frontline_bruiser' && dpm10 <= 2.08 && kdaRatio >= 2.2 && dmgPerDeathRatio >= 0.95));
  const isSurvD =
    !isSurvS &&
    !isSurvA &&
    !isSurvB &&
    (dpm10 >= 2.65 ||
      deathRatio >= 1.45 ||
      (dpm10 >= 2.15 && (kdaRatio < 1.15 || (dmgPerDeathRatio < 0.50 && !isSupportProfile))) ||
      (m.deaths >= 10 && kdaRatio < 1.8));

  if (isSurvS) {
    survCard = {
      title: '2. 生存力・デス損失管理',
      grade: 'S (鉄壁の生存力)',
      level: 'S',
      metricSummary: `${dpm10.toFixed(2)}/10分 · 合計 ${m.deaths}デス`,
      benchmarkNote: `${heroShortName}平均 ${deathBench.toFixed(2)}/10分 (平均${heroBenchmark.avgDeaths}死 / ${deathPctNote})`,
      desc: `${heroShortName}の平均（${deathBench.toFixed(2)}/10分）を大きく下回る ${dpm10.toFixed(2)} デス/10分${mitigationSuffix}。1死あたり ${dmgPerDeath.toLocaleString()} Dmg（${dmgPerDeathPctNote}）と価値の低いデスを出さず盤面圧力を維持できました。`,
      coachingTip: survTips.sTip,
      subMetrics: survSubMetrics,
      diagnosisFactors: [
        `被デス ${m.deaths}回（10分${dpm10.toFixed(2)}）で相手に渡したキル賞金・離脱損失（約${estDowntimeMin}分）を最小限に抑止`,
        `1死あたり与ダメ ${dmgPerDeath.toLocaleString()}（${dmgPerDeathPctNote}）・KDA ${kdaRatio.toFixed(2)} と生存価値が高い`,
      ],
      actionChecklist: [
        '低デス基準を維持しつつ、敵の主要CCが落ちた直後だけ一歩前へ踏み込む判断を継続する',
        '35分以降の長期戦では1デス=即敗北になりやすいため、単独での敵陣侵入だけは避ける',
      ],
    };
  } else if (isSurvA) {
    survCard = {
      title: '2. 生存力・デス損失管理',
      grade: 'A (堅実な生存管理)',
      level: 'A',
      metricSummary: `${dpm10.toFixed(2)}/10分 · 合計 ${m.deaths}デス`,
      benchmarkNote: `${heroShortName}平均 ${deathBench.toFixed(2)}/10分 (平均${heroBenchmark.avgDeaths}死 / ${deathPctNote})`,
      desc: `10分あたり ${dpm10.toFixed(2)} デス（計${m.deaths}回 / 離脱約 ${estDowntimeMin}分${mitigationSuffix}）で、1死あたり ${dmgPerDeath.toLocaleString()} Dmg（${dmgPerDeathPctNote}）の仕事を残せています。全体の生存ラインは合格です。`,
      coachingTip: survTips.aTip,
      subMetrics: survSubMetrics,
      diagnosisFactors: [
        `計 ${m.deaths}デス・推定損失約 ${estSoulLost.toLocaleString()} ソウルで致命的な崩壊は回避`,
        earlyDeathsVal !== null && earlyDeathsVal >= 2
          ? `序盤だけで ${earlyDeathsVal}デスしており、中盤以降の立て直しで補っています`
          : '1デスあたりの火力交換効率が崩れていない点は好材料です',
      ],
      actionChecklist: [
        '「目標デス4〜5回以下」を上限に、中盤以降に孤立してキャッチされる1〜2回を削る',
        '敵が見えない側のプッシュではブリンク・ダッシュを1本必ず離脱用に残す',
      ],
    };
    gapScores.push({
      key: 'deaths',
      severity: 2,
      label: '中終盤の不要デスのさらなる削減',
      fix: survTips.aTip,
    });
  } else if (isSurvB) {
    survCard = {
      title: '2. 生存力・デス損失管理',
      grade: 'B (デス境界線・引き際注意)',
      level: 'B',
      metricSummary: `${dpm10.toFixed(2)}/10分 · 合計 ${m.deaths}デス`,
      benchmarkNote: `${heroShortName}平均 ${deathBench.toFixed(2)}/10分 (平均${heroBenchmark.avgDeaths}死 / ${deathPctNote})`,
      desc: `10分あたり ${dpm10.toFixed(2)} デス（計${m.deaths}回）は許容上限の境界線で、離脱約 ${estDowntimeMin}分・推定 ${estSoulLost.toLocaleString()} ソウル相当のロスが発生しています${mitigationSuffix}。上位帯基準ではもう1〜2デスの削減が必要です。`,
      coachingTip: survTips.bTip,
      subMetrics: survSubMetrics,
      diagnosisFactors: [
        `コミュニティ平均(${deathBench.toFixed(2)}/10分)には近くても、実戦での計${m.deaths}デスは主導権を失う境界水準`,
        earlyDeathsVal !== null && earlyDeathsVal >= 2 ? `序盤 ${earlyDeathsVal}デスから雪崩が起き始めています` : '有利・互角からの無理な追撃で相手に逆転の賞金を渡しています',
      ],
      actionChecklist: [
        '敵2人以上がミニマップから消えた状態で単独の深押しをしない',
        '2つ目の3,200装備までに防御または脱出用アイテム（Warp Stone / Debuff Remover等）を1枠組む',
      ],
    };
    gapScores.push({
      key: 'deaths',
      severity: heroRole.role === 'gun_carry' || heroRole.role === 'assassin_pick' ? 6 : 5,
      label: `デス数の境界超過傾向 (計${m.deaths}死 / ${dpm10.toFixed(2)}デス/10分)`,
      fix: survTips.bTip,
    });
  } else if (!isSurvD) {
    survCard = {
      title: '2. 生存力・デス損失管理',
      grade: lowValueDeathPenalty ? 'C (低効率デス過多)' : 'C (デス過多・損失大)',
      level: 'C',
      metricSummary: `${dpm10.toFixed(2)}/10分 · 計${m.deaths}死 (空白約${estDowntimeMin}分)`,
      benchmarkNote: `${heroShortName}平均 ${deathBench.toFixed(2)}/10分 (平均${heroBenchmark.avgDeaths}死 / ${deathPctNote})`,
      desc: `計 ${m.deaths}デス（10分あたり ${dpm10.toFixed(2)}デス）により約 ${estDowntimeMin}分も戦線離脱し、推定 ${estSoulLost.toLocaleString()} ソウル以上の経済・時間損失を出しています${mitigationSuffix}。${lowValueDeathPenalty ? `しかも1死あたり与ダメ ${dmgPerDeath.toLocaleString()}（${dmgPerDeathPctNote}）・KDA ${kdaRatio.toFixed(2)} とリターンを伴わない交換デスが多すぎます。` : '統計上の平均デスが多くても、実戦では相手を育てる明確な敗因ラインです。'}`,
      coachingTip: survTips.bTip,
      subMetrics: survSubMetrics,
      diagnosisFactors: [
        `計 ${m.deaths}デス・空白約 ${estDowntimeMin}分はキャリー/主力として許容超過`,
        lowValueDeathPenalty
          ? `1死あたり与ダメ ${dmgPerDeath.toLocaleString()}（${dmgPerDeathPctNote}）で「落とされる前に削り切る」前に落ちてしまっています`
          : '先入りや引き際遅れで何度も同じキャッチパターンに陥っています',
        ...(earlyDeathsVal !== null && earlyDeathsVal >= 2 ? [`序盤レーン期だけで ${earlyDeathsVal}デスを献上`] : []),
      ],
      actionChecklist: [
        '次の試合は「25分までデス上限4回」を目安に、HP4割を切ったら即座に離脱を優先する',
        '味方が同じエリアに2人以上揃う前に単独でオブジェクトや敵ジャングルへ踏み込まない',
        '中盤の最初に購入する3,200枠を防具・離脱アイテムへ寄せて即死を防ぐ',
      ],
    };
    gapScores.push({
      key: 'deaths',
      severity: lowValueDeathPenalty ? 9 : 8,
      label: `デス過多・リターン不足 (計${m.deaths}死 / ${dpm10.toFixed(2)}デス/10分 / 1死${dmgPerDeath.toLocaleString()}Dmg)`,
      fix: survTips.bTip,
    });
  } else {
    survCard = {
      title: '2. 生存力・デス損失管理',
      grade: 'D (深刻なフィード・低価値デス)',
      level: 'D',
      metricSummary: `${dpm10.toFixed(2)}/10分 · 計${m.deaths}死 (損失約${estSoulLost.toLocaleString()}s)`,
      benchmarkNote: `${heroShortName}平均 ${deathBench.toFixed(2)}/10分 (平均${heroBenchmark.avgDeaths}死 / ${deathPctNote})`,
      desc: `計 ${m.deaths}デス（10分あたり ${dpm10.toFixed(2)}デス）は明確なフィード水準です。約 ${estDowntimeMin}分の離脱に加えて、1死あたり与ダメ ${dmgPerDeath.toLocaleString()}（${dmgPerDeathPctNote}）・KDA ${kdaRatio.toFixed(2)} と見返りなく相手にキルソウルと人数有利を献上し続けています${mitigationSuffix}。`,
      coachingTip: survTips.bTip,
      subMetrics: survSubMetrics,
      diagnosisFactors: [
        `10分あたり ${dpm10.toFixed(2)}デス（計${m.deaths}回）はチーム全体の敗戦リスクを跳ね上げる最優先改善項目`,
        `1死あたり与ダメ ${dmgPerDeath.toLocaleString()}（${dmgPerDeathPctNote}）・KDA ${kdaRatio.toFixed(2)} と交戦リターンも伴っていません`,
        ...(rosterEnv.myDeathSharePct !== null && rosterEnv.myDeathSharePct >= 20
          ? [`チーム全デスの ${rosterEnv.myDeathSharePct}% を1人で背負っています`]
          : []),
      ],
      actionChecklist: [
        'まずは「戦闘の最初に入らない・敵がスキルを吐いたのを見てから2手目で入る」へ徹底修正する',
        '対面の主要ダメージ源に合わせた防具(Bullet/Spirit Armor・Counterspell・Debuff Remover)を最優先で積む',
        'ミニマップに敵が2人以下しか映っていない時は自陣側へ戻るルールを徹底する',
      ],
    };
    gapScores.push({
      key: 'deaths',
      severity: 11,
      label: `深刻なデス献上・低価値デス (計${m.deaths}死 / ${dpm10.toFixed(2)}デス/10分 / KDA ${kdaRatio.toFixed(2)})`,
      fix: survTips.bTip,
    });
  }

  // 3. Hero Combat Efficiency (Calibrated to Hero Benchmark, Per-Life Output, Kill Conversion & Team KDA Context)
  let combatCard: DiagnosticCard;
  const combatSThreshold = heroRole.role === 'spirit_burst' ? 1.15 : heroRole.role === 'gun_carry' ? 1.12 : 1.08;
  const combatAThreshold = heroRole.role === 'support_initiator' ? 0.80 : heroRole.role === 'frontline_bruiser' ? 0.88 : 0.92;
  const notRecklessTrading =
    dpm10 <= 2.25 && (m.deaths <= 3 || dmgPerDeathRatio >= 0.85 || dmgPerDeath >= dmgBench * 2.2);

  const isSupportCombatS =
    isSupportProfile &&
    dpm10 <= 2.20 &&
    (dmgRatio >= 1.12 || (dmgRatio >= 0.88 && kaRatio >= 1.15 && (m.healing >= 12000 || healPerMin >= 380)));
  const isAssassinPickS =
    heroRole.role === 'assassin_pick' && killConversionRatio >= 1.25 && dmgRatio >= 0.92 && dpm10 <= deathBench * 0.95;

  // Check disciplined low-death survivor in disadvantaged or losing match (high per-life efficiency, avoided feeding)
  const isSoloLossLowDeathEfficient =
    !rosterEnv.hasRosterContext &&
    m.result === 'Loss' &&
    isLowDeathDiscipline &&
    dmgPerDeathRatio >= 1.12 &&
    kdaRatio >= heroAvgKda * 1.1;
  const isDisadvantagedDisciplinedCombat =
    dmgRatio >= 0.34 &&
    dmgRatio < combatAThreshold &&
    ((isDisadvantagedEnv && isLowDeathDiscipline && (dmgPerDeathRatio >= 1.0 || kdaRatio >= heroAvgKda * 1.05)) ||
      isSoloLossLowDeathEfficient);

  const combatBenchContextNote = `${heroShortName}平均 ${dmgBench.toLocaleString()}/分 (1死目安 ${heroExpectedDmgPerDeath.toLocaleString()})${
    rosterEnv.hasRosterContext ? ` · 味方${rosterEnv.teamKills}K/${rosterEnv.teamDeaths}D` : ''
  }`;

  const combatSubMetrics: DiagnosticSubMetric[] = [
    {
      label: '分速与ダメ',
      value: `${heroDmgPerMin.toLocaleString()}/分 (${dmgPctNote})`,
      tone: dmgRatio >= combatAThreshold ? 'good' : dmgRatio >= 0.60 ? 'warn' : 'bad',
    },
    {
      label: '1死あたり',
      value: `${dmgPerDeath.toLocaleString()} (${dmgPerDeathPctNote})`,
      tone: dmgPerDeathRatio >= 1.0 ? 'good' : dmgPerDeathRatio >= 0.68 ? 'warn' : 'bad',
    },
    {
      label: 'キル変換',
      value: `${m.kills}K (期待 ${expectedKillsByHero.toFixed(1)})`,
      tone: killConversionRatio >= 0.9 ? 'good' : killConversionRatio >= 0.55 ? 'warn' : 'bad',
    },
  ];
  if (rosterEnv.myDmgSharePct !== null) {
    combatSubMetrics.push({
      label: '与ダメ占有率',
      value: `${rosterEnv.myDmgSharePct}%`,
      tone: rosterEnv.myDmgSharePct >= 19 ? 'good' : rosterEnv.myDmgSharePct >= 14 ? 'warn' : 'bad',
    });
  }

  if ((dmgRatio >= combatSThreshold && notRecklessTrading) || isSupportCombatS || isAssassinPickS) {
    const lowKillConversion =
      !isSupportProfile &&
      heroRole.role !== 'spirit_burst' &&
      dmgRatio >= 1.12 &&
      m.kills <= Math.max(3, Math.floor(expectedKillsByHero * 0.55));
    combatCard = {
      title: '3. 対人火力・戦闘効率',
      grade: lowKillConversion ? 'A (高火力・追撃改善)' : isSupportProfile ? 'S (高関与・支援火力)' : 'S (主砲級ダメージ)',
      level: lowKillConversion ? 'A' : 'S',
      metricSummary: `${heroDmgPerMin.toLocaleString()}/分 · 1死あたり ${dmgPerDeath.toLocaleString()}`,
      benchmarkNote: combatBenchContextNote,
      desc: lowKillConversion
        ? `${heroShortName}平均(${dmgBench.toLocaleString()}/分)を上回る分速 ${heroDmgPerMin.toLocaleString()} Dmgを出せていますが、キル(${m.kills})が平均期待値(${expectedKillsByHero.toFixed(1)})より控えめで削り切りが課題です。`
        : `${heroShortName}平均(${dmgBench.toLocaleString()}/分)比 ${dmgPctNote} の分速 ${heroDmgPerMin.toLocaleString()} Dmg（計 ${m.playerDamage.toLocaleString()} / 1死あたり ${dmgPerDeath.toLocaleString()}）で十分な戦闘圧を発揮できています。`,
      coachingTip: lowKillConversion
        ? 'HPを削った敵を逃がさないよう、Slowing Hex / Knockdown / Warp Stone 等のキャッチ手段を1つ加えるとキル直結率が上がります。'
        : heroRole.role === 'spirit_burst'
          ? '高いスキル火力をさらに活かすため、集団戦では敵の後衛キャリー複数に範囲スキル・ウルトを重ねるタイミングを待ちましょう。'
          : heroRole.role === 'frontline_bruiser'
            ? '前線での高い削りに加え、敵キャリーへの近接・CC拘束で味方のフォーカス対象を固定すると一気に勝ち切れます。'
            : '高い対人圧を維持できています。味方のエンゲージに合わせてフォーカスを絞ることでさらに集団戦の決定力が増します。',
      subMetrics: combatSubMetrics,
      diagnosisFactors: [
        `対人火力 ${heroDmgPerMin.toLocaleString()}/分（${dmgPctNote}）かつ1死効率 ${dmgPerDeathPctNote} と質の高いダメージ出力`,
        lowKillConversion
          ? `与ダメ量に対してキル(${m.kills} vs 期待${expectedKillsByHero.toFixed(1)})が少なく、撤退する敵を取り逃がしています`
          : `キル変換(${m.kills}K)と生存効率の両方が機能しています`,
      ],
      actionChecklist: lowKillConversion
        ? [
            '減速・足止め(Slowing Hex / Knockdown等)を1枠組み込み、ミリ残りの敵を確実に仕留める',
            '味方と同じターゲットにフォーカスを合わせてキル発生→即オブジェクト変換を狙う',
          ]
        : [
            '前衛ばかり削らず、エンゲージ直後の2〜3秒で敵キャリー・ヒーラーへ火力を集中させる',
            '高火力を出した戦闘直後にそのままリコールせず、必ずウェーブ押しかWalker削りへ繋げる',
          ],
    };
  } else if (
    (dmgRatio >= combatAThreshold && (dpm10 <= 2.55 || dmgPerDeathRatio >= 0.85)) ||
    (isSupportProfile && kaRatio >= 1.0 && m.healing >= 12000 && dpm10 <= 2.4)
  ) {
    const tradedTooMuch = dmgRatio >= combatSThreshold && !notRecklessTrading;
    combatCard = {
      title: '3. 対人火力・戦闘効率',
      grade: tradedTooMuch ? 'B (無理な相打ち多め)' : 'A (ロール標準)',
      level: tradedTooMuch ? 'B' : 'A',
      metricSummary: `${heroDmgPerMin.toLocaleString()}/分 · 1死あたり ${dmgPerDeath.toLocaleString()}`,
      benchmarkNote: combatBenchContextNote,
      desc: tradedTooMuch
        ? `分速 ${heroDmgPerMin.toLocaleString()} Dmgは出ていますが、1死あたり ${dmgPerDeath.toLocaleString()} Dmg（10分${dpm10.toFixed(2)}死 / ${dmgPerDeathPctNote}）と相打ち・突っ込み死が多く効率が悪化しています。`
        : `${heroShortName}平均(${dmgBench.toLocaleString()}/分)に対して分速 ${heroDmgPerMin.toLocaleString()} Dmg（${dmgPctNote} / 1死あたり ${dmgPerDeath.toLocaleString()}）。${heroRole.roleShortLabel}として標準的な交戦参加ができています。`,
      coachingTip: tradedTooMuch
        ? '1度の突撃で落ちて相打ちにするより、生き残って2回目のスキル/マガジン回転を撃つ立ち回りに変えると集団戦勝率が劇的に上がります。'
        : heroRole.role === 'spirit_burst'
          ? 'スピリット枠のコア（Improved Spirit / Surge of Power等）が揃った直後の集団戦参加を早めると与ダメが跳ね上がります。'
          : heroRole.role === 'assassin_pick'
            ? '前衛を正面から削る時間を減らし、Veil Walkerや高台ルートから敵の後衛へ先に仕掛ける回数を増やしましょう。'
            : heroRole.role === 'support_initiator'
              ? '味方への回復・CC連携と並行し、スキルの合間に通常射撃・ポークを差し込むだけでも与ダメ貢献が底上げされます。'
              : '前衛だけ撃ち続ける時間を減らし、立ち位置を調整して敵の中核ヒーローへ射線を通す時間を増やしましょう。',
      subMetrics: combatSubMetrics,
      diagnosisFactors: [
        tradedTooMuch
          ? `分速与ダメ(${dmgPctNote})は高いのに、10分${dpm10.toFixed(2)}デスで1死あたり効率(${dmgPerDeathPctNote})を落としています`
          : `分速 ${heroDmgPerMin.toLocaleString()}（${dmgPctNote}）とロール標準を満たす出力`,
        rosterEnv.myDmgSharePct !== null ? `チーム内与ダメ占有率 ${rosterEnv.myDmgSharePct}%` : `1死あたり ${dmgPerDeath.toLocaleString()} Dmg（${dmgPerDeathPctNote}）`,
      ],
      actionChecklist: tradedTooMuch
        ? [
            '「スキル一式を撃ったら一度カバー裏へ下がる」リズムを作り相打ちを防ぐ',
            '味方の前衛より半歩後ろからダメージを出し、1デスあたりの総与ダメを伸ばす',
          ]
        : [
            'コア装備完成後の最初の30秒は強気に集団戦へ参加してスキル・弾丸を回し切る',
            'タンク以外の敵キャリー・サポートへ射線が通る高台・側面ポジションを意識する',
          ],
    };
    if (!isSupportProfile || tradedTooMuch) {
      gapScores.push({
        key: 'combat',
        severity: tradedTooMuch ? 6 : heroRole.role === 'spirit_burst' ? 3 : 2,
        label: tradedTooMuch
          ? `相打ち過多による火力効率低下 (${dmgPerDeath.toLocaleString()} Dmg/死 / ${dpm10.toFixed(2)}死/10分)`
          : `対ヒーロー火力の底上げ (${heroDmgPerMin.toLocaleString()}/分 vs ${heroShortName}平均${dmgBench.toLocaleString()}/分)`,
        fix: tradedTooMuch ? '無理な突撃を減らし、生き残って2回目のスキル/射撃を撃つ立ち回りへ切り替える' : '中盤コア完成タイミングの集団戦フォーカスを最適化する',
      });
    }
  } else if (isDisadvantagedDisciplinedCombat) {
    const contextPrefix = rosterEnv.hasRosterContext
      ? `味方合計 ${rosterEnv.teamKills}K/${rosterEnv.teamDeaths}D・経済差 ${rosterEnv.teamSoulDiffPct}% の劣勢で味方の被デスがかさむ中、`
      : '敗戦時の苦しい盤面で、';
    const teamShareNote =
      rosterEnv.myDmgSharePct !== null ? `（チーム内与ダメ比率 ${rosterEnv.myDmgSharePct}% / デス占有 ${rosterEnv.myDeathSharePct}%）` : '';
    combatCard = {
      title: '3. 対人火力・戦闘効率',
      grade: 'B (劣勢下の堅実効率・無理なし)',
      level: 'B',
      metricSummary: `${heroDmgPerMin.toLocaleString()}/分 · 1死あたり ${dmgPerDeath.toLocaleString()} (${dmgPerDeathPctNote})`,
      benchmarkNote: combatBenchContextNote,
      desc: `${contextPrefix}総与ダメは分速 ${heroDmgPerMin.toLocaleString()} Dmg（単純${dmgPctNote}${teamShareNote}）に留まった一方、1死あたり ${dmgPerDeath.toLocaleString()} Dmg（${dmgPerDeathPctNote} / ${m.deaths}デス）と無謀な突撃によるフィードは徹底的に抑えられています。${heroRole.combatStyleLabel}として味方が落ちる展開で前に出過ぎないトレードオフが数値に表れています。`,
      coachingTip:
        heroRole.combatStyle === 'burst_setup'
          ? '低デス規律の判断自体は合理的です。劣勢でも与ダメを少し上積みするには、前線へ突っ込まず自陣側からのポークスキル回転と「敵がスキルを吐いた後」のウルト起点だけにリスクを限定しましょう。'
          : '無理な相打ちを避けた点は優秀です。劣勢時は安全圏からのハラス・ウェーブ合流直後の短時間トレードだけ回数を増やすと低デスと与ダメを両立できます。',
      subMetrics: combatSubMetrics,
      diagnosisFactors: [
        `総量(${dmgPctNote})はチーム劣勢で抑えられた一方、1死効率 ${dmgPerDeathPctNote}・${m.deaths}デス抑止と質は維持`,
        `${heroRole.combatStyleLabel}として無理に前に出てフィードする悪循環を回避できています`,
      ],
      actionChecklist: [
        '低デス基準は変えず、タワー下防衛や高台からの安全なスキルポーク回転数だけ増やす',
        '敵がエンゲージスキルを消費した直後のカウンター場面だけ踏み込んでバーストを当てる',
      ],
    };
    gapScores.push({
      key: 'combat',
      severity: 3,
      label: `劣勢時の安全圏ポーク・スキル回転上積み余地 (分速${heroDmgPerMin.toLocaleString()} / 1死効率${dmgPerDeathPctNote})`,
      fix: '低デス規律を保ちつつ、スキルCDごとの安全圏ポークとカウンター起点だけ参加回数を増やす',
    });
  } else if (dmgRatio >= 0.60) {
    const keptLowDeaths = dpm10 <= deathBench * 0.85;
    const farmNotConverted = soulRatio >= 0.96 && !isDisadvantagedEnv;
    combatCard = {
      title: '3. 対人火力・戦闘効率',
      grade: farmNotConverted
        ? 'B (高ファーム未合流・火力控えめ)'
        : keptLowDeaths
          ? 'B (慎重寄り・交戦参加控えめ)'
          : 'B (交戦参加不足)',
      level: 'B',
      metricSummary: `${heroDmgPerMin.toLocaleString()}/分 · 1死あたり ${dmgPerDeath.toLocaleString()}`,
      benchmarkNote: combatBenchContextNote,
      desc: farmNotConverted
        ? `ソウル効率(${spm.toLocaleString()}/分・${soulPctNote})は確保できているのに分速与ダメが ${heroDmgPerMin.toLocaleString()} Dmg（${dmgPctNote}）に留まり、装備差を戦闘圧力へ使えていません。`
        : keptLowDeaths
          ? `${heroShortName}平均（${dmgBench.toLocaleString()}/分）に対して分速 ${heroDmgPerMin.toLocaleString()} Dmg（${dmgPctNote}）と控えめです。デスは抑えられていますが（10分${dpm10.toFixed(2)}死 / 1死あたり ${dmgPerDeath.toLocaleString()}）、安全圏に引きすぎてスキル・射撃回転が落ちています。`
          : `${heroShortName}の平均（${dmgBench.toLocaleString()}/分）に対して分速 ${heroDmgPerMin.toLocaleString()} Dmg（${dmgPctNote}）と控えめです。合流遅れか交戦直後のデスで火力を出し切れていません。`,
      coachingTip: farmNotConverted
        ? '「ファームが勝っているのに戦闘に参加していない」状態です。3,200/6,400完成時は中立を打ち切って即味方の集団戦へ合流し装備差を押し付けてください。'
        : heroRole.role === 'spirit_burst'
          ? 'スキルCDが揃った状態で小規模戦に5秒早く寄るだけで、無理に突っ込まずにスピリット与ダメが大きく伸びます。'
          : heroRole.role === 'gun_carry'
            ? '序中盤のファーム中でもWalker防衛や小規模戦にはジップラインで参加し、射撃機会を増やしましょう。'
            : '「スキル・弾倉が揃った状態で集団戦に入る」「中立を途中で切り上げて味方へ寄る」を意識すると対人火力が改善します。',
      subMetrics: combatSubMetrics,
      diagnosisFactors: [
        `対人火力 ${heroDmgPerMin.toLocaleString()}/分は${heroShortName}平均より ${Math.abs(Math.round((dmgRatio - 1) * 100))}% 低い水準`,
        farmNotConverted
          ? `分速 ${spm.toLocaleString()} ソウルの装備差が対人ダメージに直結していません`
          : keptLowDeaths
            ? '生存重視のあまり前線へのスキル・射撃参加回数が不足しています'
            : `1死あたり ${dmgPerDeath.toLocaleString()} Dmg（${dmgPerDeathPctNote}）で交戦中の継続出力が短くなっています`,
      ],
      actionChecklist: [
        'Walker周辺や中立バフ争奪戦に開始5秒前にはジップラインで到着しておく',
        '重要スキル・ウルトが上がっている時間帯はファームより味方との小規模戦合流を優先する',
      ],
    };
    gapScores.push({
      key: 'combat',
      severity: isSupportProfile ? 3 : heroRole.role === 'spirit_burst' || heroRole.role === 'gun_carry' ? 7 : 5,
      label: `対人ダメージ不足 (${heroDmgPerMin.toLocaleString()}/分 / ${heroShortName}平均比 ${dmgPctNote})`,
      fix: 'コア装備完成タイミングに合わせて積極的に小規模戦・Walker防衛へ合流する',
    });
  } else {
    const severeNoImpact = dmgRatio < 0.42 && (!isSupportProfile || m.healing < 12000);
    const keptLowDeaths = dpm10 <= deathBench * 0.85;
    const isAdvantagePassive =
      keptLowDeaths && (rosterEnv.environmentKey === 'advantage' || rosterEnv.environmentKey === 'even');
    const isAfkFarmLowCombat = soulRatio >= 0.96 && !isDisadvantagedEnv;
    combatCard = {
      title: '3. 対人火力・戦闘効率',
      grade: keptLowDeaths
        ? isAfkFarmLowCombat
          ? 'C (ファーム偏重・交戦不参加)'
          : isAdvantagePassive
            ? 'C (安全過多・交戦見送り)'
            : 'C (低デスだが火力低下)'
        : severeNoImpact
          ? 'D (戦闘影響ほぼ皆無)'
          : 'C (大幅火力不足)',
      level: !keptLowDeaths && severeNoImpact ? 'D' : 'C',
      metricSummary: `${heroDmgPerMin.toLocaleString()}/分 · 1死あたり ${dmgPerDeath.toLocaleString()}`,
      benchmarkNote: combatBenchContextNote,
      desc: isAfkFarmLowCombat
        ? `分速 ${spm.toLocaleString()} ソウルとファームは十分なのに、対人火力は${heroShortName}平均（${dmgBench.toLocaleString()}/分）比 ${dmgPctNote} に激減しています。中立やサイドに籠もって集団戦にほとんど顔を出せていません。`
        : keptLowDeaths
          ? `デス自体は抑えられていますが（10分${dpm10.toFixed(2)}死 / 1死あたり ${dmgPerDeath.toLocaleString()} Dmg）、${heroShortName}平均（${dmgBench.toLocaleString()}/分）比 ${dmgPctNote} に留まっています。${
              isAdvantagePassive
                ? '味方が主導権を握れている展開でもリスクを取りに行けず、結果的に味方任せになっています。'
                : '安全を優先しすぎてスキル回転・ポーク参加が不足した状態です。'
            }`
          : `${heroShortName}平均（${dmgBench.toLocaleString()}/分）の半分水準以下（${dmgPctNote} / 1死あたり ${dmgPerDeath.toLocaleString()} Dmg）しか戦闘貢献できておらず、実質的に人数不利を作っています。`,
      coachingTip: keptLowDeaths
        ? isAfkFarmLowCombat
          ? 'ファームで作った装備差を使わずに試合が終わっています。コア装備を買った直後は必ず中立を諦めて味方の集団戦・Walker攻めへ直行してください。'
          : '死なない意識自体は強みです。味方のエンゲージや重要スキル（ウルト）のCD中は安全圏からポーク・追撃に踏み込む基準を決めて火力を参加させましょう。'
        : 'ファームに籠もりすぎて合流できていないか、交戦開始直後に真っ先に落ちています。防具1枠を足しつつ味方の2歩後ろから安全に攻撃する意識に切り替えてください。',
      subMetrics: combatSubMetrics,
      diagnosisFactors: [
        `分速与ダメ ${heroDmgPerMin.toLocaleString()}/分（${dmgPctNote}）・キル ${m.kills}回はチームへの影響力不足`,
        isAfkFarmLowCombat
          ? `高ファーム(${spm.toLocaleString()}/分)と低火力(${dmgPctNote})のギャップ＝実戦合流不足が最大要因`
          : keptLowDeaths
            ? '生存重視のあまり味方と距離が離れ、交戦時間をほぼ共有できていません'
            : `1死あたり ${dmgPerDeath.toLocaleString()} Dmg（${dmgPerDeathPctNote}）・10分${dpm10.toFixed(2)}死で火力を出す前に落ちています`,
      ],
      actionChecklist: keptLowDeaths
        ? [
            '「2分間に1回は味方のグループへ合流してスキル/ウルトを切る」ルールを設定する',
            '3,200/6,400購入直後に自陣ジャングルへ帰らず、前線へジップライン移動する',
          ]
        : [
            '戦闘開始直後に先頭へ立たず、味方タンク/前衛の2歩後ろから攻撃する',
            '防具(Bullet/Spirit Armor等)を1枠早め、1回の交戦で最後まで生き残って火力を出し切る',
          ],
    };
    gapScores.push({
      key: 'combat',
      severity: !keptLowDeaths && severeNoImpact ? 10 : isAfkFarmLowCombat ? 8 : keptLowDeaths ? 6 : 8,
      label: isAfkFarmLowCombat
        ? `ファーム偏重による対人火力不足 (${heroDmgPerMin.toLocaleString()}/分 / 平均比 ${dmgPctNote})`
        : keptLowDeaths
          ? `安全志向による火力参加不足 (${heroDmgPerMin.toLocaleString()}/分 / 平均比 ${dmgPctNote})`
          : `著しい対人火力不足 (${heroDmgPerMin.toLocaleString()}/分 / 平均比 ${dmgPctNote})`,
      fix: keptLowDeaths
        ? '低デスを保てる範囲でウルト・主力スキルCDごとの集団戦合流を増やす'
        : '戦闘開始直後に落ちない立ち位置を徹底し、中盤以降の集団戦へ確実に火力を参加させる',
    });
  }

  // 4. Objective Conversion & Win Condition (Calibrated to Hero Obj Benchmark, Siege Capability, Team Share & Disadvantage)
  const highKillsLowObj =
    !isSupportProfile &&
    (m.kills >= 8 || dmgRatio >= 1.15) &&
    m.objectiveDamage < Math.max(3500, Math.round(expectedObjDmg * 0.45));

  let objCard: DiagnosticCard;
  const supportHasHighHealing = isSupportProfile && (m.healing >= 12000 || healPerMin >= 400);
  const isConstrainedDisadvantageObj =
    !supportHasHighHealing &&
    !highKillsLowObj &&
    isLowDeathDiscipline &&
    ((rosterEnv.hasRosterContext &&
      isDisadvantagedEnv &&
      (heroRole.siegeCapability === 'low' || (heroRole.siegeCapability === 'medium' && m.kills <= 4))) ||
      (!rosterEnv.hasRosterContext &&
        m.result === 'Loss' &&
        heroRole.siegeCapability === 'low' &&
        m.kills <= 3 &&
        dmgPerDeathRatio >= 1.12));

  const objSubMetrics: DiagnosticSubMetric[] = [
    {
      label: '対物ダメージ',
      value: `${m.objectiveDamage.toLocaleString()} (${objPctNote})`,
      tone: objRatioVsHero >= 1.0 ? 'good' : objRatioVsHero >= 0.65 ? 'warn' : 'bad',
    },
    {
      label: '総ダメ対物比',
      value: `${objRatio}%`,
      tone: objRatio >= 18 ? 'good' : objRatio >= 10 ? 'warn' : 'neutral',
    },
    {
      label: 'キャラ対物適性',
      value: heroRole.siegeCapability === 'high' ? '高(主軸)' : heroRole.siegeCapability === 'medium' ? '中' : '低(起点役)',
      tone: 'neutral',
    },
  ];
  if (rosterEnv.myObjSharePct !== null) {
    objSubMetrics.push({
      label: 'チーム対物占有',
      value: `${rosterEnv.myObjSharePct}%`,
      tone: rosterEnv.myObjSharePct >= 22 ? 'good' : rosterEnv.myObjSharePct >= 10 ? 'warn' : 'bad',
    });
  }

  if (supportHasHighHealing && m.objectiveDamage < Math.max(8500, expectedObjDmg * 3.0)) {
    objCard = {
      title: '4. 回復・オブジェクト補助',
      grade: dpm10 >= 2.25 ? 'B (支援もデス多め)' : 'A (高水準の支援)',
      level: dpm10 >= 2.25 ? 'B' : 'A',
      metricSummary: `Obj ${m.objectiveDamage.toLocaleString()} · 回復 ${m.healing.toLocaleString()}`,
      benchmarkNote: `${heroShortName}期待Obj 約${expectedObjDmg.toLocaleString()} (${heroBenchmark.objDmgPerMinBenchmark}/分 · ${objPctNote})`,
      desc: `回復 ${m.healing.toLocaleString()}（${healPerMin.toLocaleString()}/分）で味方を支えつつ、オブジェクトDmgも ${m.objectiveDamage.toLocaleString()}（${heroShortName}期待値比 ${objPctNote}）を記録しています。`,
      coachingTip: '味方キャリーがGuardian/Walkerを殴る背後で回復とCCを構えつつ、敵位置が割れている時は通常射撃で削りに参加すると押し切りが早まります。',
      subMetrics: objSubMetrics,
      diagnosisFactors: [
        `回復支援量 ${m.healing.toLocaleString()}（${healPerMin.toLocaleString()}/分）により味方のシージ継続時間を確保`,
        `対物 ${m.objectiveDamage.toLocaleString()} Dmg（${heroShortName}期待値比 ${objPctNote}）`,
      ],
      actionChecklist: [
        '味方ガンナーがタワーを削る背後で回復スキルと敵エンゲージ迎撃用CCを構える',
        '敵2人以上のダウン時は安全位置から通常射撃も入れてオブジェクト破壊を早める',
      ],
    };
  } else if (
    (heroRole.role === 'objective_pusher' && m.objectiveDamage >= Math.max(8000, expectedObjDmg * 1.22)) ||
    (heroRole.role !== 'objective_pusher' && (m.objectiveDamage >= Math.max(7200, expectedObjDmg * 1.2) || (objRatio >= 28 && objRatioVsHero >= 1.0)))
  ) {
    objCard = {
      title: '4. オブジェクト変換力',
      grade: 'S (勝利への直結度高)',
      level: 'S',
      metricSummary: `${m.objectiveDamage.toLocaleString()} Dmg (総Dmg比 ${objRatio}%)`,
      benchmarkNote: `${heroShortName}期待値 約${expectedObjDmg.toLocaleString()} (${heroBenchmark.objDmgPerMinBenchmark}/分 · ${objPctNote})`,
      desc: `${heroShortName}の平均ペース（約${expectedObjDmg.toLocaleString()}）を上回る ${m.objectiveDamage.toLocaleString()} Dmg（${objPctNote}）を記録。キルや人数有利を的確に陣地拡大へ変換できています。`,
      coachingTip: 'オブジェクト破壊後は深追いしてデスしないよう、相手の復帰時間を見て「即リコール買い物」か「Mid Boss圧」かを判断しましょう。',
      subMetrics: objSubMetrics,
      diagnosisFactors: [
        `期待値(約${expectedObjDmg.toLocaleString()})を大きく上回る対物削り（${objPctNote}）`,
        dpm10 >= 2.15
          ? `対物圧は非常に高い一方、10分${dpm10.toFixed(2)}デスとシージ後の引き際だけ課題が残ります`
          : '対物ダメージへの変換意識が勝利条件に直結しています',
      ],
      actionChecklist: [
        'Walker破壊直後は敵の復帰タイマーを見て、長居せず「即リコール買い物」か「Mid Boss寄せ」へ切り替える',
        '逆サイドへ展開する際は常にジップラインが通っているかを確認してから削りに入る',
      ],
    };
  } else if (
    (heroRole.role === 'objective_pusher' && objRatioVsHero >= 0.84 && m.objectiveDamage >= 4800) ||
    (heroRole.role !== 'objective_pusher' && !highKillsLowObj && (objRatioVsHero >= 0.73 || (mins <= 22 && m.objectiveDamage >= 4500)))
  ) {
    objCard = {
      title: '4. オブジェクト変換力',
      grade: 'A (ロール相応)',
      level: 'A',
      metricSummary: `${m.objectiveDamage.toLocaleString()} Dmg (総Dmg比 ${objRatio}%)`,
      benchmarkNote: `${heroShortName}期待値 約${expectedObjDmg.toLocaleString()} (${heroBenchmark.objDmgPerMinBenchmark}/分 · ${objPctNote})`,
      desc: `${heroShortName}の期待値（約${expectedObjDmg.toLocaleString()}）に対して ${m.objectiveDamage.toLocaleString()} Dmg（${objPctNote}）。${heroRole.roleShortLabel}として標準的なペースでタワー削りに参加できています。`,
      coachingTip:
        heroRole.role === 'objective_pusher'
          ? 'プッシャー枠としてはもう一段伸ばせます。敵が逆サイドに集まった瞬間の15秒でWalkerを1本割り切る意識を持ちましょう。'
          : '敵を1〜2人落とした後、ジャングルへ帰らずミニオンウェーブを盾にしてWalkerのHPを30%でも削る癖を付けると勝率が跳ね上がります。',
      subMetrics: objSubMetrics,
      diagnosisFactors: [
        `ロール期待値(${heroShortName}・${heroRole.siegeCapabilityLabel})に対して ${objPctNote} と適正ペース`,
        rosterEnv.myObjSharePct !== null ? `チーム対物ダメージの ${rosterEnv.myObjSharePct}% を担当` : `総ダメージ対物比 ${objRatio}%`,
      ],
      actionChecklist: [
        '人数有利を作った直後はジャングルへ帰る前に必ず最寄りタワーを1ウェーブ分削る',
        '3,200装備以降のシージではMonster Roundsや連射系バフのタイミングで一気に割り切る',
      ],
    };
  } else if (isConstrainedDisadvantageObj) {
    const envDesc = rosterEnv.hasRosterContext
      ? `味方${rosterEnv.teamKills}K/${rosterEnv.teamDeaths}D・経済差${rosterEnv.teamSoulDiffPct}%の劣勢でマップ主導権を失っており`
      : '敗戦の厳しい展開かつ低デス規律を維持していたため';
    objCard = {
      title: '4. オブジェクト変換力',
      grade: 'B (劣勢・キャラ特性上、対物限定)',
      level: 'B',
      metricSummary: `${m.objectiveDamage.toLocaleString()} Dmg (総Dmg比 ${objRatio}%)`,
      benchmarkNote: `${heroShortName}期待値 約${expectedObjDmg.toLocaleString()} · ${heroRole.siegeCapabilityLabel}`,
      desc: `${heroShortName}は「${heroRole.combatStyleLabel}（${heroRole.siegeCapabilityLabel}）」であり、単独でWalkerを素早く削れる設計ではありません。さらに${envDesc}、無理に対物を殴りに行くとデス増加に直結するため（生存管理とのトレードオフ）、対物数値 ${m.objectiveDamage.toLocaleString()} は状況相応の範囲です。`,
      coachingTip:
        '対物適性の低いヒーローで劣勢時は、単体でタワーを殴ってキャッチされるより「自陣タワー下のウェーブ処理」と「敵キャリーをウルトで捕まえて味方ガンナーが殴れる時間を作る」方が勝ち筋に繋がります。',
      subMetrics: objSubMetrics,
      diagnosisFactors: [
        `${heroShortName}は「${heroRole.siegeCapabilityLabel}」であり単騎シージ向きではない構造`,
        `${envDesc}、無理な対物攻撃＝即キャッチ死のリスクが高かった展開です`,
      ],
      actionChecklist: [
        '劣勢時は単独シージを狙わず、自陣Walker下のウェーブ処理で防衛ラインを維持する',
        '味方のガンナー/プッシャーが生きている場面だけ敵前衛をCCで止めて対物時間を稼ぐ',
      ],
    };
    gapScores.push({
      key: 'objective',
      severity: 2,
      label: `劣勢時の限定的な対物機会 (${m.objectiveDamage.toLocaleString()} / ${heroRole.siegeCapabilityLabel})`,
      fix: '劣勢時は無理に単身シージせず、ウェーブ防衛と味方キャリー護衛・起点作りから対物チャンスを作る',
    });
  } else {
    const severePusherShortage = heroRole.role === 'objective_pusher' && objRatioVsHero < 0.65;
    const zeroObjImpact =
      !isSupportProfile &&
      objRatioVsHero < 0.22 &&
      m.objectiveDamage < 1500 &&
      !(isDisadvantagedEnv && heroRole.siegeCapability !== 'high');
    const isLevelC = highKillsLowObj || severePusherShortage || objRatioVsHero < 0.45;
    const isAfkFarmLowObj = soulRatio >= 0.96 && !isDisadvantagedEnv;
    const level: DiagnosticGradeLevel = zeroObjImpact ? 'D' : isLevelC ? 'C' : 'B';
    objCard = {
      title: '4. オブジェクト変換力',
      grade: zeroObjImpact
        ? 'D (対物関与ほぼゼロ)'
        : highKillsLowObj
          ? 'C (キル変換不足)'
          : severePusherShortage
            ? 'C (プッシャー対物不足)'
            : isAfkFarmLowObj
              ? 'C (高ファーム・対物未変換)'
              : isDisadvantagedEnv && heroRole.siegeCapability === 'high'
                ? 'C (劣勢下・対物圧不足)'
                : objRatioVsHero < 0.45
                  ? 'C (対物貢献不足)'
                  : 'B (プッシュ不足)',
      level,
      metricSummary: `${m.objectiveDamage.toLocaleString()} Dmg (総Dmg比 ${objRatio}%)`,
      benchmarkNote: `${heroShortName}期待値 約${expectedObjDmg.toLocaleString()} (${heroBenchmark.objDmgPerMinBenchmark}/分 · ${objPctNote})`,
      desc: highKillsLowObj
        ? `対ヒーローDmg ${m.playerDamage.toLocaleString()}・${m.kills}キルに対してオブジェクトDmgが ${m.objectiveDamage.toLocaleString()}（${heroShortName}期待値 約${expectedObjDmg.toLocaleString()} 比 ${objPctNote}）しかありません。「勝った戦いをタワー破壊に変換できていない」典型的な課題です。`
        : isAfkFarmLowObj
          ? `分速 ${spm.toLocaleString()} ソウルとリソースを十分確保できているにもかかわらず、対物ダメージは ${m.objectiveDamage.toLocaleString()} Dmg（${objPctNote}）と対人・対物の両方でマップ圧を出せていません。`
          : isDisadvantagedEnv && heroRole.siegeCapability === 'high'
            ? `チーム劣勢（${rosterEnv.teamKills}K/${rosterEnv.teamDeaths}D）で正面突破は難しい状況でしたが、${heroShortName}（${heroRole.siegeCapabilityLabel}）としては敵が逆サイドに見えた瞬間のスプリット削り（現在 ${m.objectiveDamage.toLocaleString()} Dmg）でもう一段マップを広げたいところです。`
            : `${heroShortName}（${heroRole.roleShortLabel}）の期待値 約${expectedObjDmg.toLocaleString()} に対して ${m.objectiveDamage.toLocaleString()} Dmg（${objPctNote}）と大きく見劣りしています。`,
      coachingTip:
        isDisadvantagedEnv && heroRole.siegeCapability === 'high'
          ? '劣勢時に正面からWalkerを殴ると即デスします。敵3人以上の位置が反対レーンで割れた10秒間だけサイドウェーブを押し当て、引き際を決めて少しずつ削りましょう。'
          : heroRole.role === 'objective_pusher'
            ? 'スプリットプッシャーの強みを活かすため、味方と無理に睨み合わずサイドウェーブを押し上げてWalkerへ継続的に圧を掛けてください。'
            : '「敵を2人倒したら次の15秒は必ず最寄りのGuardian/Walkerを殴る」を次戦の固定ルールにしてください。対物圧が増えるだけで敵の行動範囲を縛れます。',
      subMetrics: objSubMetrics,
      diagnosisFactors: [
        `対物 ${m.objectiveDamage.toLocaleString()} Dmg は期待値 約${expectedObjDmg.toLocaleString()} 比 ${objPctNote}`,
        highKillsLowObj
          ? `${m.kills}キル分の人数有利をオブジェクト削りではなく中立ファームや帰還で消費しています`
          : isAfkFarmLowObj
            ? '中立・自陣レーンに留まり、ウェーブを敵陣タワーへ押し当てていません'
            : `${heroRole.siegeCapabilityLabel}としての役割転換が不足しています`,
      ],
      actionChecklist: [
        'キルや人数有利を取ったら即ジャングルへ戻らず、最低10〜15秒は最寄りWalkerを削る',
        '敵が別レーンで小競り合いを始めたら「寄るか逆サイドWalkerを削るか」を3秒で即決する',
      ],
    };
    gapScores.push({
      key: 'objective',
      severity: zeroObjImpact ? 9 : isDisadvantagedEnv && !highKillsLowObj ? 5 : isLevelC ? 8 : 5,
      label: `オブジェクト変換不足 (${m.objectiveDamage.toLocaleString()} vs ${heroShortName}期待値${expectedObjDmg.toLocaleString()})`,
      fix: isDisadvantagedEnv
        ? '敵位置が逆サイドに割れたタイミングだけ安全にウェーブを押し当てて対物削りを狙う'
        : 'キル・人数有利の直後にジャングルへ戻らず必ず最寄りのGuardian/Walkerを削る',
    });
  }

  // 5. Laning Fundamentals (Early Laning Snapshot up to First Guardian Fall, Neutrals/Kills excluded + Partner/Enemy Context)
  const laneBenchmarkNote = `${heroShortName}平均 LH ${lhBench}/分 · Deny ${denyBench}/10分`;

  let laneCard: DiagnosticCard;
  let earlyEvalCtx: {
    earlyMins: number;
    earlyDenies: number;
    earlyDeniesPer10: number;
    earlyDenyRatio: number;
    earlyDeaths: number;
    earlyLh: number;
    earlyLhPerMin: number;
    earlyLaneOrbSpm: number | null;
    earlyNeutralKills: number;
    waveScore: number;
  } | null = null;

  const partnerRow = laneComparison ? laneComparison.allies.find((r) => !r.isCurrent) : undefined;
  const partnerEarlyDeaths = partnerRow ? partnerRow.deaths10m : null;
  const partnerEarlyNeutrals = partnerRow?.neutralKills10m ?? null;
  const partnerLaneShortHero = partnerRow ? partnerRow.hero.split(' (')[0] : null;
  const partnerDraggedLane =
    partnerEarlyDeaths !== null &&
    (partnerEarlyDeaths >= 2 || (partnerEarlyNeutrals !== null && partnerEarlyNeutrals >= 7));

  if (earlySnap) {
    const earlyMins = Math.max(1, earlySnap.timeStampS / 60);
    const earlyDenies = earlySnap.denies;
    const earlyDeniesPer10 = Number(((earlyDenies / earlyMins) * 10).toFixed(1));
    const earlyDenyRatio = earlyDeniesPer10 / Math.max(0.5, denyBench);
    const earlyDeaths = earlySnap.deaths;
    const earlyLh = earlySnap.creepKills;
    const earlyLhPerMin = Number((earlyLh / earlyMins).toFixed(1));
    const hasGoldBreakdown = typeof earlySnap.goldLaneCreep === 'number';
    const earlyLaneOrbSouls = hasGoldBreakdown
      ? (earlySnap.goldLaneCreep || 0) + (earlySnap.goldLaneCreepOrbs || 0)
      : null;
    const earlyLaneOrbSpm = earlyLaneOrbSouls !== null ? Math.round(earlyLaneOrbSouls / earlyMins) : null;
    const earlyNeutralSouls = hasGoldBreakdown
      ? (earlySnap.goldNeutralCreep || 0) + (earlySnap.goldNeutralCreepOrbs || 0)
      : null;
    const earlyNeutralKills = earlySnap.neutralKills ?? 0;
    const earlyDeniedGold = typeof earlySnap.goldDenied === 'number' ? earlySnap.goldDenied : null;
    // Duo-lane pure creep+orb benchmark is ~405/min (neutrals & hero kills excluded)
    const waveScore =
      earlyLaneOrbSpm !== null
        ? earlyLaneOrbSpm / 405
        : earlyLhPerMin / Math.max(1.8, lhBench * 0.52);

    earlyEvalCtx = {
      earlyMins,
      earlyDenies,
      earlyDeniesPer10,
      earlyDenyRatio,
      earlyDeaths,
      earlyLh,
      earlyLhPerMin,
      earlyLaneOrbSpm,
      earlyNeutralKills,
      waveScore,
    };

    const windowMin = Math.round(earlyMins);
    const towerTag =
      typeof m.firstGuardianFallSec === 'number' &&
      m.firstGuardianFallSec >= 300 &&
      m.firstGuardianFallSec <= 1080
        ? `1stタワー ${formatSecondsMMSS(m.firstGuardianFallSec)}直前`
        : '序盤レーン区間';

    const pureLaneNote =
      earlyLaneOrbSouls !== null
        ? `純レーン+オーブ ${earlyLaneOrbSouls.toLocaleString()} (${earlyLaneOrbSpm}/分)`
        : `LH ${earlyLh} (${earlyLhPerMin}/分)`;
    const denyGoldNote = earlyDeniedGold ? ` · 奪取${earlyDeniedGold}` : '';
    const neutralNote =
      earlyNeutralKills > 0
        ? ` · 中立${earlyNeutralKills}体(${(earlyNeutralSouls || 0).toLocaleString()}除外)`
        : '';

    const earlyMetricSummary = `0〜${windowMin}分: Deny ${earlyDenies}回 (${earlyDeniesPer10}/10分) · ${pureLaneNote} · ${earlyDeaths}死`;
    const earlyBenchmarkNote = `${towerTag}基準 · 中立/キル除外 · ${heroShortName}平均 Deny ${denyBench}/10分`;

    const earlySubMetrics: DiagnosticSubMetric[] = [
      {
        label: earlyLaneOrbSouls !== null ? '純レーン+オーブ' : '序盤LH',
        value: earlyLaneOrbSouls !== null ? `${earlyLaneOrbSouls.toLocaleString()} (${earlyLaneOrbSpm}/分)` : `${earlyLh} (${earlyLhPerMin}/分)`,
        tone: waveScore >= 0.94 ? 'good' : waveScore >= 0.80 ? 'warn' : 'bad',
      },
      {
        label: 'Deny / 奪取額',
        value: `${earlyDenies}回 (${earlyDeniesPer10}/10m)${earlyDeniedGold ? ` / +${earlyDeniedGold}` : ''}`,
        tone: earlyDenyRatio >= 1.1 || earlyDeniesPer10 >= 2.5 ? 'good' : earlyDenyRatio >= 0.75 ? 'warn' : 'bad',
      },
      {
        label: '序盤デス',
        value: `${earlyDeaths}回`,
        tone: earlyDeaths === 0 ? 'good' : earlyDeaths === 1 ? 'warn' : 'bad',
      },
      {
        label: '序盤中立離脱',
        value: `${earlyNeutralKills}体`,
        tone: earlyNeutralKills >= 7 ? 'warn' : 'neutral',
      },
    ];
    if (laneComparison) {
      const orbDiff = laneComparison.laneOrbDiff;
      earlySubMetrics.push({
        label: '対面レーン差',
        value:
          orbDiff != null
            ? `純${orbDiff >= 0 ? '+' : ''}${orbDiff.toLocaleString()}`
            : `計${laneComparison.soulDiff10m >= 0 ? '+' : ''}${laneComparison.soulDiff10m.toLocaleString()}`,
        tone: (orbDiff ?? laneComparison.soulDiff10m) >= 0 ? 'good' : 'warn',
      });
    }

    const partnerContextFactor =
      partnerDraggedLane && partnerLaneShortHero
        ? `同レーン相方(${partnerLaneShortHero})が序盤 ${partnerEarlyDeaths}デス${partnerEarlyNeutrals !== null && partnerEarlyNeutrals >= 5 ? `・中立${partnerEarlyNeutrals}体` : ''}と崩れており、1人でレーン圧を支える負担が掛かっていました`
        : null;

    if (isSupportProfile) {
      const goodSupportLane =
        (earlyDenyRatio >= 1.35 || earlyDeniesPer10 >= 2.5 || waveScore >= 0.88) &&
        earlyDeaths <= 1;
      const badSupportLane = earlyDeaths >= 3 && waveScore < 0.82;
      laneCard = {
        title: '5. レーン＆オーブ牽制',
        grade: badSupportLane
          ? 'C (序盤被デス過多)'
          : goodSupportLane
            ? 'S (堅実なレーン補助)'
            : earlyDeaths >= 2
              ? 'B (序盤デス注意)'
              : 'A (支援型レーン)',
        level: badSupportLane ? 'C' : goodSupportLane ? 'S' : earlyDeaths >= 2 ? 'B' : 'A',
        metricSummary: earlyMetricSummary,
        benchmarkNote: earlyBenchmarkNote,
        desc: `0〜${windowMin}分（${towerTag}・中立/キル除外）で ${pureLaneNote} / Deny ${earlyDenies}回（${earlyDeniesPer10}/10分${denyGoldNote}） / ${earlyDeaths}デス${neutralNote}。${
          badSupportLane
            ? '序盤に被デスがかさみレーン主導権を失っています。'
            : '支援ロールとして味方とウェーブを共有しつつオーブ牽制に絡めています。'
        }`,
        coachingTip:
          '最初の8〜10分間は敵が近接で処理しに来た直後のリロード隙にオレンジオーブを撃ち抜き、味方と無傷でウェーブを回し続けましょう。',
        subMetrics: earlySubMetrics,
        diagnosisFactors: [
          `中立/キル報酬を除外した純レーン効率は ${Math.round(waveScore * 100)}%・Deny ${earlyDenies}回`,
          ...(partnerContextFactor ? [partnerContextFactor] : []),
        ],
        actionChecklist: [
          '最初の8分間は敵がトルーパー処理に入った瞬間のオレンジオーブ奪取に集中する',
          '味方コアの体力が減ったら無理な仕掛けを止め、800回復枠・スキルでウェーブ維持を優先する',
        ],
      };
    } else if (
      earlyDeaths <= 1 &&
      ((waveScore >= 1.0 && earlyDenyRatio >= 1.3) ||
        (earlyDeniesPer10 >= 4.5 && waveScore >= 0.96 && earlyDeaths === 0))
    ) {
      laneCard = {
        title: '5. レーン＆オーブ管理',
        grade: 'S (レーン主導権掌握)',
        level: 'S',
        metricSummary: earlyMetricSummary,
        benchmarkNote: earlyBenchmarkNote,
        desc: `0〜${windowMin}分（${towerTag}・中立/キル除外）で ${pureLaneNote}、Deny ${earlyDenies}回（${earlyDeniesPer10}/10分 vs 平均${denyBench}${denyGoldNote}）、${earlyDeaths}デス。ウェーブ確保とオーブ支配の両面で非常に優秀です。`,
        coachingTip:
          'レーン主導権を取れた試合は、ウェーブを押し込んだ後の10秒で橋バフや敵側小型キャンプを奪い他レーンへ有利を広げましょう。',
        subMetrics: earlySubMetrics,
        diagnosisFactors: [
          `純レーン+オーブ効率 ${Math.round(waveScore * 100)}% かつ Deny ${earlyDenies}回（平均${denyBench}/10分大幅超）`,
          ...(partnerContextFactor ? [partnerContextFactor] : ['序盤のデスを抑えつつ相手にオーブ差を押し付けられました']),
        ],
        actionChecklist: [
          'レーンを押し切った直後の10秒で橋バフや敵側の小中立を奪い、対面との差を確定させる',
          '他レーンが押されている時は3,200完成のタイミングでジップライン援護を狙う',
        ],
      };
    } else if (
      earlyDeaths <= 1 &&
      ((waveScore >= 0.85 && (earlyDenyRatio >= 1.1 || earlyDeniesPer10 >= 2.5)) ||
        (waveScore >= 0.94 && earlyDeaths === 0) ||
        (earlyDeniesPer10 >= 3.5 && waveScore >= 0.8))
    ) {
      const strongDenies = earlyDeniesPer10 >= 3.0 || earlyDenyRatio >= 1.5;
      const lowDenies = earlyDenyRatio < 0.8 && earlyDeniesPer10 < 1.8;
      laneCard = {
        title: '5. レーン＆オーブ管理',
        grade: strongDenies ? 'A (オーブ優位・堅実維持)' : 'A (安定処理)',
        level: 'A',
        metricSummary: earlyMetricSummary,
        benchmarkNote: earlyBenchmarkNote,
        desc: strongDenies
          ? `0〜${windowMin}分（${towerTag}・中立/キル除外）で Deny ${earlyDenies}回（${earlyDeniesPer10}/10分 vs ${heroShortName}平均${denyBench}${denyGoldNote}）と${earlyDeaths}デスを維持し、${pureLaneNote}${neutralNote}を確保。味方のロームや被デスで押し込まれても個人レーン管理は高水準です。`
          : lowDenies
            ? `0〜${windowMin}分（${towerTag}）の ${pureLaneNote}・${earlyDeaths}デスは安定していますが、Denyが ${earlyDenies}回（${earlyDeniesPer10}/10分）と控えめです。`
            : `0〜${windowMin}分（${towerTag}・中立/キル除外）で ${pureLaneNote} / Deny ${earlyDenies}回（${earlyDeniesPer10}/10分） / ${earlyDeaths}デスと堅実にレーンをこなせています。`,
        coachingTip: strongDenies
          ? 'オーブ奪取と生存管理は十分機能しています。相方が中立離脱や被デスで崩れそうな時は、無理に追わずタワー下処理とピン連携で崩壊時間を遅らせましょう。'
          : lowDenies
            ? '敵が近接でトルーパーを倒しに来た直後は、相手の弾がリロード中なことが多くオーブを奪う絶好のチャンスです。'
            : '最初の10分間は残弾2〜3発を残してトルーパーを処理するリズムを保つとオーブ奪取率がさらに安定します。',
        subMetrics: earlySubMetrics,
        diagnosisFactors: [
          `中立・キル除外ベースの純レーン効率 ${Math.round(waveScore * 100)}%・序盤 ${earlyDeaths}デスと個人基礎は安定`,
          ...(partnerContextFactor
            ? [partnerContextFactor]
            : [strongDenies ? `Deny ${earlyDenies}回(${earlyDeniesPer10}/10分)で確実に相手のソウルを削っています` : '致命的なウェーブ欠損や序盤デスを出していません']),
        ],
        actionChecklist: strongDenies
          ? [
              '相方が落ちたり中立へ抜けたターンは無理な2v1トレードを避け、タワー下で安全にLHを回収する',
              'Guardian防衛が限界に見えたら粘りすぎてキルを渡さず、別レーン合流へ切り替える',
            ]
          : [
              '残弾2発以上を残してLHを取り、自前のソウルオーブ確定回収と相手オーブ撃ち抜きを徹底する',
              '1stタワー折れ直前の攻防では800回復枠でHPを保ち、ウェーブを捨てない',
            ],
      };
      if (lowDenies) {
        gapScores.push({
          key: 'lane',
          severity: 3,
          label: `序盤ディナイ数の上積み余地 (0〜${windowMin}分で${earlyDenies}回 / 平均${denyBench}/10分)`,
          fix: '序盤8〜10分間はトルーパー処理後のオーブ撃ち合いに照準を合わせる',
        });
      }
    } else if ((waveScore >= 0.72 && earlyDeaths <= 2) || (earlyDeaths >= 3 && waveScore >= 0.8)) {
      const diedInLane = earlyDeaths >= 3;
      const driftedToJungle = earlyNeutralKills >= 5;
      laneCard = {
        title: '5. レーン＆オーブ管理',
        grade: diedInLane
          ? driftedToJungle
            ? 'B (序盤デス過多・中立離脱)'
            : 'B (序盤デスによる押し込まれ)'
          : 'B (基礎回収強化)',
        level: 'B',
        metricSummary: earlyMetricSummary,
        benchmarkNote: earlyBenchmarkNote,
        desc: diedInLane
          ? `0〜${windowMin}分で ${pureLaneNote}${neutralNote} は拾えていますが、序盤に ${earlyDeaths}デス（Deny ${earlyDenies}回）しており相手にキルソウルと押し込み時間を与えています。`
          : `0〜${windowMin}分（${towerTag}）で ${pureLaneNote} / Deny ${earlyDenies}回（${earlyDeniesPer10}/10分） / ${earlyDeaths}デスと序盤のウェーブ確保がやや伸び悩みました。`,
        coachingTip: diedInLane
          ? '序盤のデスはタイマーが短くても相手にキルソウルとタワー削り時間を渡します。中立へ抜ける前にまずウェーブを押し切り、800回復枠で被デスを減らしましょう。'
          : '危険な位置のトルーパーは無理に銃で追わずヘビーメレー（オーブが出ない確定処理）を使い、安全にソウルを確保する意識を取り入れましょう。',
        subMetrics: earlySubMetrics,
        diagnosisFactors: [
          diedInLane
            ? `序盤0〜${windowMin}分で ${earlyDeaths}デスし、相手にキルソウルとタワー圧力を与えています`
            : `純レーン+オーブ効率 ${Math.round(waveScore * 100)}% と基礎ウェーブ回収にやや遅れ`,
          ...(driftedToJungle ? [`序盤で中立を ${earlyNeutralKills}体狩っており、レーンの押し込み時間が削られています`] : []),
          ...(partnerContextFactor ? [partnerContextFactor] : []),
        ],
        actionChecklist: diedInLane
          ? [
              '800回復アイテム(Extra Regen / Healing Rite / Restorative Shot等)を初手〜2手目に固定する',
              'ウェーブが敵タワー前まで押されている時だけ中立へ寄り、自陣に押し込まれている時はレーンを離れない',
            ]
          : [
              '近接確定処理(ヘビーメレー)でオーブを奪われず安全にLHを取る割合を増やす',
              '序盤8分までの目標「1デス以内・Deny 3回以上」を意識してトレードする',
            ],
      };
      gapScores.push({
        key: 'lane',
        severity: diedInLane ? 6 : 5,
        label: diedInLane
          ? `序盤レーン被デス過多 (0〜${windowMin}分で${earlyDeaths}デス)`
          : `序盤レーン回収やや不足 (0〜${windowMin}分 ${pureLaneNote})`,
        fix: diedInLane
          ? '序盤は無理な戦闘や無防備な中立離脱を避け、ウェーブ維持を最優先する'
          : '近接確定処理(ヘビーメレー)と800回復/弾速枠を活用し序盤のウェーブを取り切らない',
      });
    } else {
      laneCard = {
        title: '5. レーン＆オーブ管理',
        grade: 'C (レーン崩壊・回収不足)',
        level: 'C',
        metricSummary: earlyMetricSummary,
        benchmarkNote: earlyBenchmarkNote,
        desc: `0〜${windowMin}分（${towerTag}）で ${pureLaneNote} / ${earlyDeaths}デス / Deny ${earlyDenies}回 と序盤リソースが大きく不足しています。`,
        coachingTip:
          '序盤はキルを狙う前に800ソウル回復枠＋ヘビーメレーで確実にトルーパーを回収し、まずレーン戦の基盤を作ってください。',
        subMetrics: earlySubMetrics,
        diagnosisFactors: [
          `0〜${windowMin}分の純レーン+オーブ効率 ${Math.round(waveScore * 100)}%・序盤 ${earlyDeaths}デスと序盤基盤が大きく崩れています`,
          ...(partnerContextFactor ? [partnerContextFactor] : ['相次ぐ被ダメ・デスでトルーパー処理そのものが継続できていません']),
        ],
        actionChecklist: [
          'キル狙いの無理な仕掛けを控え、まず800回復枠を買ってタワー下ウェーブを確実に拾い切る',
          'ヘビーメレーで敵にオーブを奪われない確定処理を優先し、最低限の3,200装備完成を目指す',
        ],
      };
      gapScores.push({
        key: 'lane',
        severity: 7,
        label: `序盤レーン大幅欠損 (0〜${windowMin}分 ${pureLaneNote} / ${earlyDeaths}死)`,
        fix: '近接確定処理と序盤回復アイテムで無理せずウェーブを取り切る',
      });
    }
  } else {
    const fallbackLaneSubMetrics: DiagnosticSubMetric[] = [
      {
        label: 'LH / 分',
        value: `${lhPerMin}/分 (平均 ${lhBench})`,
        tone: lhRatio >= 0.90 ? 'good' : lhRatio >= 0.68 ? 'warn' : 'bad',
      },
      {
        label: 'Deny / 10分',
        value: `${deniesPer10}/10分 (平均 ${denyBench})`,
        tone: denyRatio >= 1.1 || deniesPer10 >= 2.5 ? 'good' : denyRatio >= 0.75 ? 'warn' : 'bad',
      },
      {
        label: '合計 LH / Deny',
        value: `${m.lastHits} / ${m.denies}`,
        tone: 'neutral',
      },
    ];

    if (isSupportProfile) {
      const goodSupportLane = (denyRatio >= 1.35 || deniesPer10 >= 2.5 || lhRatio >= 0.85) && dpm10 <= 2.4;
      const badSupportLane = dpm10 >= 2.9 && lhRatio < 0.65;
      laneCard = {
        title: '5. レーン＆オーブ牽制',
        grade: badSupportLane ? 'C (レーン崩壊注意)' : goodSupportLane ? 'S (堅実なレーン補助)' : 'A (支援型レーン)',
        level: badSupportLane ? 'C' : goodSupportLane ? 'S' : 'A',
        metricSummary: `LH ${lhPerMin}/分 · Deny ${deniesPer10}/10分`,
        benchmarkNote: laneBenchmarkNote,
        desc: `LH ${m.lastHits} (${lhPerMin}/分) / Deny ${m.denies} (${deniesPer10}/10分)。${heroShortName}平均(${denyBench}/10分)と比較しても${badSupportLane ? 'レーン段階で被デスがかさみ主導権を失っています。' : '支援キャラとして味方の邪魔をせずオーブ戦に絡めています。'}`,
        coachingTip: '最初の8分間は敵のリロードタイミングやスキル後を狙って相手のオレンジオーブを撃ち抜くだけでも、レーン戦の有利が劇的に広がります。',
        subMetrics: fallbackLaneSubMetrics,
        diagnosisFactors: [
          `全体Deny ${m.denies}回（${deniesPer10}/10分）・LH ${lhPerMin}/分（スナップショット未記録のため試合通算値で算出）`,
        ],
        actionChecklist: [
          '味方キャリーがLHを取る間に敵側のオレンジオーブ撃ち抜きを狙い、序盤のソウル差を広げる',
        ],
      };
    } else if (lhRatio >= 1.05 && denyRatio >= 1.25) {
      laneCard = {
        title: '5. レーン＆オーブ管理',
        grade: 'S (レーン主導権掌握)',
        level: 'S',
        metricSummary: `LH ${lhPerMin}/分 · Deny ${deniesPer10}/10分`,
        benchmarkNote: laneBenchmarkNote,
        desc: `LH ${lhPerMin}/分（${heroShortName}平均 ${lhBench}/分）・Deny ${deniesPer10}/10分（平均 ${denyBench}/10分）。トルーパー確保とオーブの奪い合い両面で平均を上回っています。`,
        coachingTip: 'レーン主導権を取れた試合は、押し込んだ後の10秒で橋のバフや敵側小型キャンプを奪って有利を他レーンへ広げましょう。',
        subMetrics: fallbackLaneSubMetrics,
        diagnosisFactors: [
          `LH(${lhPerMin}/分)とDeny(${deniesPer10}/10分)の両方が${heroShortName}平均を上回る主導権掌握`,
        ],
        actionChecklist: [
          '押し込んだ後の余剰時間で橋バフと敵側キャンプを奪い、有利を他レーンへ波及させる',
        ],
      };
    } else if (lhRatio >= 0.90 || lhPerMin >= 3.9) {
      const lowDenies = denyRatio < 0.8 && deniesPer10 < 1.8;
      laneCard = {
        title: '5. レーン＆オーブ管理',
        grade: 'A (安定処理)',
        level: 'A',
        metricSummary: `LH ${lhPerMin}/分 · Deny ${deniesPer10}/10分`,
        benchmarkNote: laneBenchmarkNote,
        desc: lowDenies
          ? `LHは ${lhPerMin}/分 (${heroShortName}平均 ${lhBench}/分) と安定していますが、Denyが10分あたり ${deniesPer10}回（平均 ${denyBench}回）と控えめです。`
          : `LH ${lhPerMin}/分 (${m.lastHits}) / Deny ${deniesPer10}/10分 (${m.denies}) で${heroShortName}として堅実にレーンをこなせています。`,
        coachingTip: lowDenies
          ? '敵が近接でトルーパーを倒しに来た直後は、相手の弾がリロード中なことが多くオーブを奪う絶好のチャンスです。'
          : '最初の10分間はリロード管理（残弾2〜3発以上を残してトルーパーを処理）を意識するとオーブ回収率が安定します。',
        subMetrics: fallbackLaneSubMetrics,
        diagnosisFactors: [
          `通算LH ${lhPerMin}/分でウェーブ確保は安定。${lowDenies ? `一方でDeny(${deniesPer10}/10分)は上積み余地あり` : `Denyも ${deniesPer10}/10分と堅実`}`,
        ],
        actionChecklist: [
          '弾を撃ち切る前にトルーパーを処理し、確定オーブ発生時の弾倉残量を確保する',
        ],
      };
      if (lowDenies) {
        gapScores.push({
          key: 'lane',
          severity: 3,
          label: `ディナイ回数の少なさ (計${m.denies}回 / ${heroShortName}平均${denyBench}/10分)`,
          fix: '序盤8分間はトルーパー処理後のオーブ撃ち合いに照準を合わせる',
        });
      }
    } else if (lhRatio >= 0.68 || lhPerMin >= 2.8) {
      laneCard = {
        title: '5. レーン＆オーブ管理',
        grade: 'B (基礎回収強化)',
        level: 'B',
        metricSummary: `LH ${lhPerMin}/分 · Deny ${deniesPer10}/10分`,
        benchmarkNote: laneBenchmarkNote,
        desc: `LH ${m.lastHits} (${lhPerMin}/分 vs ${heroShortName}平均 ${lhBench}/分) / Deny ${m.denies} (${deniesPer10}/10分) とウェーブ処理数が伸び悩んでいます。`,
        coachingTip: '危険な位置のトルーパーは無理に銃で追わずヘビーメレー（オーブが出ない確定処理）を使い、安全にソウルを確保する意識を取り入れましょう。',
        subMetrics: fallbackLaneSubMetrics,
        diagnosisFactors: [
          `LH ${lhPerMin}/分は${heroShortName}平均(${lhBench}/分)を下回り、サイドウェーブの取り逃しが発生`,
        ],
        actionChecklist: [
          '危険な位置のトルーパーにはヘビーメレーの確定処理を活用しオーブ損失を防ぐ',
          '中盤以降もサイドに流れたウェーブを優先的に処理してLHペースを維持する',
        ],
      };
      gapScores.push({
        key: 'lane',
        severity: 5,
        label: `ウェーブ・LH回収不足 (LH ${lhPerMin}/分 vs 平均 ${lhBench}/分)`,
        fix: '近接確定処理(ヘビーメレー)と800回復/弾速枠を活用し序盤のウェーブを取り切らない',
      });
    } else {
      laneCard = {
        title: '5. レーン＆オーブ管理',
        grade: 'C (レーン崩壊・LH不足)',
        level: 'C',
        metricSummary: `LH ${lhPerMin}/分 · Deny ${deniesPer10}/10分`,
        benchmarkNote: laneBenchmarkNote,
        desc: `LH ${m.lastHits} (${lhPerMin}/分 vs ${heroShortName}平均 ${lhBench}/分) とウェーブ処理が大きく不足しています。序盤のデスや押し込まれで大きくリソースを失っています。`,
        coachingTip: '序盤はキルを狙う前に800ソウル回復枠＋ヘビーメレーで確実にトルーパーを回収し、まずレーン戦の基盤を作ってください。',
        subMetrics: fallbackLaneSubMetrics,
        diagnosisFactors: [
          `通算LH ${lhPerMin}/分（平均 ${lhBench}/分）とウェーブ処理が大きく欠損しています`,
        ],
        actionChecklist: [
          '序盤は800回復アイテムとタワー下の安全LH回収を最優先して装備基盤を整える',
        ],
      };
      gapScores.push({
        key: 'lane',
        severity: 7,
        label: `ウェーブ大幅欠損 (LH ${lhPerMin}/分 vs 平均 ${lhBench}/分)`,
        fix: '近接確定処理と序盤回復アイテムで無理せずウェーブを取り切る',
      });
    }
  }

  // 6. Teamfight Participation, KDA, KP% & Sustain Impact (Calibrated to Hero K/D/A Benchmark, Team Kills & Strict Death Guard)
  const teamBenchmarkNote = `${heroShortName}平均 K/D/A ${heroBenchmark.avgKills}/${heroBenchmark.avgDeaths}/${heroBenchmark.avgAssists} (KDA ${heroAvgKda.toFixed(2)} · K+A ${kaBench}/10分)`;

  const isDisadvantagedTeamfightHold =
    rosterEnv.hasRosterContext &&
    isDisadvantagedEnv &&
    isLowDeathDiscipline &&
    kdaRatio >= heroAvgKda * 1.05 &&
    (myKpPct ?? 0) >= 36;

  const teamSubMetrics: DiagnosticSubMetric[] = [
    {
      label: 'KDA / スコア',
      value: `${kdaRatio.toFixed(2)} (${m.kills}/${m.deaths}/${m.assists})`,
      tone: kdaRatio >= heroAvgKda && dpm10 <= 2.0 ? 'good' : kdaRatio >= 1.4 ? 'warn' : 'bad',
    },
    {
      label: 'K+A / 10分',
      value: `${kaPer10}回 (平均 ${kaBench})`,
      tone: kaRatio >= 0.9 ? 'good' : kaRatio >= 0.65 ? 'warn' : 'bad',
    },
  ];
  if (myKpPct !== null) {
    teamSubMetrics.push({
      label: 'キル関与率 KP',
      value: `${myKpPct}%`,
      tone: myKpPct >= 42 ? 'good' : myKpPct >= 32 ? 'warn' : 'bad',
    });
  }
  teamSubMetrics.push({
    label: '回復 / 分',
    value: `${healPerMin.toLocaleString()}/分 (${m.healing.toLocaleString()})`,
    tone: healPerMin >= 400 ? 'good' : 'neutral',
  });

  const kpAllowsS = myKpPct === null || myKpPct >= 42 || (isSupportProfile && m.healing >= 15000);
  const kpAllowsA = myKpPct === null || myKpPct >= 34 || (isSupportProfile && m.healing >= 12000);
  const veryLowKpPenalty =
    myKpPct !== null &&
    myKpPct < 24 &&
    ((!isHeavyDisadvantage && rosterEnv.teamKills !== null && rosterEnv.teamKills >= 14) || isSevereOverFarming);

  let teamCard: DiagnosticCard;
  if (
    kaRatio >= 1.15 &&
    (kdaVsHero >= 1.10 || kdaRatio >= 3.2) &&
    dpm10 <= Math.min(1.85, deathBench * 0.92) &&
    kpAllowsS
  ) {
    teamCard = {
      title: '6. 集団戦関与・KDA・回復',
      grade: 'S (集団戦の要)',
      level: 'S',
      metricSummary: `KDA ${kdaRatio.toFixed(2)} · K+A ${kaPer10}/10分${myKpPct !== null ? ` · KP ${myKpPct}%` : ''}`,
      benchmarkNote: teamBenchmarkNote,
      desc: `KDA ${kdaRatio.toFixed(2)}（10分あたり関与 ${kaPer10}回${myKpPct !== null ? ` / KP ${myKpPct}%` : ''} / ${heroShortName}平均KDA ${heroAvgKda.toFixed(2)}）。デスを抑えつつ${heroRole.roleShortLabel}として味方の交戦に的確に合わせて勝ち筋を作れました。`,
      coachingTip: '集団戦での貢献度が高いため、終盤は「自分の重要CD・ウルトが上がるまで味方に無理させないピン連携」でさらにミスを減らせます。',
      subMetrics: teamSubMetrics,
      diagnosisFactors: [
        `KDA ${kdaRatio.toFixed(2)}（平均 ${heroAvgKda.toFixed(2)}）かつ 10分あたり関与 ${kaPer10}回で集団戦を牽引`,
        myKpPct !== null ? `チーム全キルの ${myKpPct}% に絡む高い戦闘参加率` : `被デス(${m.deaths}回)を抑えて味方との連携を維持`,
      ],
      actionChecklist: [
        '主力スキル・ウルトのCD残り秒数を味方にピン共有し、全員が揃った交戦だけ仕掛ける',
        '集団戦勝利後は即ヒール・リフレッシュ後にMid BossかEnemy Walker奪取をコールする',
      ],
    };
  } else if (
    ((kaRatio >= 0.90 && kdaVsHero >= 0.85) || (kaPer10 >= 4.2 && kdaRatio >= 2.4)) &&
    kdaRatio >= 2.0 &&
    dpm10 <= Math.min(2.05, deathBench * 1.02) &&
    kpAllowsA
  ) {
    teamCard = {
      title: '6. 集団戦関与・KDA・回復',
      grade: 'A (安定したチーム連携)',
      level: 'A',
      metricSummary: `KDA ${kdaRatio.toFixed(2)} · 回復 ${healPerMin.toLocaleString()}/分`,
      benchmarkNote: teamBenchmarkNote,
      desc: `KDA ${kdaRatio.toFixed(2)}（10分あたりK+A ${kaPer10}回 vs ${heroShortName}平均 ${kaBench}回${myKpPct !== null ? ` / KP ${myKpPct}%` : ''} / 回復 ${m.healing.toLocaleString()}）。チーム戦への参加バランスは良好です。`,
      coachingTip:
        heroRole.role === 'objective_pusher'
          ? 'サイドを押し切った直後に即ジップラインで中立戦・逆サイドへ寄る判断を5秒早めると関与率がさらに伸びます。'
          : '「ミニマップで小競り合いが始まったらウェーブ1つ処理後に即合流」を意識するとアシストと集団戦勝率が安定します。',
      subMetrics: teamSubMetrics,
      diagnosisFactors: [
        `K+A ${kaPer10}/10分・KDA ${kdaRatio.toFixed(2)} で集団戦へ安定参加`,
        m.healing >= 12000 ? `回復 ${m.healing.toLocaleString()}（${healPerMin.toLocaleString()}/分）も戦線維持に寄与` : `デス(${dpm10.toFixed(2)}/10m)を抑えつつ関与できています`,
      ],
      actionChecklist: [
        '中盤のオブジェクト前交戦では味方のエンゲージに合わせて0.5秒早くスキルを合わせる',
        '回復・シールドスキルを「戦闘終盤の延命」ではなく先制ダメージ交換の瞬間に切る',
      ],
    };
  } else if (isDisadvantagedTeamfightHold) {
    teamCard = {
      title: '6. 集団戦関与・KDA・回復',
      grade: 'B (劣勢下・堅実KDA維持)',
      level: 'B',
      metricSummary: `KDA ${kdaRatio.toFixed(2)} · KP ${rosterEnv.myKillParticipationPct}% (K+A ${kaPer10}/10分)`,
      benchmarkNote: `${teamBenchmarkNote} · 味方計${rosterEnv.teamKills}キル`,
      desc: `10分あたり関与 ${kaPer10}回（平均${kaBench}回）は味方全体が計${rosterEnv.teamKills}キルに留まった劣勢展開の影響が大きく、チームキル関与率自体は ${rosterEnv.myKillParticipationPct}% を確保。KDA ${kdaRatio.toFixed(2)}（${dpm10.toFixed(2)}死/10分）とデスを出さずに耐えられています。`,
      coachingTip: '劣勢時は味方が散発的に落ちているタイミングへの無理な追従を避け、自陣Walker防衛でウルト・主力スキルが揃った集団戦だけ合わせる判断を続けましょう。',
      subMetrics: teamSubMetrics,
      diagnosisFactors: [
        `チーム全体が計${rosterEnv.teamKills}キルに留まった展開の中で KP ${rosterEnv.myKillParticipationPct}% を維持`,
        `KDA ${kdaRatio.toFixed(2)}（${m.deaths}デス）で無謀な後追いデスを避けられています`,
      ],
      actionChecklist: [
        '味方が人数不利で捕まった場面は助けに行って連鎖デスせず、自陣タワー防衛に備える',
        '5人防衛が組めるタイミングだけ強気にウルト・CCを合わせてキル関与を伸ばす',
      ],
    };
  } else if (kaRatio >= 0.65 && kdaRatio >= 1.35 && dpm10 <= 2.45 && !veryLowKpPenalty) {
    const lowKpNote = myKpPct !== null && myKpPct < 34;
    teamCard = {
      title: '6. 集団戦関与・KDA・回復',
      grade: dpm10 >= 2.0 ? 'B (関与あり・被デス過多)' : lowKpNote ? 'B (チーム戦KP控えめ)' : 'B (連携・合流改善)',
      level: 'B',
      metricSummary: `KDA ${kdaRatio.toFixed(2)} · K+A ${kaPer10}/10分${myKpPct !== null ? ` · KP ${myKpPct}%` : ''}`,
      benchmarkNote: teamBenchmarkNote,
      desc:
        dpm10 >= 2.0
          ? `関与数(K+A ${kaPer10}/10分)はあるものの10分あたり ${dpm10.toFixed(2)}デス（計${m.deaths}死）と落としすぎているため、味方の勢いに乗った相打ち交戦が目立ちます。`
          : lowKpNote
            ? `KDA(${kdaRatio.toFixed(2)})は崩れていませんが、チームキル関与率 KP ${myKpPct}%（K+A ${kaPer10}/10分）と味方の交戦参加が控えめです。`
            : `KDA ${kdaRatio.toFixed(2)}・10分あたりK+A ${kaPer10}回は${heroShortName}平均（KDA ${heroAvgKda.toFixed(2)} / K+A ${kaBench}回）より控えめで、孤立デスか合流遅れが起きています。`,
      coachingTip: '20分以降はソロで深いレーンに長居せず、味方2人以上と同じエリアで視界を取りながら動くことでKDAと集団戦関与が一気に改善します。',
      subMetrics: teamSubMetrics,
      diagnosisFactors: [
        dpm10 >= 2.0
          ? `関与数(K+A ${kaPer10}/10分)に対し被デス(${m.deaths}回)が多く効率が相殺されています`
          : lowKpNote
            ? `KP ${myKpPct}% とチーム全体の交戦タイミングに乗り遅れています`
            : `平均(K+A ${kaBench}/10分)に対して合流頻度がもう一段足りません`,
      ],
      actionChecklist: [
        '20分以降はソロレーン長居を止め、味方のグループとジップライン距離以内で動く',
        '小規模戦ではまず1キル・1アシスト取ってから生存撤退する意識でKDAを底上げする',
      ],
    };
    gapScores.push({
      key: 'teamfight',
      severity: isSupportProfile || heroRole.role === 'frontline_bruiser' ? 6 : 5,
      label: `集団戦精度・KDA不足 (KDA ${kdaRatio.toFixed(2)} / K+A ${kaPer10}${myKpPct !== null ? ` / KP ${myKpPct}%` : ''})`,
      fix: '20分以降はソロ行動を控え、味方の仕掛けタイミングに合わせて移動する',
    });
  } else {
    const severeCollapse = kdaRatio < 1.15 || dpm10 > 3.15 || (m.deaths >= 9 && kdaRatio < 1.6);
    const lowKillParticipationOnly =
      !severeCollapse && (veryLowKpPenalty || (kdaRatio >= heroAvgKda * 0.88 && dpm10 <= 1.85));
    teamCard = {
      title: '6. 集団戦関与・KDA・回復',
      grade: severeCollapse
        ? 'D (デス献上・戦闘崩壊)'
        : veryLowKpPenalty
          ? 'C (KP極低・集団戦不参加)'
          : lowKillParticipationOnly
            ? 'C (K+A関与数不足)'
            : 'C (KDA低迷・孤立死多め)',
      level: severeCollapse ? 'D' : 'C',
      metricSummary: `KDA ${kdaRatio.toFixed(2)} · K+A ${kaPer10}/10分${myKpPct !== null ? ` · KP ${myKpPct}%` : ''}`,
      benchmarkNote: teamBenchmarkNote,
      desc: severeCollapse
        ? `KDA ${kdaRatio.toFixed(2)}・10分あたり ${dpm10.toFixed(2)}デス（計${m.deaths}死）と戦闘バランスが崩壊しています。味方が勝っている場面でもデスで相手にリターンを渡してしまっています。`
        : veryLowKpPenalty
          ? `見かけのKDA ${kdaRatio.toFixed(2)}（${dpm10.toFixed(2)}死/10分）こそ抑えられていますが、チームキル関与率 KP ${myKpPct}%（K+A ${kaPer10}/10分）と集団戦にほとんど不参加で「綺麗だが勝ちに貢献していない」状態です。`
          : lowKillParticipationOnly
            ? `KDA ${kdaRatio.toFixed(2)}（${dpm10.toFixed(2)}死/10分）とデス自体は抑えられていますが、10分あたりK+Aが ${kaPer10}回（${heroShortName}平均 ${kaBench}回）と少なく小規模戦・集団戦への参加枚数が不足しています。`
            : `KDA ${kdaRatio.toFixed(2)}（10分あたりK+A ${kaPer10}回 / ${dpm10.toFixed(2)}デス）と${heroShortName}平均（KDA ${heroAvgKda.toFixed(2)}）を下回り、貢献よりデスが目立ちます。`,
      coachingTip: lowKillParticipationOnly
        ? '生き残る意識は十分あるため、ウルトや主力スキルが上がっている時間帯は中立を諦めてでもジップラインで早めに小規模戦・オブジェクト戦へ合流しましょう。'
        : '味方が当たる前に単独で視界外へ入らないよう徹底し、集団戦では「まず死なずにスキル/射撃を2セット回す」ことを最優先にしてください。',
      subMetrics: teamSubMetrics,
      diagnosisFactors: [
        severeCollapse
          ? `KDA ${kdaRatio.toFixed(2)}・計${m.deaths}デスと戦闘貢献に対して被デスが大きすぎます`
          : lowKillParticipationOnly
            ? `${myKpPct !== null ? `チームキル関与 KP ${myKpPct}%` : `K+A ${kaPer10}/10分`} が極端に低く、味方の交戦から孤立しています`
            : `10分あたり ${dpm10.toFixed(2)}デス・KDA ${kdaRatio.toFixed(2)} で交戦精度が低下`,
      ],
      actionChecklist: lowKillParticipationOnly
        ? [
            '「味方が3人以上集まった戦闘には必ずジップラインで参戦する」ルールを固定する',
            'ファーム中でも20秒おきにミニマップを見て、交戦予測地点へ先に移動する',
          ]
        : [
            '集団戦で先に落ちない立ち位置（味方前衛の後方・遮蔽物沿い）を徹底する',
            'アシストだけでも確実に稼げるよう、先頭で突っ込まず範囲スキル・回復を2回以上回す',
          ],
    };
    gapScores.push({
      key: 'teamfight',
      severity: severeCollapse ? 10 : veryLowKpPenalty ? 8 : lowKillParticipationOnly ? 7 : 8,
      label: lowKillParticipationOnly
        ? `集団戦関与率の不足 (K+A ${kaPer10}/10分${myKpPct !== null ? ` / KP ${myKpPct}%` : ` vs 平均${kaBench}/10分`})`
        : `KDA・集団戦貢献の大幅悪化 (KDA ${kdaRatio.toFixed(2)} / ${dpm10.toFixed(2)}死/10分)`,
      fix: lowKillParticipationOnly
        ? '重要スキル・ウルトが上がったタイミングで早めに味方の交戦へ寄る'
        : '味方の仕掛け前に先落ちしない立ち位置と確実な離脱タイミングを徹底する',
    });
  }

  // Situational Axis: Survival Discipline vs Offensive/Siege Risk Trade-off + Hero Capability
  const survivalRaw =
    56 +
    (deathBench / Math.max(0.45, dpm10) - 1) * 19 +
    Math.min(14, (dmgPerDeathRatio - 1) * 14) +
    (rosterEnv.myDeathSharePct !== null ? Math.max(-14, Math.min(12, (16.7 - rosterEnv.myDeathSharePct) * 1.1)) : 0);
  const survivalScore = Math.max(5, Math.min(98, Math.round(survivalRaw)));

  const siegeWeight = heroRole.siegeCapability === 'high' ? 0.28 : heroRole.siegeCapability === 'medium' ? 0.20 : 0.10;
  const combatWeight = 0.50;
  const kpWeight = 1 - siegeWeight - combatWeight;
  const kpFactor = myKpPct !== null ? myKpPct / 45 : kaRatio;
  const outputComposite =
    combatWeight * Math.min(1.6, dmgRatio) +
    siegeWeight * Math.min(1.8, objRatioVsHero) +
    kpWeight * Math.min(1.6, kpFactor);
  const riskAppetiteBoost = (dpm10 / Math.max(0.8, deathBench) - 1) * 14;
  const aggressionRiskScore = Math.max(
    8,
    Math.min(96, Math.round(outputComposite * 54 + riskAppetiteBoost))
  );

  let postureKey: CombatPostureKey;
  let postureGrade: DiagnosticGradeLevel;
  let postureLabel: string;
  let postureBadge: string;
  let tradeoffSummary: string;
  let tacticalAdvice: string;

  const highRiskDpm = dpm10 >= Math.max(2.05, deathBench * 1.05) || (rosterEnv.myDeathSharePct !== null && rosterEnv.myDeathSharePct >= 20 && m.deaths >= 6);

  if (
    dpm10 <= deathBench * 1.05 &&
    m.deaths <= 6 &&
    dmgPerDeathRatio >= 1.0 &&
    (dmgRatio >= 0.96 || isSupportCombatS) &&
    (objRatioVsHero >= 0.80 || isSupportProfile || heroRole.siegeCapability === 'low')
  ) {
    postureKey = 'balanced_dominant';
    postureGrade = 'S';
    postureLabel = '攻守両立・高効率型';
    postureBadge = '生存×出力バランス◎';
    tradeoffSummary = `デスを抑えつつ（10分${dpm10.toFixed(2)}死）、1死あたり ${dmgPerDeath.toLocaleString()} Dmg（${dmgPerDeathPctNote}）と${heroRole.siegeCapability === 'low' ? 'チーム支援/起点火力を' : '対人・対物プレッシャーを'}高水準で両立できています。`;
    tacticalAdvice = '生存規律と攻めの圧力が最も良いバランスで噛み合っています。このリスク管理基準を次戦も維持してください。';
  } else if (highRiskDpm && (objRatioVsHero >= 0.85 || dmgRatio >= 0.88 || kaRatio >= 0.92)) {
    postureKey = 'reckless_trade';
    postureGrade = 'C';
    postureLabel = 'ハイリスク消耗・相打ち先行型';
    postureBadge = '攻め過多／デス代償大';
    tradeoffSummary = `対物や交戦での積極性（攻め投入 ${aggressionRiskScore}点）は見られますが、代償として ${m.deaths}デス（10分${dpm10.toFixed(2)}死${rosterEnv.myDeathSharePct !== null ? `・チームデスの${rosterEnv.myDeathSharePct}%` : ''} / 1死あたり ${dmgPerDeath.toLocaleString()} Dmg）を重ねて相手にソウルを渡しています。`;
    tacticalAdvice = 'オブジェクトや交戦へ踏み込む前の「敵2人以上がマップに見えているか」の確認を入れるだけで、リターンを残したまま無駄デスを半減できます。';
  } else if (dpm10 >= Math.max(2.15, deathBench * 1.1) && dmgPerDeathRatio < 0.85) {
    postureKey = 'collapsing_under_pressure';
    postureGrade = 'D';
    postureLabel = 'リスク過多・消耗崩れ型';
    postureBadge = '被デス先行';
    tradeoffSummary = `10分あたり ${dpm10.toFixed(2)}デスに対して1死あたり ${dmgPerDeath.toLocaleString()} Dmg（${dmgPerDeathPctNote}）と、リスクを取った結果のリターンが伴わずデス先行で失速しています。`;
    tacticalAdvice = 'まずは先落ちしない立ち位置と防御/離脱枠（Warp Stone等）の早期確保を優先し、1回の生存で2ローテーション以上スキルを撃つことを目標にしてください。';
  } else if (
    (isDisadvantagedEnv || (!rosterEnv.hasRosterContext && m.result === 'Loss')) &&
    isLowDeathDiscipline &&
    (dmgPerDeathRatio >= 1.0 || kdaRatio >= heroAvgKda * 1.05)
  ) {
    postureKey = 'disadvantage_disciplined';
    postureGrade = 'A';
    postureLabel = '劣勢下の堅実生存・被害限定型';
    postureBadge = '劣勢適応◎・低デス規律';
    tradeoffSummary = `${
      rosterEnv.hasRosterContext
        ? `味方が計${rosterEnv.teamDeaths}デス（他味方平均 ${rosterEnv.allyAvgDpm10}/10分）と苦戦する劣勢下で、`
        : '苦しい展開の中で、'
    }デスを ${m.deaths}回（${dpm10.toFixed(2)}/10分${rosterEnv.myDeathSharePct !== null ? `・チームデスの${rosterEnv.myDeathSharePct}%` : ''}）に抑えつつ1死あたり ${dmgPerDeath.toLocaleString()} Dmg（${dmgPerDeathPctNote}）を確保。一方、生存優先と${heroRole.combatStyleLabel}の制約により総火力・対物数値は控えめに留まるトレードオフです。`;
    tacticalAdvice =
      heroRole.siegeCapability === 'low'
        ? 'この状況で単身シージや無謀なダイブをしてデスを増やさなかった判断は的確です。次戦は自陣防衛ライン手前からのポークと、敵の移動スキル消費後のウルト起点だけ狙いましょう。'
        : '低デス規律を保てているため、敵が逆サイドに3人以上見えた10秒だけ安全にウェーブを押し当てて対物を削ると逆転の糸口になります。';
  } else if (
    isLowDeathDiscipline &&
    dmgRatio < 0.65 &&
    objRatioVsHero < 0.55 &&
    !isDisadvantagedEnv &&
    (rosterEnv.hasRosterContext ? (myKpPct ?? 0) < 36 : m.result === 'Win' || dmgPerDeathRatio < 0.9 || isSevereOverFarming)
  ) {
    postureKey = 'excessive_passive';
    postureGrade = 'C';
    postureLabel = isSevereOverFarming ? 'ファーム籠もり・実戦見送り型' : '安全過多・ローリスク偏重型';
    postureBadge = isSevereOverFarming ? 'ファーム偏重／合流不足' : '慎重すぎ／機会損失';
    tradeoffSummary = isSevereOverFarming
      ? `生存とソウル収集（${spm.toLocaleString()}/分）は順調な一方、集団戦・対物へのリスク投入（${aggressionRiskScore}点 / 実戦還元率 ${soulConversionPct}%）が欠落し、装備優位を使わずに試合を終えています。`
      : `生存規律は高い（${m.deaths}デス / ${survivalScore}点）ものの、味方が崩れていない展開でも対人・対物へのリスク投入（${aggressionRiskScore}点 / 1死あたり ${dmgPerDeath.toLocaleString()} Dmg）が不足し、勝機を活かし切れていません。`;
    tacticalAdvice = '死なない安定感やファーム力は十分にあるため、3,200/6,400完成後やウルトCD中は必ず前線・小規模戦へ踏み込んでダメージ変換を優先しましょう。';
  } else {
    postureKey = 'steady_standard';
    postureGrade = dpm10 <= deathBench * 0.95 && dmgPerDeathRatio >= 0.95 ? 'A' : 'B';
    postureLabel = '標準バランス型';
    postureBadge = postureGrade === 'A' ? '安定・平均水準' : '標準・微調整余地';
    tradeoffSummary = `生存規律 ${survivalScore}点（${dpm10.toFixed(2)}死/10分）・リスク投入 ${aggressionRiskScore}点（1死あたり ${dmgPerDeath.toLocaleString()} Dmg / ${dmgPerDeathPctNote}）で極端な偏りはありません。`;
    tacticalAdvice = '状況の有利・不利に応じて「味方有利時は対物へ一歩踏み込む／劣勢時はデスを出さずCDだけ回す」の切り替えを意識すると勝率が伸びます。';
  }

  const heroCapabilityNote = `${heroShortName}は「${heroRole.combatStyleLabel} / ${heroRole.siegeCapabilityLabel}」です。${
    heroRole.siegeCapability === 'low'
      ? '単体でのタワー削り力は低いため、集団戦の起点作りや味方ガンナーの護衛を通じて対物機会を生むロールです。'
      : heroRole.siegeCapability === 'high'
        ? '武器DPSや召喚物によるタワー削りが強みのため、人数有利や敵位置の隙を直接オブジェクトへ変換する期待値が高いロールです。'
        : '人数有利やウェーブ帯同時に対物へ参加しつつ、前線圧やバーストで主導権を握るロールです。'
  }`;

  const situationalAxis: MatchSituationalAxis = {
    hasRosterContext: rosterEnv.hasRosterContext,
    environmentKey: rosterEnv.environmentKey,
    environmentLabel: rosterEnv.environmentLabel,
    environmentSummary: rosterEnv.environmentSummary,
    teamKills: rosterEnv.teamKills,
    teamDeaths: rosterEnv.teamDeaths,
    enemyKills: rosterEnv.enemyKills,
    enemyDeaths: rosterEnv.enemyDeaths,
    teamSoulDiff: rosterEnv.teamSoulDiff,
    teamSoulDiffPct: rosterEnv.teamSoulDiffPct,
    allyAvgDpm10: rosterEnv.allyAvgDpm10,
    strugglingAlliesCount: rosterEnv.strugglingAlliesCount,
    myDeathSharePct: rosterEnv.myDeathSharePct,
    myDmgSharePct: rosterEnv.myDmgSharePct,
    myKillParticipationPct: rosterEnv.myKillParticipationPct,
    dmgPerDeathRatio,
    heroExpectedDmgPerDeath,
    postureKey,
    postureGrade,
    postureLabel,
    postureBadge,
    survivalScore,
    aggressionRiskScore,
    heroCapabilityNote,
    tradeoffSummary,
    tacticalAdvice,
  };

  const cards = [soulCard, survCard, combatCard, objCard, laneCard, teamCard];

  // Build overall coaching summary & bottleneck verdict
  gapScores.sort((a, b) => b.severity - a.severity);
  const topGap = gapScores[0];
  const dCardCount = cards.filter((c) => c.level === 'D').length;
  const cCardCount = cards.filter((c) => c.level === 'C').length;
  const sCardCount = cards.filter((c) => c.level === 'S').length;

  const strengths = cards
    .filter((c) => c.level === 'S')
    .slice(0, 2)
    .map((c) => `${c.title.replace(/^\d+\.\s*/, '')}（${c.metricSummary}）`);

  if (strengths.length === 0 && dCardCount === 0 && cCardCount <= 1) {
    const aCards = cards.filter((c) => c.level === 'A').slice(0, 2);
    for (const c of aCards) {
      strengths.push(`${c.title.replace(/^\d+\.\s*/, '')}（${c.metricSummary}）`);
    }
  }

  const primaryBottleneck = topGap
    ? topGap.label
    : `${heroShortName}（${heroRole.roleShortLabel}）の統計平均を安定して上回っています`;

  const hasSevereUnderperformance =
    dCardCount >= 1 || dpm10 >= 2.55 || kdaRatio < 1.4 || (topGap && topGap.severity >= 9);

  let headline = '';
  if (m.result === 'Win') {
    if (hasSevereUnderperformance) {
      headline = `チームは勝利したものの、個人内容は厳しい赤信号（${dpm10.toFixed(2)}デス/10分・KDA ${kdaRatio.toFixed(2)}）で「${primaryBottleneck}」が明確な足を引っ張り要因でした。勝敗に流されず立て直しが必要です。`;
    } else if ((topGap && topGap.severity >= 5) || cCardCount >= 1) {
      headline = `${heroRole.roleShortLabel}として白星は拾えたものの「${primaryBottleneck}」が明確な課題。ここを放置すると格上戦・接戦で勝ち切れません。`;
    } else if (sCardCount >= 2) {
      headline = `${heroShortName}（${heroRole.roleShortLabel}）の勝ち筋と統計基準が高水準で噛み合った会心の勝利。特に${strengths[0] || '安定した立ち回り'}が勝利を牽引しました。`;
    } else {
      headline = `${heroShortName}（${heroRole.roleShortLabel}）として堅実に役割を果たして勝利。次は${topGap ? `「${topGap.label}」を伸ばすと` : '主力指標をもう一段引き上げると'}さらに安定します。`;
    }
  } else {
    if (postureKey === 'disadvantage_disciplined') {
      headline = `${rosterEnv.hasRosterContext ? `味方${rosterEnv.teamKills}K/${rosterEnv.teamDeaths}Dの厳しい劣勢下でも` : '厳しい敗戦展開でも'}${strengths[0] || `${m.deaths}デス抑止`}と1死効率(${dmgPerDeath.toLocaleString()} Dmg/死)は維持。次の伸び代は「${primaryBottleneck}」です。`;
    } else {
      headline = topGap
        ? `${strengths[0] ? `${strengths[0]}は通用していたが、` : ''}${heroRole.roleShortLabel}としての最大ボトルネックは「${topGap.label}」です。`
        : `${heroShortName}の個人スタッツは平均基準と拮抗しているため、終盤の集団戦フォーカスとオブジェクト判断の微調整が鍵です。`;
    }
  }

  const winningConditionFocus = isSevereOverFarming
    ? `${heroShortName}（${heroRole.roleShortLabel}）の勝ち筋は「貯めたソウル差を中盤3,200/6,400完成直後に集団戦・Walker破壊へ押し付けること」。今試合は実戦還元率 ${soulConversionPct}% に留まったため、中立を減らし合流速度を最優先で引き上げる必要があります。`
    : dCardCount >= 1 || survCard.level === 'C' || survCard.level === 'D'
      ? `${heroShortName}（${heroRole.roleShortLabel}）で勝率を安定させる最優先条件は「無価値なデス(${m.deaths}回 / 10分${dpm10.toFixed(2)})を4〜5回以内へ抑え、1死あたり与ダメを落とさないこと」。生存時間を延ばすだけで火力と経済が同時に伸びます。`
      : postureKey === 'disadvantage_disciplined'
        ? `${heroShortName}（${heroRole.combatStyleLabel}）の劣勢時正解は「無理なシージや後追いダイブでデスを増やさず、タワー防衛とカウンター起点に徹すること」。この規律を保ちつつ安全圏からのスキル回転だけ上積みするのが最短ルートです。`
        : `次戦の${heroShortName}（${heroRole.roleShortLabel}）は「${heroRole.focusMetrics.slice(0, 2).join('・')}」を軸に、小規模戦勝利後のオブジェクト変換と6,400完成時の主導権奪取を意識してください。`;

  const keyTakeaways: string[] = [
    isSevereOverFarming
      ? `【経済×実戦還元】分速 ${spm.toLocaleString()}(${soulPctNote})を集めながら対人${dmgPctNote}・対物${objPctNote}（還元率${soulConversionPct}%）。稼いだ装備をチーム戦に使えていません。`
      : `【経済×実戦還元】分速 ${spm.toLocaleString()}(${soulPctNote})に対し実戦還元率は ${soulConversionPct}%（対人${dmgPctNote} / 対物${objPctNote}）。`,
    `【デス損失×価値】計 ${m.deaths}デス（10分${dpm10.toFixed(2)} / 空白約${estDowntimeMin}分・損失約${estSoulLost.toLocaleString()}s）に対し1死与ダメ ${dmgPerDeath.toLocaleString()}（${dmgPerDeathPctNote}）${
      rosterEnv.myDeathSharePct !== null ? `・チームデス占有 ${rosterEnv.myDeathSharePct}%` : ''
    }。`,
    earlyEvalCtx
      ? `【序盤レーン】0〜${Math.round(earlyEvalCtx.earlyMins)}分 ${earlyEvalCtx.earlyLaneOrbSpm !== null ? `純レーン+オーブ ${earlyEvalCtx.earlyLaneOrbSpm}/分` : `LH ${earlyEvalCtx.earlyLhPerMin}/分`} · Deny ${earlyEvalCtx.earlyDenies}回 · ${earlyEvalCtx.earlyDeaths}デス${
          partnerDraggedLane && partnerLaneShortHero ? `（相方${partnerLaneShortHero}が序盤${partnerEarlyDeaths}デスで崩れた影響大）` : ''
        }。`
      : `【レーン＆関与】通算LH ${lhPerMin}/分・Deny ${deniesPer10}/10分 · KDA ${kdaRatio.toFixed(2)}${myKpPct !== null ? ` · チームKP ${myKpPct}%` : ''}。`,
  ];

  const targetDeathCap = Math.max(3, Math.min(5, Math.round((deathBench * 0.85 * mins) / 10)));
  const nextMatchActions = [
    {
      phase: '序盤 (0〜10分)',
      action: isSupportProfile
        ? (earlyEvalCtx ? earlyEvalCtx.earlyDenyRatio : denyRatio) < 0.9
          ? `支援レーン補助（Deny ${earlyEvalCtx ? earlyEvalCtx.earlyDeniesPer10 : deniesPer10}/10分 vs 平均${denyBench}）：味方にLHを譲りつつ、敵が近接で処理しに来た直後のリロード隙にオレンジオーブを撃ち抜く。`
          : `レーンのオーブ牽制(${earlyEvalCtx ? earlyEvalCtx.earlyDeniesPer10 : deniesPer10}/10分)が機能。8分以降のローム合流と味方への回復・シールド温存で初動の主導権を固める。`
        : earlyEvalCtx
          ? earlyEvalCtx.earlyDeaths >= 3
            ? `序盤デス抑制（0〜${Math.round(earlyEvalCtx.earlyMins)}分で${earlyEvalCtx.earlyDeaths}デス）：序盤はデスタイマーが短くても相手にキルソウルと押し込み時間を渡します。無理な仕掛けや中立への長居を減らし、ウェーブ処理＋800回復枠を優先。`
            : earlyEvalCtx.waveScore < 0.85
              ? `${heroShortName}序盤ウェーブ確保補強：近接確定処理(ヘビーメレー)と800回復枠を徹底し、最初の3,200枠到達を1分早める。`
              : earlyEvalCtx.earlyDenyRatio < 0.85 && earlyEvalCtx.earlyDeniesPer10 < 1.8
                ? `${heroShortName}序盤オーブ牽制強化（Deny ${earlyEvalCtx.earlyDeniesPer10}/10分 vs 平均${denyBench}）：敵がトルーパーを倒した直後のオレンジオーブ奪取を増やす。`
                : `序盤のレーン管理（Deny ${earlyEvalCtx.earlyDenies}回/${earlyEvalCtx.earlyDeniesPer10} per10分・${earlyEvalCtx.earlyDeaths}死）は良好。押し込んだ直後の10秒で橋バフや中立回収、他レーン救援へ繋げる。`
          : lhRatio < 0.88
            ? `${heroShortName}序盤LH補強（LH ${lhPerMin}/分 vs 平均${lhBench}）：近接確定処理(ヘビーメレー)とリロード残弾管理を徹底し、最初の3,200枠到達を1分早める。`
            : denyRatio < 0.85
              ? `${heroShortName}序盤オーブ牽制強化（LH ${lhPerMin}/分は良好 · Deny ${deniesPer10}/10分 vs 平均${denyBench}）：敵がトルーパーを倒した直後のオレンジオーブ奪取を増やして序盤リードをさらに広げる。`
              : `序盤のレーン管理(${lhPerMin}/分 · Deny ${deniesPer10}/10分)が平均以上。押し込んだ直後の10秒でサイド中立やバフ回収まで繋げる。`,
    },
    {
      phase: '中盤 (10〜25分)',
      action:
        isSevereOverFarming || isModerateOverFarming
          ? `ファーム籠もり脱却・即合流ルール：分速${spm.toLocaleString()}の経済力を実戦還元(${soulConversionPct}%)へ回すため、3,200/6,400完成直後は中立を打ち切って30秒以内に集団戦かWalker圧へ参加する。`
          : survCard.level === 'C' || survCard.level === 'D' || dpm10 > 1.98
            ? `デス上限管理（目標 試合${targetDeathCap}死以下 / ${Math.min(1.6, deathBench * 0.85).toFixed(2)}/10分以下）：敵が2人見えたら逆サイドを押し、見失ったら即下がる。2つ目の3,200枠までに防御/離脱枠(Warp Stone等)を入れる。`
            : postureKey === 'disadvantage_disciplined'
              ? `劣勢下の安全ポーク・スキル回転：低デス規律（${m.deaths}死）はそのまま維持し、自陣タワー前でのスキルポークと敵の移動スキル消費後に合わせたウルト起点だけで火力関与を底上げする。`
              : soulRatio < 0.92
                ? `ファーム空白削減：${heroRole.roleShortLabel}の目安(分速${soulBenchmark.toLocaleString()})に届くよう、交戦待ち時間は自陣キャンプとサイドウェーブ処理を最優先する。`
                : heroRole.role === 'assassin_pick'
                  ? `中盤のペースは良好（${spm.toLocaleString()}/分）。敵の孤立キャリーへのピックアップ直後に、即最寄りのタワー・中立奪取までセットで繋げる。`
                  : `中盤の経済ペースは良好（${spm.toLocaleString()}/分）。小規模戦で勝った直後に必ず最寄りのGuardian/Walkerへ圧を掛ける。`,
    },
    {
      phase: '終盤 (25分〜)',
      action: isConstrainedDisadvantageObj
        ? `劣勢防衛と起点作り：${heroShortName}は対物適性が低い起点ロールのため、劣勢時に単身Walkerを殴ると即デスに繋がります。自陣タワー下のウェーブ防衛＋味方ガンナーを勝たせるウルト起点に集中する。`
        : highKillsLowObj || (!isSupportProfile && objRatioVsHero < 0.72 && m.objectiveDamage < 5500)
          ? `オブジェクト変換ルール化：キルや人数有利を取ったらジャングルへ帰らず、最低10〜15秒はウェーブと一緒にWalker・Base Guardian・Mid Bossを削り切る。`
          : isSupportProfile && m.healing >= 15000
            ? `支援＋安全対物参加：味方キャリーがGuardian/Walkerを殴る背後で回復・CCを温存しつつ、敵位置が割れている時は通常射撃で削りに参加する。`
            : topGap
              ? topGap.fix
              : `12枠の低ティア装備（800〜1,600）を計画的に6,400決戦装備へ差し替え、${heroRole.roleShortLabel}の強みを発揮して終盤戦を締める。`,
    },
  ];

  return {
    spm,
    dpm10,
    objRatio,
    csPerMin,
    lhPerMin,
    deniesPer10,
    heroDmgPerMin,
    dmgPerDeath,
    kaPer10,
    kdaRatio,
    healPerMin,
    mitigationPct,
    isSupportProfile,
    heroRole,
    heroBenchmark,
    situationalAxis,
    cards,
    coachingSummary: {
      headline,
      primaryBottleneck,
      strengths,
      winningConditionFocus,
      keyTakeaways,
      nextMatchActions,
    },
  };
}

interface NormalizedBuildItemMeta {
  id?: number;
  name: string;
  slot: 'weapon' | 'vitality' | 'spirit' | 'other';
  tier: 1 | 2 | 3 | 4 | 0;
  cost: number;
  isActive: boolean;
  buyTimeS: number | null;
  soldTimeS: number | null;
  sold: boolean;
  upgraded: boolean;
  isBroker: boolean;
  searchKey: string;
}

const KNOWN_MANUAL_ITEM_HINTS: {
  pattern: RegExp;
  slot: 'weapon' | 'vitality' | 'spirit';
  cost: number;
  isActive?: boolean;
}[] = [
  // Common Tier 4 (6400)
  { pattern: /ricochet|vampiric|glass cannon|spiritual overflow|silencer|frenzy|crippling headshot|lucky shot|spellslinger|capacitor|armor piercer/i, slot: 'weapon', cost: 6400 },
  { pattern: /unstoppable|colossus|leech|inhibitor|juggernaut|plated armor|siphon bullets|phantom strike|spellbreaker|witchmail|diviner/i, slot: 'vitality', cost: 6400 },
  { pattern: /refresher|boundless spirit|divine kevlar|echo shard|escalating exposure|curse|ethereal shift|scourge|arctic blast|magic carpet|mercurial magnum|focus lens|spirit burn/i, slot: 'spirit', cost: 6400 },
  // Common Tier 3 (3200)
  { pattern: /tesla|weighted shots|pristine emblem|burst fire|sharpshooter|titanic magazine|heroic aura|cultist|shadow weave|point blank|alchemical fire|express shot|headhunter|toxic bullets|hollow point/i, slot: 'weapon', cost: 3200 },
  { pattern: /veil walker|fortitude|rescue beam|debuff remover|metal skin|majestic leap|warp stone|superior stamina|counterspell|trophy collector|lifestrike|fury trance/i, slot: 'vitality', cost: 3200 },
  { pattern: /surge of power|superior cooldown|improved spirit|knockdown|silence wave|decay|rapid recharge|torment pulse|tankbuster|tank buster|disarming hex/i, slot: 'spirit', cost: 3200 },
  // Common Tier 2 (1600)
  { pattern: /opening rounds|kinetic dash|fleetfoot|active reload|backstabber|long range|melee charge|slowing bullets|split shot/i, slot: 'weapon', cost: 1600 },
  { pattern: /healbane|reactive barrier|enchanters|return fire|enduring speed|bullet armor|spirit armor|battle vest|guardian ward|divine barrier|bullet lifesteal|spirit lifesteal|healing booster/i, slot: 'vitality', cost: 1600 },
  { pattern: /quicksilver reload|slowing hex|mystic vulnerability|cold front|duration extender|suppressor|arcane surge|compress cooldown|bullet resist shredder/i, slot: 'spirit', cost: 1600 },
  // Common Tier 1 (800)
  { pattern: /monster rounds|extended magazine|close quarters|headshot booster|high-velocity|rapid rounds|restorative shot/i, slot: 'weapon', cost: 800 },
  { pattern: /extra health|extra regen|extra stamina|healing rite|sprint boots|melee lifesteal/i, slot: 'vitality', cost: 800 },
  { pattern: /extra charge|extra spirit|mystic burst|mystic reach|mystic expansion|rusted barrel|spirit strike/i, slot: 'spirit', cost: 800 },
];

const DEFENSE_COUNTER_PATTERN =
  /debuff|unstoppable|ethereal|reactive barrier|divine barrier|divine kevlar|metal skin|return fire|spellbreaker|counterspell|plated armor|colossus|leech|rescue beam|veil walker|fortitude|guardian ward|enchanter|healing|lifesteal|juggernaut|siphon|witchmail|ディバイン|アンストッパブル|デバフリムーバー|メタルスキン|レスキュービーム|ベールウォーカー|フォルティチュード|スペルブレイカー|カウンタースペル|ウィッチメイル/i;

const ANTIHEAL_CONTROL_PATTERN =
  /healbane|toxic|decay|inhibitor|slowing hex|knockdown|curse|silence|phantom strike|withering|mystic slow|capacitor|focus lens|cold front|suppressor|scourge|arctic blast|disarming hex|spirit burn|crippling headshot|ヒールベイン|トキシック|ディケイ|インヒビター|スロウヘックス|ノックダウン|カース|サイレンス|キャパシタ|ディスアーム|スピリットバーン/i;

const MOBILITY_PATTERN =
  /warp stone|majestic leap|kinetic dash|fleetfoot|stamina|enduring speed|sprint boots|shadow weave|magic carpet|arcane surge|veil walker|ワープストーン|マジェスティック|キネティック|フリートフット|スタミナ|ウィングブーツ|マジックカーペット/i;

const ACTIVE_FALLBACK_PATTERN =
  /unstoppable|refresher|curse|knockdown|debuff remover|metal skin|rescue beam|majestic leap|warp stone|fleetfoot|ethereal shift|return fire|phantom strike|slowing hex|cold front|silence wave|silence glyph|healing rite|divine barrier|guardian ward|shadow weave|magic carpet|capacitor|echo shard|alchemical fire|cultist|heroic aura|vampiric burst|decay|withering whip|focus lens|disarming hex/i;

function normalizeSlotType(rawSlot: string | undefined): 'weapon' | 'vitality' | 'spirit' | 'other' {
  const s = (rawSlot || '').toLowerCase();
  if (s === 'weapon' || s === 'mods_weapon') return 'weapon';
  if (s === 'vitality' || s === 'mods_armor') return 'vitality';
  if (s === 'spirit' || s === 'mods_tech') return 'spirit';
  return 'other';
}

function resolveTierFromCostOrTier(tier?: number, cost?: number): 1 | 2 | 3 | 4 | 0 {
  if (tier === 1 || tier === 2 || tier === 3 || tier === 4) return tier;
  const c = cost || 0;
  if (c >= 6400) return 4;
  if (c >= 3200) return 3;
  if (c >= 1600) return 2;
  if (c >= 800) return 1;
  return 0;
}

function normalizeBuildItemForEval(entry: MatchItemEntry): NormalizedBuildItemMeta | null {
  const rawName = getItemName(entry).trim();
  if (!rawName || rawName === '未記録' || rawName.startsWith('ビルド情報なし') || rawName.startsWith('最終所持アイテムなし')) {
    return null;
  }

  const isObj = typeof entry === 'object' && entry !== null;
  const searchKey = [
    rawName,
    isObj ? entry.enName || '' : '',
    isObj ? entry.className || '' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const isBroker = isBrokerHolidayItem({
    id: isObj ? entry.id : undefined,
    className: isObj ? entry.className : undefined,
    name: rawName,
    enName: isObj ? entry.enName : undefined,
    isBroker: isObj ? entry.isBroker : undefined,
  });

  let slot = isObj ? normalizeSlotType(entry.slot) : 'other';
  let cost = isBroker ? 0 : isObj ? Number(entry.cost || 0) : 0;
  let isActive = isObj && typeof entry.isActive === 'boolean' ? entry.isActive : ACTIVE_FALLBACK_PATTERN.test(searchKey);

  if (!isBroker && (slot === 'other' || cost === 0)) {
    const hint = KNOWN_MANUAL_ITEM_HINTS.find((h) => h.pattern.test(searchKey));
    if (hint) {
      if (slot === 'other') slot = hint.slot;
      if (cost === 0) cost = hint.cost;
      if (hint.isActive) isActive = true;
    }
  }

  const tier = resolveTierFromCostOrTier(isObj ? entry.tier : undefined, cost);

  return {
    id: isObj && typeof entry.id === 'number' ? entry.id : undefined,
    name: rawName,
    slot,
    tier,
    cost,
    isActive,
    buyTimeS: isObj && typeof entry.buyTimeS === 'number' ? entry.buyTimeS : null,
    soldTimeS: isObj && typeof entry.soldTimeS === 'number' ? entry.soldTimeS : null,
    sold: isObj ? Boolean(entry.sold) : false,
    upgraded: isObj ? Boolean(entry.upgraded) : false,
    isBroker,
    searchKey,
  };
}

function findItemIdInDictionary(
  itemNameOrEn: string,
  itemMap?: Record<string, ItemDictionaryEntry> | null
): number | null {
  if (!itemMap) return null;
  const target = itemNameOrEn.toLowerCase();
  const enMatch = /\(([^)]+)\)/.exec(target);
  const enNeedle = (enMatch ? enMatch[1] : target).trim();
  const jaNeedle = target.split('(')[0].trim();

  for (const [idStr, dict] of Object.entries(itemMap)) {
    const num = Number(idStr);
    if (!Number.isFinite(num) || num <= 0 || num > 0xffffffff) continue;
    const dEn = (dict.enName || '').toLowerCase();
    const dName = (dict.name || '').toLowerCase();
    if ((enNeedle && dEn === enNeedle) || (jaNeedle && dName.includes(jaNeedle))) {
      return num;
    }
  }
  return null;
}

function lookupHeroItemStat(
  itemId: number | undefined | null,
  searchName: string,
  heroItemStats?: HeroItemStatsSnapshot | null,
  itemMap?: Record<string, ItemDictionaryEntry> | null
): HeroItemStatEntry | null {
  if (!heroItemStats) return null;
  if (typeof itemId === 'number' && itemId > 0) {
    const direct = heroItemStats.byItemId[itemId] || heroItemStats.byItemId[itemId >>> 0];
    if (direct) return direct;
  }
  const dictId = findItemIdInDictionary(searchName, itemMap);
  if (dictId) {
    return heroItemStats.byItemId[dictId] || heroItemStats.byItemId[dictId >>> 0] || null;
  }
  return null;
}

export function evaluateItemBuild(
  m: MatchRecord,
  diagInput?: MatchEvaluation,
  rosterRecords?: MatchRecord[] | null,
  heroItemStats?: HeroItemStatsSnapshot | null,
  itemMap?: Record<string, ItemDictionaryEntry> | null
): BuildEvaluation {
  const diag = diagInput || evaluateMatch(m, null, rosterRecords);
  const mins = getDurationMinutesFloat(m);
  const rawItems = Array.isArray(m.items) ? m.items : [];
  const parsed = rawItems
    .map(normalizeBuildItemForEval)
    .filter((x): x is NormalizedBuildItemMeta => x !== null);

  const emptyResult: BuildEvaluation = {
    available: false,
    grade: 'B',
    gradeLabel: 'データ不足',
    buildCorrectnessPct: 0,
    buildVerdictLabel: 'ビルド情報未取得',
    buildVerdictSummary: '購入アイテム情報が未記録のため適正度を判定できません。',
    buildVerdictTone: 'amber',
    usedHeroItemApiStats: false,
    objectivePillars: [],
    equippedItemStats: [],
    archetype: 'ビルド情報なし',
    equippedCount: 0,
    upgradedCount: 0,
    soldCount: 0,
    estimatedSellLoss: 0,
    totalEquippedCost: 0,
    soulEfficiencyPct: 0,
    activeItemCount: 0,
    slotCounts: { weapon: 0, vitality: 0, spirit: 0, other: 0 },
    slotSpend: { weapon: 0, vitality: 0, spirit: 0, other: 0 },
    tierCounts: { t1: 0, t2: 0, t3: 0, t4: 0, other: 0 },
    firstT3BuyS: null,
    firstT4BuyS: null,
    hasDefenseOrCounter: false,
    hasAntiHealOrControl: false,
    hasMobility: false,
    insights: [
      {
        kind: 'tip',
        title: '購入アイテム情報が未記録です',
        detail: 'Deadlock APIから試合を取得するか、サンプル試合データを読み込むと装備バランスと対策枠を自動診断します。',
      },
    ],
    lateGameReplacements: [],
  };

  if (parsed.length === 0) return emptyResult;

  const allEquipped = parsed.filter((it) => !it.sold);
  const equipped = allEquipped.filter((it) => !it.isBroker);
  const upgraded = parsed.filter((it) => it.sold && it.upgraded && !it.isBroker);
  const soldManual = parsed.filter((it) => it.sold && !it.upgraded && !it.isBroker);

  const slotCounts = { weapon: 0, vitality: 0, spirit: 0, other: 0 };
  const slotSpend = { weapon: 0, vitality: 0, spirit: 0, other: 0 };
  const tierCounts = { t1: 0, t2: 0, t3: 0, t4: 0, other: 0 };

  let totalEquippedCost = 0;
  let activeItemCount = 0;

  for (const it of equipped) {
    slotCounts[it.slot] += 1;
    slotSpend[it.slot] += it.cost;
    totalEquippedCost += it.cost;
    if (it.isActive) activeItemCount += 1;

    if (it.tier === 4) tierCounts.t4 += 1;
    else if (it.tier === 3) tierCounts.t3 += 1;
    else if (it.tier === 2) tierCounts.t2 += 1;
    else if (it.tier === 1) tierCounts.t1 += 1;
    else tierCounts.other += 1;
  }

  const estimatedSellLoss = soldManual.reduce((acc, it) => acc + Math.round((it.cost || 800) * 0.5), 0);
  const soulEfficiencyPct =
    m.souls > 0 && totalEquippedCost > 0
      ? Math.min(100, Math.round((totalEquippedCost / m.souls) * 100))
      : 0;

  // Timing across ALL purchased standard shop items (excluding free Holiday Broker gifts)
  const t3Times = parsed
    .filter((it) => !it.isBroker && it.tier === 3 && it.buyTimeS !== null)
    .map((it) => it.buyTimeS as number);
  const t4Times = parsed
    .filter((it) => !it.isBroker && it.tier === 4 && it.buyTimeS !== null)
    .map((it) => it.buyTimeS as number);

  const firstT3BuyS = t3Times.length > 0 ? Math.min(...t3Times) : null;
  const firstT4BuyS = t4Times.length > 0 ? Math.min(...t4Times) : null;

  const hasDefenseOrCounter = equipped.some((it) => DEFENSE_COUNTER_PATTERN.test(it.searchKey));
  const hasAntiHealOrControl = equipped.some((it) => ANTIHEAL_CONTROL_PATTERN.test(it.searchKey));
  const hasMobility = equipped.some((it) => MOBILITY_PATTERN.test(it.searchKey));

  // Determine archetype
  const knownSpend = slotSpend.weapon + slotSpend.vitality + slotSpend.spirit;
  const wPct = knownSpend > 0 ? (slotSpend.weapon / knownSpend) * 100 : 0;
  const vPct = knownSpend > 0 ? (slotSpend.vitality / knownSpend) * 100 : 0;
  const sPct = knownSpend > 0 ? (slotSpend.spirit / knownSpend) * 100 : 0;

  let archetype = 'バランス構成';
  if (knownSpend === 0) {
    archetype = `手入力ビルド (${equipped.length}枠)`;
  } else if (diag.isSupportProfile && (vPct + sPct >= 65)) {
    archetype = '支援・耐久ハイブリッド型';
  } else if (wPct >= 48) {
    archetype = vPct >= 28 ? 'M1キャリー＆耐久型' : '純M1キャリー型';
  } else if (sPct >= 48) {
    archetype = vPct >= 28 ? 'スピリット＆耐久型' : 'スピリットバースト型';
  } else if (vPct >= 46) {
    archetype = 'フロントライン／耐久軸';
  } else if (wPct >= 30 && sPct >= 30) {
    archetype = '武器・スピリット混合型';
  }

  // Compute objective per-item evaluation against Deadlock API per-hero stats
  const equippedItemStats: EvaluatedEquippedItemStat[] = [];
  let matchedStatCount = 0;
  let optimalCount = 0;
  let questionableCount = 0;
  let wrDeltaWeightedSum = 0;
  let wrDeltaWeightTotal = 0;

  const isLateEconomy = mins >= 32 || m.souls >= 34000;

  for (const it of equipped) {
    const stat = lookupHeroItemStat(it.id, it.searchKey, heroItemStats, itemMap);
    const tierAvg =
      heroItemStats && it.tier >= 1 && it.tier <= 4
        ? heroItemStats.tierAvgWinRatePct[it.tier]
        : null;
    const isSituationalCounter =
      DEFENSE_COUNTER_PATTERN.test(it.searchKey) || ANTIHEAL_CONTROL_PATTERN.test(it.searchKey);

    if (stat && stat.matches >= 30 && heroItemStats) {
      matchedStatCount += 1;
      const wrDelta =
        typeof tierAvg === 'number' ? Number((stat.winRatePct - tierAvg).toFixed(1)) : 0;
      const pickPct = stat.pickRatePct;
      const tierWeight = it.tier >= 4 ? 1.5 : it.tier === 3 ? 1.25 : it.tier === 2 ? 1.0 : 0.8;
      wrDeltaWeightedSum += Math.max(-8, Math.min(8, wrDelta)) * tierWeight;
      wrDeltaWeightTotal += tierWeight;

      let verdict: EvaluatedEquippedItemStat['verdict'] = 'standard';
      let verdictLabel = '標準';
      let note = '';

      const isLateLeftoverT1 = isLateEconomy && it.tier === 1 && equipped.length >= 10;
      const isStrongMetaPick =
        (wrDelta >= 1.5 && (pickPct === null || pickPct >= 3.5)) ||
        (pickPct !== null && pickPct >= 22.0 && wrDelta >= -1.0);
      const isWeakOffMetaPick =
        isLateLeftoverT1 ||
        (wrDelta <= -4.5 && !isSituationalCounter) ||
        wrDelta <= -7.5 ||
        (pickPct !== null && pickPct < 1.5 && wrDelta < -1.5);

      if (isStrongMetaPick && !isLateLeftoverT1) {
        verdict = 'optimal';
        verdictLabel = '適正◎';
        optimalCount += 1;
        note =
          pickPct !== null && pickPct >= 25
            ? `主力採用(${pickPct}%)・同Tier比 ${wrDelta >= 0 ? '+' : ''}${wrDelta}%`
            : `同Tier平均比 ${wrDelta >= 0 ? '+' : ''}${wrDelta}% で勝率貢献高`;
      } else if (isWeakOffMetaPick) {
        verdict = 'questionable';
        verdictLabel = '要見直し';
        questionableCount += 1;
        note = isLateLeftoverT1
          ? `終盤までT1残存 (同Tier比 ${wrDelta >= 0 ? '+' : ''}${wrDelta}%)`
          : `同Tier平均比 ${wrDelta}%・採用率 ${pickPct ?? '--'}% と控えめ`;
      } else {
        verdict = 'standard';
        verdictLabel = isSituationalCounter ? '状況対策' : '標準';
        note = isSituationalCounter
          ? `対敵メタ用の防御/対策枠 (同Tier比 ${wrDelta >= 0 ? '+' : ''}${wrDelta}%)`
          : `同Tier比 ${wrDelta >= 0 ? '+' : ''}${wrDelta}% / 採用率 ${pickPct ?? '--'}%`;
      }

      equippedItemStats.push({
        name: it.name,
        slot: it.slot,
        tier: it.tier,
        cost: it.cost,
        buyTimeS: it.buyTimeS,
        verdict,
        verdictLabel,
        heroWinRatePct: stat.winRatePct,
        wrDeltaVsTierPct: wrDelta,
        pickRatePct: pickPct,
        avgBuyTimeS: stat.avgBuyTimeS > 0 ? stat.avgBuyTimeS : null,
        note,
      });
    } else {
      const isLateLeftoverT1 = isLateEconomy && it.tier === 1 && equipped.length >= 10;
      const verdict: EvaluatedEquippedItemStat['verdict'] = isLateLeftoverT1 ? 'questionable' : 'standard';
      if (isLateLeftoverT1) questionableCount += 1;
      equippedItemStats.push({
        name: it.name,
        slot: it.slot,
        tier: it.tier,
        cost: it.cost,
        buyTimeS: it.buyTimeS,
        verdict,
        verdictLabel: isLateLeftoverT1 ? '要入替' : isSituationalCounter ? '対策枠' : '標準',
        heroWinRatePct: null,
        wrDeltaVsTierPct: null,
        pickRatePct: null,
        avgBuyTimeS: null,
        note: isLateLeftoverT1
          ? '終盤まで800枠が残存（上位への圧縮候補）'
          : isSituationalCounter
            ? '耐久・阻害・離脱のユーティリティ枠'
            : it.tier >= 3
              ? '中〜終盤スケール枠'
              : '序中盤の繋ぎ枠',
      });
    }
  }

  // Sort equippedItemStats: questionable first or optimal/tier descending? Tier desc is clean for review
  equippedItemStats.sort((a, b) => (b.cost || 0) - (a.cost || 0));

  const usedHeroItemApiStats = matchedStatCount >= 2;

  // Pillar 1: Hero Item API Stats (or Structural Item Quality when API stats absent)
  let statsScore = 72;
  let statsDetail = '';
  if (usedHeroItemApiStats) {
    const avgDelta = wrDeltaWeightTotal > 0 ? wrDeltaWeightedSum / wrDeltaWeightTotal : 0;
    const timingMatched = equippedItemStats.filter(
      (s) => s.buyTimeS !== null && s.avgBuyTimeS !== null && s.tier >= 3
    );
    const earlySpikeBonus =
      timingMatched.length > 0 &&
      timingMatched.filter((s) => (s.buyTimeS as number) <= (s.avgBuyTimeS as number) + 120).length >=
        Math.ceil(timingMatched.length / 2)
        ? 4
        : 0;
    statsScore = Math.max(
      25,
      Math.min(
        100,
        Math.round(74 + avgDelta * 3.2 + Math.min(14, optimalCount * 3.2) - Math.min(24, questionableCount * 7) + earlySpikeBonus)
      )
    );
    statsDetail = `${diag.heroRole.roleShortLabel}の実戦統計${matchedStatCount}枠照合: 適正◎ ${optimalCount} / 要見直し ${questionableCount} (同Tier比平均 ${avgDelta >= 0 ? '+' : ''}${avgDelta.toFixed(1)}%)`;
  } else {
    const lateT1Count = isLateEconomy ? tierCounts.t1 : 0;
    let structScore = 66;
    if (mins >= 25) {
      structScore += Math.min(16, tierCounts.t4 * 5 + tierCounts.t3 * 2);
    } else {
      structScore += Math.min(14, tierCounts.t3 * 4 + tierCounts.t2 * 2);
    }
    if (activeItemCount >= 2) structScore += 8;
    else if (activeItemCount === 1) structScore += 4;
    else if (mins >= 25) structScore -= 8;
    if (lateT1Count >= 2 && equipped.length >= 9) structScore -= lateT1Count * 5;
    if (hasDefenseOrCounter) structScore += 5;
    if (hasAntiHealOrControl) structScore += 4;
    if (hasMobility) structScore += 4;
    statsScore = Math.max(25, Math.min(98, Math.round(structScore)));
    statsDetail = `構成完成度: T4×${tierCounts.t4} / T3×${tierCounts.t3} / アクティブ${activeItemCount}枠 (同ヒーロー詳細アイテム統計は取得後に自動照合)`;
  }

  // Pillar 2: Economy Conversion & Spike Timing
  let econScore = 72;
  if (totalEquippedCost > 0 && m.souls >= 12000) {
    if (soulEfficiencyPct >= 82) econScore += 14;
    else if (soulEfficiencyPct >= 72) econScore += 6;
    else if (soulEfficiencyPct < 65 && equipped.length >= 4) econScore -= 18;
    else econScore -= 6;
  }
  if (soldManual.length >= 3 || estimatedSellLoss >= 2000) econScore -= 18;
  else if (soldManual.length === 2) econScore -= 7;
  else if (upgraded.length >= 1 && soldManual.length <= 1) econScore += 10;

  if (mins >= 35 && m.souls >= 38000 && tierCounts.t4 === 0 && knownSpend > 0) econScore -= 18;
  if (firstT3BuyS !== null) {
    if (firstT3BuyS <= 960) econScore += 9;
    else if (firstT3BuyS >= 1440 && mins >= 25) econScore -= 9;
  }
  econScore = Math.max(20, Math.min(100, Math.round(econScore)));
  const econDetail = `投資効率 ${soulEfficiencyPct || '--'}% / 上位強化 ${upgraded.length} / 売却ロス約${estimatedSellLoss.toLocaleString()}${firstT3BuyS !== null ? ` / 初T3@${formatSecondsMMSS(firstT3BuyS)}` : ''}`;

  // Pillar 3: Hero Role & Survivability Alignment
  let roleScore = 76;
  const heroRoleKey = diag.heroRole.role;
  const highDeaths = diag.dpm10 > 2.1 || m.deaths >= 7;
  const lowVitalityOnDeaths = highDeaths && vPct < 20 && slotCounts.vitality <= 2;

  if (knownSpend > 0) {
    switch (heroRoleKey) {
      case 'gun_carry':
        if (wPct >= 38) roleScore += 10;
        else if (wPct < 24) roleScore -= 18;
        break;
      case 'spirit_burst':
        if (sPct >= 36) roleScore += 10;
        else if (sPct < 22 && wPct > 55) roleScore -= 20;
        break;
      case 'frontline_bruiser':
        if (vPct >= 26) roleScore += 12;
        else if (vPct < 16) roleScore -= 22;
        break;
      case 'support_initiator':
        if (vPct + sPct >= 56) roleScore += 12;
        else if (wPct >= 54) roleScore -= 22;
        break;
      case 'objective_pusher':
        if (wPct + sPct >= 55) roleScore += 8;
        if (hasMobility) roleScore += 6;
        else if (mins >= 25) roleScore -= 8;
        break;
      case 'assassin_pick':
        if (wPct + sPct >= 55) roleScore += 8;
        if (hasMobility || hasAntiHealOrControl) roleScore += 6;
        break;
    }
  }

  if (lowVitalityOnDeaths) {
    roleScore -= 26;
  } else if (highDeaths && !hasDefenseOrCounter) {
    roleScore -= 14;
  } else if (hasDefenseOrCounter && diag.dpm10 <= 1.6) {
    roleScore += 12;
  }
  roleScore = Math.max(20, Math.min(100, Math.round(roleScore)));
  const roleDetail = `${diag.heroRole.roleShortLabel}基準 (W:${Math.round(wPct)}% V:${Math.round(vPct)}% S:${Math.round(sPct)}% / 10分${diag.dpm10.toFixed(2)}死)`;

  // Pillar 4: Enemy Team Counter Coverage (or General Situational Preparedness)
  const detectedThreats =
    Array.isArray(rosterRecords) && rosterRecords.length >= 2
      ? analyzeEnemyTeamCounters(m, rosterRecords, diag, heroItemStats, itemMap)
      : [];
  let countersScore = 72;
  let countersDetail = '';
  if (detectedThreats.length > 0) {
    let totalWeight = 0;
    let coveredWeight = 0;
    let solvedCount = 0;
    for (const th of detectedThreats) {
      const w = th.severity === 'high' ? 2 : 1;
      totalWeight += w;
      const isSolved = th.counters.some((c) => c.alreadyOwned);
      if (isSolved) {
        coveredWeight += w;
        solvedCount += 1;
      }
    }
    const coverageRatio = totalWeight > 0 ? coveredWeight / totalWeight : 0;
    countersScore = Math.max(25, Math.min(100, Math.round(38 + coverageRatio * 62)));
    countersDetail = `敵構成の脅威${detectedThreats.length}件中 ${solvedCount}件に対策枠を装備`;
  } else {
    let prep = 56;
    if (hasDefenseOrCounter) prep += 16;
    if (hasAntiHealOrControl) prep += 14;
    if (hasMobility) prep += 10;
    if (activeItemCount >= 1) prep += 4;
    countersScore = Math.max(25, Math.min(100, prep));
    countersDetail = `汎用対策カバー: 自衛${hasDefenseOrCounter ? '○' : '×'} / 阻害CC${hasAntiHealOrControl ? '○' : '×'} / 機動${hasMobility ? '○' : '×'}`;
  }

  const hasEnemyRosterCoverage = detectedThreats.length > 0;
  const weights = usedHeroItemApiStats
    ? hasEnemyRosterCoverage
      ? { stats: 35, economy: 22, role: 23, counters: 20 }
      : { stats: 40, economy: 24, role: 24, counters: 12 }
    : hasEnemyRosterCoverage
      ? { stats: 25, economy: 25, role: 28, counters: 22 }
      : { stats: 28, economy: 28, role: 28, counters: 16 };

  const objectivePillars: BuildCorrectnessPillar[] = [
    {
      key: 'stats',
      label: usedHeroItemApiStats ? 'ヒーロー別アイテム統計' : 'ティア・ユーティリティ完成度',
      scorePct: statsScore,
      weightPct: weights.stats,
      detail: statsDetail,
    },
    {
      key: 'economy',
      label: '経済変換・スパイク速度',
      scorePct: econScore,
      weightPct: weights.economy,
      detail: econDetail,
    },
    {
      key: 'role',
      label: `${diag.heroRole.roleShortLabel}ロール噛み合い`,
      scorePct: roleScore,
      weightPct: weights.role,
      detail: roleDetail,
    },
    {
      key: 'counters',
      label: hasEnemyRosterCoverage ? '敵ビルドへの対策適合' : '汎用自衛・妨害カバー',
      scorePct: countersScore,
      weightPct: weights.counters,
      detail: countersDetail,
    },
  ];

  const weightedPct =
    objectivePillars.reduce((sum, p) => sum + p.scorePct * p.weightPct, 0) / 100;
  const buildCorrectnessPct = Math.max(0, Math.min(100, Math.round(weightedPct)));

  let grade: DiagnosticGradeLevel = 'B';
  let gradeLabel = 'B (改善の余地あり)';
  let buildVerdictLabel = '構成にズレあり（見直し推奨）';
  let buildVerdictTone: BuildEvaluation['buildVerdictTone'] = 'amber';

  if (buildCorrectnessPct >= 82) {
    grade = 'S';
    gradeLabel = 'S (完成度の高い構成)';
    buildVerdictLabel = 'ビルド正解（最適解に近い）';
    buildVerdictTone = 'vitality';
  } else if (buildCorrectnessPct >= 68) {
    grade = 'A';
    gradeLabel = 'A (実戦的・良好)';
    buildVerdictLabel = '概ね適正（微調整でさらに伸びる）';
    buildVerdictTone = 'spirit';
  } else if (buildCorrectnessPct < 54) {
    grade = 'C';
    gradeLabel = 'C (構成見直し推奨)';
    buildVerdictLabel = 'ビルド不適合（構成修正が必要）';
    buildVerdictTone = 'danger';
  }

  const sortedPillars = [...objectivePillars].sort((a, b) => a.scorePct - b.scorePct);
  const weakestPillar = sortedPillars[0];
  const strongestPillar = sortedPillars[sortedPillars.length - 1];
  const buildVerdictSummary =
    buildCorrectnessPct >= 82
      ? `「${strongestPillar.label}」(${strongestPillar.scorePct}%)を筆頭に全軸が高水準で噛み合っており、この試合の正解ルートを選べています。`
      : buildCorrectnessPct >= 68
        ? `全体として実戦的な構成ですが、「${weakestPillar.label}」(${weakestPillar.scorePct}%)を少し調整するとさらに勝率が安定します。`
        : `特に「${weakestPillar.label}」(${weakestPillar.scorePct}%)のズレが大きく影響しています。下の個別診断と推奨入れ替えを確認してください。`;

  // Build insights list (preserving survival, sell-loss, spike, and stat insights)
  const insights: BuildEvaluationInsight[] = [];

  if (usedHeroItemApiStats) {
    if (optimalCount >= 3 && questionableCount === 0) {
      insights.push({
        kind: 'good',
        title: `${diag.heroRole.roleShortLabel}統計と高一致（適正◎ ${optimalCount}枠）`,
        detail: `${heroItemStats?.heroId ? '同ヒーロー統計' : 'API統計'}で同Tier平均を上回る採用率・勝率のコア装備をしっかり押さえられています。`,
      });
    } else if (questionableCount >= 2) {
      const qNames = equippedItemStats
        .filter((s) => s.verdict === 'questionable')
        .slice(0, 3)
        .map((s) => s.name.split(' (')[0])
        .join('・');
      insights.push({
        kind: 'warn',
        title: `同ヒーロー統計で勝率控えめ／要見直し装備 (${questionableCount}枠)`,
        detail: `${qNames} は同ヒーローの同Tier平均と比べて勝率が低めか、終盤まで低ティアが残っています。役割に合う代替枠へ切り替えを検討してください。`,
      });
    }
  }

  if (totalEquippedCost > 0 && m.souls >= 12000) {
    if (soulEfficiencyPct >= 82) {
      insights.push({
        kind: 'good',
        title: `高いソウル投資効率 (${soulEfficiencyPct}%)`,
        detail: `総獲得 ${m.souls.toLocaleString()} ソウルのうち ${totalEquippedCost.toLocaleString()} 分を最終装備に維持できており、抱え落ちや無駄売りが少ない効率的な買い物です。`,
      });
    } else if (soulEfficiencyPct < 65 && equipped.length >= 4) {
      insights.push({
        kind: 'warn',
        title: `未変換ソウル・売却ロスが多め (変換率 ${soulEfficiencyPct}%)`,
        detail: `総ソウル ${m.souls.toLocaleString()} に対し最終装備総額が ${totalEquippedCost.toLocaleString()} に留まっています。余剰ソウルを抱えたまま交戦したり、途中売却で経済アドバンテージを失っています。`,
      });
    }
  }

  if (soldManual.length >= 3 || estimatedSellLoss >= 2000) {
    insights.push({
      kind: 'warn',
      title: `途中売却 ${soldManual.length}件（推定ロス約 ${estimatedSellLoss.toLocaleString()} ソウル）`,
      detail: `アップグレードに繋がらない売却が重なっています。序盤の800/1,600枠は「後で上位化できる装備」か「後半まで残す必須枠」を優先すると中盤の完成速度が上がります。`,
    });
  } else if (upgraded.length >= 1 && soldManual.length <= 1) {
    insights.push({
      kind: 'good',
      title: `スムーズな上位アップグレード移行 (${upgraded.length}件)`,
      detail: `序盤装備を無駄売りせず上位アイテムへ綺麗に繋げられており、スロット効率が良好です。`,
    });
  }

  if (highDeaths) {
    if (lowVitalityOnDeaths) {
      insights.push({
        kind: 'warn',
        title: 'デス数に対してバイタリティ(耐久)投資が不足',
        detail: `10分あたり ${diag.dpm10.toFixed(2)} デス（計${m.deaths}デス）に対し、耐久枠の比重が ${Math.round(vPct)}% と低めです。火力枠を1つ遅らせてでも Reactive Barrier / Fortitude / Debuff Remover 等を組み込むと安定します。`,
      });
    } else if (!hasDefenseOrCounter) {
      insights.push({
        kind: 'tip',
        title: '自衛・対策(カウンター)枠の追加余地あり',
        detail: `${m.deaths}デスを抑制するため、敵のCCやバーストに合わせた Debuff Remover / Metal Skin / Return Fire / Spellbreaker 等の対策枠を検討しましょう。`,
      });
    }
  } else if (hasDefenseOrCounter && diag.dpm10 <= 1.6) {
    insights.push({
      kind: 'good',
      title: '生存・対策アイテムが機能',
      detail: `防御・カウンター装備を組み込みつつ 10分あたり ${diag.dpm10.toFixed(2)} デスに抑え、継続的に盤面へ参加できています。`,
    });
  }

  if (mins >= 35 && m.souls >= 38000 && tierCounts.t4 === 0 && knownSpend > 0) {
    const buildHeroId = resolveBuiltinHeroId(m.heroId, m.hero);
    const t4Examples = diag.isSupportProfile
      ? 'Unstoppable / Divine Kevlar / Refresher / Rescue Beam等'
      : sPct >= 42
        ? 'Boundless Spirit / Escalating Exposure / Refresher / Unstoppable等'
        : wPct >= 42
          ? buildHeroId !== null && NO_HEADSHOT_HERO_IDS.has(buildHeroId)
            ? 'Unstoppable / Leech / Frenzy / Glass Cannon等'
            : 'Unstoppable / Leech / Crippling Headshot / Glass Cannon等'
          : 'Unstoppable / Leech / Boundless Spirit / Spellbreaker等';
    insights.push({
      kind: 'warn',
      title: '35分超え・高ソウル帯で Tier 4 (6,400) が0個',
      detail: `中盤装備（1,600〜3,200）で枠が埋まり切っています。終盤は小物を整理して6,400枠（${t4Examples}）へ集約すると決着力が跳ね上がります。`,
    });
  } else if (firstT3BuyS !== null) {
    if (firstT3BuyS <= 960) {
      insights.push({
        kind: 'good',
        title: `早い Tier 3 (3,200) パワースパイク (${formatSecondsMMSS(firstT3BuyS)})`,
        detail: `16分以内の ${formatSecondsMMSS(firstT3BuyS)} に最初の3,200枠へ到達しており、中盤の集団戦タイミングを先手で握れています。`,
      });
    } else if (firstT3BuyS >= 1440 && mins >= 25) {
      insights.push({
        kind: 'tip',
        title: `最初の Tier 3 (3,200) 到達がやや遅め (${formatSecondsMMSS(firstT3BuyS)})`,
        detail: `序盤の800/1,600枠を買いすぎると3,200コア装備が遅れます。最小限のレーン補助だけ買ってコア装備へ直行するルートを試してみてください。`,
      });
    }
  }

  if (mins >= 25 && activeItemCount === 0 && knownSpend > 0) {
    insights.push({
      kind: 'tip',
      title: 'アクティブアイテム未採用（状況打開枠）',
      detail: `25分以上の試合でアクティブ装備が0個です。Knockdown・Slowing Hex・Warp Stone・Rescue Beam 等を1〜2枠持つとキル確定率と生存率が大きく伸びます。`,
    });
  } else if (hasAntiHealOrControl && hasMobility) {
    insights.push({
      kind: 'good',
      title: '阻害・CC・機動力のユーティリティ完備',
      detail: `回復阻害/妨害系と機動力アイテムの両方を抑えており、相手構成への対応力が高い構成です。`,
    });
  } else if (mins >= 25 && !hasAntiHealOrControl && knownSpend > 0) {
    insights.push({
      kind: 'tip',
      title: '相手回復・キャッチ対策枠の検討',
      detail: `現在の最終ビルドに回復阻害・CC系（Healbane / Decay / Knockdown / Slowing Hex等）が見当たりません。敵のサステインや逃げ性能が高い対面では優先採用が有効です。`,
    });
  }

  if (insights.length === 0) {
    insights.push({
      kind: 'good',
      title: `バランスの取れた${archetype}`,
      detail: `装備枠 ${equipped.length}個（合計 ${totalEquippedCost.toLocaleString()} ソウル）で構成がまとまっています。`,
    });
  }

  const lateGameReplacements = buildLateGameReplacements({
    m,
    diag,
    mins,
    equipped,
    activeItemCount,
    hasDefenseOrCounter,
    hasAntiHealOrControl,
    hasMobility,
    wPct,
    vPct,
    sPct,
    heroItemStats,
    itemMap,
  });

  return {
    available: true,
    grade,
    gradeLabel,
    buildCorrectnessPct,
    buildVerdictLabel,
    buildVerdictSummary,
    buildVerdictTone,
    usedHeroItemApiStats,
    objectivePillars,
    equippedItemStats,
    archetype,
    equippedCount: equipped.length,
    upgradedCount: upgraded.length,
    soldCount: soldManual.length,
    estimatedSellLoss,
    totalEquippedCost,
    soulEfficiencyPct,
    activeItemCount,
    slotCounts,
    slotSpend,
    tierCounts,
    firstT3BuyS,
    firstT4BuyS,
    hasDefenseOrCounter,
    hasAntiHealOrControl,
    hasMobility,
    insights: insights.slice(0, 4),
    lateGameReplacements,
  };
}

const REPLACEMENT_OPTION_CATALOG: Record<
  string,
  { cost: number; category: 'weapon' | 'vitality' | 'spirit'; rationale: string }
> = {
  'サクリファイス (Cultist Sacrifice)': {
    cost: 3200,
    category: 'weapon',
    rationale:
      '対NPCダメ+30%＆耐性+30%を引き継ぎつつ、中立クリープ即処理によるソウル+170%＆基礎武器ダメ+10%で終盤まで経済とオブジェクト圧を維持できる',
  },
  'リコシェ (Ricochet)': {
    cost: 6400,
    category: 'weapon',
    rationale:
      '弾が周囲2体(13m)へ65%威力で跳弾＋連射+18%。集団戦の同時削りとウェーブ処理の両方を1枠で完結できる',
  },
  'グラスキャノン (Glass Cannon)': {
    cost: 6400,
    category: 'weapon',
    rationale:
      '基礎武器ダメ+85%(最大HP-13%代償)に加え、キル毎に弾数+2＆連射+7%(最大8スタック)で終盤の対人DPS天井を最大化する',
  },
  '巨大拡張マガジン (Titanic Magazine)': {
    cost: 1600,
    category: 'weapon',
    rationale:
      '装弾数+100%＆基礎武器ダメ+14%への直系強化。リロード頻度を大幅に減らし、継続射撃火力を落とさず枠効率を高められる',
  },
  'スピリットオーバーフロー (Spiritual Overflow)': {
    cost: 6400,
    category: 'weapon',
    rationale:
      '連射+25%・スピリット+30・スキル吸収+10%・持続時間+13%を同時に底上げし、銃とスキルの両軸で継続DPSを押し上げる',
  },
  'フレンジー (Frenzy)': {
    cost: 6400,
    category: 'weapon',
    rationale:
      'HP+160・連射+15%・弾吸血+10%に加え、低HP時(50%以下)に連射+40%・移動+4m・状態異常耐性+40%が発動し撃ち合いに無類の強さを発揮',
  },
  'ポイントブランク (Point Blank)': {
    cost: 3200,
    category: 'weapon',
    rationale:
      '15m以内の近距離武器ダメ+50%・近接耐性+30%・HP+75に加え、命中時20%スロウで近距離インファイト性能を直系強化できる',
  },
  'ヘッドハンター (Headhunter)': {
    cost: 3200,
    category: 'weapon',
    rationale:
      'HS追加ダメ+75・武器ダメ+5%・HP+50に加え、HS成功でHP4%回復＆移動+1.75mを得られるためポーク戦と継戦力が伸びる',
  },
  'クリップリングショット (Crippling Headshot)': {
    cost: 6400,
    category: 'weapon',
    rationale:
      'HSで敵の弾耐性-16%・スピリット耐性-16%・回復阻害-40%を12秒付与＋HP+125。自分だけでなく味方全員の火力を引き上げる',
  },
  'シャープシューター (Sharpshooter)': {
    cost: 3200,
    category: 'weapon',
    rationale:
      '弾速+60%と射程+18%を備え、15m以遠の武器ダメ+60%＆武器ダメ+10%で中遠距離からの当て感と火力を高水準で両立する',
  },
  'エクスプレスショット (Express Shot)': {
    cost: 3200,
    category: 'weapon',
    rationale:
      '単発・チャージ射撃型の強みを直結強化。初弾の瞬間バースト火力を引き上げ、スキル連携やマーク起爆の決定力を高める',
  },
  'ヴァンパイアバースト (Vampiric Burst)': {
    cost: 6400,
    category: 'vitality',
    rationale:
      '基礎武器ダメ+10%・弾吸血+15%・弾耐性+10%に加え、発動で+75%即時装填＆連射+34%＆吸血+75%を得られ、継戦力と瞬間火力を両立',
  },
  'フォルティチュード (Fortitude)': {
    cost: 3200,
    category: 'vitality',
    rationale:
      '最大HP+375・移動+1.5mに加え、非戦闘時の割合自動回復(2.25%/秒)により帰陣不要でマップに居座れる',
  },
  'ライフドレイン (Leech)': {
    cost: 6400,
    category: 'vitality',
    rationale:
      'HP+180・武器ダメ+12%・スピリット+12・銃＆スキル両吸血+30%を備え、攻撃をそのまま終盤の超高耐久へ変換できる',
  },
  'ベールウォーカー (Veil Walker)': {
    cost: 3200,
    category: 'vitality',
    rationale:
      'ベール通過で透明化＆回復+移動+3.5m/s・HP+125。奇襲・離脱・ローテの質を劇的に上げる',
  },
  'ウィングブーツ (Enduring Speed)': {
    cost: 1600,
    category: 'vitality',
    rationale:
      '非戦闘時限定ではなく戦闘中も移動速度+2.0m/s＆スロウ耐性25%が有効になり、被弾中や追い性能の低下を防げる',
  },
  'スーペリアスタミナ (Superior Stamina)': {
    cost: 3200,
    category: 'vitality',
    rationale:
      '追加スタミナ・回復速度・空中ジャンプ/ダッシュ回数を大幅に伸ばし、終盤の三次元機動と緊急回避を底上げする',
  },
  'ワープストーン (Warp Stone)': {
    cost: 3200,
    category: 'vitality',
    rationale:
      '11mブリンク移動＋6秒間の弾耐性+30%を併せ持ち、立ち位置ミスや強引なエンゲージから生還できる',
  },
  'デバフリムーバー (Debuff Remover)': {
    cost: 3200,
    category: 'vitality',
    rationale:
      '状態異常耐性+25%を維持したまま、発動で阻害・スタン系を除く各種デバフを即時解除＋回復でき、終盤のCC死を防ぐ',
  },
  'アンストッパブル (Unstoppable)': {
    cost: 6400,
    category: 'vitality',
    rationale:
      'HP+125・耐性+25%に加え、発動後5.5秒間はあらゆるスタン・サイレンス・スロウを無効化して集団戦を確実にやり切れる',
  },
  'スペルブレイカー (Spellbreaker)': {
    cost: 6400,
    category: 'vitality',
    rationale:
      'スピリット耐性+18%・状態異常耐性+25%・HP+90に加え、大ダメージのスキル一撃を65%カットし終盤バーストから即死を防ぐ',
  },
  'プレートアーマー (Plated Armor)': {
    cost: 6400,
    category: 'vitality',
    rationale:
      'HP+130に加え、通常弾30%＆弾追加効果(Proc)50%の確率無効化で、敵M1キャリーに対する最高の防壁になる',
  },
  'ディヴァイン・ケブラー (Divine Kevlar)': {
    cost: 6400,
    category: 'vitality',
    rationale:
      'ウルト発動時に高耐久バリアと火力を同時付与し、集団戦の仕掛け役・サポートの生存率を別次元へ引き上げる',
  },
  'インヒビター (Inhibitor)': {
    cost: 6400,
    category: 'vitality',
    rationale:
      'HP+150＆武器ダメ+10%に加え、射撃蓄積で敵に回復阻害-40%＆与ダメ-30%を同時付与でき、回復＋火力の両方を封じられる',
  },
  'コロッサス (Colossus)': {
    cost: 6400,
    category: 'vitality',
    rationale:
      '基礎HP+25%＆武器ダメ+15%に加え、発動7秒間は弾＆スピリット耐性+35%と周囲スロウ24%で前線維持の要になる',
  },
  'ジャガーノート (Juggernaut)': {
    cost: 6400,
    category: 'vitality',
    rationale:
      '移動+2.5m/s・リジェネ+15・スロウ耐性50%・近接耐性25%に加え、敵の連射速度-40%デバフでM1キャリーを無力化する',
  },
  'レスキュービーム (Rescue Beam)': {
    cost: 3200,
    category: 'vitality',
    rationale:
      '射程35mから味方を割合20%回復しつつ引き寄せ救出でき、サポート・前衛補助の終盤決定力を支える',
  },
  'バウンドレススピリット (Boundless Spirit)': {
    cost: 6400,
    category: 'spirit',
    rationale:
      'スピリット力+30＆さらに全体スピリット力+15%の乗算ボーナス＋HP+75＋非戦闘リジェネ4。終盤のスキル係数を最大化する王道コア',
  },
  'グレータースピリット (Improved Spirit)': {
    cost: 1600,
    category: 'spirit',
    rationale:
      'スピリット力+18に加えHP+75・スプリント+1m・リジェネ+1.5が付き、純粋な係数強化の繋ぎとして安定する',
  },
  'スーペリアクールダウン (Superior Cooldown)': {
    cost: 3200,
    category: 'spirit',
    rationale:
      '主要スキルのクールダウンを大幅に短縮し、移動・マーク・範囲バーストの回転率を引き上げて終盤の継続戦闘力を安定させる',
  },
  'エクスポージャー (Escalating Exposure)': {
    cost: 6400,
    category: 'spirit',
    rationale:
      'スピリット耐性-8%の常時低下＋スキル命中で魔法被ダメ+4.5%×最大12スタック(+54%)。高HP・高耐性の敵にもスキルが通る',
  },
  'タンクバスター (Tankbuster)': {
    cost: 3200,
    category: 'spirit',
    rationale:
      'スキル発動で対象現在HPの7.5%割合追加ダメ(最低165)＋HP+50。固定値が通用しない終盤タンクを削り切る',
  },
  'ラピッドリチャージ (Rapid Recharge)': {
    cost: 3200,
    category: 'spirit',
    rationale:
      'チャージ数+2・チャージ間CD-30%・チャージ系CD-14%・専用スピリット+14でスキル回転と連続圧力を劇的に伸ばす',
  },
  'グレーターエクスパンダー (Greater Expansion)': {
    cost: 3200,
    category: 'spirit',
    rationale:
      'スキル射程＆範囲+30%へ拡大しつつスピリット耐性+10%を獲得。集団戦での複数人ヒット率を保ちながら耐久も補える',
  },
  'エコーシャード (Echo Shard)': {
    cost: 6400,
    category: 'spirit',
    rationale:
      '主力スキルを即座に2連発できるため、単純なスピリット数値増以上に瞬間バースト・CC拘束時間が跳ね上がる',
  },
  'リフレッシャー (Refresher)': {
    cost: 6400,
    category: 'spirit',
    rationale:
      'ウルトを含む全スキルCDを即リセット＋弾耐性+15%/スピリット耐性+14%。終盤の1回の集団戦で戦局を決める',
  },
  'ノックダウン (Knockdown)': {
    cost: 3200,
    category: 'spirit',
    rationale:
      '射程45mの確定スタン(2秒後着弾)＋HP+75。チャネリング阻害や逃げスキル封じとして終盤ほど価値が高い',
  },
  'ディケイ (Decay)': {
    cost: 3200,
    category: 'spirit',
    rationale:
      '射程20mから12秒間の回復阻害-55%＆毎秒1.95%割合ダメを付与＋スピリット+8・HP+65で回復系キャリーを封殺する',
  },
  '呪いの遺物 (Cursed Relic)': {
    cost: 6400,
    category: 'spirit',
    rationale:
      '3.25秒間のサイレンス・武装解除・アイテム禁止・与ダメ-25%で、敵のエースを完全に無力化して落とし切れる',
  },
};

export interface CategoryScalingPrinciple {
  category: 'weapon' | 'vitality' | 'spirit';
  title: string;
  whyScale: string;
  sellCaution: string;
  keepOrUpgradeTip: string;
}

export const LATE_GAME_CATEGORY_PRINCIPLES: CategoryScalingPrinciple[] = [
  {
    category: 'weapon',
    title: 'ガン系 (Weapon) の入れ替え根拠と注意点',
    whyScale:
      'Deadlockは12枠上限に加え、Weapon投資額に応じて基礎武器ダメージ%ボーナスが階段状に伸びます。800〜1,600枠はコスパ最強ですが上限が低く、終盤は「跳弾(Ricochet)」「耐性-16%＆阻害(Crippling Headshot)」「+85%倍率＆キルスタック(Glass Cannon)」のような乗算枠へ圧縮するほど1枠あたりのDPSが跳ね上がります。',
    sellCaution:
      '拡張マガジン(+30%〜+100%弾数)やハイスピード/オープニングラウンド(+45〜+60%弾速)・ラピッドラウンド(+9%連射)を代替なしに売ると、リロード回数増や遠距離の弾当て感低下で実戦火力が落ちる落とし穴があります。',
    keepOrUpgradeTip:
      '装弾数が必要なら「巨大拡張マガジン / ヴァンパイアバースト」、弾速が欲しいなら「シャープシューター」のように「失う使用感」を補える上位先を選ぶか、十分な弾速・弾数が不要な近距離戦に絞ってから入れ替えるのが安全です。',
  },
  {
    category: 'vitality',
    title: 'バイタル系 (Vitality) の入れ替え根拠と注意点',
    whyScale:
      '終盤は敵の火力とスキルバーストが指数関数的に伸びるため、序盤の固定値(+210 HP や 300バリア、+2.5リジェネ)では一撃で溶けます。3,200〜6,400枠の「割合回復(Fortitude / Leech)」「割合カット・弾無効化(Spellbreaker / Plated Armor)」「CC無効(Unstoppable)」へ切り替えることで実質耐久が何倍にもなります。',
    sellCaution:
      'スプリントブーツ(+2.0m/s非戦闘移動)・エクストラスタミナ(+1枠)・ヒールベイン(回復阻害-35%)を別種の耐久枠へ替えると、「合流が遅れる」「回避回数が足りない」「敵の回復が止まらない」といった別軸の負け筋が生まれます。',
    keepOrUpgradeTip:
      '機動力は「ウィングブーツ / ワープストーン / スーペリアスタミナ」、CC耐性は「デバフリムーバー / アンストッパブル」、回復阻害は「インヒビター / ディケイ」へ役割を引き継いでから枠を空けましょう。',
  },
  {
    category: 'spirit',
    title: 'スピリット系 (Spirit) の入れ替え根拠と注意点',
    whyScale:
      'エクストラスピリット(+10)やミスティックバースト(+40固定)などの固定値ボーナスは、終盤の高HP・スピリット耐性持ちに対して影響力が急減します。全体割合強化(+15%のBoundless Spirit)、現在HP7.5%割合ダメ(Tankbuster)、耐性低下最大+54%(Escalating Exposure)、スキル2連発(Echo Shard / Refresher)へ入れ替えると集団戦の決着力が別次元になります。',
    sellCaution:
      'エクストラチャージ(+1チャージ)やミスティックエクスパンダー(射程・範囲+20%)は数字上の火力以上に「スキルが回る・届く」根幹を支えているため、汎用火力枠へ無造作に替えるとコンボ自体が成立しなくなることがあります。',
    keepOrUpgradeTip:
      '範囲やチャージが生命線のヒーローは「グレーターエクスパンダー」「ラピッドリチャージ」へ直系進化させるか、「ワープストーン」「ノックダウン」など当てやすさを補う装備とセットで入れ替えを判断してください。',
  },
];

const LATE_GAME_REPLACEMENT_RULES: {
  pattern: RegExp;
  category: 'weapon' | 'vitality' | 'spirit';
  priority: 'high' | 'medium';
  reason: string;
  tradeoff: string;
  upgrades: string[];
  optionRationales?: Record<string, string>;
}[] = [
  {
    pattern: /monster rounds|モンスターラウンド/i,
    category: 'weapon',
    priority: 'high',
    reason:
      '800ソウルのレーン・中立処理用装備。対ヒーロー戦の火力が伸びないため、ファーム完了後の12枠圧縮では真っ先に高ティア対人装備へ差し替えるべき枠です。',
    tradeoff:
      '売却すると「対NPC(レーン/ジャングル/Obj)武器ダメ+25%・対NPC弾耐性+25%」が消えるため、ウェーブ処理や中立狩り速度は一時的に落ちます。',
    upgrades: ['サクリファイス (Cultist Sacrifice)', 'リコシェ (Ricochet)', 'グラスキャノン (Glass Cannon)'],
    optionRationales: {
      'サクリファイス (Cultist Sacrifice)':
        'モンスターラウンドの対NPCダメ+30%・耐性+30%を引き継ぎつつ、中立即処理ボーナス＆基礎武器ダメ+10%で終盤戦にも直結する完全上位互換',
      'リコシェ (Ricochet)':
        '跳弾効果によりレーン・ジャングル処理速度を維持したまま、対ヒーロー集団戦の複数同時ダメージへ火力を昇華できる',
    },
  },
  {
    pattern: /healing rite|extra regen|restorative shot|extra health|mystic regeneration|ヒーリングリチュアル|エクストラリジェネ|ヒーリングショット|エクストラヘルス|ミスティックリジェネ/i,
    category: 'vitality',
    priority: 'high',
    reason:
      '序盤の固定値HP・リジェネ枠(800ソウル)。終盤のバースト火力帯では固定値回復が間に合わないため、割合回復や高耐久＋軽減効果のある上位耐久装備へ入れ替える方が生存率が伸びます。',
    tradeoff:
      '売却すると「最大HP+210(Extra Health)」や序盤の即時HP回復が抜けるため、攻撃系アイテムに替えると瞬間耐久が下がる点に注意が必要です。',
    upgrades: ['フォルティチュード (Fortitude)', 'ライフドレイン (Leech)', 'ベールウォーカー (Veil Walker)'],
    optionRationales: {
      'フォルティチュード (Fortitude)':
        '固定HP+375で元のHP量を大きく上回りつつ、非戦闘時の割合回復(2.25%/秒)で終盤でも素早く戦線復帰できる',
      'ライフドレイン (Leech)':
        '固定値リジェネの代わりに銃・スキル両方の30%吸血＆HP+180を得られ、終盤の殴り合い規模に合わせて回復量がスケールする',
    },
  },
  {
    pattern: /golden goose|trophy collector|ガチョウの黄金の卵|トロフィーコレクター/i,
    category: 'vitality',
    priority: 'high',
    reason:
      '序中盤のソウル獲得・スタック補助枠。フルビルド帯では余剰ソウルの価値が下がり、特にGolden Goose Eggは与ダメ-12%のペナルティもあるため決戦装備へ入れ替えるのが必須級です。',
    tradeoff:
      'Trophy Collector売却時はスタック済みのスプリント速度やスキル範囲(+最大12%)が消え、金策能力も止まります（装備完成前なら維持推奨）。',
    upgrades: ['アンストッパブル (Unstoppable)', 'バウンドレススピリット (Boundless Spirit)', 'リフレッシャー (Refresher)'],
  },
  {
    pattern: /extended magazine|基礎拡張マガジン/i,
    category: 'weapon',
    priority: 'high',
    reason:
      '800ソウルの初期マガジン枠。1枠あたりの攻撃力寄与が小さいため、巨大拡張マガジンへ進化させるか、リロード・連射を補える終盤武器コアへ切り替えるとDPS効率が上がります。',
    tradeoff:
      '売却して単発火力系へ替えると「装弾数+30%・武器ダメ+8%」が失われ、1マガジン内の射撃時間が短くなってリロード中に敵を逃しやすくなります。',
    upgrades: [
      '巨大拡張マガジン (Titanic Magazine)',
      'ヴァンパイアバースト (Vampiric Burst)',
      'スピリットオーバーフロー (Spiritual Overflow)',
      'フレンジー (Frenzy)',
    ],
    optionRationales: {
      '巨大拡張マガジン (Titanic Magazine)':
        '装弾数+30%→+100%＆基礎武器ダメ+8%→+14%への直系進化。マガジン減少のデメリットなしで継続射撃力を最大化できる',
      'ヴァンパイアバースト (Vampiric Burst)':
        '常時マガジン増はないが、発動時の即時装填+75%・連射+34%・吸血+75%で終盤の撃ち切り性能と生存力を両立できる',
    },
  },
  {
    pattern: /titanic magazine|巨大拡張マガジン/i,
    category: 'weapon',
    priority: 'medium',
    reason:
      '1,600ソウルで装弾数+100%を稼ぐ優秀な繋ぎ装備ですが、最終12枠すべてを埋める超終盤では、乗算火力・阻害・耐久を兼ねる6,400枠に1枠を譲ることで総力戦の上限を伸ばせます。',
    tradeoff:
      '手放すと「装弾数+100%・基礎武器ダメ+14%」が一気に消えるため、リロードが重いヒーローや連射武器は弾切れによるDPS低下が起きやすい点に要注意です。',
    upgrades: ['グラスキャノン (Glass Cannon)', 'ヴァンパイアバースト (Vampiric Burst)', 'フレンジー (Frenzy)'],
    optionRationales: {
      'グラスキャノン (Glass Cannon)':
        '固定+100%ほどではないがキル毎に弾数+2(最大+16発)＆連射+7%が積み上がり、基礎武器ダメ+85%で1発の重みと総火力を圧倒的に逆転できる',
      'ヴァンパイアバースト (Vampiric Burst)':
        '巨大マガジン喪失による弾切れリスクを「発動時+75%即時リロード＆連射+34%」で補いつつ、吸血+75%で殴り合いも強化できる',
    },
  },
  {
    pattern: /sprint boots|extra stamina|スプリントブーツ|エクストラスタミナ/i,
    category: 'vitality',
    priority: 'high',
    reason:
      '800ソウルの移動・スタミナ補助枠。非戦闘時の徒歩速度だけでは集団戦中の回避が追いつかないため、戦闘中も効く機動力上位装備へ更新する価値が高いです。',
    tradeoff:
      '代替の移動装備を持たずに売ると「スプリント+2.0m/s」や「スタミナ+1」が失われ、味方への合流遅れや範囲スキル回避失敗に繋がります。',
    upgrades: ['ウィングブーツ (Enduring Speed)', 'スーペリアスタミナ (Superior Stamina)', 'ワープストーン (Warp Stone)'],
    optionRationales: {
      'ウィングブーツ (Enduring Speed)':
        '非戦闘時のみだった移動+2.0m/sが戦闘中も常時発動になり、スロウ耐性25%も付くため機動力を落とさず格上げできる',
      'スーペリアスタミナ (Superior Stamina)':
        'Extra Staminaの直系強化。空中ジャンプ・ダッシュ上限と回復速度を大きく伸ばし、三次元的な離脱・追跡力を保てる',
    },
  },
  {
    pattern: /close quarters|クローズクォーター/i,
    category: 'weapon',
    priority: 'medium',
    reason:
      '800ソウルの近距離特化枠。15m以内のコスパは優秀ですが、終盤は上位の「ポイントブランク」へ進化させるか、距離を問わない6,400武器コア枠へ切り替えるのが効果的です。',
    tradeoff:
      '売却すると「15m以内の近距離武器ダメ+20%・近接耐性+20%」が抜けるため、近接ファイターで他系統へ替えるとインファイト火力が落ちる可能性があります。',
    upgrades: ['ポイントブランク (Point Blank)', 'フレンジー (Frenzy)', 'グラスキャノン (Glass Cannon)'],
    optionRationales: {
      'ポイントブランク (Point Blank)':
        'Close Quartersの完全上位版。近距離ダメ+20%→+50%・近接耐性+20%→+30%へ引き上げつつ、敵への20%スロウとHP+75まで獲得できる',
    },
  },
  {
    pattern: /headshot booster|ヘッドショットブースター/i,
    category: 'weapon',
    priority: 'high',
    reason:
      '800ソウルの序盤ヘッドショット枠。固定+45ダメは序盤レーン戦で強力ですが、終盤のHP2,500〜4,000帯ではスケーリング不足になるため上位互換や耐性低下系へ切り替えます。',
    tradeoff:
      '売却すると「HS追加ダメ+45・HP+30」が消えるため、代替枠にHS系や高倍率を入れない場合は序盤の瞬間ハラス力が落ちます。',
    upgrades: [
      'ヘッドハンター (Headhunter)',
      'クリップリングショット (Crippling Headshot)',
      'グラスキャノン (Glass Cannon)',
    ],
    optionRationales: {
      'ヘッドハンター (Headhunter)':
        'Headshot Boosterの上位互換。HS追加ダメ+45→+75に伸び、さらにHS毎のHP4%回復＆移動バフで序盤の良さをそのまま拡大できる',
    },
  },
  {
    pattern: /high-velocity|ハイスピードラウンド/i,
    category: 'weapon',
    priority: 'high',
    reason:
      '800ソウルの弾速補助枠。序盤のラストヒッター＆ポークに便利ですが、単枠での武器ダメ+8%は終盤12枠上限では物足りないため、弾速付きの3,200〜6,400枠へ更新推奨です。',
    tradeoff:
      '売却すると「弾速+45%・基礎武器ダメ+8%」が消えるため、弾速が遅いヒーローは中〜遠距離の弾当て感（実効命中率）が下がり火力が落ちる点に注意が必要です。',
    upgrades: [
      'シャープシューター (Sharpshooter)',
      'グラスキャノン (Glass Cannon)',
      'スピリットオーバーフロー (Spiritual Overflow)',
    ],
    optionRationales: {
      'シャープシューター (Sharpshooter)':
        'High-Velocity Roundsの弾速+45%を上回る「弾速+60%」を備え、遠距離戦の当て感を維持・向上させつつ長距離ダメ+60%を得られる',
    },
  },
  {
    pattern: /rapid rounds|ラピッドラウンド/i,
    category: 'weapon',
    priority: 'high',
    reason:
      '800ソウルの連射補助枠。+9%連射は序盤の繋ぎとして有効ですが、終盤のフルビルド帯では枠あたりのDPS上昇量が小さいため、上位の連射・武器コア枠へ入れ替えます。',
    tradeoff:
      '売却すると「連射速度+9%」が失われるため、連射や弾当てトリガーに依存するビルドで防具系へ替えると手数が減る点に注意が必要です。',
    upgrades: [
      'スピリットオーバーフロー (Spiritual Overflow)',
      'フレンジー (Frenzy)',
      'リコシェ (Ricochet)',
    ],
  },
  {
    pattern: /opening rounds|オープニングラウンド/i,
    category: 'weapon',
    priority: 'medium',
    reason:
      '1,600ソウルで弾速+60%と初弾バースト(敵HP50%以上+25%)を両立する強装備ですが、12枠が埋まる終盤では戦闘後半(敵HP50%以下)でも腐らない6,400枠や3,200上位枠へ切り替えると安定します。',
    tradeoff:
      '手放すと「弾速+60%・スピリット+7・敵HP50%以上への武器ダメ+25%」が丸ごと消えるため、遠距離キャラは弾速低下による命中率ダウンに注意が必要です。',
    upgrades: [
      'シャープシューター (Sharpshooter)',
      'エクスプレスショット (Express Shot)',
      'グラスキャノン (Glass Cannon)',
      'リコシェ (Ricochet)',
    ],
    optionRationales: {
      'シャープシューター (Sharpshooter)':
        '失う「弾速+60%」を完全維持したまま射程+18%＆15m以遠の武器ダメ+60%へ転換でき、命中率を落とさず遠距離火力を引き上げられる',
      'エクスプレスショット (Express Shot)':
        '弾速+60%は落ちるが、単発・チャージ射撃の初弾バースト火力を大きく伸ばし、マーク起爆やスキル連携の決定力を引き上げられる',
      'グラスキャノン (Glass Cannon)':
        '弾速+60%とスピリット+7は落ちるが、敵HP条件なしで常時武器ダメ+85%＆キルスタックが乗り、終盤の継続火力で大きく上回る',
    },
  },
  {
    pattern: /long range|ロングレンジ/i,
    category: 'weapon',
    priority: 'medium',
    reason:
      '1,600ソウルの遠距離武器枠。終盤に12枠が埋まる展開では直系進化のシャープシューターや6,400帯へ切り替えることで、遠距離ダメと基礎ステータスを同時に引き上げられます。',
    tradeoff:
      '手放すと「15m以遠の武器ダメ+40%・射程+8%・スプリント+0.75m/s」が失われ、中遠距離からの削り火力が落ちます。',
    upgrades: ['シャープシューター (Sharpshooter)', 'グラスキャノン (Glass Cannon)', 'リコシェ (Ricochet)'],
    optionRationales: {
      'シャープシューター (Sharpshooter)':
        'Long Rangeの直系進化。15m以遠ダメ+40%→+60%、射程+8%→+18%、さらに弾速+60%が追加され遠距離性能が大幅に向上する',
    },
  },
  {
    pattern: /kinetic dash|active reload|キネティックダッシュ|アクティブリロード/i,
    category: 'weapon',
    priority: 'medium',
    reason:
      '序中盤のテンポ取りに優れる1,600武器枠。終盤に12枠が埋まり切る展開では、恒常的な基礎倍率・拡散・吸血・耐久を併せ持つ6,400の決戦装備へ入れ替えると集団戦の安定感が増します。',
    tradeoff:
      '手放すと「ダッシュジャンプ後連射+25%＆+6弾(Kinetic Dash)」や「リロード後吸血+16%＆連射+25%(Active Reload)」の瞬間ブーストが失われます。',
    upgrades: ['フレンジー (Frenzy)', 'ヴァンパイアバースト (Vampiric Burst)', 'グラスキャノン (Glass Cannon)'],
    optionRationales: {
      'フレンジー (Frenzy)':
        'Kinetic Dash / Active Reloadが担っていた連射・移動・吸血の役割を、HP+160付きの上位スペックで丸ごと代替できる',
      'ヴァンパイアバースト (Vampiric Burst)':
        'Active Reloadのような瞬間連射(+34%)＆吸血(+75%)に加え、+75%即時リロードで撃ち合いの弾切れまで防げる',
    },
  },
  {
    pattern: /backstabber|stalker|slowing bullets|mystic shot|バックスタッバー|ストーカー|スロウバレット|ミスティックショット/i,
    category: 'weapon',
    priority: 'medium',
    reason:
      '小規模戦やローミングで輝く1,600武器枠。12枠すべてが埋まる終盤の総力戦では、単体効果よりも基礎倍率・跳弾拡散・集団戦デバフを持つ6,400枠へ差し替える方が決定力が高まります。',
    tradeoff:
      '手放すと「移動+1.5m＆近接時弾耐性-6%(Stalker)」や「命中時スロウ / 追加スピリット弾(Mystic Shot)」といった序中盤のピックオフ補助が消えます。',
    upgrades: ['グラスキャノン (Glass Cannon)', 'リコシェ (Ricochet)', 'クリップリングショット (Crippling Headshot)'],
  },
  {
    pattern: /extra charge|エクストラチャージ/i,
    category: 'spirit',
    priority: 'high',
    reason:
      '800ソウルのチャージ増加枠。終盤まで800帯のまま残すと枠効率が落ちるため、直系進化のラピッドリチャージやCDリセット系の6,400枠へ引き上げるのが定石です。',
    tradeoff:
      '代替なしに売却すると「スキルチャージ+1・専用スピリット+7」が消え、コンボ回数や移動・CCスキルの連打が途切れて実戦火力も生存力も下がる点に要注意です。',
    upgrades: ['ラピッドリチャージ (Rapid Recharge)', 'リフレッシャー (Refresher)', 'エコーシャード (Echo Shard)'],
    optionRationales: {
      'ラピッドリチャージ (Rapid Recharge)':
        'Extra Chargeの直系進化。チャージ+1→+2＆チャージ間CD-30%・CD短縮14%となり、スキル回転の良さを維持したまま格上げできる',
    },
  },
  {
    pattern: /mystic expansion|ミスティックエクスパンダー/i,
    category: 'spirit',
    priority: 'high',
    reason:
      '800ソウルのスキル範囲拡大枠。終盤の集団戦では範囲維持と同時に火力・耐性も必要なため、上位のグレーターエクスパンダーや位置取り補強枠へ更新します。',
    tradeoff:
      '単純売却すると「アビリティ射程+20%・効果範囲+20%」が一気に縮み、複数人を巻き込むスキルが空振りしやすくなるリスクがあります。',
    upgrades: ['グレーターエクスパンダー (Greater Expansion)', 'ワープストーン (Warp Stone)', 'バウンドレススピリット (Boundless Spirit)'],
    optionRationales: {
      'グレーターエクスパンダー (Greater Expansion)':
        'Mystic Expansionの射程・範囲+20%を+30%へそのまま拡大しつつスピリット耐性+10%を追加できる直系進化',
    },
  },
  {
    pattern: /mystic burst|ミスティックバースト/i,
    category: 'spirit',
    priority: 'high',
    reason:
      '800ソウルの固定バースト枠。固定+40追加ダメは終盤の高HP帯では存在感が薄れるため、現在HP割合ダメへ変わるタンクバスター等へ切り替えるべき枠です。',
    tradeoff:
      '売却すると「スキル命中時の+40固定バースト(CD14s)」が消えるため、低HP帯への追撃や序中盤の瞬間火力が一時的に落ちます。',
    upgrades: ['タンクバスター (Tankbuster)', 'エクスポージャー (Escalating Exposure)', 'バウンドレススピリット (Boundless Spirit)'],
    optionRationales: {
      'タンクバスター (Tankbuster)':
        'Mystic Burstの直系進化。固定+40ダメから対象現在HP7.5%の割合ダメへ化けるため、終盤の高HPタンクにもスキルがしっかり刺さる',
    },
  },
  {
    pattern: /extra spirit|improved spirit|rusted barrel|spirit strike|エクストラスピリット|グレータースピリット|コロッシブバレル|スピリットストライク/i,
    category: 'spirit',
    priority: 'high',
    reason:
      '800〜1,600帯の初期スピリット・デバフ枠。終盤は敵のHPとスピリット耐性が増えるため、固定値ボーナスや序盤デバフを残すより、全体乗算(+15%)や割合耐性低下へ切り替える方が火力が伸びます。',
    tradeoff:
      '売却すると「スピリット力+10〜+18」や「Rusted Barrelの弾耐性-8%＆連射低下32% / Spirit Strikeのスピリット耐性-6%」が消え、純防具へ替えるとスキル係数が落ちます。',
    upgrades: [
      'バウンドレススピリット (Boundless Spirit)',
      'エクスポージャー (Escalating Exposure)',
      'エコーシャード (Echo Shard)',
    ],
    optionRationales: {
      'バウンドレススピリット (Boundless Spirit)':
        'Extra/Improved Spiritの上位着地点。スピリット+30に加え全スピリット力+15%の乗算が効き、HP+75＆リジェネで終盤の安定感も増す',
    },
  },
  {
    pattern: /debuff reducer|デバフリデューサー/i,
    category: 'vitality',
    priority: 'high',
    reason:
      '1,600帯の状態異常耐性枠。終盤の集団戦はCC1回で即死するため、パッシブ耐性だけでなくデバフ自体を能動解除できる「デバフリムーバー」や完全CC無効の「アンストッパブル」へ更新する価値が極めて高いです。',
    tradeoff:
      '攻撃枠へ入れ替える形で売却すると「状態異常持続-25%・HP+90」が消え、拘束スキルを受けた瞬間に落とされやすくなります。',
    upgrades: ['デバフリムーバー (Debuff Remover)', 'アンストッパブル (Unstoppable)'],
    optionRationales: {
      'デバフリムーバー (Debuff Remover)':
        '状態異常耐性+25%をそのまま引き継いだ直系進化。発動によるデバフ解除＆回復が付くため純粋な上位互換になる',
    },
  },
  {
    pattern: /weapon shielding|spirit shielding|battle vest|enchanter|reactive barrier|guardian ward|ウェポンシールド|スピリットシールド|バトルベスト|妖術師の紋章|リアクティブバリア|ガーディアンワード/i,
    category: 'vitality',
    priority: 'medium',
    reason:
      '1,600帯の序中盤向け防御・バリア枠。終盤の2,000〜3,000超えバースト前では300前後の固定バリアは一瞬で割られるため、割合軽減・確率無効・高耐性を持つ6,400防具へ置き換えるべき枠です。',
    tradeoff:
      '火力枠へ差し替えると「300〜325シールドや単体耐性+15〜18%」がなくなり、不意のフォーカスで即死リスクが跳ね上がります。',
    upgrades: ['スペルブレイカー (Spellbreaker)', 'プレートアーマー (Plated Armor)', 'ディヴァイン・ケブラー (Divine Kevlar)'],
  },
  {
    pattern: /healbane|ヒールベイン/i,
    category: 'vitality',
    priority: 'medium',
    reason:
      '1,600帯の回復阻害枠。回復対策としては優秀ですが、12枠が埋まる終盤戦では阻害率を上げつつ敵火力ダウンや耐久まで1枠にまとめられる「インヒビター」や「ディケイ」へ差し替えると枠効率が跳ね上がります。',
    tradeoff:
      '単なる吸血(Leech)や純火力枠へ替えると「敵への回復阻害(-35%)」が完全に抜けてしまい、終盤のサステイン系ヒーローを削り切れなくなる落とし穴があります。',
    upgrades: ['インヒビター (Inhibitor)', 'ディケイ (Decay)', 'ライフドレイン (Leech)'],
    optionRationales: {
      'インヒビター (Inhibitor)':
        'Healbaneから回復阻害(-35%→-40%)を引き継ぎつつ敵の与ダメ-30%・HP+150・武器ダメ+10%まで付与できる最強の対回復枠',
      'ディケイ (Decay)':
        'Healbaneの回復阻害を-55%へ強化して遠距離から即付与でき、相手の現在HP割合削りまで加えられる',
    },
  },
  {
    pattern: /bullet lifesteal|spirit lifesteal|バレットライフスティール|スピリットライフスティール/i,
    category: 'vitality',
    priority: 'medium',
    reason:
      '1,600帯の単系統ライフスティール枠(15%)。終盤の殴り合い規模に対して回復量が不足しやすいため、銃＆スキル両方30%吸血＋火力付きの「ライフドレイン」等へ統合するのが理想です。',
    tradeoff:
      '代替のサステイン枠なしで売却すると「ライフスティール15%・HP+90」が消え、長期戦での継戦力が落ちます。',
    upgrades: ['ライフドレイン (Leech)', 'ヴァンパイアバースト (Vampiric Burst)', 'フォルティチュード (Fortitude)'],
    optionRationales: {
      'ライフドレイン (Leech)':
        'Bullet/Spirit Lifesteal(15%)を銃＆スキル両方30%吸血へ倍増させ、HP+180・武器ダメ+12%・スピリット+12まで1枠に圧縮できる',
    },
  },
];

// Rapid-fire / bullet-proc gun carries where Ricochet genuinely excels
const RICOCHET_SUITABLE_HERO_IDS = new Set([1, 2, 7, 8, 13, 20, 25, 52, 58, 64, 65, 80, 84]);
// Melee / close-range brawlers & spellcasters where long-range Sharpshooter is a mismatch
const CLOSE_RANGE_HERO_IDS = new Set([6, 11, 15, 16, 18, 19, 27, 31, 50, 66, 72]);
// Single-shot / charged-shot / burst marksman heroes suited to Express Shot
const CHARGED_OR_BURST_SHOT_HERO_IDS = new Set([3, 10, 14, 17, 78]);

// Heroes whose weapon cannot headshot / cannot purchase headshot items in the Curiosity Shop
const NO_HEADSHOT_HERO_IDS = new Set([67, 76, 78]); // Paige, Graves, Deadman Danny
// Heroes confirmed to have no charged abilities (Extra Charge / Rapid Recharge / Recharging Rush disabled in shop)
const NO_CHARGE_ABILITY_HERO_IDS = new Set([4, 6, 25, 80]); // Lady Geist, Abrams, Warden, Silver
// Heroes confirmed unable to buy Lightning Scroll in shop
const NO_LIGHTNING_SCROLL_HERO_IDS = new Set([12]); // Kelvin
// Heroes confirmed unable to buy Ricochet in shop (subset also enforced by RICOCHET_SUITABLE_HERO_IDS)
const NO_RICOCHET_HERO_IDS = new Set([67, 76, 78]); // Paige, Graves, Deadman Danny

const HEADSHOT_ITEM_PATTERN = /headshot booster|weakening headshot|headhunter|crippling headshot|ヘッドショットブースター|ウィークニングヘッドショット|ヘッドハンター|クリップリングショット/i;
const CHARGE_ITEM_PATTERN = /extra charge|rapid recharge|recharging rush|エクストラチャージ|ラピッドリチャージ|リチャージングラッシュ/i;
const LIGHTNING_SCROLL_PATTERN = /lightning scroll|ライトニングスクロール/i;
const RICOCHET_ITEM_PATTERN = /ricochet|リコシェ/i;

export function isItemUsableByHero(params: {
  heroId: number | null;
  itemName: string;
  itemId?: number | null;
  heroItemStats?: HeroItemStatsSnapshot | null;
  itemMap?: Record<string, ItemDictionaryEntry> | null;
}): boolean {
  const { heroId, itemName, itemId, heroItemStats, itemMap } = params;

  // 1. Static known in-game shop restrictions (works offline & before API stats load)
  if (heroId !== null) {
    if (NO_HEADSHOT_HERO_IDS.has(heroId) && HEADSHOT_ITEM_PATTERN.test(itemName)) return false;
    if (NO_RICOCHET_HERO_IDS.has(heroId) && RICOCHET_ITEM_PATTERN.test(itemName)) return false;
    if (NO_CHARGE_ABILITY_HERO_IDS.has(heroId) && CHARGE_ITEM_PATTERN.test(itemName)) return false;
    if (NO_LIGHTNING_SCROLL_HERO_IDS.has(heroId) && LIGHTNING_SCROLL_PATTERN.test(itemName)) return false;
  }

  // 2. Live dictionary disabled / unshopable check
  const liveItemId = findItemIdInDictionary(itemName, itemMap);
  if (liveItemId !== null && itemMap) {
    const dictEntry = itemMap[String(liveItemId)] || itemMap[String(liveItemId >>> 0)];
    if (dictEntry && (dictEntry.disabled === true || dictEntry.shopable === false)) {
      return false;
    }
  }
  if (typeof itemId === 'number' && itemId > 0 && itemMap) {
    const dictEntry = itemMap[String(itemId)] || itemMap[String(itemId >>> 0)];
    if (dictEntry && (dictEntry.disabled === true || dictEntry.shopable === false)) {
      return false;
    }
  }

  // 3. Automatic live API zero-purchase / unpurchasable guard
  const hasReliableHeroStats = Boolean(
    heroItemStats &&
      heroItemStats.totalHeroMatches >= 200 &&
      Object.keys(heroItemStats.byItemId).length >= 25 &&
      (heroId === null || heroItemStats.heroId === heroId)
  );
  if (hasReliableHeroStats && heroItemStats) {
    const resolvedId =
      liveItemId !== null
        ? liveItemId
        : typeof itemId === 'number' &&
            itemId > 0 &&
            itemMap &&
            (itemMap[String(itemId)] || itemMap[String(itemId >>> 0)])
          ? itemId
          : null;

    if (resolvedId !== null) {
      const stat = heroItemStats.byItemId[resolvedId] || heroItemStats.byItemId[resolvedId >>> 0] || null;
      if (!stat || stat.matches < 5 || (stat.pickRatePct !== null && stat.pickRatePct < 0.15)) {
        return false;
      }
    } else if (typeof itemId === 'number' && itemId > 0) {
      const stat = heroItemStats.byItemId[itemId] || heroItemStats.byItemId[itemId >>> 0] || null;
      if (stat && (stat.matches < 5 || (stat.pickRatePct !== null && stat.pickRatePct < 0.15))) {
        return false;
      }
    }
  }

  return true;
}

function buildLateGameReplacements(ctx: {
  m: MatchRecord;
  diag: MatchEvaluation;
  mins: number;
  equipped: NormalizedBuildItemMeta[];
  activeItemCount: number;
  hasDefenseOrCounter: boolean;
  hasAntiHealOrControl: boolean;
  hasMobility: boolean;
  wPct: number;
  vPct: number;
  sPct: number;
  heroItemStats?: HeroItemStatsSnapshot | null;
  itemMap?: Record<string, ItemDictionaryEntry> | null;
}): BuildReplacementSuggestion[] {
  const {
    m,
    diag,
    mins,
    equipped,
    activeItemCount,
    hasDefenseOrCounter,
    hasAntiHealOrControl,
    hasMobility,
    wPct,
    vPct,
    sPct,
    heroItemStats,
    itemMap,
  } = ctx;

  // Only suggest late-game replacements once the match actually reached mid-to-late economy/slots
  const isMidLateContext = mins >= 24 || m.souls >= 26000 || equipped.length >= 9;
  if (!isMidLateContext) return [];

  const heroId = resolveBuiltinHeroId(m.heroId, m.hero);
  const heroRole = diag.heroRole.role;
  const isSupportBuild = diag.isSupportProfile && wPct < 42;
  const isSpiritBuild = !isSupportBuild && (sPct >= 42 || (heroRole === 'spirit_burst' && sPct >= wPct + 8));
  const isVitalityBuild = !isSupportBuild && !isSpiritBuild && vPct >= 42 && wPct < 38;
  const isGunBuild = !isSupportBuild && !isSpiritBuild && (wPct >= 38 || (heroRole === 'gun_carry' && wPct >= sPct));
  const isHybridBuild = !isSupportBuild && !isSpiritBuild && !isVitalityBuild && !isGunBuild;

  const hasReliableHeroStats = Boolean(
    heroItemStats &&
      heroItemStats.totalHeroMatches >= 200 &&
      Object.keys(heroItemStats.byItemId).length >= 20
  );

  const ownedKeys = equipped.map((it) => it.searchKey.toLowerCase());
  const isAlreadyOwned = (candidateLabel: string): boolean => {
    const enMatch = /\(([^)]+)\)/.exec(candidateLabel);
    const jaPart = candidateLabel.split('(')[0].trim().toLowerCase();
    const enPart = (enMatch ? enMatch[1] : candidateLabel).trim().toLowerCase();
    return ownedKeys.some((k) => (enPart && k.includes(enPart)) || (jaPart && k.includes(jaPart)));
  };

  const isReplacementSuitable = (repName: string): boolean => {
    if (!isItemUsableByHero({ heroId, itemName: repName, heroItemStats, itemMap })) {
      return false;
    }

    if (repName === 'リコシェ (Ricochet)') {
      if (
        heroId === null ||
        !RICOCHET_SUITABLE_HERO_IDS.has(heroId) ||
        wPct < 30 ||
        sPct >= 48 ||
        diag.isSupportProfile
      ) {
        return false;
      }
    } else if (repName === 'グラスキャノン (Glass Cannon)') {
      if (isSupportBuild || isSpiritBuild || diag.dpm10 > 2.4 || (!isGunBuild && wPct < 34)) {
        return false;
      }
    } else if (repName === 'シャープシューター (Sharpshooter)') {
      if (
        (heroId !== null && CLOSE_RANGE_HERO_IDS.has(heroId)) ||
        isSupportBuild ||
        (isSpiritBuild && wPct < 28)
      ) {
        return false;
      }
    } else if (repName === 'エクスプレスショット (Express Shot)') {
      if (
        heroId === null ||
        !CHARGED_OR_BURST_SHOT_HERO_IDS.has(heroId) ||
        isSupportBuild ||
        wPct < 22 ||
        sPct >= 55
      ) {
        return false;
      }
    } else if (
      repName === 'フレンジー (Frenzy)' ||
      repName === 'ヴァンパイアバースト (Vampiric Burst)' ||
      repName === 'クリップリングショット (Crippling Headshot)' ||
      repName === 'ヘッドハンター (Headhunter)'
    ) {
      if (isSupportBuild || (isSpiritBuild && wPct < 28)) {
        return false;
      }
    } else if (repName === 'スピリットオーバーフロー (Spiritual Overflow)') {
      if (
        isSupportBuild ||
        (isSpiritBuild && wPct < 22) ||
        (heroId !== null && !RICOCHET_SUITABLE_HERO_IDS.has(heroId) && wPct < 35)
      ) {
        return false;
      }
    } else if (repName === 'サクリファイス (Cultist Sacrifice)') {
      if (isSupportBuild) return false;
    } else if (repName === 'ポイントブランク (Point Blank)') {
      if (
        isSupportBuild ||
        (isSpiritBuild && wPct < 25 && !(heroId !== null && CLOSE_RANGE_HERO_IDS.has(heroId)))
      ) {
        return false;
      }
    }

    if (hasReliableHeroStats) {
      const catalogEntry = REPLACEMENT_OPTION_CATALOG[repName];
      if (catalogEntry?.category === 'weapon') {
        const stat = lookupHeroItemStat(undefined, repName, heroItemStats, itemMap);
        if (stat && stat.pickRatePct !== null && stat.pickRatePct < 1.2) {
          return false;
        }
      }
    }

    return true;
  };

  // Context-aware late-game replacement pool matched to actual performance gaps & build axis
  const contextualEntries: { name: string; contextRationale: string }[] = [];
  if (diag.dpm10 > 2.0 || m.deaths >= 6 || !hasDefenseOrCounter) {
    contextualEntries.push(
      {
        name: 'デバフリムーバー (Debuff Remover)',
        contextRationale: `この試合は10分あたり${diag.dpm10.toFixed(2)}デス(計${m.deaths}デス)。CCや継続デバフを即時解除して生存率を引き上げる対策枠として最有力です。`,
      },
      {
        name: 'アンストッパブル (Unstoppable)',
        contextRationale: `デス数(計${m.deaths}デス)を抑えつつ集団戦で最後までスキル・射撃を撃ち切るため、5.5秒間の完全CC無効が直接の勝因になります。`,
      },
      {
        name: 'スペルブレイカー (Spellbreaker)',
        contextRationale: `被弾デス対策として、敵の高火力スキル一撃を65%軽減＋スピリット耐性+18%・状態異常耐性+25%で即死を防ぎます。`,
      },
      {
        name: 'プレートアーマー (Plated Armor)',
        contextRationale: `敵のM1キャリーによる終盤の弾ダメージを確率30%無効＆追加効果50%無効で抑え、集団戦の耐久を維持できます。`,
      }
    );
  }
  if (activeItemCount === 0 && mins >= 25) {
    contextualEntries.push(
      {
        name: 'ノックダウン (Knockdown)',
        contextRationale: '最終構成にアクティブ枠が0個のため、遠距離45mからの確定スタンで敵のチャネリングや逃走を止める打開枠として有効です。',
      },
      {
        name: 'ワープストーン (Warp Stone)',
        contextRationale: 'アクティブ枠0個の補填として、11mブリンク＋弾耐性+30%で攻めと緊急離脱の両方の選択肢を増やせます。',
      },
      {
        name: '呪いの遺物 (Cursed Relic)',
        contextRationale: 'アクティブ枠0個の補填かつ決戦用として、敵エースを3.25秒間サイレンス＆武装解除＋アイテム禁止で確実に落とし切れます。',
      }
    );
  }
  if (!hasAntiHealOrControl && mins >= 25) {
    contextualEntries.push(
      {
        name: 'インヒビター (Inhibitor)',
        contextRationale: '現在のビルドに回復阻害/妨害枠が見当たらないため、敵の回復-40%と与ダメ-30%を同時に撒けるこの枠が終盤戦で刺さります。',
      },
      {
        name: 'ディケイ (Decay)',
        contextRationale: 'ビルド内に回復阻害枠が不足しているため、遠距離から回復-55%＆割合HPダメージを押し付けてサステイン構成を止められます。',
      },
      {
        name: '呪いの遺物 (Cursed Relic)',
        contextRationale: 'キャッチ/妨害枠の不足を補い、機動力の高い相手をスキル＆アイテム封じで逃がさず処理できます。',
      }
    );
  }
  if (!hasMobility) {
    contextualEntries.push(
      {
        name: 'ワープストーン (Warp Stone)',
        contextRationale: '機動力枠が不足しているため、ブリンク移動と弾耐性+30%を同時に確保して立ち位置の柔軟性を高められます。',
      },
      {
        name: 'スーペリアスタミナ (Superior Stamina)',
        contextRationale: '機動力枠の補強として、空中機動とスタミナ回転を伸ばし、終盤のフォーカス回避力を引き上げます。',
      }
    );
  }

  if (isSupportBuild) {
    contextualEntries.push(
      {
        name: 'レスキュービーム (Rescue Beam)',
        contextRationale: '支援ヒーロー適性が高く、遠距離から味方を割合20%回復＆引き寄せ救出できるため集団戦の逆転力が増します。',
      },
      {
        name: 'ディヴァイン・ケブラー (Divine Kevlar)',
        contextRationale: '支援・ウルト軸の立ち回りに噛み合い、ウルト発動中の自己防衛バリアを確保して最後まで盤面に残れます。',
      },
      {
        name: 'リフレッシャー (Refresher)',
        contextRationale: '決定力の高い支援ウルトを1回の集団戦で2連発できるため、終盤戦の勝敗に直結します。',
      },
      {
        name: 'スーペリアクールダウン (Superior Cooldown)',
        contextRationale: '支援・CCスキルの回転率を引き上げ、終盤の集団戦で味方保護と起点作りの回数を増やせます。',
      }
    );
  } else if (isSpiritBuild) {
    contextualEntries.push(
      {
        name: 'バウンドレススピリット (Boundless Spirit)',
        contextRationale: `スピリット軸（比重${Math.round(sPct)}%）の王道コア。スピリット+30＆全体+15%乗算でスキル火力の天井を大きく押し上げます。`,
      },
      {
        name: 'タンクバスター (Tankbuster)',
        contextRationale: `スピリット軸（比重${Math.round(sPct)}%）において、対象現在HPの割合追加ダメージで終盤の高HP帯にもしっかり火力が通ります。`,
      },
      {
        name: 'エクスポージャー (Escalating Exposure)',
        contextRationale: `スピリット軸（比重${Math.round(sPct)}%）の敵耐性対策として、最大+54%の魔法被ダメ増加スタックで長期戦でも火力が落ちません。`,
      },
      {
        name: 'スーペリアクールダウン (Superior Cooldown)',
        contextRationale: '主力スキルや移動スキルの回転率を大幅に改善し、集団戦での継続プレッシャーを高められます。',
      },
      {
        name: 'グレーターエクスパンダー (Greater Expansion)',
        contextRationale: '範囲・射程+30%とスピリット耐性+10%を両立し、複数人へのスキル命中率をさらに引き上げられます。',
      },
      {
        name: 'エコーシャード (Echo Shard)',
        contextRationale: '主力アビリティの即2連発により、単純な数値上昇以上の瞬間バーストやCC拘束を生み出せます。',
      },
      {
        name: 'リフレッシャー (Refresher)',
        contextRationale: 'ウルトと主要スキルをすべて再発動し、終盤集団戦の決定打を2回作れます。',
      }
    );
  } else if (isHybridBuild) {
    if (heroId !== null && CHARGED_OR_BURST_SHOT_HERO_IDS.has(heroId)) {
      contextualEntries.push(
        {
          name: 'エクスプレスショット (Express Shot)',
          contextRationale: 'ハイブリッド・単発/チャージ射撃型と相性抜群。スキル連携やマーク起爆の初弾バースト火力を引き上げます。',
        },
        {
          name: 'シャープシューター (Sharpshooter)',
          contextRationale: '弾速+60%と射程+18%で中遠距離の当て感とポーク火力を底上げし、ハイブリッド運用の安定感を高めます。',
        },
        {
          name: 'バウンドレススピリット (Boundless Spirit)',
          contextRationale: 'スキル火力の天井を大きく伸ばしつつHP+75＆リジェネを確保し、ハイブリッド構成の終盤決定力を引き上げます。',
        },
        {
          name: 'タンクバスター (Tankbuster)',
          contextRationale: '終盤の高HP相手に対して割合スピリットダメージが刺さり、単発・爆発系スキルとの噛み合いが良好です。',
        },
        {
          name: 'スーペリアクールダウン (Superior Cooldown)',
          contextRationale: '機動・マーク・範囲バーストの回転率を上げて、ハイブリッド運用の手数不足を解消します。',
        },
        {
          name: 'ライフドレイン (Leech)',
          contextRationale: '銃とスキルの両方で30%吸血＋HP+180を得られ、ハイブリッド構成の強みをそのまま耐久力へ変換できます。',
        }
      );
    } else {
      contextualEntries.push(
        {
          name: 'バウンドレススピリット (Boundless Spirit)',
          contextRationale: 'ハイブリッド構成のスキル側火力を大きく引き上げつつ、HP+75＆リジェネで安定感も補えます。',
        },
        {
          name: 'ライフドレイン (Leech)',
          contextRationale: '銃・スキル両方の30%吸血と両攻撃補正がハイブリッド構成に綺麗に噛み合います。',
        },
        {
          name: 'スピリットオーバーフロー (Spiritual Overflow)',
          contextRationale: '連射+25%とスピリット+30を同時に底上げし、銃とスキルの両軸で継続プレッシャーを掛けられます。',
        },
        {
          name: 'クリップリングショット (Crippling Headshot)',
          contextRationale: 'HSで弾＆スピリット両耐性-16%・回復阻害-40%を付与し、ハイブリッド火力をチーム全体で引き上げます。',
        }
      );
    }
  } else if (isGunBuild) {
    if (isReplacementSuitable('リコシェ (Ricochet)')) {
      contextualEntries.push({
        name: 'リコシェ (Ricochet)',
        contextRationale: `武器比重(${Math.round(wPct)}%)の高いガンビルドのため、跳弾効果で集団戦の複数ターゲットへ火力を拡散できます。`,
      });
    }
    contextualEntries.push(
      {
        name: 'クリップリングショット (Crippling Headshot)',
        contextRationale: `M1キャリー軸において、HSで弾＆スピリット耐性-16%・回復阻害-40%を付与し硬い前線も溶かせるようになります。`,
      },
      {
        name: 'グラスキャノン (Glass Cannon)',
        contextRationale: `武器軸(${Math.round(wPct)}%)の最終スケール枠として、基礎武器ダメ+85%＆キル毎スタックでキャリー火力を最大化します。`,
      },
      {
        name: 'フレンジー (Frenzy)',
        contextRationale: 'HP+160・連射+15%・低HP時強化を併せ持ち、終盤の殴り合いで火力と生存力を両立できます。',
      },
      {
        name: 'スピリットオーバーフロー (Spiritual Overflow)',
        contextRationale: '連射+25%とスキル火力を同時に底上げし、銃とアビリティの両方で継続プレッシャーを掛けられます。',
      }
    );
  } else if (isVitalityBuild) {
    contextualEntries.push(
      {
        name: 'ライフドレイン (Leech)',
        contextRationale: `バイタル軸(${Math.round(vPct)}%)の継戦力を伸ばすため、HP+180と銃/スキル両30%吸血で前線居座り性能を極限まで高めます。`,
      },
      {
        name: 'コロッサス (Colossus)',
        contextRationale: `前線・耐久軸(${Math.round(vPct)}%)において、基礎HP+25%＆発動時耐性+35%＋周囲スロウで集団戦の壁役を完遂できます。`,
      },
      {
        name: 'ジャガーノート (Juggernaut)',
        contextRationale: '高移動速度と敵連射-40%デバフにより、相手キャリーのDPSを抑えながら張り付き続けられます。',
      }
    );
  }

  const fallbackHighTierPool = [
    'アンストッパブル (Unstoppable)',
    'デバフリムーバー (Debuff Remover)',
    'ライフドレイン (Leech)',
    'スペルブレイカー (Spellbreaker)',
    'ワープストーン (Warp Stone)',
    'ノックダウン (Knockdown)',
    'バウンドレススピリット (Boundless Spirit)',
  ];

  const contextRationaleMap = new Map<string, string>();
  for (const entry of contextualEntries) {
    if (!contextRationaleMap.has(entry.name)) {
      contextRationaleMap.set(entry.name, entry.contextRationale);
    }
  }

  // Prioritize T1 (800) items first, then T2 (1600) items
  const candidates = equipped
    .filter((it) => it.tier === 1 || it.tier === 2 || LATE_GAME_REPLACEMENT_RULES.some((r) => r.pattern.test(it.searchKey)))
    .sort((a, b) => (a.cost || 9999) - (b.cost || 9999));

  const results: BuildReplacementSuggestion[] = [];

  for (const item of candidates) {
    // Only flag Tier 2 (1,600) items when match is deep (mins >= 32, souls >= 34000, or >= 10 equipped slots)
    if (item.tier === 2 && mins < 32 && m.souls < 34000 && equipped.length < 10) {
      continue;
    }

    const matchedRule = LATE_GAME_REPLACEMENT_RULES.find((r) => r.pattern.test(item.searchKey));
    const itemCat: 'weapon' | 'vitality' | 'spirit' | 'other' =
      item.slot !== 'other' ? item.slot : matchedRule?.category || 'other';
    const isChargedShotEarlyWeapon =
      heroId !== null &&
      CHARGED_OR_BURST_SHOT_HERO_IDS.has(heroId) &&
      /opening rounds|high-velocity|long range/i.test(item.searchKey);

    let rawCandidateNames: string[];
    if (itemCat === 'weapon' && (isSpiritBuild || isSupportBuild || isVitalityBuild)) {
      // Spirit/Support/Tank selling an early weapon lane item is freeing the slot for their actual core
      rawCandidateNames = [
        ...contextualEntries.map((e) => e.name),
        ...(matchedRule ? matchedRule.upgrades : []),
        ...fallbackHighTierPool,
      ];
    } else if (isChargedShotEarlyWeapon && isHybridBuild) {
      rawCandidateNames = [
        'エクスプレスショット (Express Shot)',
        'シャープシューター (Sharpshooter)',
        ...contextualEntries.map((e) => e.name),
        ...(matchedRule ? matchedRule.upgrades : []),
        ...fallbackHighTierPool,
      ];
    } else {
      rawCandidateNames = [
        ...(matchedRule ? matchedRule.upgrades : []),
        ...contextualEntries.map((e) => e.name),
        ...fallbackHighTierPool,
      ];
    }

    const replacementDetails: BuildReplacementOption[] = [];
    const seen = new Set<string>();
    for (const repName of rawCandidateNames) {
      if (seen.has(repName) || isAlreadyOwned(repName) || !isReplacementSuitable(repName)) continue;
      seen.add(repName);
      const catalogEntry = REPLACEMENT_OPTION_CATALOG[repName];
      const ruleSpecificRationale = matchedRule?.optionRationales?.[repName];
      const ctxRationale = contextRationaleMap.get(repName);
      const rationale =
        ruleSpecificRationale ||
        ctxRationale ||
        catalogEntry?.rationale ||
        '終盤の12枠上限において、1スロットあたりの効果量・割合スケーリングを大きく引き上げられます。';

      replacementDetails.push({
        name: repName,
        cost: catalogEntry?.cost || 6400,
        category: catalogEntry?.category || 'vitality',
        rationale,
      });

      if (replacementDetails.length >= 3) break;
    }

    if (replacementDetails.length === 0) continue;

    const currentCategory: 'weapon' | 'vitality' | 'spirit' | 'other' = itemCat;

    const genericTradeoffBySlot =
      currentCategory === 'weapon'
        ? '売却すると序中盤の連射・弾数・条件付き武器ダメージ補正が抜けるため、代替側で基礎武器倍率や弾持ちを補えないと撃ち合い火力が一時的に落ちます。'
        : currentCategory === 'spirit'
          ? '売却すると序中盤のスキル回転・射程・固定スピリット値が下がるため、高ティアで割合ダメージや全体スピリット補正を確保して補う必要があります。'
          : '売却すると序中盤の固定HP・回復・耐性・機動力補助が消えるため、代替なしに純火力へ振り切ると即死リスクが上がります。';

    results.push({
      currentItemName: item.name,
      currentCost: item.cost || (item.tier === 1 ? 800 : 1600),
      currentCategory,
      priority: item.tier === 1 || matchedRule?.priority === 'high' ? 'high' : 'medium',
      reason:
        matchedRule?.reason ||
        `12枠上限が埋まる終盤では、序中盤用の ${item.cost > 0 ? `${item.cost.toLocaleString()}ソウル` : '低ティア'}枠を残すより、投資ボーナスと割合効果が大きい6,400/3,200帯へ入れ替える方が総合力が高まります。`,
      tradeoff: matchedRule?.tradeoff || genericTradeoffBySlot,
      replacements: replacementDetails.map((d) => d.name),
      replacementDetails,
    });

    if (results.length >= 4) break;
  }

  return results;
}

function sumTeamTotals(records: MatchRecord[]): TeamTotalsSummary {
  return records.reduce<TeamTotalsSummary>(
    (acc, r) => ({
      souls: acc.souls + (r.souls || 0),
      kills: acc.kills + (r.kills || 0),
      deaths: acc.deaths + (r.deaths || 0),
      playerDamage: acc.playerDamage + (r.playerDamage || 0),
      objectiveDamage: acc.objectiveDamage + (r.objectiveDamage || 0),
      healing: acc.healing + (r.healing || 0),
    }),
    { souls: 0, kills: 0, deaths: 0, playerDamage: 0, objectiveDamage: 0, healing: 0 }
  );
}

function rankDescending(records: MatchRecord[], targetAccountId: string | null | undefined, selector: (r: MatchRecord) => number): number {
  if (records.length === 0) return 1;
  const sorted = [...records].sort((a, b) => selector(b) - selector(a));
  const idx = sorted.findIndex((r) => (targetAccountId ? r.accountId === targetAccountId : false));
  return idx >= 0 ? idx + 1 : 1;
}

export function computeRosterMatchContext(
  match: MatchRecord,
  rosterRecords: MatchRecord[] | null | undefined
): RosterMatchContext | null {
  if (!Array.isArray(rosterRecords) || rosterRecords.length === 0) return null;

  const winList = rosterRecords.filter((r) => r.result === 'Win');
  const lossList = rosterRecords.filter((r) => r.result === 'Loss');
  const winTeam = sumTeamTotals(winList);
  const lossTeam = sumTeamTotals(lossList);

  const playerRecord =
    rosterRecords.find((r) => match.accountId && r.accountId === match.accountId) || match;
  const myTeamList = playerRecord.result === 'Win' ? winList : lossList;
  const enemyList = playerRecord.result === 'Win' ? lossList : winList;
  const myTotals = playerRecord.result === 'Win' ? winTeam : lossTeam;
  const enemyTotals = playerRecord.result === 'Win' ? lossTeam : winTeam;

  const targetAcc = playerRecord.accountId;
  const soulsSharePct = myTotals.souls > 0 ? Math.round(((playerRecord.souls || 0) / myTotals.souls) * 100) : 0;
  const playerDmgSharePct =
    myTotals.playerDamage > 0 ? Math.round(((playerRecord.playerDamage || 0) / myTotals.playerDamage) * 100) : 0;

  const topEnemy = [...enemyList].sort((a, b) => (b.souls || 0) - (a.souls || 0))[0] || null;

  return {
    totalPlayers: rosterRecords.length,
    winTeam,
    lossTeam,
    soulDiffFromWin: winTeam.souls - lossTeam.souls,
    playerTeamSoulDiff: myTotals.souls - enemyTotals.souls,
    soulsRankAll: rankDescending(rosterRecords, targetAcc, (r) => r.souls || 0),
    soulsRankTeam: rankDescending(myTeamList, targetAcc, (r) => r.souls || 0),
    playerDmgRankAll: rankDescending(rosterRecords, targetAcc, (r) => r.playerDamage || 0),
    playerDmgRankTeam: rankDescending(myTeamList, targetAcc, (r) => r.playerDamage || 0),
    objDmgRankTeam: rankDescending(myTeamList, targetAcc, (r) => r.objectiveDamage || 0),
    healingRankTeam: rankDescending(myTeamList, targetAcc, (r) => r.healing || 0),
    soulsSharePct,
    playerDmgSharePct,
    topEnemyThreat: topEnemy
      ? {
          hero: topEnemy.hero,
          personaName: topEnemy.personaName,
          souls: topEnemy.souls,
          kills: topEnemy.kills,
          deaths: topEnemy.deaths,
          assists: topEnemy.assists,
        }
      : null,
  };
}

function shortHeroName(heroLabel: string): string {
  const m = String(heroLabel || '').match(/\(([^)]+)\)/);
  if (m && m[1]) return m[1].trim();
  return String(heroLabel || 'Unknown').trim();
}

interface InternalTeamCompStats {
  profile: TeamCompositionTeamProfile;
  pickHeroes: string[];
  carryHeroes: string[];
  frontHeroes: string[];
  spiritHeroes: string[];
  supportHeroes: string[];
  avgLhPerMin: number;
  avgDeniesPer10: number;
  avgKaPer10: number;
  avgSpm: number;
  avgHeroDmgPerMin: number;
  avgObjDmgPerMin: number;
}

function buildTeamCompositionStats(
  teamList: MatchRecord[],
  heroStatsMap?: Record<number, HeroCommunityBenchmark> | null
): InternalTeamCompStats {
  const roleCounts: Record<HeroRoleKey, number> = {
    gun_carry: 0,
    objective_pusher: 0,
    spirit_burst: 0,
    frontline_bruiser: 0,
    assassin_pick: 0,
    support_initiator: 0,
  };

  const frontHeroes: string[] = [];
  const supportHeroes: string[] = [];
  const carryHeroes: string[] = [];
  const spiritHeroes: string[] = [];
  const pickHeroes: string[] = [];

  let sumWr = 0;
  let sumLh = 0;
  let sumDenies = 0;
  let sumKa = 0;
  let sumSpm = 0;
  let sumHeroDmg = 0;
  let sumObjDmg = 0;
  let earlyRoleSum = 0;
  let midRoleSum = 0;
  let lateRoleSum = 0;

  const count = Math.max(1, teamList.length);

  const EARLY_WEIGHTS: Record<HeroRoleKey, number> = {
    assassin_pick: 9,
    support_initiator: 7,
    spirit_burst: 4,
    frontline_bruiser: 4,
    objective_pusher: 1,
    gun_carry: -5,
  };
  const MID_WEIGHTS: Record<HeroRoleKey, number> = {
    spirit_burst: 9,
    support_initiator: 9,
    objective_pusher: 7,
    frontline_bruiser: 7,
    assassin_pick: 5,
    gun_carry: 2,
  };
  const LATE_WEIGHTS: Record<HeroRoleKey, number> = {
    gun_carry: 12,
    objective_pusher: 8,
    frontline_bruiser: 6,
    support_initiator: 4,
    spirit_burst: 2,
    assassin_pick: -4,
  };

  for (const player of teamList) {
    const roleProfile = getHeroRoleProfile(player.heroId, player.hero);
    const benchmark = getHeroCommunityBenchmark(player.heroId, roleProfile.role, heroStatsMap);
    const name = shortHeroName(player.hero);

    roleCounts[roleProfile.role] += 1;
    if (roleProfile.role === 'frontline_bruiser') frontHeroes.push(name);
    else if (roleProfile.role === 'support_initiator') supportHeroes.push(name);
    else if (roleProfile.role === 'gun_carry' || roleProfile.role === 'objective_pusher') carryHeroes.push(name);
    else if (roleProfile.role === 'spirit_burst') spiritHeroes.push(name);
    else if (roleProfile.role === 'assassin_pick') pickHeroes.push(name);

    sumWr += benchmark.winRatePct;
    sumLh += benchmark.lhPerMinBenchmark;
    sumDenies += benchmark.deniesPer10Benchmark;
    sumKa += benchmark.kaPer10Benchmark;
    sumSpm += benchmark.spmBenchmark;
    sumHeroDmg += benchmark.heroDmgPerMinBenchmark;
    sumObjDmg += benchmark.objDmgPerMinBenchmark;

    earlyRoleSum += EARLY_WEIGHTS[roleProfile.role];
    midRoleSum += MID_WEIGHTS[roleProfile.role];
    lateRoleSum += LATE_WEIGHTS[roleProfile.role];
  }

  const avgHeroWinRatePct = Number((sumWr / count).toFixed(1));
  const avgLhPerMin = sumLh / count;
  const avgDeniesPer10 = sumDenies / count;
  const avgKaPer10 = sumKa / count;
  const avgSpm = sumSpm / count;
  const avgHeroDmgPerMin = sumHeroDmg / count;
  const avgObjDmgPerMin = sumObjDmg / count;

  const carryPusherCount = roleCounts.gun_carry + roleCounts.objective_pusher;
  const spiritSideCount = roleCounts.spirit_burst + roleCounts.support_initiator;

  // Phase scores (baseline ~50)
  let earlyScore =
    50 +
    earlyRoleSum / count +
    (avgLhPerMin - 4.0) * 3.0 +
    (avgDeniesPer10 - 3.0) * 1.4 +
    (avgHeroWinRatePct - 50) * 0.6;
  if (roleCounts.support_initiator >= 1 && (roleCounts.assassin_pick + roleCounts.spirit_burst) >= 1) {
    earlyScore += 3;
  }
  if (roleCounts.gun_carry >= 3) {
    earlyScore -= 4;
  }

  let midScore =
    50 +
    midRoleSum / count +
    (avgKaPer10 - 6.0) * 1.8 +
    (avgHeroDmgPerMin - 780) * 0.015 +
    (avgObjDmgPerMin - 240) * 0.025 +
    (avgHeroWinRatePct - 50) * 0.7;
  if (roleCounts.frontline_bruiser >= 1 && roleCounts.support_initiator >= 1) {
    midScore += 5;
  }
  if (carryPusherCount >= 1 && roleCounts.spirit_burst >= 1) {
    midScore += 3;
  }
  if (roleCounts.frontline_bruiser === 0) {
    midScore -= 6;
  }
  if (roleCounts.support_initiator === 0) {
    midScore -= 3;
  }

  let lateScore =
    50 +
    lateRoleSum / count +
    (avgSpm - 1020) * 0.03 +
    (avgHeroDmgPerMin - 780) * 0.015 +
    (avgObjDmgPerMin - 240) * 0.035 +
    (avgHeroWinRatePct - 50) * 0.85;
  if (roleCounts.frontline_bruiser >= 1 && carryPusherCount >= 2) {
    lateScore += 5;
  } else if (roleCounts.frontline_bruiser >= 1 && carryPusherCount >= 1) {
    lateScore += 2.5;
  }
  if (carryPusherCount >= 1 && spiritSideCount >= 1) {
    lateScore += 4;
  }
  if (roleCounts.frontline_bruiser === 0) {
    lateScore -= 7;
  }
  if (carryPusherCount === 0) {
    lateScore -= 5;
  }
  if (roleCounts.assassin_pick + roleCounts.spirit_burst >= 4 && roleCounts.frontline_bruiser === 0) {
    lateScore -= 4;
  }

  // Team balance score (0..100)
  let balanceScore = 58;
  if (roleCounts.frontline_bruiser >= 1) balanceScore += roleCounts.frontline_bruiser <= 2 ? 15 : 10;
  else balanceScore -= 12;

  if (roleCounts.support_initiator >= 1) balanceScore += 10;
  else balanceScore -= 6;

  if (carryPusherCount >= 2) balanceScore += 14;
  else if (carryPusherCount === 1) balanceScore += 9;
  else balanceScore -= 8;

  if (roleCounts.spirit_burst + roleCounts.assassin_pick >= 1) balanceScore += 8;
  balanceScore = Math.max(25, Math.min(98, Math.round(balanceScore)));

  const roleLabels: string[] = [];
  if (roleCounts.frontline_bruiser > 0) roleLabels.push(`フロント${roleCounts.frontline_bruiser}`);
  if (roleCounts.support_initiator > 0) roleLabels.push(`サポート・イニシ${roleCounts.support_initiator}`);
  if (roleCounts.gun_carry > 0) roleLabels.push(`M1キャリー${roleCounts.gun_carry}`);
  if (roleCounts.objective_pusher > 0) roleLabels.push(`プッシャー${roleCounts.objective_pusher}`);
  if (roleCounts.spirit_burst > 0) roleLabels.push(`スピリット${roleCounts.spirit_burst}`);
  if (roleCounts.assassin_pick > 0) roleLabels.push(`アサシン${roleCounts.assassin_pick}`);

  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (roleCounts.frontline_bruiser >= 1 && roleCounts.support_initiator >= 1) {
    strengths.push(
      `前衛(${frontHeroes.slice(0, 2).join('・')})＋起点CC(${supportHeroes.slice(0, 2).join('・')})で集団戦の形が安定`
    );
  } else if (roleCounts.frontline_bruiser >= 1) {
    strengths.push(`前衛(${frontHeroes.slice(0, 2).join('・')})が壁役と仕掛けを担える`);
  }

  if (carryPusherCount >= 2) {
    strengths.push(
      `後半の持続DPS・対物(${carryHeroes.slice(0, 2).join('・')})が厚くオブジェクトを締めやすい`
    );
  } else if (roleCounts.gun_carry >= 1) {
    strengths.push(`終盤キャリー(${carryHeroes[0]})を軸にしたスケーリングあり`);
  }

  if (roleCounts.spirit_burst >= 2) {
    strengths.push(`範囲スピリット火力(${spiritHeroes.slice(0, 2).join('・')})で中盤集団戦の瞬間圧が高い`);
  } else if (roleCounts.assassin_pick >= 2) {
    strengths.push(`遊撃ピックアップ(${pickHeroes.slice(0, 2).join('・')})で序盤から人数差を作りやすい`);
  }

  if (carryPusherCount >= 1 && roleCounts.spirit_burst >= 1) {
    strengths.push('武器・スピリット両面の火力源があり敵が防具で対策しづらい');
  }
  if (avgHeroWinRatePct >= 51.2) {
    strengths.push(`ピック帯の統計勝率平均が高め (${avgHeroWinRatePct.toFixed(1)}%)`);
  }

  if (roleCounts.frontline_bruiser === 0) {
    weaknesses.push('フロントライナー不在で正面からの受け止めとエンゲージ耐性が低い');
  }
  if (roleCounts.support_initiator === 0) {
    weaknesses.push('範囲CC・味方保護の起点が薄く受け身の展開になりやすい');
  }
  if (carryPusherCount === 0) {
    weaknesses.push('純粋な対物・持続銃撃キャリー不足で長引くと詰め切りにくい');
  }
  if (roleCounts.spirit_burst === 0 && roleCounts.support_initiator === 0) {
    weaknesses.push('範囲スピリット火力が薄く物理偏重になりやすい');
  }
  if (roleCounts.gun_carry >= 3) {
    weaknesses.push('スケーリング枠が重なり序盤の主導権争いが重くなりやすい');
  }
  if (avgHeroWinRatePct <= 48.8) {
    weaknesses.push(`ヒーロー統計勝率平均がやや低め (${avgHeroWinRatePct.toFixed(1)}%)`);
  }

  if (strengths.length === 0) {
    strengths.push('ロールが極端に偏らず標準的な立ち回りが可能');
  }
  if (weaknesses.length === 0) {
    weaknesses.push('大きな役割欠損はなく時間帯に応じた連携で勝ち筋を描ける');
  }

  return {
    profile: {
      roleCounts,
      avgHeroWinRatePct,
      earlyScore: Math.round(earlyScore * 10) / 10,
      midScore: Math.round(midScore * 10) / 10,
      lateScore: Math.round(lateScore * 10) / 10,
      balanceScore,
      strengths: strengths.slice(0, 3),
      weaknesses: weaknesses.slice(0, 3),
      roleSummaryText: roleLabels.join(' · '),
    },
    pickHeroes,
    carryHeroes,
    frontHeroes,
    spiritHeroes,
    supportHeroes,
    avgLhPerMin,
    avgDeniesPer10,
    avgKaPer10,
    avgSpm,
    avgHeroDmgPerMin,
    avgObjDmgPerMin,
  };
}

function scoreDiffToPct(diff: number): number {
  const raw = 50 + Math.round(24 * Math.tanh(diff / 14));
  return Math.max(26, Math.min(74, raw));
}

function describePhaseReason(
  phaseKey: 'early' | 'mid' | 'late',
  advantageSide: 'win' | 'loss' | 'even',
  winStats: InternalTeamCompStats,
  lossStats: InternalTeamCompStats
): string {
  const winCounts = winStats.profile.roleCounts;
  const lossCounts = lossStats.profile.roleCounts;

  if (advantageSide === 'even') {
    if (phaseKey === 'early') {
      return '序盤のレーン戦・小規模戦ポテンシャルは両チームほぼ互角。CSとオーブ回収の精度差が鍵。';
    }
    if (phaseKey === 'mid') {
      return '中盤の集団戦・Walker攻防力は拮抗。先手エンゲージを取った側が主導権を握りやすい構図。';
    }
    return '終盤戦のスケール力は五分五分。主力キャリーの生存時間とウルト合わせの質で勝敗が分かれる。';
  }

  const fav = advantageSide === 'win' ? winStats : lossStats;
  const unfav = advantageSide === 'win' ? lossStats : winStats;
  const favLabel = advantageSide === 'win' ? '勝利側' : '敗北側';
  const unfavLabel = advantageSide === 'win' ? '敗北側' : '勝利側';
  const favCounts = fav.profile.roleCounts;
  const unfavCounts = unfav.profile.roleCounts;

  if (phaseKey === 'early') {
    if (favCounts.assassin_pick + favCounts.support_initiator > unfavCounts.assassin_pick + unfavCounts.support_initiator) {
      const names = [...fav.pickHeroes, ...fav.supportHeroes].slice(0, 2).join('・');
      return `${favLabel}は遊撃/起点枠(${names || '序盤型'})が多く、0〜12分のロームと小規模戦で先行しやすい。`;
    }
    if (unfavCounts.gun_carry >= 2) {
      return `${unfavLabel}に序盤スローなM1キャリー枠が多く、立ち上がりは${favLabel}がテンポを握りやすい。`;
    }
    return `${favLabel}のレーン維持・CS指標(${fav.avgLhPerMin.toFixed(1)}/分)と小規模戦力がやや上回る。`;
  }

  if (phaseKey === 'mid') {
    if (unfavCounts.frontline_bruiser === 0 && favCounts.frontline_bruiser >= 1) {
      return `${favLabel}は前衛(${fav.frontHeroes.slice(0, 2).join('・')})が前線を作れる一方、${unfavLabel}はフロントライナー不在で中盤集団戦が苦しい。`;
    }
    if (favCounts.frontline_bruiser >= 1 && favCounts.support_initiator >= 1) {
      return `${favLabel}は前衛＋起点CCの噛み合いが良く、Walker攻防・Mid-Boss周辺の集団戦で優位。`;
    }
    if (favCounts.spirit_burst > unfavCounts.spirit_burst) {
      return `${favLabel}はスピリット範囲火力(${fav.spiritHeroes.slice(0, 2).join('・')})が厚く、2〜3装備帯の集団戦で火力優位。`;
    }
    return `${favLabel}の集団戦関与・統計バランスが上回り、中盤のオブジェクト争奪で主導権を取りやすい。`;
  }

  // Late phase
  if (unfavCounts.frontline_bruiser === 0 && favCounts.frontline_bruiser >= 1) {
    return `${favLabel}が前衛維持とキャリー保護を両立できるのに対し、${unfavLabel}は前衛不在で終盤の一斉交戦が脆い。`;
  }
  const favCarryTotal = favCounts.gun_carry + favCounts.objective_pusher;
  const unfavCarryTotal = unfavCounts.gun_carry + unfavCounts.objective_pusher;
  if (favCarryTotal > unfavCarryTotal) {
    return `${favLabel}は後半キャリー・対物枠(${fav.carryHeroes.slice(0, 2).join('・')})の伸びが大きく、25分以降のDPSと拠点削りで有利。`;
  }
  if (winCounts.frontline_bruiser === 0 && lossCounts.frontline_bruiser === 0) {
    return `両軍とも前衛薄めの火力構成だが、${favLabel}の方が後半スケーリングと統計勝率で上回る。`;
  }
  return `${favLabel}の後半ソウル効率・総合スケール値(${fav.profile.avgHeroWinRatePct.toFixed(1)}%勝率帯)が終盤戦で優位に働く。`;
}

export function computeTeamCompositionAnalysis(
  match: MatchRecord,
  rosterRecords: MatchRecord[] | null | undefined,
  heroStatsMap?: Record<number, HeroCommunityBenchmark> | null
): TeamCompositionAnalysis | null {
  if (!Array.isArray(rosterRecords) || rosterRecords.length === 0) return null;

  const winList = rosterRecords.filter((r) => r.result === 'Win');
  const lossList = rosterRecords.filter((r) => r.result === 'Loss');
  if (winList.length === 0 || lossList.length === 0) return null;

  const winStats = buildTeamCompositionStats(winList, heroStatsMap);
  const lossStats = buildTeamCompositionStats(lossList, heroStatsMap);

  const earlyWinPct = scoreDiffToPct(winStats.profile.earlyScore - lossStats.profile.earlyScore);
  const midWinPct = scoreDiffToPct(winStats.profile.midScore - lossStats.profile.midScore);
  const lateWinPct = scoreDiffToPct(winStats.profile.lateScore - lossStats.profile.lateScore);

  const classifySide = (winPct: number): 'win' | 'loss' | 'even' =>
    winPct >= 53 ? 'win' : winPct <= 47 ? 'loss' : 'even';

  const earlySide = classifySide(earlyWinPct);
  const midSide = classifySide(midWinPct);
  const lateSide = classifySide(lateWinPct);

  const phases: TeamCompositionPhaseAdvantage[] = [
    {
      phaseKey: 'early',
      phaseLabel: '序盤',
      timeRangeLabel: '0〜12分',
      winTeamPct: earlyWinPct,
      lossTeamPct: 100 - earlyWinPct,
      advantageSide: earlySide,
      summaryReason: describePhaseReason('early', earlySide, winStats, lossStats),
    },
    {
      phaseKey: 'mid',
      phaseLabel: '中盤',
      timeRangeLabel: '12〜25分',
      winTeamPct: midWinPct,
      lossTeamPct: 100 - midWinPct,
      advantageSide: midSide,
      summaryReason: describePhaseReason('mid', midSide, winStats, lossStats),
    },
    {
      phaseKey: 'late',
      phaseLabel: '終盤',
      timeRangeLabel: '25分〜',
      winTeamPct: lateWinPct,
      lossTeamPct: 100 - lateWinPct,
      advantageSide: lateSide,
      summaryReason: describePhaseReason('late', lateSide, winStats, lossStats),
    },
  ];

  const overallWinTeamPct = Math.max(
    26,
    Math.min(74, Math.round(earlyWinPct * 0.25 + midWinPct * 0.4 + lateWinPct * 0.35))
  );
  const overallLossTeamPct = 100 - overallWinTeamPct;
  const overallAdvantageSide = classifySide(overallWinTeamPct);

  const playerRecord =
    rosterRecords.find((r) => match.accountId && r.accountId === match.accountId) || match;
  const playerTeamResult: MatchResult = playerRecord.result;

  let overallHeadline = '両チームの構成有利度は試合全体を通じてほぼ互角';
  if (earlySide !== lateSide && earlySide !== 'even' && lateSide !== 'even') {
    const earlyTeamLabel = earlySide === 'win' ? '勝利側' : '敗北側';
    const lateTeamLabel = lateSide === 'win' ? '勝利側' : '敗北側';
    overallHeadline = `時間帯で優劣が反転（序盤は${earlyTeamLabel}優位、終盤は${lateTeamLabel}がスケール逆転）`;
  } else if (overallAdvantageSide === 'win') {
    overallHeadline =
      playerTeamResult === 'Win'
        ? `構成面は自軍（勝利側）が総合 ${overallWinTeamPct}% で有利`
        : `構成面は相手（勝利側）が総合 ${overallWinTeamPct}% で有利`;
  } else if (overallAdvantageSide === 'loss') {
    overallHeadline =
      playerTeamResult === 'Loss'
        ? `構成面は自軍（敗北側）が総合 ${overallLossTeamPct}% で有利も試合を落とした構図`
        : `構成面は相手（敗北側）が総合 ${overallLossTeamPct}% で有利な逆転勝利`;
  }

  return {
    overallWinTeamPct,
    overallLossTeamPct,
    overallAdvantageSide,
    overallHeadline,
    playerTeamResult,
    phases,
    winTeamProfile: winStats.profile,
    lossTeamProfile: lossStats.profile,
  };
}

export function formatLaneLabel(laneId: number | null | undefined): string {
  switch (laneId) {
    case 1:
      return '左レーン (Yellow)';
    case 2:
    case 3:
      return '中央左レーン';
    case 4:
      return '中央レーン (Blue)';
    case 5:
      return '中央右レーン';
    case 6:
      return '右レーン (Green)';
    default:
      return laneId ? `Lane ${laneId}` : 'レーン不明';
  }
}

function getSnapshotAtOrBefore(player: MatchRecord, targetSec: number) {
  const snaps = player.timelineSnapshots;
  if (!Array.isArray(snaps) || snaps.length === 0) return null;
  let best = snaps[0];
  for (const s of snaps) {
    if (s.timeStampS <= targetSec && s.timeStampS >= best.timeStampS) {
      best = s;
    }
  }
  if (best.timeStampS > targetSec) return null;
  return best;
}

export function computeMatchTimelineComparison(
  match: MatchRecord,
  rosterRecords: MatchRecord[] | null | undefined
): MatchTimelineSummary | null {
  if (!Array.isArray(rosterRecords) || rosterRecords.length === 0) return null;

  const winList = rosterRecords.filter((r) => r.result === 'Win');
  const lossList = rosterRecords.filter((r) => r.result === 'Loss');
  if (winList.length === 0 || lossList.length === 0) return null;

  const tsSet = new Set<number>();
  for (const r of rosterRecords) {
    for (const s of r.timelineSnapshots || []) {
      if (s.timeStampS > 0) tsSet.add(s.timeStampS);
    }
  }
  const timestamps = [...tsSet].sort((a, b) => a - b);
  if (timestamps.length === 0) return null;

  const playerRecord =
    rosterRecords.find((r) => match.accountId && r.accountId === match.accountId) || match;
  const laneEnemies = playerRecord.assignedLane
    ? rosterRecords.filter(
        (r) => r.result !== playerRecord.result && r.assignedLane === playerRecord.assignedLane
      )
    : [];

  const points: MatchTimelinePoint[] = [];
  for (const ts of timestamps) {
    const winSnaps = winList.map((r) => getSnapshotAtOrBefore(r, ts)).filter(Boolean);
    const lossSnaps = lossList.map((r) => getSnapshotAtOrBefore(r, ts)).filter(Boolean);
    if (winSnaps.length === 0 || lossSnaps.length === 0) continue;

    const winTeamSouls = winSnaps.reduce((acc, s) => acc + (s?.netWorth || 0), 0);
    const lossTeamSouls = lossSnaps.reduce((acc, s) => acc + (s?.netWorth || 0), 0);

    const pSnap = getSnapshotAtOrBefore(playerRecord, ts);
    const oppSnaps = laneEnemies.map((r) => getSnapshotAtOrBefore(r, ts)).filter(Boolean);
    const laneOppAvgSouls =
      oppSnaps.length > 0
        ? Math.round(oppSnaps.reduce((acc, s) => acc + (s?.netWorth || 0), 0) / oppSnaps.length)
        : null;

    points.push({
      timeStampS: ts,
      minuteLabel: `${Math.round(ts / 60)}分`,
      winTeamSouls,
      lossTeamSouls,
      winLeadSouls: winTeamSouls - lossTeamSouls,
      playerSouls: pSnap ? pSnap.netWorth : null,
      laneOppAvgSouls,
    });
  }

  // Append final match totals if last snapshot is >30s before match end
  const lastPoint = points[points.length - 1];
  const endSec = Math.max(60, Math.round(match.durationSec || 0));
  if (!lastPoint || endSec - lastPoint.timeStampS >= 30) {
    const winFinal = winList.reduce((acc, r) => acc + (r.souls || 0), 0);
    const lossFinal = lossList.reduce((acc, r) => acc + (r.souls || 0), 0);
    const laneOppFinal =
      laneEnemies.length > 0
        ? Math.round(laneEnemies.reduce((acc, r) => acc + (r.souls || 0), 0) / laneEnemies.length)
        : null;
    points.push({
      timeStampS: endSec,
      minuteLabel: '終了',
      winTeamSouls: winFinal,
      lossTeamSouls: lossFinal,
      winLeadSouls: winFinal - lossFinal,
      playerSouls: playerRecord.souls || 0,
      laneOppAvgSouls: laneOppFinal,
    });
  }

  if (points.length === 0) return null;

  let maxWinPoint = points[0];
  let maxLossPoint = points[0];
  for (const pt of points) {
    if (pt.winLeadSouls > maxWinPoint.winLeadSouls) maxWinPoint = pt;
    if (pt.winLeadSouls < maxLossPoint.winLeadSouls) maxLossPoint = pt;
  }

  const maxWinLeadSouls = Math.max(0, maxWinPoint.winLeadSouls);
  const maxLossLeadSouls = Math.max(0, -maxLossPoint.winLeadSouls);

  let comebackSummary = '';
  const flipPoint = points.find((pt, idx) => idx > 0 && points[idx - 1].winLeadSouls < 0 && pt.winLeadSouls >= 0);
  if (maxLossLeadSouls >= 2500 && flipPoint) {
    comebackSummary = `${maxLossPoint.minuteLabel}頃は敗北側が最大 +${maxLossLeadSouls.toLocaleString()} ソウル先行していましたが、${flipPoint.minuteLabel}付近で勝利側が逆転しました。`;
  } else if (maxWinLeadSouls > 0) {
    const earlyPt = points.find((p) => p.timeStampS >= 540) || points[0];
    if (earlyPt.winLeadSouls >= 1500) {
      comebackSummary = `${earlyPt.minuteLabel}時点で勝利側が +${earlyPt.winLeadSouls.toLocaleString()} の先行を作り、終盤にかけて最大 +${maxWinLeadSouls.toLocaleString()} 差まで広げました。`;
    } else {
      comebackSummary = `序盤は接戦で推移したのち、勝利側が最大 +${maxWinLeadSouls.toLocaleString()} ソウル差（${maxWinPoint.minuteLabel}）をつけて試合を決めました。`;
    }
  } else {
    comebackSummary = '両チームが終盤まで拮抗したソウル推移で進みました。';
  }

  return {
    points,
    maxWinLeadSouls,
    maxWinLeadMinute: maxWinPoint.minuteLabel,
    maxLossLeadSouls,
    maxLossLeadMinute: maxLossPoint.minuteLabel,
    comebackSummary,
  };
}

export function computeLaneMatchupComparison(
  match: MatchRecord,
  rosterRecords: MatchRecord[] | null | undefined
): LaneMatchupSummary | null {
  if (!Array.isArray(rosterRecords) || rosterRecords.length === 0) return null;

  const playerRecord =
    rosterRecords.find((r) => match.accountId && r.accountId === match.accountId) || match;
  const laneId = playerRecord.assignedLane;
  if (!laneId) return null;

  const alliesRaw = rosterRecords.filter(
    (r) => r.result === playerRecord.result && r.assignedLane === laneId
  );
  const enemiesRaw = rosterRecords.filter(
    (r) => r.result !== playerRecord.result && r.assignedLane === laneId
  );
  if (alliesRaw.length === 0 || enemiesRaw.length === 0) return null;

  // Target first Guardian fall window if known (300..1080s), else 9-12 min laning benchmark (prefer 720s -> 540s -> latest <= 720s)
  const sampleSnaps = (playerRecord.timelineSnapshots || []).map((s) => s.timeStampS);
  const firstGuardianFallSec =
    typeof playerRecord.firstGuardianFallSec === 'number' &&
    playerRecord.firstGuardianFallSec >= 300 &&
    playerRecord.firstGuardianFallSec <= 1080
      ? playerRecord.firstGuardianFallSec
      : null;

  let targetSec = 600;
  if (firstGuardianFallSec !== null && sampleSnaps.length > 0) {
    const capSec = Math.min(900, firstGuardianFallSec + 30);
    const eligible = sampleSnaps.filter((t) => t >= 180 && t <= capSec).sort((a, b) => b - a);
    targetSec = eligible[0] || sampleSnaps[0];
  } else {
    targetSec = sampleSnaps.includes(720)
      ? 720
      : sampleSnaps.includes(540)
        ? 540
        : sampleSnaps.filter((t) => t <= 720).sort((a, b) => b - a)[0] ||
          sampleSnaps[0] ||
          600;
  }
  const snapshotMinuteLabel = `${Math.round(targetSec / 60)}分時点`;

  const toRow = (r: MatchRecord): LaneMatchupPlayerRow => {
    const snap = getSnapshotAtOrBefore(r, targetSec);
    const hasGoldBreakdown = snap && typeof snap.goldLaneCreep === 'number';
    const laneCreepOrbSouls10m = hasGoldBreakdown
      ? (snap.goldLaneCreep || 0) + (snap.goldLaneCreepOrbs || 0)
      : null;
    const neutralSouls10m = hasGoldBreakdown
      ? (snap.goldNeutralCreep || 0) + (snap.goldNeutralCreepOrbs || 0)
      : null;
    const neutralKills10m = snap && typeof snap.neutralKills === 'number' ? snap.neutralKills : null;
    const playerKillSouls10m = snap && typeof snap.goldPlayer === 'number' ? snap.goldPlayer : null;
    const deniedSouls10m = snap && typeof snap.goldDenied === 'number' ? snap.goldDenied : null;

    return {
      accountId: r.accountId || r.id,
      heroId: r.heroId,
      hero: r.hero,
      personaName: r.personaName,
      result: r.result,
      isCurrent: Boolean(playerRecord.accountId && r.accountId === playerRecord.accountId),
      souls10m: snap ? snap.netWorth : r.souls,
      lh10m: snap ? snap.creepKills : r.lastHits,
      denies10m: snap ? snap.denies : r.denies,
      kills10m: snap ? snap.kills : r.kills,
      deaths10m: snap ? snap.deaths : r.deaths,
      finalSouls: r.souls,
      laneCreepOrbSouls10m,
      neutralSouls10m,
      neutralKills10m,
      playerKillSouls10m,
      deniedSouls10m,
    };
  };

  const allies = alliesRaw
    .map(toRow)
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.souls10m - a.souls10m);
  const enemies = enemiesRaw.map(toRow).sort((a, b) => b.souls10m - a.souls10m);

  const allySouls10m = allies.reduce((s, r) => s + r.souls10m, 0);
  const enemySouls10m = enemies.reduce((s, r) => s + r.souls10m, 0);
  const soulDiff10m = allySouls10m - enemySouls10m;

  const hasLaneBreakdown =
    allies.every((r) => typeof r.laneCreepOrbSouls10m === 'number') &&
    enemies.every((r) => typeof r.laneCreepOrbSouls10m === 'number');
  const allyLaneOrbSouls = hasLaneBreakdown
    ? allies.reduce((s, r) => s + (r.laneCreepOrbSouls10m || 0), 0)
    : null;
  const enemyLaneOrbSouls = hasLaneBreakdown
    ? enemies.reduce((s, r) => s + (r.laneCreepOrbSouls10m || 0), 0)
    : null;
  const laneOrbDiff =
    allyLaneOrbSouls !== null && enemyLaneOrbSouls !== null
      ? allyLaneOrbSouls - enemyLaneOrbSouls
      : null;
  const allyNeutralKills = allies.some((r) => typeof r.neutralKills10m === 'number')
    ? allies.reduce((s, r) => s + (r.neutralKills10m || 0), 0)
    : null;
  const enemyNeutralKills = enemies.some((r) => typeof r.neutralKills10m === 'number')
    ? enemies.reduce((s, r) => s + (r.neutralKills10m || 0), 0)
    : null;
  const allyKillSouls = allies.some((r) => typeof r.playerKillSouls10m === 'number')
    ? allies.reduce((s, r) => s + (r.playerKillSouls10m || 0), 0)
    : null;
  const enemyKillSouls = enemies.some((r) => typeof r.playerKillSouls10m === 'number')
    ? enemies.reduce((s, r) => s + (r.playerKillSouls10m || 0), 0)
    : null;

  const allyKills = allies.reduce((s, r) => s + r.kills10m, 0);
  const enemyKills = enemies.reduce((s, r) => s + r.kills10m, 0);

  let verdict: 'win' | 'even' | 'loss' = 'even';
  let verdictLabel = 'レーン互角';
  if (soulDiff10m >= 1100 || (soulDiff10m >= 500 && allyKills > enemyKills)) {
    verdict = 'win';
    verdictLabel = 'レーン優勢';
  } else if (soulDiff10m <= -1100 || (soulDiff10m <= -500 && enemyKills > allyKills)) {
    verdict = 'loss';
    verdictLabel = 'レーン劣勢';
  }

  const laneLabel = formatLaneLabel(laneId);
  const allyCs = allies.reduce((s, r) => s + r.lh10m, 0);
  const enemyCs = enemies.reduce((s, r) => s + r.lh10m, 0);
  const diffStr = soulDiff10m >= 0 ? `+${soulDiff10m.toLocaleString()}` : soulDiff10m.toLocaleString();
  const towerSuffix = firstGuardianFallSec ? `（1stタワー ${formatSecondsMMSS(firstGuardianFallSec)}直前）` : '';

  let summaryText = '';
  if (
    verdict === 'loss' &&
    laneOrbDiff !== null &&
    Math.abs(laneOrbDiff) <= 750 &&
    enemyKillSouls !== null &&
    allyKillSouls !== null &&
    enemyKillSouls - allyKillSouls >= 1000
  ) {
    const pureStr = laneOrbDiff >= 0 ? `+${laneOrbDiff.toLocaleString()}` : laneOrbDiff.toLocaleString();
    summaryText = `${snapshotMinuteLabel}${towerSuffix}の${laneLabel}対決は総ソウル（中立・キル込）で ${diffStr} ですが、中立・キル除外の純レーン+オーブ差は ${pureStr} と互角です（敵のキル収入 +${(enemyKillSouls - allyKillSouls).toLocaleString()} が総ソウル差の主因）。`;
  } else if (verdict === 'win') {
    summaryText = `${snapshotMinuteLabel}${towerSuffix}の${laneLabel}対決で ${diffStr} ソウル（CS ${allyCs} vs ${enemyCs}）とレーン主導権を握りました。`;
  } else if (verdict === 'loss') {
    summaryText = `${snapshotMinuteLabel}${towerSuffix}の${laneLabel}対決で ${diffStr} ソウル（CS ${allyCs} vs ${enemyCs}）と対面組に先行を許しました。`;
  } else {
    summaryText = `${snapshotMinuteLabel}${towerSuffix}の${laneLabel}対決は ${diffStr} ソウル（CS ${allyCs} vs ${enemyCs}）でほぼ互角の立ち上がりでした。`;
  }

  return {
    laneId,
    laneLabel,
    snapshotMinuteLabel,
    firstGuardianFallSec,
    verdict,
    verdictLabel,
    allySouls10m,
    enemySouls10m,
    soulDiff10m,
    allyLaneOrbSouls,
    enemyLaneOrbSouls,
    laneOrbDiff,
    allyNeutralKills,
    enemyNeutralKills,
    allyKillSouls,
    enemyKillSouls,
    allies,
    enemies,
    summaryText,
  };
}

export function computeBuildTimeline(m: MatchRecord): BuildTimelineSummary {
  const raw = Array.isArray(m.items) ? m.items : [];
  const normalized: BuildTimelineItem[] = [];

  for (const entry of raw) {
    const meta = normalizeBuildItemForEval(entry);
    if (!meta) continue;
    const status: BuildTimelineItem['status'] = meta.sold
      ? meta.upgraded
        ? 'upgraded'
        : 'sold'
      : 'active';
    normalized.push({
      itemId: meta.id,
      name: meta.name,
      slot: meta.slot,
      tier: meta.tier,
      cost: meta.isBroker ? 0 : meta.cost,
      buyTimeS: meta.buyTimeS,
      soldTimeS: meta.soldTimeS,
      status,
      isActive: meta.isActive,
      isBroker: meta.isBroker || undefined,
    });
  }

  const hasTimestamps = normalized.some((it) => typeof it.buyTimeS === 'number' && it.buyTimeS >= 0);

  const sorted = [...normalized].sort((a, b) => {
    const ta = typeof a.buyTimeS === 'number' ? a.buyTimeS : Number.MAX_SAFE_INTEGER;
    const tb = typeof b.buyTimeS === 'number' ? b.buyTimeS : Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    return a.cost - b.cost;
  });

  const milestones: { label: string; timeS: number; itemName: string }[] = [];
  if (hasTimestamps) {
    const firstT2 = sorted.find((it) => !it.isBroker && typeof it.buyTimeS === 'number' && (it.tier === 2 || it.cost === 1600));
    const firstT3 = sorted.find((it) => !it.isBroker && typeof it.buyTimeS === 'number' && (it.tier === 3 || it.cost === 3200));
    const firstT4 = sorted.find((it) => !it.isBroker && typeof it.buyTimeS === 'number' && (it.tier === 4 || it.cost >= 6400));
    if (firstT2 && firstT2.buyTimeS !== null) {
      milestones.push({ label: '初Tier2 (1,600)', timeS: firstT2.buyTimeS, itemName: firstT2.name });
    }
    if (firstT3 && firstT3.buyTimeS !== null) {
      milestones.push({ label: '初Tier3 (3,200)', timeS: firstT3.buyTimeS, itemName: firstT3.name });
    }
    if (firstT4 && firstT4.buyTimeS !== null) {
      milestones.push({ label: '初Tier4 (6,400)', timeS: firstT4.buyTimeS, itemName: firstT4.name });
    }
  }

  const buckets: Record<BuildTimelinePhase['phase'], BuildTimelineItem[]> = {
    early: [],
    mid: [],
    late: [],
    unknown: [],
  };

  for (const it of sorted) {
    if (it.buyTimeS === null || it.buyTimeS < 0) {
      buckets.unknown.push(it);
    } else if (it.buyTimeS < 600) {
      buckets.early.push(it);
    } else if (it.buyTimeS < 1200) {
      buckets.mid.push(it);
    } else {
      buckets.late.push(it);
    }
  }

  const phases: BuildTimelinePhase[] = [];
  if (buckets.early.length > 0) {
    phases.push({ phase: 'early', label: '序盤レーン期 (0:00〜9:59)', items: buckets.early });
  }
  if (buckets.mid.length > 0) {
    phases.push({ phase: 'mid', label: '中盤スパイク・小規模戦期 (10:00〜19:59)', items: buckets.mid });
  }
  if (buckets.late.length > 0) {
    phases.push({ phase: 'late', label: '終盤・決戦ビルド期 (20:00〜)', items: buckets.late });
  }
  if (buckets.unknown.length > 0) {
    phases.push({
      phase: 'unknown',
      label: hasTimestamps ? '時刻未記録アイテム' : '購入順序データ (時刻未収録)',
      items: buckets.unknown,
    });
  }

  return {
    hasTimestamps,
    totalEvents: sorted.length,
    milestones,
    phases,
  };
}

interface EnemyCounterCandidate {
  itemId?: number;
  name: string;
  ownedMatch: RegExp;
  cost: number;
  category: 'weapon' | 'vitality' | 'spirit';
  reason: string;
  roleWeights: Partial<Record<HeroRoleKey, number>>;
}

interface EnemyThreatRule {
  id: string;
  threatTitle: string;
  itemPattern: RegExp;
  heroPattern?: RegExp;
  minEnemyHealing?: number;
  minEnemyDpm?: number;
  counters: EnemyCounterCandidate[];
}

const ENEMY_THREAT_RULES: EnemyThreatRule[] = [
  {
    id: 'sustain',
    threatTitle: '敵チームのサステイン・吸血・回復構成',
    itemPattern: /lifesteal|leech|vampiric|fortitude|rescue beam|healing booster|healing rite|healing tempo|radiant regeneration|restorative|siphon|infuser|ヒール|リーチ|ライフスティール|レスキュービーム|吸血/i,
    heroPattern: /abrams|nurse harrow|lady geist|victor|infernus|shiv|mcginnis|エイブラムス|ナース・ハロウ|レディ・ガイスト|インフェルナス/i,
    minEnemyHealing: 12000,
    counters: [
      {
        itemId: 3696726732,
        name: 'トキシックバレット (Toxic Bullets)',
        ownedMatch: /toxic bullets|トキシックバレット/i,
        cost: 3200,
        category: 'weapon',
        reason: '武器枠から銃撃で出血＆回復阻害-55%を継続付与でき、M1キャリーの火力を落とさず回復を止められる',
        roleWeights: { gun_carry: 32, objective_pusher: 28, assassin_pick: 20, frontline_bruiser: 12, spirit_burst: 6, support_initiator: 6 },
      },
      {
        itemId: 2603935618,
        name: 'ヒールベイン (Healbane)',
        ownedMatch: /healbane|ヒールベイン/i,
        cost: 1600,
        category: 'vitality',
        reason: 'スキル命中で回復効果-40%を付与でき、1,600ソウルから最も手軽に回復構成を止められる',
        roleWeights: { frontline_bruiser: 24, spirit_burst: 24, support_initiator: 26, assassin_pick: 18, gun_carry: 10, objective_pusher: 10 },
      },
      {
        itemId: 3144988365,
        name: 'ディケイ (Decay)',
        ownedMatch: /decay|ディケイ/i,
        cost: 3200,
        category: 'spirit',
        reason: '任意の対象に回復阻害-55%＋割合HPダメージを与え、吸血ファイターやヒーラーの粘りを潰せる',
        roleWeights: { spirit_burst: 30, support_initiator: 26, assassin_pick: 22, frontline_bruiser: 22, objective_pusher: 12, gun_carry: 8 },
      },
      {
        itemId: 2037039379,
        name: 'インヒビター (Inhibitor)',
        ownedMatch: /inhibitor|インヒビター/i,
        cost: 6400,
        category: 'vitality',
        reason: '通常射撃だけで回復-40%と敵与ダメージ-30%を同時に撒け、終盤の持久戦を制しやすい',
        roleWeights: { frontline_bruiser: 24, gun_carry: 22, objective_pusher: 22, support_initiator: 14, assassin_pick: 14, spirit_burst: 10 },
      },
      {
        itemId: 3884003354,
        name: 'クリップリングショット (Crippling Headshot)',
        ownedMatch: /crippling headshot|クリップリング/i,
        cost: 6400,
        category: 'weapon',
        reason: 'HSで敵の弾＆スピリット耐性-16%と回復阻害-40%を同時付与し、硬いサステイン前衛を味方ごと溶かせる',
        roleWeights: { gun_carry: 24, assassin_pick: 22, objective_pusher: 18, frontline_bruiser: 10, spirit_burst: 6, support_initiator: 6 },
      },
      {
        itemId: 343572757,
        name: 'スピリットバーン (Spirit Burn)',
        ownedMatch: /spirit burn|スピリットバーン/i,
        cost: 6400,
        category: 'spirit',
        reason: 'スキル大ダメージと同時に範囲回復阻害-70%を発動でき、集団戦の回復軸を一気に崩せる',
        roleWeights: { spirit_burst: 26, support_initiator: 18, frontline_bruiser: 14, assassin_pick: 14, objective_pusher: 10, gun_carry: 4 },
      },
    ],
  },
  {
    id: 'bullet_carry',
    threatTitle: '敵チームのM1キャリー・高DPS銃撃脅威',
    itemPattern: /ricochet|glass cannon|frenzy|lucky shot|crippling headshot|burst fire|sharpshooter|tesla bullets|pristine emblem|weighted shots|silencer|spellslinger|armor piercer|リコシェ|グラスキャノン|フレンジー|ラッキーショット|バーストファイア/i,
    heroPattern: /haze|wraith|warden|infernus|vindicta|grey talon|vyper|mirage|ヘイズ|レイス|ウォーデン|ヴィンディクタ|ミラージュ/i,
    minEnemyDpm: 720,
    counters: [
      {
        itemId: 1378931225,
        name: 'メタルスキン (Metal Skin)',
        ownedMatch: /metal skin|メタルスキン/i,
        cost: 3200,
        category: 'vitality',
        reason: '発動中の弾丸ダメージを完全に無効化でき、敵M1キャリーのウルトやフォーカスをやり過ごせる',
        roleWeights: { frontline_bruiser: 28, spirit_burst: 20, support_initiator: 20, assassin_pick: 16, objective_pusher: 14, gun_carry: 12 },
      },
      {
        itemId: 2061878743,
        name: 'ディスアームヘックス (Disarming Hex)',
        ownedMatch: /disarming hex|ディスアーム/i,
        cost: 3200,
        category: 'spirit',
        reason: '対象の通常射撃を完全に封じつつ弾耐性も低下させるため、スピリット・支援枠が敵ガンキャリーを安全に無力化できる',
        roleWeights: { spirit_burst: 28, support_initiator: 30, assassin_pick: 24, objective_pusher: 18, frontline_bruiser: 16, gun_carry: 10 },
      },
      {
        itemId: 3491236900,
        name: 'プレイテッドアーマー (Plated Armor)',
        ownedMatch: /plated armor|プレイテッド/i,
        cost: 6400,
        category: 'vitality',
        reason: '通常射撃のダメージと追加オンヒット効果を確率で無効化・大幅軽減し、銃ビルド全般への最終防具になる',
        roleWeights: { frontline_bruiser: 26, gun_carry: 22, objective_pusher: 20, spirit_burst: 14, support_initiator: 14, assassin_pick: 12 },
      },
      {
        itemId: 710436191,
        name: 'コンデンサー (Capacitor)',
        ownedMatch: /capacitor|コンデンサー/i,
        cost: 6400,
        category: 'weapon',
        reason: '武器枠を伸ばしつつ敵のFrenzy/強化バフと機動力を剥がせるため、ガンキャリー同士の撃ち合い主導権を奪える',
        roleWeights: { gun_carry: 30, objective_pusher: 26, assassin_pick: 22, frontline_bruiser: 12, spirit_burst: 6, support_initiator: 6 },
      },
      {
        itemId: 1925087134,
        name: 'サプレッサー (Suppressor)',
        ownedMatch: /suppressor|サプレッサー/i,
        cost: 1600,
        category: 'spirit',
        reason: '1,600枠からスキル命中で敵の連射速度-30%をばら撒け、攻撃的に立ち回りながら銃DPSを大きく削げる',
        roleWeights: { spirit_burst: 24, support_initiator: 24, frontline_bruiser: 16, objective_pusher: 14, assassin_pick: 14, gun_carry: 8 },
      },
      {
        itemId: 3361075077,
        name: 'リターンファイア (Return Fire)',
        ownedMatch: /return fire|リターンファイア/i,
        cost: 1600,
        category: 'vitality',
        reason: '1,600枠で被弾時に弾ダメージを反射し、連射系キャリーに撃ち合いを躊躇させられる',
        roleWeights: { frontline_bruiser: 22, support_initiator: 14, objective_pusher: 12, spirit_burst: 10, gun_carry: 8, assassin_pick: 8 },
      },
      {
        itemId: 1250307611,
        name: 'ジャガーノート (Juggernaut)',
        ownedMatch: /juggernaut|ジャガーノート/i,
        cost: 6400,
        category: 'vitality',
        reason: '敵の連射速度-40%オーラと高い移動速度により、最前線に張り付きながら敵ガンキャリーのDPSを激減させられる',
        roleWeights: { frontline_bruiser: 24, objective_pusher: 14, support_initiator: 14, gun_carry: 10, spirit_burst: 8, assassin_pick: 8 },
      },
    ],
  },
  {
    id: 'spirit_burst',
    threatTitle: '敵チームのスピリットバースト・スキル火力脅威',
    itemPattern: /boundless spirit|escalating exposure|echo shard|refresher|surge of power|improved spirit|spirit burn|tankbuster|tank buster|mystic reverb|torment pulse|バウンドレス|エスカレーティング|エコーシャード|リフレッシャー|サージオブパワー/i,
    heroPattern: /seven|lash|pocket|lady geist|calico|bebop|yamato|セブン|ラッシュ|ポケット|キャリコ|ビバップ|ヤマト/i,
    minEnemyDpm: 720,
    counters: [
      {
        itemId: 1113837674,
        name: 'サイレンサー (Silencer)',
        ownedMatch: /silencer|サイレンサー/i,
        cost: 6400,
        category: 'weapon',
        reason: '武器枠を伸ばしながら敵のスキル発動とスピリット火力を封じ、M1キャリーがスキル職を先に落とし切れる',
        roleWeights: { gun_carry: 32, objective_pusher: 28, assassin_pick: 24, frontline_bruiser: 12, spirit_burst: 6, support_initiator: 6 },
      },
      {
        itemId: 619484391,
        name: 'サイレンスウェーブ (Silence Wave)',
        ownedMatch: /silence wave|silence glyph|サイレンスウェーブ/i,
        cost: 3200,
        category: 'spirit',
        reason: '敵のスキル連打とスピリット倍率を遮断してバーストコンボを強制停止させられる',
        roleWeights: { spirit_burst: 30, support_initiator: 28, assassin_pick: 24, frontline_bruiser: 16, objective_pusher: 14, gun_carry: 10 },
      },
      {
        itemId: 1955841979,
        name: 'スペルブレイカー (Spellbreaker)',
        ownedMatch: /spellbreaker|スペルブレイカー/i,
        cost: 6400,
        category: 'vitality',
        reason: '高威力のスキル被弾を大幅カットしつつ状態異常耐性も得られるため、スピリットバースト即死を防げる',
        roleWeights: { frontline_bruiser: 26, gun_carry: 22, objective_pusher: 22, assassin_pick: 16, support_initiator: 16, spirit_burst: 14 },
      },
      {
        itemId: 1414025773,
        name: 'カウンタースペル (Counterspell)',
        ownedMatch: /counterspell|カウンタースペル/i,
        cost: 3200,
        category: 'vitality',
        reason: 'パリィで敵の核となるウルトや高倍率スキルを無効化＋自己回復に転換でき、スキル構成に非常に強い',
        roleWeights: { frontline_bruiser: 22, assassin_pick: 24, spirit_burst: 20, objective_pusher: 16, gun_carry: 14, support_initiator: 14 },
      },
      {
        itemId: 3028234315,
        name: 'ウィッチメイル (Witchmail)',
        ownedMatch: /witchmail|ウィッチメイル/i,
        cost: 6400,
        category: 'vitality',
        reason: 'スピリット被弾のたびに自身のCDが短縮され反撃回転が上がるため、耐久ファイターやスキル支援と好相性',
        roleWeights: { frontline_bruiser: 24, support_initiator: 20, spirit_burst: 16, objective_pusher: 10, assassin_pick: 10, gun_carry: 6 },
      },
    ],
  },
  {
    id: 'hard_cc',
    threatTitle: '敵チームのハードCC・デバフ／範囲ウルト脅威',
    itemPattern: /knockdown|curse|cursed relic|phantom strike|slowing hex|silence|capacitor|focus lens|ノックダウン|カース|呪いの遺物|スロウヘックス/i,
    heroPattern: /dynamo|lash|mo & krill|warden|wraith|abrams|seven|haze|ダイナモ|ラッシュ|モー&クリル|ウォーデン|レイス/i,
    counters: [
      {
        name: 'デバフリムーバー (Debuff Remover)',
        ownedMatch: /debuff remover|デバフリムーバー/i,
        cost: 3200,
        category: 'vitality',
        reason: 'スタン以外の拘束・スロウ・沈黙・継続ダメージを即解除しつつ移動速度を上げられるコスパ最高の自衛枠',
        roleWeights: { gun_carry: 26, objective_pusher: 26, support_initiator: 24, frontline_bruiser: 22, assassin_pick: 20, spirit_burst: 20 },
      },
      {
        itemId: 3357231760,
        name: 'アンストッパブル (Unstoppable)',
        ownedMatch: /unstoppable|アンストッパブル/i,
        cost: 6400,
        category: 'vitality',
        reason: '発動中すべてのスタン・ノックアップ・サイレンスを無効化し、敵の範囲ウルト下でも確実に動ける',
        roleWeights: { frontline_bruiser: 28, spirit_burst: 26, gun_carry: 24, objective_pusher: 20, assassin_pick: 18, support_initiator: 18 },
      },
      {
        itemId: 3270001687,
        name: 'ワープストーン (Warp Stone)',
        ownedMatch: /warp stone|ワープストーン/i,
        cost: 3200,
        category: 'vitality',
        reason: '範囲ウルトや捕獲スキルを見た瞬間にブリンク＋弾耐性+30%で射程外へ離脱できる',
        roleWeights: { objective_pusher: 24, assassin_pick: 24, gun_carry: 22, frontline_bruiser: 18, spirit_burst: 18, support_initiator: 18 },
      },
      {
        itemId: 2533252781,
        name: 'エーテリアルシフト (Ethereal Shift)',
        ownedMatch: /ethereal shift|エーテリアルシフト/i,
        cost: 6400,
        category: 'spirit',
        reason: 'スピリット火力を伸ばしながら無敵時間を作り、敵の範囲ウルト・フォーカスを丸ごとやり過ごせる',
        roleWeights: { spirit_burst: 28, support_initiator: 22, assassin_pick: 18, objective_pusher: 12, frontline_bruiser: 10, gun_carry: 6 },
      },
      {
        itemId: 1113837674,
        name: 'サイレンサー (Silencer)',
        ownedMatch: /silencer|サイレンサー/i,
        cost: 6400,
        category: 'weapon',
        reason: '敵のエンゲージ役が追撃CCやウルトを繋ぐ前に武器攻撃でサイレンス状態にし、反転の起点を作れる',
        roleWeights: { gun_carry: 24, objective_pusher: 22, assassin_pick: 20, frontline_bruiser: 10, spirit_burst: 6, support_initiator: 6 },
      },
    ],
  },
  {
    id: 'mobility_dive',
    threatTitle: '敵チームの高機動力・ダイブ／逃走脅威',
    itemPattern: /warp stone|majestic leap|magic carpet|veil walker|shadow weave|fleetfoot|superior stamina|ワープストーン|マジェスティック|マジックカーペット|ベールウォーカー|フリートフット/i,
    heroPattern: /calico|lash|pocket|vyper|mina|billy|haze|キャリコ|ラッシュ|ポケット|ヴァイパー|ヘイズ/i,
    counters: [
      {
        itemId: 710436191,
        name: 'コンデンサー (Capacitor)',
        ownedMatch: /capacitor|コンデンサー/i,
        cost: 6400,
        category: 'weapon',
        reason: '武器火力を落とさずに高機動ダイバーの移動バフ・スタミナ効率・シールドを即時剥離して逃がさない',
        roleWeights: { gun_carry: 32, objective_pusher: 28, assassin_pick: 22, frontline_bruiser: 12, spirit_burst: 6, support_initiator: 6 },
      },
      {
        itemId: 1813726886,
        name: 'スローヘックス (Slowing Hex)',
        ownedMatch: /slowing hex|スロウヘックス/i,
        cost: 1600,
        category: 'spirit',
        reason: '移動スキルを封じながらスロウを付与でき、1,600ソウルで高機動ヒーローの逃げ足を止められる',
        roleWeights: { spirit_burst: 28, support_initiator: 28, assassin_pick: 24, frontline_bruiser: 18, objective_pusher: 16, gun_carry: 10 },
      },
      {
        itemId: 1254091416,
        name: 'ノックダウン (Knockdown)',
        ownedMatch: /knockdown|ノックダウン/i,
        cost: 3200,
        category: 'spirit',
        reason: '2秒後の確定スタンで飛翔中・ウルト詠唱中の敵を叩き落とし、ダイブ勢を返り討ちにできる',
        roleWeights: { support_initiator: 30, spirit_burst: 24, frontline_bruiser: 22, objective_pusher: 18, assassin_pick: 16, gun_carry: 12 },
      },
      {
        itemId: 1371725689,
        name: 'ファントムストライク (Phantom Strike)',
        ownedMatch: /phantom strike|ファントムストライク/i,
        cost: 6400,
        category: 'vitality',
        reason: '高機動の敵へ瞬時に張り付いて武装解除＆スロウを叩き込み、前衛・アサシンが逃走を許さず捉えられる',
        roleWeights: { frontline_bruiser: 28, assassin_pick: 26, objective_pusher: 14, gun_carry: 10, spirit_burst: 8, support_initiator: 8 },
      },
      {
        itemId: 2617435668,
        name: '呪いの遺物 (Cursed Relic)',
        ownedMatch: /curse|cursed relic|呪いの遺物|カース/i,
        cost: 6400,
        category: 'spirit',
        reason: 'スキル・アイテム・移動すべてを封じるため、Warp Stoneや無敵枠で逃げるキャリーを逃がさず落とせる',
        roleWeights: { spirit_burst: 24, assassin_pick: 24, support_initiator: 22, frontline_bruiser: 16, objective_pusher: 14, gun_carry: 10 },
      },
    ],
  },
];

export function analyzeEnemyTeamCounters(
  match: MatchRecord,
  rosterRecords: MatchRecord[] | null | undefined,
  diagInput?: MatchEvaluation,
  heroItemStats?: HeroItemStatsSnapshot | null,
  itemMap?: Record<string, ItemDictionaryEntry> | null
): EnemyThreatRecommendation[] {
  if (!Array.isArray(rosterRecords) || rosterRecords.length === 0) return [];

  const myRecord =
    rosterRecords.find((r) => match.accountId && r.accountId === match.accountId) || match;
  const enemies = rosterRecords.filter((r) => r.result !== myRecord.result);
  if (enemies.length === 0) return [];

  const diag = diagInput || evaluateMatch(myRecord, null, rosterRecords);
  const myHeroId = resolveBuiltinHeroId(myRecord.heroId, myRecord.hero);
  const myRole = diag.heroRole.role;
  const mins = getDurationMinutesFloat(myRecord);

  // Detect player's primary slot leaning so recommended counters harmonize with their build
  const myActiveItems = (Array.isArray(myRecord.items) ? myRecord.items : []).filter(
    (it) => !(typeof it === 'object' && it.sold)
  );
  const ownedNames = myActiveItems.map((it) => getItemName(it)).join(' ');
  const mySlotSpend = { weapon: 0, vitality: 0, spirit: 0 };
  for (const it of myActiveItems) {
    const meta = normalizeBuildItemForEval(it);
    if (meta && meta.slot !== 'other') {
      mySlotSpend[meta.slot] += meta.cost || 800;
    }
  }
  const totalMySpend = mySlotSpend.weapon + mySlotSpend.vitality + mySlotSpend.spirit;
  const primarySlot: 'weapon' | 'vitality' | 'spirit' | null =
    totalMySpend > 0
      ? mySlotSpend.weapon >= mySlotSpend.spirit && mySlotSpend.weapon >= mySlotSpend.vitality
        ? 'weapon'
        : mySlotSpend.spirit >= mySlotSpend.weapon && mySlotSpend.spirit >= mySlotSpend.vitality
          ? 'spirit'
          : 'vitality'
      : null;

  const recommendations: EnemyThreatRecommendation[] = [];

  for (const rule of ENEMY_THREAT_RULES) {
    const matchedEnemies: EnemyThreatRecommendation['matchedEnemies'] = [];

    for (const enemy of enemies) {
      const enemyMins = Math.max(1, getDurationMinutesFloat(enemy));
      const enemyDpm = (enemy.playerDamage || 0) / enemyMins;
      const enemySpm = (enemy.souls || 0) / enemyMins;
      const activeEnemyItems = (Array.isArray(enemy.items) ? enemy.items : [])
        .filter((it) => !(typeof it === 'object' && it.sold))
        .map((it) => getItemName(it));

      const matchedItems = activeEnemyItems.filter((name) => rule.itemPattern.test(name));
      const matchedHero = rule.heroPattern ? rule.heroPattern.test(enemy.hero) : false;
      const highHealTrigger =
        typeof rule.minEnemyHealing === 'number' &&
        (enemy.healing || 0) >= Math.max(rule.minEnemyHealing, Math.round(enemyMins * 360));

      // Prevent bias: require real item commitment or strong stat output, NOT mere hero tag + 18k souls
      let isRealThreat = false;
      if (rule.id === 'sustain') {
        isRealThreat =
          matchedItems.length >= 2 ||
          (matchedItems.length >= 1 && (highHealTrigger || matchedHero || enemySpm >= 850)) ||
          highHealTrigger;
      } else if (rule.id === 'bullet_carry' || rule.id === 'spirit_burst') {
        const strongDmgOrKills =
          enemyDpm >= (rule.minEnemyDpm || 720) || enemySpm >= 950 || enemy.kills >= 7;
        isRealThreat =
          matchedItems.length >= 2 ||
          (matchedItems.length >= 1 && (strongDmgOrKills || matchedHero)) ||
          (matchedHero && enemyDpm >= 860 && enemySpm >= 980);
      } else if (rule.id === 'hard_cc') {
        isRealThreat =
          matchedItems.length >= 2 ||
          (matchedItems.length >= 1 && (matchedHero || enemy.assists >= 8 || enemySpm >= 820)) ||
          (matchedHero && enemy.kills + enemy.assists >= 16 && enemySpm >= 850);
      } else if (rule.id === 'mobility_dive') {
        isRealThreat =
          matchedItems.length >= 2 ||
          (matchedItems.length >= 1 && (matchedHero || enemy.kills >= 6 || enemySpm >= 880)) ||
          (matchedHero && enemy.kills >= 9 && enemySpm >= 920);
      }

      if (isRealThreat) {
        const triggers: string[] = [];
        if (matchedItems.length > 0) {
          triggers.push(...matchedItems.slice(0, 3));
        }
        if (highHealTrigger) {
          triggers.push(`回復 ${(enemy.healing || 0).toLocaleString()}`);
        }
        if (triggers.length === 0) {
          triggers.push(`高火力/影響 (${Math.round(enemyDpm)}Dmg/分 · ${enemy.souls.toLocaleString()})`);
        }
        matchedEnemies.push({
          hero: enemy.hero,
          personaName: enemy.personaName,
          triggers,
        });
      }
    }

    if (matchedEnemies.length === 0) continue;

    const strongSignal =
      matchedEnemies.length >= 2 ||
      matchedEnemies.some((e) => e.triggers.length >= 2);

    // Filter out items this hero cannot buy or mechanically use (keeping anything already equipped visible)
    const usableCounters = rule.counters.filter((c) => {
      if (c.ownedMatch.test(ownedNames)) return true;
      return isItemUsableByHero({
        heroId: myHeroId,
        itemName: c.name,
        itemId: c.itemId,
        heroItemStats,
        itemMap,
      });
    });
    if (usableCounters.length === 0) continue;

    // Score each candidate counter using player's hero role, build focus, AND live hero item stats
    const scoredCandidates = usableCounters.map((c) => {
      const alreadyOwned = c.ownedMatch.test(ownedNames);
      const roleScore = c.roleWeights[myRole] ?? 14;
      const buildSyncBonus = primarySlot && c.category === primarySlot ? 6 : 0;

      const stat = lookupHeroItemStat(c.itemId, c.name, heroItemStats, itemMap);
      const tier = resolveTierFromCostOrTier(undefined, c.cost);
      const tierAvg = heroItemStats && tier ? heroItemStats.tierAvgWinRatePct[tier] : null;
      const heroWinRatePct = stat && stat.matches >= 30 ? stat.winRatePct : null;
      const wrDeltaVsTierPct =
        heroWinRatePct !== null && typeof tierAvg === 'number'
          ? Number((heroWinRatePct - tierAvg).toFixed(1))
          : null;
      const pickRatePct = stat && stat.matches >= 30 ? stat.pickRatePct : null;

      // Mild bonus/penalty from real hero statistics without overriding core counter function
      const statScore =
        wrDeltaVsTierPct !== null ? Math.max(-5, Math.min(8, wrDeltaVsTierPct * 1.2)) : 0;
      const earlyAffordablePenalty = mins < 20 && c.cost >= 6400 ? -4 : 0;
      const totalScore = roleScore + buildSyncBonus + statScore + earlyAffordablePenalty;

      let fitTag = '状況対策候補';
      if (alreadyOwned) {
        fitTag = '装備済み';
      } else if (roleScore >= 24 && wrDeltaVsTierPct !== null && wrDeltaVsTierPct >= 1.0) {
        fitTag = `${diag.heroRole.roleShortLabel}＆統計◎`;
      } else if (roleScore >= 24) {
        fitTag = `${diag.heroRole.roleShortLabel}適性◎`;
      } else if (wrDeltaVsTierPct !== null && wrDeltaVsTierPct >= 1.5) {
        fitTag = '同ヒーロー高勝率';
      } else if (primarySlot && c.category === primarySlot) {
        fitTag = 'ビルド軸一致';
      }

      const counterItem: EnemyCounterItem = {
        itemId: c.itemId,
        name: c.name,
        cost: c.cost,
        category: c.category,
        reason: c.reason,
        alreadyOwned,
        fitTag,
        heroWinRatePct,
        wrDeltaVsTierPct,
        pickRatePct,
      };

      return { counterItem, totalScore };
    });

    // Always surface any alreadyOwned counters first + top-fitting unowned counters up to 3 items
    const ownedFirst = scoredCandidates
      .filter((s) => s.counterItem.alreadyOwned)
      .sort((a, b) => b.totalScore - a.totalScore);
    const unownedSorted = scoredCandidates
      .filter((s) => !s.counterItem.alreadyOwned)
      .sort((a, b) => b.totalScore - a.totalScore);

    const selected = [...ownedFirst, ...unownedSorted].slice(0, 3).map((s) => s.counterItem);

    recommendations.push({
      id: rule.id,
      threatTitle: rule.threatTitle,
      severity: strongSignal ? 'high' : 'medium',
      triggerSummary: `敵${matchedEnemies.length}名が該当（${matchedEnemies.map((e) => e.hero.split(' (')[0]).join('・')}）`,
      matchedEnemies,
      counters: selected,
    });
  }

  return recommendations.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'high' ? -1 : 1;
    return b.matchedEnemies.length - a.matchedEnemies.length;
  });
}

function computePersonal6AxisScore(diag: MatchEvaluation): number {
  const cardWeights = [0.2, 0.24, 0.2, 0.14, 0.1, 0.12];
  const levelToScore = (lvl: DiagnosticGradeLevel): number => {
    switch (lvl) {
      case 'S':
        return 93;
      case 'A':
        return 75;
      case 'B':
        return 52;
      case 'C':
        return 28;
      case 'D':
        return 10;
    }
  };

  let personalScore = 0;
  diag.cards.forEach((c, idx) => {
    personalScore += levelToScore(c.level) * (cardWeights[idx] ?? 0.15);
  });
  if (diag.dpm10 >= 3.4) personalScore -= 18;
  else if (diag.dpm10 >= 2.65) personalScore -= 11;
  else if (diag.dpm10 >= 2.15) personalScore -= 5;

  if (diag.kdaRatio < 1.2) personalScore -= 12;
  else if (diag.kdaRatio < 1.7) personalScore -= 6;

  if (diag.dpm10 <= 1.0 && diag.kdaRatio >= 4.0) personalScore += 4;
  else if (diag.kdaRatio >= 5.0 && diag.dpm10 <= 1.6) personalScore += 3;

  const dCardCount = diag.cards.filter((c) => c.level === 'D').length;
  const cCardCount = diag.cards.filter((c) => c.level === 'C').length;
  if (dCardCount + cCardCount >= 3) personalScore -= 7;
  if (dCardCount >= 1) personalScore = Math.min(personalScore, 52);

  return Math.max(5, Math.min(100, Math.round(personalScore)));
}

export function computeRosterAccountabilityBreakdown(
  currentMatch: MatchRecord,
  rosterRecords?: MatchRecord[] | null,
  heroStatsMap?: Record<number, HeroCommunityBenchmark> | null,
  diagCacheById?: Record<string, MatchEvaluation>
): MatchAccountabilityBreakdown | null {
  if (!Array.isArray(rosterRecords) || rosterRecords.length < 4) return null;

  const winTeamRaw = rosterRecords.filter((r) => r.result === 'Win');
  const lossTeamRaw = rosterRecords.filter((r) => r.result === 'Loss');
  if (winTeamRaw.length === 0 || lossTeamRaw.length === 0) return null;

  const isTargetPlayer = (p: MatchRecord): boolean =>
    Boolean(
      (currentMatch.accountId && p.accountId === currentMatch.accountId) ||
        p.id === currentMatch.id
    );

  const scoreTeam = (team: MatchRecord[], isWinSide: boolean): RosterPlayerAccountability[] => {
    const teamTotals = sumTeamTotals(team);
    const fairPct = 100 / Math.max(1, team.length);
    const teamKA = team.reduce((acc, p) => acc + p.kills + p.assists, 0);
    const maxDmg = Math.max(1, ...team.map((p) => p.playerDamage));
    const maxObj = Math.max(1, ...team.map((p) => p.objectiveDamage));
    const maxHeal = Math.max(1, ...team.map((p) => p.healing || 0));

    const scored = team.map((p) => {
      const cached =
        (diagCacheById && (diagCacheById[p.id] || (p.accountId ? diagCacheById[p.accountId] : undefined))) ||
        undefined;
      const pDiag = cached || evaluateMatch(p, heroStatsMap, rosterRecords);
      const personalScore = computePersonal6AxisScore(pDiag);
      const dCards = pDiag.cards.filter((c) => c.level === 'D').length;
      const cCards = pDiag.cards.filter((c) => c.level === 'C').length;
      const isAfkFarm =
        pDiag.cards[0]?.level === 'C' &&
        (pDiag.cards[0].grade.includes('実戦未還元') || pDiag.cards[0].grade.includes('中立籠もり'));

      const soulsSharePct = teamTotals.souls > 0 ? Math.round((p.souls / teamTotals.souls) * 100) : Math.round(fairPct);
      const dmgSharePct =
        teamTotals.playerDamage > 0 ? Math.round((p.playerDamage / teamTotals.playerDamage) * 100) : Math.round(fairPct);
      const healSharePct =
        teamTotals.healing > 0 ? Math.round(((p.healing || 0) / teamTotals.healing) * 100) : Math.round(fairPct);
      const objSharePct =
        teamTotals.objectiveDamage > 0
          ? Math.round((p.objectiveDamage / teamTotals.objectiveDamage) * 100)
          : Math.round(fairPct);
      const kaSharePct =
        teamKA > 0 ? Math.round(((p.kills + p.assists) / teamKA) * 100) : Math.round(fairPct);
      const deathSharePct =
        teamTotals.deaths > 0 ? Math.round((p.deaths / teamTotals.deaths) * 100) : Math.round(fairPct);
      const kpPct =
        teamTotals.kills > 0 ? Math.min(100, Math.round(((p.kills + p.assists) / teamTotals.kills) * 100)) : 0;

      const effectiveSoulShare = isAfkFarm ? Math.min(soulsSharePct, Math.round(fairPct * 0.7)) : soulsSharePct;
      const combatSharePct = pDiag.isSupportProfile
        ? dmgSharePct * 0.45 + healSharePct * 0.55
        : dmgSharePct * 0.85 + healSharePct * 0.15;

      const positiveShareRatio =
        0.22 * (effectiveSoulShare / fairPct) +
        0.34 * (combatSharePct / fairPct) +
        0.24 * (kaSharePct / fairPct) +
        0.2 * (objSharePct / fairPct);

      const deathShareGap = (fairPct - deathSharePct) / fairPct;
      const survivalCredit = Math.max(-36, Math.min(20, deathShareGap * (deathShareGap < 0 ? 30 : 20)));
      const feedDpmPenalty = pDiag.dpm10 >= 3.2 ? 14 : pDiag.dpm10 >= 2.6 ? 7 : 0;
      const afkPenalty = isAfkFarm ? 14 : 0;

      const teamRankScore = Math.max(
        5,
        Math.min(100, Math.round(52 + (positiveShareRatio - 1.0) * 38 + survivalCredit - feedDpmPenalty - afkPenalty))
      );
      const impactScore = Math.max(5, Math.min(100, Math.round(personalScore * 0.52 + teamRankScore * 0.48)));

      const activeEffortBonus =
        (kpPct >= 44 ? 6 : kpPct < 24 && teamTotals.kills >= 12 ? -8 : 0) +
        (p.playerDamage >= maxDmg * 0.92 || p.objectiveDamage >= maxObj * 0.92 ? 6 : 0) +
        (pDiag.dpm10 <= 1.65 && deathSharePct <= fairPct * 0.9 ? 4 : 0) -
        (pDiag.dpm10 >= 2.35 ? Math.round((pDiag.dpm10 - 2.0) * 9) : 0) -
        (isAfkFarm ? 10 : 0);

      const resistanceScore = Math.max(5, Math.min(100, Math.round(impactScore + activeEffortBonus)));

      const rawBurden =
        18 +
        Math.max(0, 66 - impactScore) * 0.65 +
        Math.max(0, deathSharePct - fairPct) * 1.45 +
        (pDiag.dpm10 >= 2.0 ? (pDiag.dpm10 - 1.85) * 14 : 0) +
        (combatSharePct < fairPct * 0.72 && objSharePct < fairPct * 0.75 ? 14 : 0) +
        (kpPct < 25 && teamTotals.kills >= 12 ? 14 : 0) +
        (isAfkFarm ? 18 : 0) +
        dCards * 8 +
        Math.max(0, cCards - 1) * 4 -
        (deathSharePct <= fairPct * 0.75 && pDiag.dpm10 <= 1.5 ? 8 : 0);
      const burdenScore = Math.max(4, Math.min(100, Math.round(rawBurden)));

      const positives: string[] = [];
      if (p.playerDamage >= maxDmg * 0.98 && p.playerDamage > 0) positives.push(`チーム与ダメ1位 (${dmgSharePct}%)`);
      else if (dmgSharePct >= Math.round(fairPct * 1.2)) positives.push(`高火力 (与ダメ${dmgSharePct}%)`);
      if (p.objectiveDamage >= maxObj * 0.98 && p.objectiveDamage >= 3000) positives.push(`対物1位 (${objSharePct}%)`);
      else if (objSharePct >= Math.round(fairPct * 1.4) && p.objectiveDamage >= 3000) positives.push(`対物牽引 (${objSharePct}%)`);
      if (pDiag.isSupportProfile && (p.healing || 0) >= maxHeal * 0.85 && (p.healing || 0) >= 10000) {
        positives.push(`回復支え (${healSharePct}%)`);
      }
      if (kpPct >= 48 && teamTotals.kills >= 8) positives.push(`高KP ${kpPct}%`);
      if (pDiag.dpm10 <= 1.55 && deathSharePct <= Math.round(fairPct * 0.85)) {
        positives.push(`低デス抑止 (${p.deaths}死 / 占有${deathSharePct}%)`);
      }
      if (positives.length === 0 && impactScore >= 58) {
        positives.push(`KDA ${pDiag.kdaRatio.toFixed(2)} · 堅実貢献`);
      }

      const negatives: string[] = [];
      if (deathSharePct >= Math.round(fairPct * 1.35) || pDiag.dpm10 >= 2.25) {
        negatives.push(`デス占有${deathSharePct}% (${p.deaths}死 · ${pDiag.dpm10.toFixed(1)}/10m)`);
      }
      if (isAfkFarm) {
        negatives.push(`ファーム偏重・実戦不参加 (KP ${kpPct}%)`);
      } else if (kpPct < 24 && teamTotals.kills >= 12) {
        negatives.push(`集団戦不参加 (KP ${kpPct}%)`);
      }
      if (pDiag.kdaRatio < 1.35) {
        negatives.push(`KDA低迷 (${pDiag.kdaRatio.toFixed(2)})`);
      }
      if (dmgSharePct <= Math.round(fairPct * 0.65) && !pDiag.isSupportProfile) {
        negatives.push(`対人シェア${dmgSharePct}%不足`);
      }
      if (objSharePct <= Math.round(fairPct * 0.45) && p.objectiveDamage < 1500 && !pDiag.isSupportProfile && dmgSharePct < fairPct) {
        negatives.push('対物貢献ほぼなし');
      }

      const sortMetric = isWinSide
        ? impactScore * 0.72 + resistanceScore * 0.28 - burdenScore * 0.15
        : impactScore * 0.52 + resistanceScore * 0.48 - burdenScore * 0.28;

      return {
        p,
        pDiag,
        personalScore,
        teamRankScore,
        impactScore,
        resistanceScore,
        burdenScore,
        dmgSharePct,
        objSharePct,
        deathSharePct,
        kpPct,
        dCards,
        isAfkFarm,
        positives,
        negatives,
        sortMetric,
      };
    });

    scored.sort((a, b) => {
      if (Math.abs(b.sortMetric - a.sortMetric) >= 0.5) return b.sortMetric - a.sortMetric;
      return b.p.playerDamage + b.p.objectiveDamage - (a.p.playerDamage + a.p.objectiveDamage);
    });

    const n = scored.length;
    return scored.map((item, idx) => {
      const rank = idx + 1;
      let roleKey: RosterAccountabilityRole;
      let roleLabel: string;
      let primaryReason: string;
      let factorTags: string[];

      if (isWinSide) {
        const isWeakCarried =
          item.burdenScore >= 52 ||
          item.impactScore < 48 ||
          item.dCards >= 1 ||
          item.pDiag.dpm10 >= 2.75 ||
          item.isAfkFarm;
        if (rank === 1 && !isWeakCarried) {
          roleKey = 'win_mvp';
          roleLabel = '勝利MVP（立役者）';
        } else if (rank === 2 && !isWeakCarried && item.impactScore >= 64) {
          roleKey = 'win_key';
          roleLabel = '勝利の主力';
        } else if (isWeakCarried) {
          roleKey = 'win_carried';
          roleLabel = item.pDiag.dpm10 >= 2.5 ? '乗り勝利（デス過多）' : '味方キャリー感謝';
        } else {
          roleKey = 'win_solid';
          roleLabel = '勝利貢献';
        }

        if (roleKey === 'win_carried') {
          primaryReason =
            item.negatives.slice(0, 2).join(' · ') ||
            `個人貢献低め (KDA ${item.pDiag.kdaRatio.toFixed(2)} / 与ダメ${item.dmgSharePct}%)`;
          factorTags = [
            `デス占有 ${item.deathSharePct}%`,
            `与ダメ ${item.dmgSharePct}%`,
            `KP ${item.kpPct}%`,
          ];
        } else {
          primaryReason =
            item.positives.slice(0, 2).join(' · ') ||
            `KDA ${item.pDiag.kdaRatio.toFixed(2)} · 与ダメ${item.dmgSharePct}%`;
          factorTags = item.positives.slice(0, 3);
          if (factorTags.length === 0) factorTags = [`KDA ${item.pDiag.kdaRatio.toFixed(2)}`, `与ダメ ${item.dmgSharePct}%`];
        }
      } else {
        const isTopResister = rank === 1 && item.burdenScore < 54;
        const isWorstCulprit =
          rank === n || (rank >= n - 1 && item.burdenScore >= 52 && item.impactScore <= 46);
        const isSubCulprit = !isWorstCulprit && rank >= n - 1 && (item.burdenScore >= 46 || item.impactScore <= 52);

        if (isWorstCulprit) {
          roleKey = 'loss_culprit';
          roleLabel = rank === n ? '敗戦最大戦犯' : '敗戦主要因';
        } else if (isSubCulprit) {
          roleKey = 'loss_culprit_sub';
          roleLabel = '敗戦要因・負担寄り';
        } else if (isTopResister) {
          roleKey = 'loss_resisted';
          roleLabel = '敗北側・最大抗戦MVP';
        } else if (item.resistanceScore >= 52 && item.burdenScore < 48) {
          roleKey = 'loss_fought';
          roleLabel = '抗戦・踏ん張り';
        } else {
          roleKey = item.negatives.length > 0 ? 'loss_culprit_sub' : 'loss_fought';
          roleLabel = item.negatives.length > 0 ? '伸び悩み・決定打不足' : '標準稼働';
        }

        if (roleKey === 'loss_culprit' || roleKey === 'loss_culprit_sub') {
          primaryReason =
            item.negatives.slice(0, 2).join(' · ') ||
            `攻守の決定打不足 (対人${item.dmgSharePct}% / ${item.p.deaths}死)`;
          factorTags = item.negatives.slice(0, 3);
          if (factorTags.length === 0) {
            factorTags = [`デス占有 ${item.deathSharePct}%`, `対人 ${item.dmgSharePct}%`];
          }
        } else {
          primaryReason =
            item.positives.slice(0, 2).join(' · ') ||
            `KDA ${item.pDiag.kdaRatio.toFixed(2)} · 対人${item.dmgSharePct}%で粘戦`;
          factorTags = item.positives.slice(0, 3);
          if (factorTags.length === 0) {
            factorTags = [`KDA ${item.pDiag.kdaRatio.toFixed(2)}`, `デス占有 ${item.deathSharePct}%`];
          }
        }
      }

      return {
        id: item.p.id,
        accountId: item.p.accountId || '',
        personaName: item.p.personaName || null,
        heroId: item.p.heroId ?? undefined,
        hero: item.p.hero,
        result: item.p.result,
        isCurrentPlayer: isTargetPlayer(item.p),
        teamRank: rank,
        impactScore: item.impactScore,
        resistanceScore: item.resistanceScore,
        burdenScore: item.burdenScore,
        roleKey,
        roleLabel,
        primaryReason,
        factorTags,
        kills: item.p.kills,
        deaths: item.p.deaths,
        assists: item.p.assists,
        souls: item.p.souls,
        playerDamage: item.p.playerDamage,
        objectiveDamage: item.p.objectiveDamage,
        healing: item.p.healing || 0,
        dmgSharePct: item.dmgSharePct,
        objSharePct: item.objSharePct,
        deathSharePct: item.deathSharePct,
        kpPct: item.kpPct,
        dpm10: Number(item.pDiag.dpm10.toFixed(2)),
        kdaRatio: Number(item.pDiag.kdaRatio.toFixed(2)),
      };
    });
  };

  const winDrivers = scoreTeam(winTeamRaw, true);
  const lossPlayers = scoreTeam(lossTeamRaw, false);

  const winMvps = winDrivers.slice(0, Math.min(2, winDrivers.length));
  const winWeakLinks = winDrivers.filter((p) => p.roleKey === 'win_carried');

  const lossCulprits = [...lossPlayers]
    .sort((a, b) => {
      if (b.burdenScore !== a.burdenScore) return b.burdenScore - a.burdenScore;
      return b.teamRank - a.teamRank;
    })
    .slice(0, Math.min(2, lossPlayers.length));

  const lossResisters = lossPlayers.filter((p) => p.roleKey === 'loss_resisted' || p.roleKey === 'loss_fought').slice(0, 2);
  if (lossResisters.length === 0 && lossPlayers.length > 0) {
    lossResisters.push(lossPlayers[0]);
  }

  const allScored = [...winDrivers, ...lossPlayers];
  const currentPlayerVerdict = allScored.find((p) => p.isCurrentPlayer) || null;

  const currentPlayerIsCulprit = Boolean(
    currentPlayerVerdict &&
      ((currentPlayerVerdict.result === 'Loss' &&
        (currentPlayerVerdict.roleKey === 'loss_culprit' ||
          lossCulprits.some(
            (c) =>
              (c.accountId && c.accountId === currentPlayerVerdict.accountId) ||
              c.id === currentPlayerVerdict.id
          ))) ||
        (currentPlayerVerdict.result === 'Win' && currentPlayerVerdict.roleKey === 'win_carried'))
  );

  let currentPlayerResistanceSummary = '';
  if (currentPlayerVerdict) {
    const heroShort = currentPlayerVerdict.hero.split(' (')[0];
    if (currentPlayerVerdict.result === 'Win') {
      const n = winDrivers.length;
      if (currentPlayerVerdict.roleKey === 'win_mvp' || currentPlayerVerdict.roleKey === 'win_key') {
        currentPlayerResistanceSummary = `${heroShort}（あなた）は勝利側 ${n}人中 第${currentPlayerVerdict.teamRank}位（貢献スコア ${currentPlayerVerdict.impactScore}点）。間違いなくこの勝利を作った中心メンバーです。`;
      } else if (currentPlayerVerdict.roleKey === 'win_carried') {
        currentPlayerResistanceSummary = `チームは勝ちましたが、あなた（${n}人中 ${currentPlayerVerdict.teamRank}位 / 負荷度 ${currentPlayerVerdict.burdenScore}）は勝利側で最も足を引っ張ったポジションです（${currentPlayerVerdict.primaryReason}）。下の6項目で自責ポイントを確認しましょう。`;
      } else {
        currentPlayerResistanceSummary = `あなたは勝利側 ${n}人中 第${currentPlayerVerdict.teamRank}位（貢献スコア ${currentPlayerVerdict.impactScore}点）として堅実に勝利を支えました。`;
      }
    } else {
      const n = lossPlayers.length;
      const topResisterName = lossResisters[0] ? lossResisters[0].hero.split(' (')[0] : 'トップ';
      if (currentPlayerIsCulprit) {
        currentPlayerResistanceSummary = `正直な敗因判定：この試合はあなた（${heroShort}・敗北側 ${n}人中 ${currentPlayerVerdict.teamRank}位 / 負荷度 ${currentPlayerVerdict.burdenScore}）も敗戦の主因側に入っています（${currentPlayerVerdict.primaryReason}）。下の6項目でどこを直すべきか確認しましょう。`;
      } else if (currentPlayerVerdict.teamRank === 1 || currentPlayerVerdict.roleKey === 'loss_resisted') {
        currentPlayerResistanceSummary = `報われる抗戦判定：あなたは敗北側 ${n}人の中で第1位（抗戦スコア ${currentPlayerVerdict.resistanceScore}点）の粘りを見せていました（${currentPlayerVerdict.primaryReason}）。敗戦は他レーン・味方の崩壊比重が大きく、あなたの抗いは十分に意味があります。`;
      } else if (currentPlayerVerdict.teamRank <= 2 || currentPlayerVerdict.roleKey === 'loss_fought') {
        currentPlayerResistanceSummary = `あなたは敗北側 ${n}人中 第${currentPlayerVerdict.teamRank}位（抗戦スコア ${currentPlayerVerdict.resistanceScore}点）と崩れず抗えていました（${currentPlayerVerdict.primaryReason}）。主要因は下位メンバー側の負荷にあります。`;
      } else {
        currentPlayerResistanceSummary = `あなたは敗北側 ${n}人中 第${currentPlayerVerdict.teamRank}位（抗戦スコア ${currentPlayerVerdict.resistanceScore}点 / 最大抗戦者: ${topResisterName} ${lossResisters[0]?.resistanceScore ?? '-'}点）。最悪の戦犯ではないものの、勝敗をひっくり返すには下の6項目からもう一段の押し上げが必要でした。`;
      }
    }
  }

  return {
    hasRosterData: true,
    winDrivers,
    lossPlayers,
    winMvps,
    winWeakLinks,
    lossCulprits,
    lossResisters,
    currentPlayerVerdict,
    currentPlayerIsCulprit,
    currentPlayerResistanceSummary,
  };
}

export function computeMatchContributionAssessment(
  match: MatchRecord,
  rosterRecords?: MatchRecord[] | null,
  diagInput?: MatchEvaluation,
  heroStatsMap?: Record<number, HeroCommunityBenchmark> | null
): MatchContributionAssessment {
  const diag = diagInput || evaluateMatch(match, heroStatsMap, rosterRecords);
  const isWin = match.result === 'Win';
  const mins = getDurationMinutesFloat(match);

  const personalScore = computePersonal6AxisScore(diag);
  const dCardCount = diag.cards.filter((c) => c.level === 'D').length;

  const hasValidRoster = Array.isArray(rosterRecords) && rosterRecords.length >= 4;
  if (!hasValidRoster) {
    let verdictCode: ContributionVerdictCode;
    let verdictLabel: string;
    let verdictBadgeTone: MatchContributionAssessment['verdictBadgeTone'];
    let selfImpactPct: number;
    let summaryHeadline: string;
    let nextMatchAdvice: string;

    if (isWin) {
      const soloFeedOnWin = diag.dpm10 >= 2.65 || diag.kdaRatio < 1.6 || dCardCount >= 1 || personalScore < 54;
      if (personalScore >= 78 && diag.dpm10 <= 2.2 && dCardCount === 0) {
        verdictCode = 'mvp_carry_win';
        verdictLabel = 'キャリー勝利傾向 (個人評価高)';
        verdictBadgeTone = 'vitality';
        selfImpactPct = 70;
        summaryHeadline = `個人パフォーマンス ${personalScore}点と非常に高く、自分の活躍が勝利を大きく引き寄せた試合です（12人比較を読み込むと味方との比率を厳密判定できます）。`;
        nextMatchAdvice = 'この試合の序盤ペースとデス抑制を再現できれば、味方に左右されず高い勝率を維持できます。';
      } else if (!soloFeedOnWin && personalScore >= 58 && diag.dpm10 <= 2.55 && diag.kdaRatio >= 1.8) {
        verdictCode = 'solid_team_win';
        verdictLabel = '堅実貢献の勝利 (暫定)';
        verdictBadgeTone = 'vitality';
        selfImpactPct = 54;
        summaryHeadline = `個人パフォーマンス ${personalScore}点で安定して役割を果たしました。全12人データを読み込むと味方5人との貢献差も判定できます。`;
        nextMatchAdvice = `課題の「${diag.coachingSummary.primaryBottleneck}」を底上げすると、より安定してキャリー側へ回れます。`;
      } else {
        const heavySoloFeed = diag.dpm10 >= 2.75 || dCardCount >= 1 || personalScore < 46;
        verdictCode = 'carried_win';
        verdictLabel = heavySoloFeed ? '味方キャリー依存（デス過多・要改善）' : '味方の支えありで勝利 (暫定)';
        verdictBadgeTone = heavySoloFeed ? 'danger' : 'amber';
        selfImpactPct = heavySoloFeed ? Math.max(15, Math.min(32, Math.round(personalScore * 0.55))) : 35;
        summaryHeadline = heavySoloFeed
          ? `チームは勝利しましたが、個人パフォーマンスは ${personalScore}点（10分あたり ${diag.dpm10.toFixed(2)}デス・KDA ${diag.kdaRatio.toFixed(2)}）と大きく崩れており、味方のキャリーに救われた試合です。`
          : `勝利したものの個人スコアは ${personalScore}点に留まりました。味方のカバーに助けられた可能性が高い試合です。`;
        nextMatchAdvice = `勝ち試合でも「${diag.coachingSummary.primaryBottleneck}」を放置すると次戦で確実に負け筋になるため、最優先で修正してください。`;
      }
    } else {
      if (personalScore >= 72 && diag.dpm10 <= 2.25 && dCardCount === 0) {
        verdictCode = 'teammate_gap_loss';
        verdictLabel = '自分は健闘・チーム差敗北傾向 (暫定)';
        verdictBadgeTone = 'spirit';
        selfImpactPct = 32;
        summaryHeadline = `敗戦でも個人パフォーマンスは ${personalScore}点と良好で、あなたは十分に戦えていた可能性が高い試合です。全12人取得で味方運を厳密確認できます。`;
        nextMatchAdvice = '自分の安定感を保ちつつ、終盤は味方キャリーとオブジェクトへピンで誘導すると負け試合を拾えます。';
      } else if (personalScore >= 52 && diag.dpm10 <= 2.65 && dCardCount === 0) {
        verdictCode = 'close_even_loss';
        verdictLabel = '接戦・あと一歩の敗北 (暫定)';
        verdictBadgeTone = 'amber';
        selfImpactPct = 50;
        summaryHeadline = `個人パフォーマンス ${personalScore}点。極端に悪くはありませんが、1つ明確な穴を埋めれば勝てた可能性が高い敗戦です。`;
        nextMatchAdvice = `「${diag.coachingSummary.primaryBottleneck}」の改善が最も直接的に勝率へ跳ね返ります。`;
      } else {
        verdictCode = 'self_caused_loss';
        verdictLabel = '自責寄り・立て直し余地あり (暫定)';
        verdictBadgeTone = 'danger';
        selfImpactPct = 68;
        summaryHeadline = `個人パフォーマンス ${personalScore}点と苦戦しており、自分側のデスやファーム遅れが敗戦に直結した試合です。`;
        nextMatchAdvice = `まずは10分あたりデスを1.8以下に抑え、「${diag.coachingSummary.primaryBottleneck}」から修正しましょう。`;
      }
    }

    return {
      hasRosterData: false,
      isWin,
      verdictCode,
      verdictLabel,
      verdictBadgeTone,
      contributionScore: personalScore,
      selfImpactPct,
      teammateFactorPct: 100 - selfImpactPct,
      allyQualityScore: null,
      allyLuckLabel: '全12人取得で味方運を精密判定',
      personalScore,
      teamRankScore: null,
      myDeathSharePct: null,
      strugglingAlliesCount: null,
      alliesCount: null,
      summaryHeadline,
      evidencePoints: [
        `個人総合スコア: ${personalScore}/100点（厳格基準・6指標ベース）`,
        `10分あたりデス: ${diag.dpm10.toFixed(2)} / ソウル分速: ${diag.spm.toLocaleString()}/分 / KDA: ${diag.kdaRatio.toFixed(2)}`,
        '味方5人・敵6人のデータが未取得のため、全12人データ読込後に「味方運・デス占有率」を算出します。',
      ],
      nextMatchAdvice,
    };
  }

  const myRecord =
    rosterRecords.find(
      (r) =>
        (match.accountId && r.accountId === match.accountId) ||
        r.id === match.id
    ) || match;
  const myTeam = rosterRecords.filter((r) => r.result === myRecord.result);
  const allies = myTeam.filter((r) => r !== myRecord);
  const enemies = rosterRecords.filter((r) => r.result !== myRecord.result);

  if (allies.length === 0 || enemies.length === 0) {
    return computeMatchContributionAssessment(match, null, diag, heroStatsMap);
  }

  const teamTotals = sumTeamTotals(myTeam);
  const enemyTotals = sumTeamTotals(enemies);
  const fairPct = 100 / Math.max(1, myTeam.length);

  const soulsSharePct = teamTotals.souls > 0 ? (myRecord.souls / teamTotals.souls) * 100 : fairPct;
  const dmgSharePct =
    teamTotals.playerDamage > 0 ? (myRecord.playerDamage / teamTotals.playerDamage) * 100 : fairPct;
  const healSharePct =
    teamTotals.healing > 0 ? ((myRecord.healing || 0) / teamTotals.healing) * 100 : fairPct;
  const objSharePct =
    teamTotals.objectiveDamage > 0
      ? (myRecord.objectiveDamage / teamTotals.objectiveDamage) * 100
      : fairPct;
  const teamKA = myTeam.reduce((acc, p) => acc + p.kills + p.assists, 0);
  const kaSharePct = teamKA > 0 ? ((myRecord.kills + myRecord.assists) / teamKA) * 100 : fairPct;
  const myDeathSharePct =
    teamTotals.deaths > 0 ? Math.round((myRecord.deaths / teamTotals.deaths) * 100) : Math.round(fairPct);

  const combatSharePct = diag.isSupportProfile
    ? dmgSharePct * 0.45 + healSharePct * 0.55
    : dmgSharePct * 0.85 + healSharePct * 0.15;

  const positiveShareRatio =
    0.3 * (soulsSharePct / fairPct) +
    0.3 * (combatSharePct / fairPct) +
    0.2 * (kaSharePct / fairPct) +
    0.2 * (objSharePct / fairPct);

  const deathShareGap = (fairPct - myDeathSharePct) / fairPct;
  const survivalCredit = Math.max(-34, Math.min(18, deathShareGap * (deathShareGap < 0 ? 28 : 18)));
  const feedDpmPenalty = diag.dpm10 >= 3.2 ? 12 : diag.dpm10 >= 2.6 ? 6 : 0;
  const teamRankScore = Math.max(
    5,
    Math.min(100, Math.round(52 + (positiveShareRatio - 1.0) * 38 + survivalCredit - feedDpmPenalty))
  );
  const contributionScore = Math.max(
    5,
    Math.min(100, Math.round(personalScore * 0.54 + teamRankScore * 0.46))
  );

  // Ally Quality Analysis (the other 5 teammates)
  const enemyAvgSpm = enemyTotals.souls / Math.max(1, enemies.length) / mins;
  let allySpmSum = 0;
  let allyDpm10Sum = 0;
  let strugglingAlliesCount = 0;
  let standoutAlliesCount = 0;

  for (const ally of allies) {
    const allyMins = Math.max(1, getDurationMinutesFloat(ally));
    const allySpm = ally.souls / allyMins;
    const allyDpm10 = ally.deaths / (allyMins / 10);
    const allyKda = (ally.kills + ally.assists) / Math.max(1, ally.deaths);
    allySpmSum += allySpm;
    allyDpm10Sum += allyDpm10;

    if ((allyDpm10 >= 2.5 && allyKda < 1.6) || (allySpm < enemyAvgSpm * 0.78 && allyKda < 1.9) || allyDpm10 >= 3.2) {
      strugglingAlliesCount += 1;
    } else if ((allyKda >= 3.0 && allyDpm10 <= 1.8) || (allySpm >= enemyAvgSpm * 1.05 && allyKda >= 2.3)) {
      standoutAlliesCount += 1;
    }
  }

  const allyAvgSpm = Math.round(allySpmSum / allies.length);
  const allyAvgDpm10 = allyDpm10Sum / allies.length;
  const spmGapTerm = Math.max(-25, Math.min(25, (allyAvgSpm - enemyAvgSpm) / 22));
  const deathTerm = Math.max(-28, Math.min(20, (2.0 - allyAvgDpm10) * 14));
  const allyQualityScore = Math.max(
    5,
    Math.min(
      100,
      Math.round(62 + spmGapTerm + deathTerm - strugglingAlliesCount * 7 + standoutAlliesCount * 6)
    )
  );

  let allyLuckLabel: string;
  if (allyQualityScore >= 68) {
    allyLuckLabel = `味方運: 良好 (好調 ${standoutAlliesCount}/${allies.length}人)`;
  } else if (allyQualityScore >= 46) {
    allyLuckLabel = `味方運: 標準 (苦戦 ${strugglingAlliesCount}/${allies.length}人)`;
  } else {
    allyLuckLabel = `味方運: 厳しめ (苦戦 ${strugglingAlliesCount}/${allies.length}人)`;
  }

  const soulGapPct =
    enemyTotals.souls > 0 ? Math.round(((teamTotals.souls - enemyTotals.souls) / enemyTotals.souls) * 100) : 0;

  let verdictCode: ContributionVerdictCode;
  let verdictLabel: string;
  let verdictBadgeTone: MatchContributionAssessment['verdictBadgeTone'];
  let selfImpactPct: number;
  let summaryHeadline: string;
  let nextMatchAdvice: string;

  if (isWin) {
    const isHeavyFeedOnWin =
      (diag.dpm10 >= 2.85 && diag.kdaRatio < 3.8) ||
      (myDeathSharePct >= Math.round(fairPct * 1.75) && myRecord.deaths >= 7) ||
      (diag.kdaRatio < 1.55 && myRecord.deaths >= 6) ||
      personalScore < 48 ||
      dCardCount >= 1;

    if (
      !isHeavyFeedOnWin &&
      contributionScore >= 74 &&
      teamRankScore >= 65 &&
      diag.dpm10 <= 2.25 &&
      myDeathSharePct <= Math.round(fairPct * 1.35)
    ) {
      verdictCode = 'mvp_carry_win';
      verdictLabel = '完全キャリー勝利（MVP級牽引）';
      verdictBadgeTone = 'vitality';
      selfImpactPct = Math.max(58, Math.min(86, Math.round(54 + (contributionScore - 62) * 0.8)));
      summaryHeadline = `勝利寄与スコア ${contributionScore}点（チーム貢献指標 ${teamRankScore}点）。あなたが試合の軸となってチームを勝利へ引っ張った会心のゲームです。`;
      nextMatchAdvice = '同じようにソウル優位をオブジェクトへ変換できれば、多少味方が苦戦しても自力で勝ち切れます。';
    } else if (
      isHeavyFeedOnWin ||
      contributionScore < 56 ||
      (teamRankScore < 46 && allyQualityScore >= 46) ||
      (myDeathSharePct >= Math.round(fairPct * 1.45) && allyQualityScore >= 45)
    ) {
      verdictCode = 'carried_win';
      verdictLabel = isHeavyFeedOnWin ? '味方キャリー感謝（デス過多・貢献不足）' : '味方に恵まれた勝利（キャリー感謝）';
      verdictBadgeTone = isHeavyFeedOnWin ? 'danger' : 'amber';
      selfImpactPct = isHeavyFeedOnWin
        ? Math.max(14, Math.min(32, Math.round(16 + Math.max(0, contributionScore - 25) * 0.35)))
        : Math.max(20, Math.min(44, Math.round(24 + (contributionScore - 30) * 0.55)));
      summaryHeadline = isHeavyFeedOnWin
        ? `チームは勝利したものの、あなたは ${myRecord.deaths}デス（チーム全デスの ${myDeathSharePct}% 占有・10分あたり ${diag.dpm10.toFixed(2)}死 / 個人 ${personalScore}点）と明確に足を引っ張っており、味方${allies.length}人の奮闘（味方スコア ${allyQualityScore}点）に救われた勝利です。`
        : `勝利したものの味方5人の仕上がり（味方スコア ${allyQualityScore}点）に助けられた側面が大きい試合です。自分側のデス(${myDeathSharePct}%占有)や火力不足が課題でした。`;
      nextMatchAdvice = `この試合は味方運に恵まれましたが、勝っても「${diag.coachingSummary.primaryBottleneck}」を直さない限り同じ立ち回りでは負け越します。`;
    } else {
      verdictCode = 'solid_team_win';
      verdictLabel = '堅実貢献・チーム勝利';
      verdictBadgeTone = 'vitality';
      selfImpactPct = Math.max(44, Math.min(68, Math.round(46 + (contributionScore - 50) * 0.6)));
      summaryHeadline = `個人スコア ${personalScore}点・チーム内貢献 ${teamRankScore}点でしっかり自分の役割を果たし、味方と噛み合って勝ち切れた良い試合です。`;
      nextMatchAdvice = `もう一段キャリー力を伸ばすなら「${diag.coachingSummary.primaryBottleneck}」を優先的に磨くと安定感が増します。`;
    }
  } else {
    const mostlyStrugglingAllies = strugglingAlliesCount >= Math.max(2, Math.ceil(allies.length / 2));
    if (
      dCardCount === 0 &&
      diag.dpm10 <= 2.35 &&
      myDeathSharePct <= Math.round(fairPct * 1.3) &&
      ((contributionScore >= 65 && allyQualityScore <= 52) ||
        (personalScore >= 68 && teamRankScore >= 66 && mostlyStrugglingAllies))
    ) {
      verdictCode = 'teammate_gap_loss';
      verdictLabel = '味方運厳しめ（自分は十分貢献）';
      verdictBadgeTone = 'spirit';
      const teammateFactor = Math.max(
        64,
        Math.min(88, Math.round(62 + (55 - allyQualityScore) * 0.5 + (contributionScore - 64) * 0.35))
      );
      selfImpactPct = 100 - teammateFactor;
      summaryHeadline = `あなたはチーム内でトップクラスの働き（個人 ${personalScore}点 / チーム貢献 ${teamRankScore}点 / デス占有 ${myDeathSharePct}%）でしたが、他味方${strugglingAlliesCount}/${allies.length}人が大きく崩れてチーム差で敗戦した「味方ガチャ厳しめ」の試合です。`;
      nextMatchAdvice = '自分のプレイ自体は十分合格点です。同じ質の試合を続ければ長期的には確実に勝率が上がるため、メンタルを切り替えつつ序盤の他レーン救援だけ意識してみてください。';
    } else if (
      contributionScore <= 48 ||
      personalScore <= 46 ||
      (teamRankScore <= 40 && myDeathSharePct >= Math.round(fairPct * 1.25)) ||
      (diag.dpm10 >= 3.2 && myDeathSharePct >= Math.round(fairPct * 1.35))
    ) {
      verdictCode = 'self_caused_loss';
      verdictLabel = '自責寄り・自分の不調が響いた敗北';
      verdictBadgeTone = 'danger';
      selfImpactPct = Math.max(
        58,
        Math.min(86, Math.round(58 + (52 - contributionScore) * 0.7 + Math.max(0, myDeathSharePct - fairPct) * 0.5))
      );
      summaryHeadline = `残念ながらこの敗戦は自分側のミス比重が大きめです（個人 ${personalScore}点 / チーム貢献 ${teamRankScore}点 / チーム内デス ${myDeathSharePct}%占有）。自分の立て直しでひっくり返せた可能性が高い試合でした。`;
      nextMatchAdvice = `まずは「${diag.coachingSummary.primaryBottleneck}」の修正に一点集中すると、次の試合からすぐ勝率へ直結します。`;
    } else if (Math.abs(soulGapPct) <= 10 && allyQualityScore >= 46) {
      verdictCode = 'close_even_loss';
      verdictLabel = '接戦惜敗（チーム全体で僅差）';
      verdictBadgeTone = 'amber';
      selfImpactPct = Math.max(40, Math.min(60, Math.round(48 + (56 - contributionScore) * 0.45)));
      summaryHeadline = `チーム総ソウル差 ${soulGapPct}% と実力拮抗の惜敗（個人 ${personalScore}点 / チーム貢献 ${teamRankScore}点）。特定の味方のせいというより、終盤1回の集団戦や判断差で決まった試合です。`;
      nextMatchAdvice = `拮抗した試合をモノにするには「${diag.coachingSummary.primaryBottleneck}」のあと少しの詰めが効果的です。`;
    } else if (allyQualityScore < 42) {
      verdictCode = 'team_collapse_loss';
      verdictLabel = 'チーム全体崩壊（一方的敗戦）';
      verdictBadgeTone = 'danger';
      const teammateFactor = Math.max(54, Math.min(74, Math.round(55 + (45 - allyQualityScore) * 0.45)));
      selfImpactPct = 100 - teammateFactor;
      summaryHeadline = `味方5人中${strugglingAlliesCount}人が苦戦（味方スコア ${allyQualityScore}点）し自分も巻き込まれて動けなくなった（個人 ${personalScore}点）完敗試合です。味方運も厳しく、チーム全体で主導権を握れませんでした。`;
      nextMatchAdvice = '一方的展開で無茶な集団戦に付き合ってデスを増やさないことが次戦の防波堤になります。';
    } else {
      verdictCode = 'close_even_loss';
      verdictLabel = '接戦惜敗・もう一歩の敗戦';
      verdictBadgeTone = 'amber';
      selfImpactPct = 50;
      summaryHeadline = `個人スコア ${personalScore}点・チーム貢献 ${teamRankScore}点と極端な穴はありませんが、あと一歩押し切れず敗戦しました。`;
      nextMatchAdvice = `「${diag.coachingSummary.primaryBottleneck}」を1段階改善すると勝ち星に転じやすい試合帯です。`;
    }
  }

  const evidencePoints = [
    `あなたの個人総合スコア: ${personalScore}/100点 · チーム内貢献指標: ${teamRankScore}/100点`,
    `チームシェア: ソウル ${Math.round(soulsSharePct)}% / 与ダメ ${Math.round(dmgSharePct)}% / 対物 ${Math.round(objSharePct)}% (均等目安 ${Math.round(fairPct)}%)`,
    `デス占有率: チーム計${teamTotals.deaths}デスのうちあなた ${myRecord.deaths}デス (${myDeathSharePct}%)`,
    `他味方${allies.length}人平均: 10分あたり ${allyAvgDpm10.toFixed(2)}デス・${allyAvgSpm.toLocaleString()}/分 (苦戦 ${strugglingAlliesCount}/${allies.length}人 vs 敵平均 ${Math.round(enemyAvgSpm).toLocaleString()}/分)`,
  ];

  const diagCache: Record<string, MatchEvaluation> = { [myRecord.id]: diag };
  if (myRecord.accountId) diagCache[myRecord.accountId] = diag;
  const accountability = computeRosterAccountabilityBreakdown(
    myRecord,
    rosterRecords,
    heroStatsMap,
    diagCache
  );

  return {
    hasRosterData: true,
    isWin,
    verdictCode,
    verdictLabel,
    verdictBadgeTone,
    contributionScore,
    selfImpactPct,
    teammateFactorPct: 100 - selfImpactPct,
    allyQualityScore,
    allyLuckLabel,
    personalScore,
    teamRankScore,
    myDeathSharePct,
    strugglingAlliesCount,
    alliesCount: allies.length,
    summaryHeadline,
    evidencePoints,
    nextMatchAdvice,
    accountability,
  };
}

export function buildCoachingPrompt(
  m: MatchRecord,
  diag: MatchEvaluation,
  buildEvalInput?: BuildEvaluation,
  rosterCtx?: RosterMatchContext | null,
  enemyCounters?: EnemyThreatRecommendation[] | null,
  contributionInput?: MatchContributionAssessment | null
): string {
  const kdaRatio = ((m.kills + m.assists) / Math.max(1, m.deaths)).toFixed(2);
  const buildEval = buildEvalInput || evaluateItemBuild(m, diag);
  const allItems = Array.isArray(m.items) ? m.items : [];
  const isItemBroker = (it: MatchItemEntry) =>
    typeof it === 'object'
      ? isBrokerHolidayItem({
          id: it.id,
          className: it.className,
          name: it.name,
          enName: it.enName,
          isBroker: it.isBroker,
        })
      : isBrokerHolidayItem({ name: it });
  const activeItems = allItems.filter((it) => !(typeof it === 'object' && it.sold) && !isItemBroker(it));
  const brokerItems = allItems.filter((it) => !(typeof it === 'object' && it.sold) && isItemBroker(it));
  const upgradedItems = allItems.filter(
    (it): it is BuildItem => typeof it === 'object' && Boolean(it.sold) && Boolean(it.upgraded)
  );
  const soldItems = allItems.filter(
    (it): it is BuildItem => typeof it === 'object' && Boolean(it.sold) && !it.upgraded
  );

  const activeText = activeItems.map(getItemName).filter(Boolean).join(', ') || '未記録';
  const brokerLine =
    brokerItems.length > 0
      ? `\n・ホリデー・ブローカー枠(0ソウル別枠): ${brokerItems.map(getItemName).filter(Boolean).join(', ')}`
      : '';
  const formatTimed = (it: BuildItem) =>
    `${getItemName(it)} (${it.buyTimeS !== null && it.buyTimeS !== undefined ? `${formatSecondsMMSS(it.buyTimeS)}買→` : ''}${it.soldTimeS ? `${formatSecondsMMSS(it.soldTimeS)}` : ''})`;

  const upgradedText = upgradedItems.length > 0 ? upgradedItems.map(formatTimed).join(', ') : 'なし';
  const soldText = soldItems.length > 0 ? soldItems.map(formatTimed).join(', ') : 'なし';
  const buildSummaryText = buildEval.available
    ? `ビルド適正度 ${buildEval.buildCorrectnessPct}% (${buildEval.buildVerdictLabel}) / ${buildEval.gradeLabel} / ${buildEval.archetype} / 装備総額 ${buildEval.totalEquippedCost.toLocaleString()} (${buildEval.soulEfficiencyPct}%) / W:${buildEval.slotCounts.weapon} V:${buildEval.slotCounts.vitality} S:${buildEval.slotCounts.spirit} / T4:${buildEval.tierCounts.t4} T3:${buildEval.tierCounts.t3} T2:${buildEval.tierCounts.t2} T1:${buildEval.tierCounts.t1} / アクティブ:${buildEval.activeItemCount}個 / 売却損:約${buildEval.estimatedSellLoss.toLocaleString()}`
    : '未記録';
  const replacementText =
    buildEval.lateGameReplacements.length > 0
      ? buildEval.lateGameReplacements
          .map((r) => `${r.currentItemName} → ${r.replacements.slice(0, 2).join(' / ')}`)
          .join('； ')
      : '特になし';
  const rosterContextLine = rosterCtx
    ? `\n・ロビー内順位/チーム比較: 全体${rosterCtx.totalPlayers}人中 ソウル${rosterCtx.soulsRankAll}位 (チーム内${rosterCtx.soulsRankTeam}位・割合${rosterCtx.soulsSharePct}%) / チーム内与ダメ${rosterCtx.playerDmgRankTeam}位 (割合${rosterCtx.playerDmgSharePct}%) / チーム対物${rosterCtx.objDmgRankTeam}位 / チーム間ソウル差 ${rosterCtx.playerTeamSoulDiff >= 0 ? '+' : ''}${rosterCtx.playerTeamSoulDiff.toLocaleString()}${rosterCtx.topEnemyThreat ? ` / 敵筆頭: ${rosterCtx.topEnemyThreat.hero} (${rosterCtx.topEnemyThreat.souls.toLocaleString()}ソウル)` : ''}`
    : '';
  const contributionLine = contributionInput
    ? `\n・勝敗寄与度/味方運判定: ${contributionInput.verdictLabel} (貢献スコア ${contributionInput.contributionScore}/100 · 自分の影響 ${contributionInput.selfImpactPct}% / 味方要因 ${contributionInput.teammateFactorPct}% · ${contributionInput.allyLuckLabel})`
    : '';
  const enemyCounterLine =
    Array.isArray(enemyCounters) && enemyCounters.length > 0
      ? `\n・敵ビルドに基づく推奨カウンター候補: ${enemyCounters
          .slice(0, 3)
          .map((th) => {
            const missing = th.counters
              .filter((c) => !c.alreadyOwned)
              .slice(0, 2)
              .map((c) => `${c.name}${c.fitTag ? `[${c.fitTag}]` : ''}`);
            return `${th.threatTitle}(${missing.length > 0 ? `未所持:${missing.join('/')}` : '対策済み'})`;
          })
          .join('； ')}`
      : '';

  const heroAvgKda = (
    (diag.heroBenchmark.avgKills + diag.heroBenchmark.avgAssists) /
    Math.max(1, diag.heroBenchmark.avgDeaths)
  ).toFixed(2);
  const benchSourceTag = diag.heroBenchmark.isLiveApi ? 'Deadlock API統計' : '基準統計';

  const situationalLine = `\n・状況＆リスク管理軸: ${diag.situationalAxis.environmentLabel} / 立ち回り姿勢: ${diag.situationalAxis.postureGrade} ${diag.situationalAxis.postureLabel}（生存規律 ${diag.situationalAxis.survivalScore}点 vs 攻め投入 ${diag.situationalAxis.aggressionRiskScore}点 / 1死効率 ${Math.round(diag.situationalAxis.dmgPerDeathRatio * 100)}%${diag.situationalAxis.myKillParticipationPct !== null ? ` / KP ${diag.situationalAxis.myKillParticipationPct}%` : ''}） / ${diag.heroRole.siegeCapabilityLabel}`;
  const cardsBriefLine = `\n・6指標詳細評価: ${diag.cards.map((c) => `${c.title.replace(/^\d+\.\s*/, '')}=[${c.grade}]`).join(' / ')}`;
  const focusLine = diag.coachingSummary.winningConditionFocus
    ? `\n・勝ち筋の核心: ${diag.coachingSummary.winningConditionFocus}`
    : '';
  const takeawaysLine =
    diag.coachingSummary.keyTakeaways && diag.coachingSummary.keyTakeaways.length > 0
      ? `\n・複合診断ポイント: ${diag.coachingSummary.keyTakeaways.join(' | ')}`
      : '';

  const objSum = summarizeObjectivesForPrompt(m);
  const walkerTimeNote =
    objSum.walkerTimesS.length > 0
      ? ` / 破壊タイムライン: ${objSum.walkerTimesS.map((t, i) => `${i + 1}本目 ${formatSecondsMMSS(t)}`).join(', ')}`
      : '';
  const walkerCountDisplay = objSum.walkerKills !== null ? objSum.walkerKills : objSum.flexSlots;
  const flexUsageNote =
    objSum.emptyFlex > 0
      ? `（使用中 ${objSum.filledFlex}/${objSum.flexSlots}枠 · 未使用Flex ${objSum.emptyFlex}枠あり）`
      : `（使用中 ${objSum.filledFlex}/${objSum.flexSlots}枠）`;
  const walkerLine = `\n・敵Walker破壊数: ${walkerCountDisplay}本 (Flexスロット解放数: ${objSum.flexSlots}枠)${objSum.inferred ? ' [装備数から推定]' : ''} ${flexUsageNote}${walkerTimeNote}`;
  const midBossLine = `\n・Midボス(Rejuvenator)獲得数: ${objSum.midBossTokens !== null ? `${objSum.midBossTokens}回` : '未記録'}${
    objSum.guardianKills !== null ? ` / 敵Guardian破壊数: ${objSum.guardianKills}本` : ''
  }${
    objSum.patronFinalFormTimeS !== null && objSum.patronFinalFormTimeS > 0
      ? ` / Patron最終形態到達: ${formatSecondsMMSS(objSum.patronFinalFormTimeS)}`
      : ''
  }`;

  return `あなたは『Deadlock』の上級コーチです。以下の試合結果データをもとに、次の試合で勝率を上げるための具体的な改善アクションを3つに絞ってコーチングしてください。

【試合基本データ】
・使用ヒーロー: ${m.hero}（想定ロール: ${diag.heroRole.roleLabel} / ${diag.heroRole.combatStyleLabel}）
・同ヒーロー統計基準 (${benchSourceTag}): 平均勝率 ${diag.heroBenchmark.winRatePct}% / 平均K/D/A ${diag.heroBenchmark.avgKills}/${diag.heroBenchmark.avgDeaths}/${diag.heroBenchmark.avgAssists} (KDA ${heroAvgKda}) / 分速目安 ${diag.heroBenchmark.spmBenchmark.toLocaleString()}/分 / 対人目安 ${diag.heroBenchmark.heroDmgPerMinBenchmark.toLocaleString()}/分 / 対物目安 ${diag.heroBenchmark.objDmgPerMinBenchmark}/分
・結果: ${m.result === 'Win' ? '勝利 (WIN)' : '敗北 (LOSS)'} / 試合時間: ${formatDurationMMSS(m)}
・K / D / A: ${m.kills} / ${m.deaths} / ${m.assists} (KDAレシオ: ${kdaRatio} / 10分あたりデス: ${diag.dpm10.toFixed(2)} / 10分あたりK+A: ${diag.kaPer10})
・総ソウル: ${m.souls.toLocaleString()} (分速: ${diag.spm.toLocaleString()} souls/分)
・ラストヒット / ディナイ: ${m.lastHits} / ${m.denies} (LH ${diag.lhPerMin}/分 / Deny ${diag.deniesPer10}/10分)
・対プレイヤーダメージ: ${m.playerDamage.toLocaleString()} (分速 ${diag.heroDmgPerMin.toLocaleString()} / 1デスあたり ${diag.dmgPerDeath.toLocaleString()})
・対オブジェクトダメージ: ${m.objectiveDamage.toLocaleString()} (総ダメージ比 ${diag.objRatio}%)${walkerLine}${midBossLine}
・回復量: ${m.healing.toLocaleString()} (${diag.healPerMin.toLocaleString()}/分)${diag.mitigationPct !== null ? `\n・被ダメージ軽減率: ${diag.mitigationPct}%` : ''}${rosterContextLine}${situationalLine}${cardsBriefLine}${contributionLine}${enemyCounterLine}
・自動診断の最重要課題: ${diag.coachingSummary.primaryBottleneck}${focusLine}${takeawaysLine}
・ビルド自己診断: ${buildSummaryText}
・終盤の入れ替え候補: ${replacementText}
・最終所持ビルド: ${activeText}${brokerLine}
・アップグレード元(経由): ${upgradedText}
・途中売却アイテム: ${soldText}
・プレイヤーの振り返りメモ: ${m.memo}

【相談したいポイント】
1. このスタッツ・ビルド移行・Flexスロット活用状況から読み取れる「一番のボトルネック」はどこですか？
2. Walker破壊ペースやMidボス(Rejuvenator)獲得に対するソウル効率、集団戦の勝利をオブジェクト（Walker/Guardian）破壊へ繋げる改善点を教えてください。
3. 次の試合の序盤〜中盤で意識すべき具体的な立ち回りルールと、ビルド順・カウンター装備の優先度を3つに絞って提案してください。`;
}

export function computeKpiSummary(list: MatchRecord[]): KpiSummary {
  const total = list.length;
  if (total === 0) {
    return {
      total: 0,
      wins: 0,
      losses: 0,
      winRate: 0,
      avgKda: '--',
      avgKills: '0.0',
      avgDeaths: '0.0',
      avgAssists: '0.0',
      avgSpm: 0,
      avgObj: 0,
      avgHealing: 0,
    };
  }

  const wins = list.filter((m) => m.result === 'Win').length;
  const losses = total - wins;
  const winRate = Math.round((wins / total) * 100);

  let sumK = 0;
  let sumD = 0;
  let sumA = 0;
  let sumSpm = 0;
  let sumObj = 0;
  let sumHeal = 0;

  for (const m of list) {
    sumK += m.kills;
    sumD += m.deaths;
    sumA += m.assists;
    sumSpm += m.souls / getDurationMinutesFloat(m);
    sumObj += m.objectiveDamage;
    sumHeal += m.healing || 0;
  }

  return {
    total,
    wins,
    losses,
    winRate,
    avgKda: ((sumK + sumA) / Math.max(1, sumD)).toFixed(2),
    avgKills: (sumK / total).toFixed(1),
    avgDeaths: (sumD / total).toFixed(1),
    avgAssists: (sumA / total).toFixed(1),
    avgSpm: Math.round(sumSpm / total),
    avgObj: Math.round(sumObj / total),
    avgHealing: Math.round(sumHeal / total),
  };
}

export function computeHeroStats(list: MatchRecord[]): HeroStatsRow[] {
  const map = new Map<
    string,
    { heroId: number | null; games: number; wins: number; k: number; d: number; a: number; spmSum: number; objSum: number }
  >();

  for (const m of list) {
    const hero = resolveHeroName({ heroName: m.hero });
    const entry = map.get(hero) || {
      heroId: m.heroId ?? null,
      games: 0,
      wins: 0,
      k: 0,
      d: 0,
      a: 0,
      spmSum: 0,
      objSum: 0,
    };
    if (!entry.heroId && m.heroId) entry.heroId = m.heroId;
    entry.games += 1;
    if (m.result === 'Win') entry.wins += 1;
    entry.k += m.kills;
    entry.d += m.deaths;
    entry.a += m.assists;
    entry.spmSum += m.souls / getDurationMinutesFloat(m);
    entry.objSum += m.objectiveDamage;
    map.set(hero, entry);
  }

  return Array.from(map.entries())
    .map(([hero, s]) => ({
      heroId: s.heroId,
      hero,
      games: s.games,
      wins: s.wins,
      winRate: Math.round((s.wins / s.games) * 100),
      avgKda: ((s.k + s.a) / Math.max(1, s.d)).toFixed(2),
      avgSpm: Math.round(s.spmSum / s.games),
      avgObj: Math.round(s.objSum / s.games),
    }))
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate);
}
