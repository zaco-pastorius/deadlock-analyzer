/**
 * Downloads a sample of recent matches and keeps only what the hero guide needs per player.
 * Used by generate-hero-guide-stats.ts.
 */
import { getJson } from './deadlock-api';

export type Slot = 'weapon' | 'vitality' | 'spirit';
export const SLOTS: Slot[] = ['weapon', 'vitality', 'spirit'];

export interface ShopItem {
  id: number;
  name: string;
  type: string;
  shopable?: boolean;
  disabled?: boolean;
  cost?: number;
  item_slot_type?: Slot;
}

/** [bought at (s), sold or used up at (s, Infinity if kept), item id] */
export type Purchase = [number, number, number];

export interface PlayerRow {
  hero: number;
  won: boolean;
  duration: number;
  kills: number[];
  items: Purchase[];
}

interface RawPlayer {
  hero_id: number;
  player_slot: number;
  team: string;
  abandon_match_time_s: number;
  items: { game_time_s: number; item_id: number; sold_time_s: number }[];
  death_details: { game_time_s: number; killer_player_slot: number }[];
}
interface RawMatch {
  winning_team: string;
  duration_s: number;
  match_outcome: string;
  not_scored: boolean | null;
  players: RawPlayer[];
}

export async function fetchSample(params: {
  since: number;
  until: number;
  minBadge: number;
  matches: number;
  shop: Map<number, ShopItem>;
}): Promise<{ rows: PlayerRow[]; matches: number }> {
  const { since, until, minBadge, matches, shop } = params;
  const perChunk = 200;
  const chunks = Math.ceil(matches / perChunk);
  const step = (until - since) / chunks;
  const queue = Array.from({ length: chunks }, (_, i) => i);
  const rows: PlayerRow[] = [];
  let count = 0;

  const worker = async () => {
    for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
      const from = Math.floor(since + i * step);
      const list = await getJson<RawMatch[]>(
        `/matches/metadata?limit=${perChunk}&game_mode=normal&min_average_badge=${minBadge}` +
          `&min_unix_timestamp=${from}&max_unix_timestamp=${Math.floor(from + step)}` +
          `&include_info=true&include_player_info=true&include_player_items=true&include_player_death_details=true`
      );
      for (const m of list) {
        if (m.match_outcome !== 'TeamWin' || m.not_scored) continue;
        if (m.players.length !== 12 || m.players.some((p) => p.abandon_match_time_s > 0)) continue;
        count += 1;
        const killsBySlot = new Map<number, number[]>();
        for (const p of m.players) {
          for (const d of p.death_details) {
            const own = killsBySlot.get(d.killer_player_slot) ?? [];
            own.push(d.game_time_s);
            killsBySlot.set(d.killer_player_slot, own);
          }
        }
        for (const p of m.players) {
          rows.push({
            hero: p.hero_id,
            won: p.team === m.winning_team,
            duration: m.duration_s,
            kills: killsBySlot.get(p.player_slot) ?? [],
            items: p.items
              .filter((it) => shop.has(it.item_id))
              .map((it): Purchase => [it.game_time_s, it.sold_time_s || Infinity, it.item_id])
              .sort((a, b) => a[0] - b[0]),
          });
        }
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return { rows, matches: count };
}

