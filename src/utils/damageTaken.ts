import { ABILITY_CLASS_NAMES, EXTRA_ABILITY_CLASSES } from '../data/abilityClassNames';
import type { DamagePartKey, MatchDamageFrom } from '../types/deadlock';

/** Damage dealt to players. The other types are healing, crowd control, mitigation and so on. */
const DAMAGE_STAT_TYPE = 0;
/** Totals that repeat the named sources, split by what kind of damage it was */
const KIND_TOTALS: Record<string, 'bullet' | 'ability' | 'melee' | null> = {
  Bullet: 'bullet',
  Ability: 'ability',
  Melee: 'melee',
  UnknownAbility: null,
  Misc: null,
};

type Raw = Record<string, unknown>;
interface DamageMatrix {
  sample_time_s?: number[];
  source_details?: { stat_type?: number[]; source_name?: string[] };
  damage_dealers?: {
    dealer_player_slot?: number;
    damage_sources?: {
      source_details_index?: number;
      damage_to_players?: { target_player_slot?: number; damage?: number[] }[];
    }[];
  }[];
}

/** Which of the dealer's skills, or gun, melee or items, a source name stands for. */
export function classifyDamageSource(name: string, dealerHeroId: number): DamagePartKey {
  if (name.startsWith('upgrade_')) return 'item';
  const extra = EXTRA_ABILITY_CLASSES[name];
  if (extra) return extra[0] === dealerHeroId ? extra[1] : 'other';
  // Names such as "<ability>_dot" belong to the ability they start with
  const slot = (ABILITY_CLASS_NAMES[dealerHeroId] ?? []).findIndex((a) => name === a || name.startsWith(`${a}_`));
  if (slot >= 0) return (slot + 1) as 1 | 2 | 3 | 4;
  if (name.includes('melee')) return 'melee';
  if (name.includes('weapon')) return 'gun';
  return 'other';
}

/** For each player slot, the damage taken from every enemy hero. Empty when the match has no matrix. */
export function extractDamageTaken(matrix: unknown, players: Raw[]): Map<number, MatchDamageFrom[]> {
  const result = new Map<number, MatchDamageFrom[]>();
  const m = matrix as DamageMatrix | null | undefined;
  const times = m?.sample_time_s;
  const types = m?.source_details?.stat_type;
  const names = m?.source_details?.source_name;
  if (!Array.isArray(times) || !Array.isArray(types) || !Array.isArray(names) || !Array.isArray(m?.damage_dealers)) return result;

  const bySlot = new Map(players.map((p) => [Number(p.player_slot), p]));
  const teamOf = (p: Raw) => Number(p.team ?? p.player_team);
  const maxHealthAt = (p: Raw, t: number) => {
    const stats = (Array.isArray(p.stats) ? p.stats : []) as Raw[];
    const snap = stats.find((s) => Number(s?.time_stamp_s) >= t) ?? stats[stats.length - 1];
    return Number(snap?.max_health) || 0;
  };

  for (const dealer of m.damage_dealers) {
    const from = bySlot.get(Number(dealer?.dealer_player_slot));
    if (!from) continue;
    const heroId = Number(from.hero_id) || 0;
    const rows = new Map<number, MatchDamageFrom>();
    const topItem = new Map<number, number>();
    for (const source of dealer.damage_sources ?? []) {
      const index = Number(source?.source_details_index);
      const name = names[index];
      if (types[index] !== DAMAGE_STAT_TYPE || typeof name !== 'string') continue;
      for (const hit of source.damage_to_players ?? []) {
        const slot = Number(hit?.target_player_slot);
        const target = bySlot.get(slot);
        const damage = hit?.damage;
        if (!target || teamOf(target) === teamOf(from) || !Array.isArray(damage) || damage.length === 0) continue;
        const total = Number(damage[damage.length - 1]) || 0;
        if (total <= 0) continue;
        let row = rows.get(slot);
        if (!row) rows.set(slot, (row = { heroId, total: 0, healthBars: 0, kinds: { bullet: 0, ability: 0, melee: 0 }, parts: {} }));
        if (name in KIND_TOTALS) {
          const kind = KIND_TOTALS[name];
          if (kind) row.kinds[kind] += total;
          continue;
        }
        const key = classifyDamageSource(name, heroId);
        row.parts[key] = (row.parts[key] ?? 0) + total;
        row.total += total;
        if (key === 'item' && total > (topItem.get(slot) ?? 0)) {
          topItem.set(slot, total);
          row.topItem = name;
        }
        // Running totals, listed from the first sample with damage: line them up from the end
        const offset = times.length - damage.length;
        damage.forEach((v, i) => {
          const health = maxHealthAt(target, times[i + offset]);
          if (health > 0) row.healthBars += (v - (damage[i - 1] ?? 0)) / health;
        });
      }
    }
    for (const [slot, row] of rows) {
      if (row.total <= 0) continue;
      row.healthBars = Math.round(row.healthBars * 10) / 10;
      result.set(slot, [...(result.get(slot) ?? []), row]);
    }
  }
  for (const list of result.values()) list.sort((a, b) => b.total - a.total);
  return result;
}
