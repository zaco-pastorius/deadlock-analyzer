export const HUD_CANON_W = 640;
export const HUD_TOP_BAR_H = 60;
export const HUD_TAB_CANON_H = 260;
export const HUD_CANON_H = HUD_TAB_CANON_H;

// Slot centers inside the canonical 640px-wide strip (500 px per hudScale, centered at x=320)
export const HUD_LEFT_CENTERS = [48.7, 89.5, 130.2, 171.0, 211.7, 252.4] as const;
export const HUD_RIGHT_CENTERS = [387.6, 428.4, 469.1, 509.9, 550.6, 591.3] as const;

// Portrait art box inside the strip, measured on real 1920x1080 match screenshots
const PORTRAIT_W = 32.5;
const PORTRAIT_H = 36.5;
const PORTRAIT_Y = 1.5;

export const TEMPLATE_W = 24;
export const TEMPLATE_H = 30;

function resolveTopBarScaleY(h: number): number {
  return h >= 120 ? h / HUD_TAB_CANON_H : h / HUD_TOP_BAR_H;
}

export type TabBuildLean = 'weapon' | 'spirit' | 'vitality' | 'hybrid' | 'none';

export interface TabEnemyBuildSignal {
  slotIndex: number;
  heroId: number | null;
  itemCount: number;
  weaponScore: number;
  vitalityScore: number;
  spiritScore: number;
  buildLean: TabBuildLean;
  isFed: boolean;
  threatMultiplier: number;
  /** On a kill streak right now, read from the top bar. */
  isOnStreak?: boolean;
}

export interface TabScoreboardAnalysis {
  tabOpen: boolean;
  inferredStage: 'early' | 'mid' | 'late';
  enemySignals: TabEnemyBuildSignal[];
}

export interface HudPresenceResult {
  hudDetected: boolean;
  isPreMatch: boolean;
  leftTeam: 'amber' | 'sapphire';
  leftCount: number;
  rightCount: number;
}

export interface SelfHeroSlotResult {
  slotIndex: number | null;
  score: number;
  secondScore: number;
  highlightStyle: 'colored' | 'dark' | 'none';
}

export interface HeroPortraitTemplate {
  heroId: number;
  maskWeights: Float32Array;
  rRaw: Float32Array;
  gRaw: Float32Array;
  bRaw: Float32Array;
  lumRaw: Float32Array;
  gxRaw: Float32Array;
  gyRaw: Float32Array;
  gmagRaw: Float32Array;
  rNorm: Float32Array;
  gNorm: Float32Array;
  bNorm: Float32Array;
  lumNorm: Float32Array;
  gxNorm: Float32Array;
  gyNorm: Float32Array;
  gmagNorm: Float32Array;
}

export interface SlotOverlayState {
  hasRedOverlay: boolean;
  isDead: boolean;
  redPixelCount: number;
}

export interface HudSlotMatch {
  slotIndex: number;
  heroId: number | null;
  confidence: number;
  isDead?: boolean;
}

export interface HudScanResult {
  hudDetected: boolean;
  isPreMatch: boolean;
  leftTeam: 'amber' | 'sapphire';
  selfSlotIndex: number | null;
  selfHeroId: number | null;
  selfConfidence: number;
  enemyHeroIds: number[];
  enemyMatches: HudSlotMatch[];
  allyMatches?: HudSlotMatch[];
  tabAnalysis: TabScoreboardAnalysis | null;
  /** Top-bar slots (0..5) of enemies on a kill streak. */
  enemyStreakSlots?: number[];
  /** Alignment the scan was matched with, reusable for the next frame of the same scan. */
  alignment?: HudAlignment;
}

/**
 * Where the game's top bar actually sits relative to the canonical 640px strip
 * (HUD scale setting, windowed mode, or a patch that nudged the bar).
 */
export interface HudAlignment {
  scale: number;
  dx: number;
  dy: number;
}

export function decodeBase64ToBytes(b64: string): Uint8Array {
  const cleaned = b64.replace(/\s+/g, '');
  if (!cleaned) return new Uint8Array(0);
  if (typeof atob === 'function') {
    const bin = atob(cleaned);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  // Node.js fallback
  return new Uint8Array(Buffer.from(cleaned, 'base64'));
}

/**
 * Resamples an arbitrary region of an RGBA buffer into dstW x dstH RGBA using box averaging.
 */
export function resampleRgbaRegion(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  cropX: number,
  cropY: number,
  cropW: number,
  cropH: number,
  dstW: number,
  dstH: number
): Uint8Array {
  const out = new Uint8Array(dstW * dstH * 4);
  if (srcW <= 0 || srcH <= 0 || cropW <= 0 || cropH <= 0 || dstW <= 0 || dstH <= 0) {
    return out;
  }

  for (let dy = 0; dy < dstH; dy++) {
    const fy0 = cropY + (dy * cropH) / dstH;
    const fy1 = cropY + ((dy + 1) * cropH) / dstH;
    const sy0 = Math.max(0, Math.floor(fy0));
    const sy1 = Math.min(srcH, Math.max(sy0 + 1, Math.ceil(fy1)));

    for (let dx = 0; dx < dstW; dx++) {
      const fx0 = cropX + (dx * cropW) / dstW;
      const fx1 = cropX + ((dx + 1) * cropW) / dstW;
      const sx0 = Math.max(0, Math.floor(fx0));
      const sx1 = Math.min(srcW, Math.max(sx0 + 1, Math.ceil(fx1)));

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      let wSum = 0;

      for (let sy = sy0; sy < sy1; sy++) {
        const wy = Math.max(0, Math.min(fy1, sy + 1) - Math.max(fy0, sy));
        if (wy <= 0) continue;
        const rowOff = sy * srcW;
        for (let sx = sx0; sx < sx1; sx++) {
          const wx = Math.max(0, Math.min(fx1, sx + 1) - Math.max(fx0, sx));
          const w = wx * wy;
          if (w <= 0) continue;
          const idx = (rowOff + sx) * 4;
          rSum += src[idx] * w;
          gSum += src[idx + 1] * w;
          bSum += src[idx + 2] * w;
          aSum += src[idx + 3] * w;
          wSum += w;
        }
      }

      const oidx = (dy * dstW + dx) * 4;
      if (wSum > 0) {
        out[oidx] = Math.round(rSum / wSum);
        out[oidx + 1] = Math.round(gSum / wSum);
        out[oidx + 2] = Math.round(bSum / wSum);
        out[oidx + 3] = Math.round(aSum / wSum);
      }
    }
  }

  return out;
}

/**
 * Matches Rust capture::compute_hud_crop_rect identically for browser screenshot testing and Node tests.
 */
export function cropCanonicalStripFromFullRgba(
  rgba: Uint8Array,
  width: number,
  height: number
): Uint8Array {
  const hudScale = Math.min(height, (width * 9) / 16);
  const cropW = Math.min(width, Math.max(64, Math.round(1.28 * hudScale)));
  const cropH = Math.min(height, Math.max(60, Math.round(0.52 * hudScale)));
  const cropX = Math.floor((width - cropW) / 2);
  const cropY = 0;
  return resampleRgbaRegion(rgba, width, height, cropX, cropY, cropW, cropH, HUD_CANON_W, HUD_CANON_H);
}

function isAmberBadgePixel(r: number, g: number, b: number): boolean {
  return r > 180 && g > 110 && g < 210 && b < 75;
}

function isSapphireBadgePixel(r: number, g: number, b: number): boolean {
  return r < 145 && g > 95 && g < 200 && b > 170;
}

function isKillstreakMintPixel(r: number, g: number, b: number): boolean {
  return g > 180 && b > 130 && g - r > 35 && r < 190;
}

function isKillstreakGoldPixel(r: number, g: number, b: number): boolean {
  return r > 205 && g > 165 && b < 135 && r - b > 80;
}

/** The self card's killstreak background is a darker green than the killstreak badge. */
function isKillstreakCardGreenPixel(r: number, g: number, b: number): boolean {
  return g > 120 && b > 70 && g - r > 80 && g - b > 25;
}

/** Streaking players score 0.71 or more on the sample screens, everyone else 0.06 or less. */
const MIN_STREAK_BADGE_SHARE = 0.4;

/** The souls badge under a portrait turns from the team colour to mint during a kill streak. */
export function detectEnemyStreakSlots(stripRgba: Uint8Array, w: number, h: number): number[] {
  const scaleX = w / HUD_CANON_W;
  const scaleY = resolveTopBarScaleY(h);
  return HUD_RIGHT_CENTERS.flatMap((center, slotIndex) => {
    let mint = 0;
    let total = 0;
    for (let y = Math.round(44 * scaleY); y < Math.min(h, Math.round(52 * scaleY)); y += 1) {
      const x1 = Math.min(w, Math.round((center + 7) * scaleX));
      for (let x = Math.round((center - 7) * scaleX); x < x1; x += 1) {
        const at = (y * w + x) * 4;
        if (isKillstreakMintPixel(stripRgba[at], stripRgba[at + 1], stripRgba[at + 2])) mint += 1;
        total += 1;
      }
    }
    return total > 0 && mint / total >= MIN_STREAK_BADGE_SHARE ? [slotIndex] : [];
  });
}

export function detectHudPresence(
  stripRgba: Uint8Array,
  w = HUD_CANON_W,
  h = HUD_CANON_H
): HudPresenceResult {
  const scaleX = w / HUD_CANON_W;
  const scaleY = resolveTopBarScaleY(h);
  const y0 = Math.max(0, Math.round(44 * scaleY));
  const y1 = Math.min(h, Math.round(52 * scaleY));
  const halfW = Math.max(2, Math.round(7 * scaleX));

  const measureBoxes = (centers: readonly number[]) => {
    let amber = 0;
    let sapphire = 0;
    let mint = 0;
    for (const c of centers) {
      const cx = Math.round(c * scaleX);
      const x0 = Math.max(0, cx - halfW);
      const x1 = Math.min(w, cx + halfW);
      let aCnt = 0;
      let sCnt = 0;
      let mCnt = 0;
      let total = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const idx = (y * w + x) * 4;
          const r = stripRgba[idx];
          const g = stripRgba[idx + 1];
          const b = stripRgba[idx + 2];
          if (isAmberBadgePixel(r, g, b)) aCnt += 1;
          else if (isSapphireBadgePixel(r, g, b)) sCnt += 1;
          else if (isKillstreakMintPixel(r, g, b)) mCnt += 1;
          total += 1;
        }
      }
      if (total > 0) {
        if (aCnt / total > 0.25) amber += 1;
        if (sCnt / total > 0.25) sapphire += 1;
        if (mCnt / total > 0.3) mint += 1;
      }
    }
    return { amber, sapphire, mint };
  };

  const measureCenterBar = (cx0: number, cx1: number) => {
    const x0 = Math.max(0, Math.round(cx0 * scaleX));
    const x1 = Math.min(w, Math.round(cx1 * scaleX));
    const by0 = Math.max(0, Math.round(22 * scaleY));
    const by1 = Math.min(h, Math.round(35 * scaleY));
    let amber = 0;
    let sapphire = 0;
    let total = 0;
    for (let y = by0; y < by1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = (y * w + x) * 4;
        const r = stripRgba[idx];
        const g = stripRgba[idx + 1];
        const b = stripRgba[idx + 2];
        if (isAmberBadgePixel(r, g, b)) amber += 1;
        else if (isSapphireBadgePixel(r, g, b)) sapphire += 1;
        total += 1;
      }
    }
    return {
      amberRatio: total > 0 ? amber / total : 0,
      sapphireRatio: total > 0 ? sapphire / total : 0,
    };
  };

  const left = measureBoxes(HUD_LEFT_CENTERS);
  const right = measureBoxes(HUD_RIGHT_CENTERS);

  const leftBar = measureCenterBar(278, 314);
  const rightBar = measureCenterBar(326, 362);
  const centerAmberLeft = leftBar.amberRatio >= 0.5 && rightBar.sapphireRatio >= 0.5;
  const centerSapphireLeft = leftBar.sapphireRatio >= 0.5 && rightBar.amberRatio >= 0.5;
  const centerBarDetected = centerAmberLeft || centerSapphireLeft;

  const amberLeftScore = left.amber + right.sapphire;
  const sapphireLeftScore = left.sapphire + right.amber;
  const hasPureBadges = left.amber + right.amber + left.sapphire + right.sapphire >= 4;

  const leftTeam: 'amber' | 'sapphire' = hasPureBadges
    ? amberLeftScore >= sapphireLeftScore
      ? 'amber'
      : 'sapphire'
    : centerAmberLeft
      ? 'amber'
      : centerSapphireLeft
        ? 'sapphire'
        : amberLeftScore >= sapphireLeftScore
          ? 'amber'
          : 'sapphire';

  const leftPure = leftTeam === 'amber' ? left.amber : left.sapphire;
  const rightPure = leftTeam === 'amber' ? right.sapphire : right.amber;
  const leftCount = Math.min(6, leftPure + left.mint);
  const rightCount = Math.min(6, rightPure + right.mint);
  const badgeDetected = leftCount >= 3 && rightCount >= 3 && leftPure + rightPure >= 4;

  return {
    hudDetected: badgeDetected || centerBarDetected,
    // Before the match, up to 2 same-colored lane icons can sit where our soul badges go.
    // A wiped enemy team also hides its badges, but then most of ours are still visible.
    isPreMatch: !badgeDetected && centerBarDetected && leftCount <= 2 && rightCount === 0,
    leftTeam,
    leftCount,
    rightCount,
  };
}

export function detectSelfHeroSlotIndex(
  stripRgba: Uint8Array,
  w = HUD_CANON_W,
  h = HUD_CANON_H,
  leftTeam: 'amber' | 'sapphire' = 'amber'
): SelfHeroSlotResult {
  const scaleX = w / HUD_CANON_W;
  const scaleY = resolveTopBarScaleY(h);
  const y0 = Math.max(0, Math.round(2 * scaleY));
  const y1 = Math.min(h, Math.round(8 * scaleY));
  const halfW = Math.max(4, Math.round(16 * scaleX));

  const scoreColoredPass = (mode: 'team' | 'killstreak'): SelfHeroSlotResult | null => {
    const cornerY0 = Math.max(0, Math.round(1 * scaleY));
    const cornerY1 = Math.min(h, Math.round(18 * scaleY));
    const outerOffset = Math.max(6, Math.round(18 * scaleX));
    const innerOffset = Math.max(3, Math.round(12 * scaleX));

    const ratioBox = (
      bx0: number,
      bx1: number,
      by0: number,
      by1: number
    ): number => {
      const ix0 = Math.max(0, bx0);
      const ix1 = Math.min(w, bx1);
      const iy0 = Math.max(0, by0);
      const iy1 = Math.min(h, by1);
      let hit = 0;
      let total = 0;
      for (let y = iy0; y < iy1; y++) {
        for (let x = ix0; x < ix1; x++) {
          const p = (y * w + x) * 4;
          const r = stripRgba[p];
          const g = stripRgba[p + 1];
          const b = stripRgba[p + 2];
          const matched =
            mode === 'team'
              ? leftTeam === 'amber'
                ? r > 175 && g > 75 && g < 225 && b < 130 && r - b > 65
                : b > 170 && g > 95 && g < 240 && r < 150 && b - r > 55
              : isKillstreakMintPixel(r, g, b) ||
                isKillstreakCardGreenPixel(r, g, b) ||
                isKillstreakGoldPixel(r, g, b);
          if (matched) hit += 1;
          total += 1;
        }
      }
      return total > 0 ? hit / total : 0;
    };

    let bestIdx = -1;
    let bestScore = 0;
    let secondScore = 0;

    HUD_LEFT_CENTERS.forEach((c, idx) => {
      const cx = Math.round(c * scaleX);
      const topLeft = ratioBox(cx - halfW, cx, y0, y1);
      const topRight = ratioBox(cx, cx + halfW, y0, y1);
      // Outer upper corners stay visible even when tall hair/hats (e.g. Shiv pompadour) cover the center-top
      const cornerLeft = ratioBox(cx - outerOffset, cx - innerOffset, cornerY0, cornerY1);
      const cornerRight = ratioBox(cx + innerOffset, cx + outerOffset, cornerY0, cornerY1);
      const leftScore = Math.max(topLeft, cornerLeft);
      const rightScore = Math.max(topRight, cornerRight);
      // A red damage flash or bright scenery tints both sides of the card edge; a real card does not
      const outsideLeft = ratioBox(cx - Math.round(23 * scaleX), cx - Math.round(19 * scaleX), y0, y1);
      const outsideRight = ratioBox(cx + Math.round(19 * scaleX), cx + Math.round(23 * scaleX), y0, y1);
      const leftEdge = Math.max(0, leftScore - outsideLeft);
      const rightEdge = Math.max(0, rightScore - outsideRight);
      // The card is a rectangle, so it also fills the top corners that rounded portrait art leaves open
      const tipLeft = ratioBox(cx - Math.round(17 * scaleX), cx - Math.round(13 * scaleX), y0, y1);
      const tipRight = ratioBox(cx + Math.round(13 * scaleX), cx + Math.round(17 * scaleX), y0, y1);
      const isCard = Math.min(leftEdge, rightEdge) >= 0.15 && Math.min(tipLeft, tipRight) >= 0.12;
      const ratio = isCard ? (leftEdge + rightEdge) / 2 : 0;

      if (ratio > bestScore) {
        secondScore = bestScore;
        bestScore = ratio;
        bestIdx = idx;
      } else if (ratio > secondScore) {
        secondScore = ratio;
      }
    });

    if (bestIdx >= 0 && bestScore >= 0.2 && bestScore >= secondScore * 1.8 + 0.08) {
      return { slotIndex: bestIdx, score: bestScore, secondScore, highlightStyle: 'colored' };
    }
    return null;
  };

  // Pass 1A: Pure team-colored self card (Amber / Sapphire) so teammate killstreak flames never beat self card
  const teamPass = scoreColoredPass('team');
  if (teamPass) return teamPass;

  // Pass 1B: Killstreak-tinted self card (Mint / Gold) when player themselves is on a killstreak
  const killstreakPass = scoreColoredPass('killstreak');
  if (killstreakPass) return killstreakPass;

  const bestScore = 0;
  const secondScore = 0;

  // Pass 2a: Dark / Black translucent rectangular self-card (4-corner symmetric darkening)
  const avgLum = (rx0: number, rx1: number, ry0: number, ry1: number): number => {
    const ix0 = Math.max(0, Math.round(rx0));
    const ix1 = Math.min(w, Math.round(rx1));
    const iy0 = Math.max(0, Math.round(ry0));
    const iy1 = Math.min(h, Math.round(ry1));
    let sum = 0;
    let count = 0;
    for (let y = iy0; y < iy1; y++) {
      for (let x = ix0; x < ix1; x++) {
        const p = (y * w + x) * 4;
        sum += 0.299 * stripRgba[p] + 0.587 * stripRgba[p + 1] + 0.114 * stripRgba[p + 2];
        count += 1;
      }
    }
    return count > 0 ? sum / count : 0;
  };

  const topMeans: number[] = [];
  let bestDarkIdx = -1;
  let bestDarkScore = 0;
  let secondDarkScore = 0;

  HUD_LEFT_CENTERS.forEach((c, idx) => {
    const cx = Math.round(c * scaleX);
    const tlIn = avgLum(cx - 16 * scaleX, cx - 12 * scaleX, 1 * scaleY, 7 * scaleY);
    const tlOut = avgLum(cx - 21 * scaleX, cx - 18 * scaleX, 1 * scaleY, 7 * scaleY);
    const trIn = avgLum(cx + 13 * scaleX, cx + 17 * scaleX, 1 * scaleY, 7 * scaleY);
    const trOut = avgLum(cx + 19 * scaleX, cx + 22 * scaleX, 1 * scaleY, 7 * scaleY);
    const blIn = avgLum(cx - 16 * scaleX, cx - 12 * scaleX, 37 * scaleY, 42 * scaleY);
    const blOut = avgLum(cx - 21 * scaleX, cx - 18 * scaleX, 37 * scaleY, 42 * scaleY);
    const brIn = avgLum(cx + 13 * scaleX, cx + 17 * scaleX, 37 * scaleY, 42 * scaleY);
    const brOut = avgLum(cx + 19 * scaleX, cx + 22 * scaleX, 37 * scaleY, 42 * scaleY);

    const dTL = (tlOut - tlIn) / Math.max(30, tlOut);
    const dTR = (trOut - trIn) / Math.max(30, trOut);
    const dBL = (blOut - blIn) / Math.max(30, blOut);
    const dBR = (brOut - brIn) / Math.max(30, brOut);
    const minDrop = Math.min(dTL, dTR, dBL, dBR);
    const avgDrop = (dTL + dTR + dBL + dBR) / 4;
    const topMean = avgLum(cx - 15 * scaleX, cx + 16 * scaleX, 1 * scaleY, 7 * scaleY);
    topMeans.push(topMean);

    const darkScore = minDrop >= 0.12 && avgDrop >= 0.2 && topMean < 105 ? avgDrop : 0;
    if (darkScore > bestDarkScore) {
      secondDarkScore = bestDarkScore;
      bestDarkScore = darkScore;
      bestDarkIdx = idx;
    } else if (darkScore > secondDarkScore) {
      secondDarkScore = darkScore;
    }
  });

  if (bestDarkIdx >= 0 && bestDarkScore >= 0.2 && bestDarkScore >= secondDarkScore * 1.8 + 0.08) {
    return {
      slotIndex: bestDarkIdx,
      score: bestDarkScore,
      secondScore: secondDarkScore,
      highlightStyle: 'dark',
    };
  }

  // Pass 2b: Pitch-black background fallback (unique bright soul-green counter below dropped card)
  if (h >= 120) {
    const gy0 = Math.max(0, Math.round(80 * scaleY));
    const gy1 = Math.min(h, Math.round(94 * scaleY));
    let bestGreenIdx = -1;
    let bestGreenScore = 0;
    let secondGreenScore = 0;

    HUD_LEFT_CENTERS.forEach((c, idx) => {
      if (topMeans[idx] >= 110) return;
      const cx = Math.round(c * scaleX);
      const gx0 = Math.max(0, Math.round(cx - 8 * scaleX));
      const gx1 = Math.min(w, Math.round(cx + 9 * scaleX));
      let greenHits = 0;
      let total = 0;
      for (let y = gy0; y < gy1; y++) {
        for (let x = gx0; x < gx1; x++) {
          const p = (y * w + x) * 4;
          const r = stripRgba[p];
          const g = stripRgba[p + 1];
          const b = stripRgba[p + 2];
          if (g > 165 && g - r > 60 && g - b > 15) greenHits += 1;
          total += 1;
        }
      }
      const greenRatio = total > 0 ? greenHits / total : 0;
      if (greenRatio > bestGreenScore) {
        secondGreenScore = bestGreenScore;
        bestGreenScore = greenRatio;
        bestGreenIdx = idx;
      } else if (greenRatio > secondGreenScore) {
        secondGreenScore = greenRatio;
      }
    });

    if (
      bestGreenIdx >= 0 &&
      bestGreenScore >= 0.05 &&
      bestGreenScore >= secondGreenScore * 2.5 + 0.03
    ) {
      return {
        slotIndex: bestGreenIdx,
        score: bestGreenScore,
        secondScore: secondGreenScore,
        highlightStyle: 'dark',
      };
    }
  }

  return { slotIndex: null, score: bestScore, secondScore, highlightStyle: 'none' };
}

/**
 * Detects Deadlock's vivid orange-red respawn countdown & pause badge overlay (#FE430F)
 * with anti-aliasing tolerance, while avoiding natural hero hair/clothing reds.
 */
export function isRespawnOverlayRedPixel(r: number, g: number, b: number): boolean {
  return r >= 155 && g <= 115 && b <= 60 && r - g >= 85 && r - b >= 120;
}

function isVividRespawnCorePixel(r: number, g: number, b: number): boolean {
  return r >= 175 && g >= 30 && g <= 100 && b <= 45 && r - g >= 115 && r - b >= 155;
}

/**
 * Detects whether a HUD portrait slot has a red respawn timer / pause banner overlay
 * and whether the underlying portrait is grayscale (dead).
 */
export function detectSlotOverlayState(
  stripRgba: Uint8Array,
  w: number,
  h: number,
  centerX: number
): SlotOverlayState {
  const scaleX = w / HUD_CANON_W;
  const scaleY = resolveTopBarScaleY(h);
  const cx = Math.round(centerX * scaleX);

  const rx0 = Math.max(0, Math.round(cx - 11 * scaleX));
  const rx1 = Math.min(w, Math.round(cx + 11 * scaleX));
  const ry0 = Math.max(0, Math.round(16 * scaleY));
  const ry1 = Math.min(h, Math.round(35 * scaleY));

  let redCount = 0;
  let redTotal = 0;
  for (let y = ry0; y < ry1; y++) {
    for (let x = rx0; x < rx1; x++) {
      const p = (y * w + x) * 4;
      if (isVividRespawnCorePixel(stripRgba[p], stripRgba[p + 1], stripRgba[p + 2])) {
        redCount += 1;
      }
      redTotal += 1;
    }
  }

  // Scale-normalized count (equivalent to canonical 640px strip pixels)
  const normScale = redTotal > 0 ? (22 * 19) / redTotal : 1;
  const normRedCount = Math.round(redCount * normScale);
  const hasRedOverlay = normRedCount >= 18;

  if (!hasRedOverlay) {
    return { hasRedOverlay: false, isDead: false, redPixelCount: normRedCount };
  }

  // Measure non-red chroma inside core face area (dead portraits are desaturated grayscale)
  const fx0 = Math.max(0, Math.round(cx - 8 * scaleX));
  const fx1 = Math.min(w, Math.round(cx + 8 * scaleX));
  const fy0 = Math.max(0, Math.round(8 * scaleY));
  const fy1 = Math.min(h, Math.round(34 * scaleY));
  let chromaSum = 0;
  let chromaCnt = 0;

  for (let y = fy0; y < fy1; y++) {
    for (let x = fx0; x < fx1; x++) {
      const p = (y * w + x) * 4;
      const r = stripRgba[p];
      const g = stripRgba[p + 1];
      const b = stripRgba[p + 2];
      if (isRespawnOverlayRedPixel(r, g, b)) {
        continue;
      }
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      chromaSum += mx - mn;
      chromaCnt += 1;
    }
  }

  const avgChroma = chromaCnt > 0 ? chromaSum / chromaCnt : 0;
  // Dead portraits turn grayscale (chroma 5-28 on real screenshots). Red alone is not enough:
  // LOW HP and pause banners, or a burning hero, also put red on a live colored portrait.
  const isDead = avgChroma < 42;

  return { hasRedOverlay, isDead, redPixelCount: normRedCount };
}

function buildRedExclusionMask(patchRgba: Uint8Array): Float32Array {
  const n = TEMPLATE_W * TEMPLATE_H;
  const isRed = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    if (isRespawnOverlayRedPixel(patchRgba[p], patchRgba[p + 1], patchRgba[p + 2])) {
      isRed[i] = 1;
    }
  }

  const mask = new Float32Array(n);
  for (let y = 0; y < TEMPLATE_H; y++) {
    for (let x = 0; x < TEMPLATE_W; x++) {
      let dilatedHit = false;
      for (let dy = -1; dy <= 1 && !dilatedHit; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= TEMPLATE_H) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= TEMPLATE_W) continue;
          if (isRed[ny * TEMPLATE_W + nx]) {
            dilatedHit = true;
            break;
          }
        }
      }
      if (dilatedHit) {
        mask[y * TEMPLATE_W + x] = 0;
      } else {
        // Boost unobstructed upper head/hair/horns/helmet region when center/lower has red overlay
        mask[y * TEMPLATE_W + x] = y < TEMPLATE_H * 0.5 ? 1.35 : 1.0;
      }
    }
  }
  return mask;
}

function normalizeWeightedVector(vals: Float32Array, weights: Float32Array): Float32Array {
  const n = vals.length;
  let wSum = 0;
  let mean = 0;
  for (let i = 0; i < n; i++) {
    const w = weights[i];
    if (w > 0) {
      wSum += w;
      mean += vals[i] * w;
    }
  }
  if (wSum > 0) mean /= wSum;

  const out = new Float32Array(n);
  let sq = 0;
  for (let i = 0; i < n; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    const v = (vals[i] - mean) * w;
    out[i] = v;
    sq += v * v;
  }
  const inv = sq > 1e-6 ? 1 / Math.sqrt(sq) : 0;
  if (inv > 0) {
    for (let i = 0; i < n; i++) out[i] *= inv;
  }
  return out;
}

function weightedNcc(a: Float32Array, b: Float32Array, weights: Float32Array): number {
  const n = weights.length;
  let wSum = 0;
  let aMean = 0;
  let bMean = 0;
  for (let i = 0; i < n; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    wSum += w;
    aMean += a[i] * w;
    bMean += b[i] * w;
  }
  if (wSum <= 1e-6) return 0;
  aMean /= wSum;
  bMean /= wSum;

  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < n; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    const da = (a[i] - aMean) * w;
    const db = (b[i] - bMean) * w;
    ab += da * db;
    aa += da * da;
    bb += db * db;
  }
  const denom = Math.sqrt(aa * bb);
  return denom > 1e-6 ? ab / denom : 0;
}

function buildInteriorGradWeights(maskWeights: Float32Array): Float32Array {
  const n = TEMPLATE_W * TEMPLATE_H;
  const gw = new Float32Array(n);
  for (let y = 1; y < TEMPLATE_H - 1; y++) {
    for (let x = 1; x < TEMPLATE_W - 1; x++) {
      const i = y * TEMPLATE_W + x;
      const w = maskWeights[i];
      if (w <= 0) continue;
      // Require 3x3 neighborhood to be unmasked so red digit edges never inject fake contours
      if (
        maskWeights[(y - 1) * TEMPLATE_W + (x - 1)] <= 0 ||
        maskWeights[(y - 1) * TEMPLATE_W + x] <= 0 ||
        maskWeights[(y - 1) * TEMPLATE_W + (x + 1)] <= 0 ||
        maskWeights[y * TEMPLATE_W + (x - 1)] <= 0 ||
        maskWeights[y * TEMPLATE_W + (x + 1)] <= 0 ||
        maskWeights[(y + 1) * TEMPLATE_W + (x - 1)] <= 0 ||
        maskWeights[(y + 1) * TEMPLATE_W + x] <= 0 ||
        maskWeights[(y + 1) * TEMPLATE_W + (x + 1)] <= 0
      ) {
        continue;
      }
      gw[i] = w;
    }
  }
  return gw;
}

function computeRawPatchFeatures(rgba: Uint8Array): {
  rRaw: Float32Array;
  gRaw: Float32Array;
  bRaw: Float32Array;
  lumRaw: Float32Array;
  gxRaw: Float32Array;
  gyRaw: Float32Array;
  gmagRaw: Float32Array;
} {
  const n = TEMPLATE_W * TEMPLATE_H;
  const rRaw = new Float32Array(n);
  const gRaw = new Float32Array(n);
  const bRaw = new Float32Array(n);
  const lumRaw = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    rRaw[i] = r;
    gRaw[i] = g;
    bRaw[i] = b;
    lumRaw[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  const gxRaw = new Float32Array(n);
  const gyRaw = new Float32Array(n);
  const gmagRaw = new Float32Array(n);
  for (let y = 1; y < TEMPLATE_H - 1; y++) {
    for (let x = 1; x < TEMPLATE_W - 1; x++) {
      const i = y * TEMPLATE_W + x;
      const tl = lumRaw[(y - 1) * TEMPLATE_W + (x - 1)];
      const tc = lumRaw[(y - 1) * TEMPLATE_W + x];
      const tr = lumRaw[(y - 1) * TEMPLATE_W + (x + 1)];
      const ml = lumRaw[y * TEMPLATE_W + (x - 1)];
      const mr = lumRaw[y * TEMPLATE_W + (x + 1)];
      const bl = lumRaw[(y + 1) * TEMPLATE_W + (x - 1)];
      const bc = lumRaw[(y + 1) * TEMPLATE_W + x];
      const br = lumRaw[(y + 1) * TEMPLATE_W + (x + 1)];
      const gx = tr + 2 * mr + br - (tl + 2 * ml + bl);
      const gy = bl + 2 * bc + br - (tl + 2 * tc + tr);
      gxRaw[i] = gx;
      gyRaw[i] = gy;
      gmagRaw[i] = Math.hypot(gx, gy);
    }
  }

  return { rRaw, gRaw, bRaw, lumRaw, gxRaw, gyRaw, gmagRaw };
}

function computeNormalizedFeatures(
  rgba: Uint8Array,
  maskWeights: Float32Array
): {
  rRaw: Float32Array;
  gRaw: Float32Array;
  bRaw: Float32Array;
  lumRaw: Float32Array;
  gxRaw: Float32Array;
  gyRaw: Float32Array;
  gmagRaw: Float32Array;
  rNorm: Float32Array;
  gNorm: Float32Array;
  bNorm: Float32Array;
  lumNorm: Float32Array;
  gxNorm: Float32Array;
  gyNorm: Float32Array;
  gmagNorm: Float32Array;
} {
  const raw = computeRawPatchFeatures(rgba);
  const gradWeights = new Float32Array(TEMPLATE_W * TEMPLATE_H);
  for (let y = 1; y < TEMPLATE_H - 1; y++) {
    for (let x = 1; x < TEMPLATE_W - 1; x++) {
      const i = y * TEMPLATE_W + x;
      gradWeights[i] = maskWeights[i];
    }
  }
  return {
    ...raw,
    rNorm: normalizeWeightedVector(raw.rRaw, maskWeights),
    gNorm: normalizeWeightedVector(raw.gRaw, maskWeights),
    bNorm: normalizeWeightedVector(raw.bRaw, maskWeights),
    lumNorm: normalizeWeightedVector(raw.lumRaw, maskWeights),
    gxNorm: normalizeWeightedVector(raw.gxRaw, gradWeights),
    gyNorm: normalizeWeightedVector(raw.gyRaw, gradWeights),
    gmagNorm: normalizeWeightedVector(raw.gmagRaw, gradWeights),
  };
}

function buildSpatialMaskWeights(resampledRgba: Uint8Array): Float32Array {
  const n = TEMPLATE_W * TEMPLATE_H;
  let transparentCount = 0;
  for (let i = 0; i < n; i++) {
    if (resampledRgba[i * 4 + 3] < 96) transparentCount += 1;
  }
  const hasTransparency = transparentCount > n * 0.08;
  const weights = new Float32Array(n);

  const cx = (TEMPLATE_W - 1) / 2;
  const cy = (TEMPLATE_H - 1) * 0.46;

  for (let y = 0; y < TEMPLATE_H; y++) {
    for (let x = 0; x < TEMPLATE_W; x++) {
      const i = y * TEMPLATE_W + x;
      const alpha = resampledRgba[i * 4 + 3];
      const nx = (x - cx) / (TEMPLATE_W * 0.5);
      const ny = (y - cy) / (TEMPLATE_H * 0.54);
      const dist = Math.sqrt(nx * nx + ny * ny);

      if (hasTransparency) {
        if (alpha <= 96) {
          weights[i] = 0;
          continue;
        }
      } else if (dist > 1.05) {
        weights[i] = 0;
        continue;
      }

      // Emphasize central face area (2.0x) and deemphasize outer border (0.7x)
      weights[i] = dist <= 0.58 ? 2.0 : dist <= 0.85 ? 1.25 : 0.7;
    }
  }
  return weights;
}

export function buildHeroTemplateFromRgba(
  heroId: number,
  rgba: Uint8Array,
  srcW: number,
  srcH: number
): HeroPortraitTemplate {
  // Preserve the portrait frame's natural margins (focusing on upper 88% head & shoulders)
  // while relying on buildSpatialMaskWeights to mask out transparent background pixels.
  const cropX = 0;
  const cropY = 0;
  const cropW = srcW;
  const cropH = Math.max(1, Math.round(srcH * 0.88));

  const resampled = resampleRgbaRegion(
    rgba,
    srcW,
    srcH,
    cropX,
    cropY,
    cropW,
    cropH,
    TEMPLATE_W,
    TEMPLATE_H
  );

  const maskWeights = buildSpatialMaskWeights(resampled);
  const feats = computeNormalizedFeatures(resampled, maskWeights);

  return {
    heroId,
    maskWeights,
    ...feats,
  };
}

function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function scorePatchAgainstTemplate(
  patchFeats: {
    rNorm: Float32Array;
    gNorm: Float32Array;
    bNorm: Float32Array;
    lumNorm: Float32Array;
    gxNorm: Float32Array;
    gyNorm: Float32Array;
    gmagNorm: Float32Array;
  },
  tpl: HeroPortraitTemplate
): number {
  const rgbNcc =
    (dot(patchFeats.rNorm, tpl.rNorm) +
      dot(patchFeats.gNorm, tpl.gNorm) +
      dot(patchFeats.bNorm, tpl.bNorm)) /
    3;
  const lumNcc = dot(patchFeats.lumNorm, tpl.lumNorm);
  const gradNcc =
    (dot(patchFeats.gxNorm, tpl.gxNorm) + dot(patchFeats.gyNorm, tpl.gyNorm)) / 2;
  const gmagNcc = dot(patchFeats.gmagNorm, tpl.gmagNorm);
  // 40% color + 60% shape & tonal structure (directional gradients + edge magnitude + luminance)
  return 0.4 * rgbNcc + 0.14 * lumNcc + 0.28 * gradNcc + 0.18 * gmagNcc;
}

function scoreMaskedPatchAgainstTemplate(
  patchRaw: {
    rRaw: Float32Array;
    gRaw: Float32Array;
    bRaw: Float32Array;
    lumRaw: Float32Array;
    gxRaw: Float32Array;
    gyRaw: Float32Array;
    gmagRaw: Float32Array;
  },
  redExclusionMask: Float32Array,
  tpl: HeroPortraitTemplate,
  isDeadGrayscale: boolean
): number {
  const n = TEMPLATE_W * TEMPLATE_H;
  const combined = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const rw = redExclusionMask[i];
    const tw = tpl.maskWeights[i];
    combined[i] = rw > 0 && tw > 0 ? tw * rw : 0;
  }
  const gradW = buildInteriorGradWeights(combined);

  const lumNcc = weightedNcc(patchRaw.lumRaw, tpl.lumRaw, combined);
  const gradNcc =
    (weightedNcc(patchRaw.gxRaw, tpl.gxRaw, gradW) +
      weightedNcc(patchRaw.gyRaw, tpl.gyRaw, gradW)) /
    2;
  const gmagNcc = weightedNcc(patchRaw.gmagRaw, tpl.gmagRaw, gradW);

  if (isDeadGrayscale) {
    // 100% color-independent shape & tonal matching for dead grayscale portraits
    return 0.35 * lumNcc + 0.4 * gradNcc + 0.25 * gmagNcc;
  }

  // Alive slot with red overlay (e.g. "Paused" banner): exclude red pixels, keep moderate color weight
  const rgbNcc =
    (weightedNcc(patchRaw.rRaw, tpl.rRaw, combined) +
      weightedNcc(patchRaw.gRaw, tpl.gRaw, combined) +
      weightedNcc(patchRaw.bRaw, tpl.bRaw, combined)) /
    3;
  return 0.25 * rgbNcc + 0.25 * lumNcc + 0.32 * gradNcc + 0.18 * gmagNcc;
}

const COARSE_W = TEMPLATE_W / 2;
const COARSE_H = TEMPLATE_H / 2;
const COARSE_N = COARSE_W * COARSE_H;

interface CoarseTemplate {
  weights: Float32Array;
  weightSum: number;
  /** Weighted, zero-mean, unit-norm R/G/B planes laid out back to back. */
  planes: Float32Array;
}

const coarseTemplateCache = new WeakMap<HeroPortraitTemplate, CoarseTemplate>();

function getCoarseTemplate(tpl: HeroPortraitTemplate): CoarseTemplate {
  const cached = coarseTemplateCache.get(tpl);
  if (cached) return cached;

  const weights = new Float32Array(COARSE_N);
  const planes = new Float32Array(COARSE_N * 3);
  const channels = [tpl.rRaw, tpl.gRaw, tpl.bRaw];
  let weightSum = 0;
  for (let y = 0; y < COARSE_H; y++) {
    for (let x = 0; x < COARSE_W; x++) {
      const i = y * COARSE_W + x;
      let w = 0;
      const sums = [0, 0, 0];
      for (let sy = 0; sy < 2; sy++) {
        for (let sx = 0; sx < 2; sx++) {
          const si = (y * 2 + sy) * TEMPLATE_W + x * 2 + sx;
          const sw = tpl.maskWeights[si];
          w += sw;
          for (let c = 0; c < 3; c++) sums[c] += channels[c][si] * sw;
        }
      }
      weights[i] = w;
      weightSum += w;
      if (w > 0) {
        for (let c = 0; c < 3; c++) planes[c * COARSE_N + i] = sums[c] / w;
      }
    }
  }
  for (let c = 0; c < 3; c++) {
    const off = c * COARSE_N;
    let mean = 0;
    for (let i = 0; i < COARSE_N; i++) mean += planes[off + i] * weights[i];
    if (weightSum > 0) mean /= weightSum;
    let sq = 0;
    for (let i = 0; i < COARSE_N; i++) {
      const d = planes[off + i] - mean;
      sq += weights[i] * d * d;
    }
    const inv = sq > 1e-6 ? 1 / Math.sqrt(sq) : 0;
    for (let i = 0; i < COARSE_N; i++) {
      planes[off + i] = (planes[off + i] - mean) * weights[i] * inv;
    }
  }
  const built = { weights, weightSum, planes };
  coarseTemplateCache.set(tpl, built);
  return built;
}

/** Color correlation (-1..1) of a COARSE_W x COARSE_H RGBA patch against one coarse template. */
function scoreCoarsePatch(patch: Uint8Array, tpl: CoarseTemplate): number {
  if (tpl.weightSum <= 0) return 0;
  let total = 0;
  for (let c = 0; c < 3; c++) {
    const off = c * COARSE_N;
    let cross = 0;
    let sum = 0;
    let sq = 0;
    for (let i = 0; i < COARSE_N; i++) {
      const v = patch[i * 4 + c];
      const wv = tpl.weights[i] * v;
      cross += tpl.planes[off + i] * v;
      sum += wv;
      sq += wv * v;
    }
    const variance = sq - (sum * sum) / tpl.weightSum;
    if (variance > 1e-3) total += cross / Math.sqrt(variance);
  }
  return total / 3;
}

const IDENTITY_ALIGNMENT: HudAlignment = { scale: 1, dx: 0, dy: 0 };
const ALIGN_PROBE_CENTERS = [0, 2, 3, 5].flatMap((i) => [HUD_LEFT_CENTERS[i], HUD_RIGHT_CENTERS[i]]);
const ALIGN_PROBE_KEEP = 4;
const ALIGN_GOOD_ENOUGH = 0.86;
const ALIGN_MIN_SCORE = 0.55;
const ALIGN_MIN_GAIN = 0.06;

/**
 * Finds the HUD scale and offset at which the portraits best line up with the hero templates.
 * Returns identity when the default position already fits, or when nothing fits clearly better.
 */
export function estimateHudAlignment(
  stripRgba: Uint8Array,
  width: number,
  height: number,
  templates: HeroPortraitTemplate[]
): HudAlignment {
  if (templates.length === 0) return IDENTITY_ALIGNMENT;
  const seen = new Set<number>();
  const allCoarse = templates.map(getCoarseTemplate);
  // The wide search only tries each hero's first (normal) portrait to stay fast
  const primaryCoarse = allCoarse.filter((_, i) => {
    if (seen.has(templates[i].heroId)) return false;
    seen.add(templates[i].heroId);
    return true;
  });
  const scaleX = width / HUD_CANON_W;
  const scaleY = resolveTopBarScaleY(height);

  const evaluate = (a: HudAlignment, coarse: CoarseTemplate[]): number => {
    const scores = ALIGN_PROBE_CENTERS.map((c) => {
      const cx = 320 + (c - 320) * a.scale + a.dx;
      const patch = resampleRgbaRegion(
        stripRgba,
        width,
        height,
        (cx - (PORTRAIT_W / 2) * a.scale) * scaleX,
        (PORTRAIT_Y * a.scale + a.dy) * scaleY,
        PORTRAIT_W * a.scale * scaleX,
        PORTRAIT_H * a.scale * scaleY,
        COARSE_W,
        COARSE_H
      );
      let best = 0;
      for (const tpl of coarse) best = Math.max(best, scoreCoarsePatch(patch, tpl));
      return best;
    });
    // Dead or killstreak portraits score low at any position, so judge by the clearest slots
    scores.sort((x, y) => y - x);
    let sum = 0;
    for (let i = 0; i < ALIGN_PROBE_KEEP; i++) sum += scores[i];
    return sum / ALIGN_PROBE_KEEP;
  };

  const identityScore = evaluate(IDENTITY_ALIGNMENT, allCoarse);
  if (identityScore >= ALIGN_GOOD_ENOUGH) return IDENTITY_ALIGNMENT;

  let best = IDENTITY_ALIGNMENT;
  let bestScore = evaluate(IDENTITY_ALIGNMENT, primaryCoarse);
  const consider = (a: HudAlignment, coarse: CoarseTemplate[]) => {
    const score = evaluate(a, coarse);
    if (score > bestScore) {
      best = a;
      bestScore = score;
    }
  };
  for (let step = -10; step <= 10; step++) {
    for (const dx of [-6, -3, 0, 3, 6]) {
      for (const dy of [-3, 0, 3, 6]) {
        consider({ scale: 1 + step * 0.02, dx, dy }, primaryCoarse);
      }
    }
  }
  const center = best;
  bestScore = evaluate(center, allCoarse);
  for (const ds of [-0.01, 0, 0.01]) {
    for (const dx of [-1.5, 0, 1.5]) {
      for (const dy of [-1.5, 0, 1.5]) {
        consider(
          { scale: center.scale + ds, dx: center.dx + dx, dy: center.dy + dy },
          allCoarse
        );
      }
    }
  }
  return bestScore >= ALIGN_MIN_SCORE && bestScore >= identityScore + ALIGN_MIN_GAIN
    ? best
    : IDENTITY_ALIGNMENT;
}

function applyHudAlignment(
  stripRgba: Uint8Array,
  width: number,
  height: number,
  a: HudAlignment
): Uint8Array {
  if (a.scale === 1 && a.dx === 0 && a.dy === 0) return stripRgba;
  const scaleX = width / HUD_CANON_W;
  const scaleY = resolveTopBarScaleY(height);
  return resampleRgbaRegion(
    stripRgba,
    width,
    height,
    (320 - 320 * a.scale + a.dx) * scaleX,
    a.dy * scaleY,
    width * a.scale,
    height * a.scale,
    width,
    height
  );
}

const TEMPLATE_SHORTLIST = 14;

/** Shortlists the templates worth full scoring, using the cheap coarse score over all shifts. */
function shortlistTemplates(
  patches: Uint8Array[],
  templates: HeroPortraitTemplate[]
): HeroPortraitTemplate[] {
  if (templates.length <= TEMPLATE_SHORTLIST) return templates;
  const coarsePatches = patches.map((p) =>
    resampleRgbaRegion(p, TEMPLATE_W, TEMPLATE_H, 0, 0, TEMPLATE_W, TEMPLATE_H, COARSE_W, COARSE_H)
  );
  return templates
    .map((tpl) => {
      const coarse = getCoarseTemplate(tpl);
      let score = -1;
      for (const p of coarsePatches) score = Math.max(score, scoreCoarsePatch(p, coarse));
      return { tpl, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, TEMPLATE_SHORTLIST)
    .map((e) => e.tpl);
}

const CLEAR_MATCH_SCORE = 0.6;
const MIN_RUNNER_UP_MARGIN = 0.09;
const CLAIM_SCORE = 0.7;

type ItemCategory = 'weapon' | 'spirit' | 'vitality';

// TAB column layout in canonical pixels, measured on real 1920x1080 scoreboards
const TAB_BAR_TOP = 95;
const TAB_BAR_H = 11;
const TAB_BARS: [ItemCategory, number][] = [
  ['weapon', -5.6],
  ['spirit', -0.5],
  ['vitality', 4.6],
];
const TAB_ITEM_TOP = 156.5;
const TAB_ITEM_PITCH = 16.2;
const TAB_ITEM_ROWS = 6;
const TAB_COLUMN_HALF_W = 19;
/** Right edges of the two item tiles relative to the column center. */
const TAB_ITEM_RIGHT_EDGES = [-1.4, 14.8];
/**
 * Average bar fill (sum of the three bars) that counts as late game. The bars follow the game's
 * `cost_bonuses` table (`percent_on_graph`), which flattens as more is spent in one category: 3,200
 * souls fill 30%, 6,400 fill 48%. Filling them that way from the items held in 120 matches
 * (2026-12-28 to 31), teams pass 1.05 at a median of minute 21 to 22, with about 19k souls each.
 * Real scoreboards read 0.59 at 11:05, 0.84 at 14:32 and 0.62 at 14:47, all mid game.
 */
const LATE_STAGE_INVESTMENT = 1.05;

/** Game stage from the TAB averages. `avgInvestment` is null when no investment bar was readable. */
export function inferTabStage(
  avgItems: number,
  avgInvestment: number | null
): 'early' | 'mid' | 'late' {
  if (avgItems <= 3.2) return 'early';
  const isLate = avgInvestment === null ? avgItems > 9 : avgInvestment >= LATE_STAGE_INVESTMENT;
  return isLate ? 'late' : 'mid';
}

/** Category of the colored corner that every item tile has at its top right. */
function classifyItemCorner(r: number, g: number, b: number): ItemCategory | null {
  if (b - g > 40 && r > g) return 'spirit';
  if (g - r > 25 && g - b > 45) return 'vitality';
  if (r - g > 25 && g - b > 35) return 'weapon';
  return null;
}

/**
 * Reads one scoreboard column: the three investment bars and the item tiles.
 * A long player name pushes its own column down slightly, so the vertical offset is searched.
 */
function readTabColumn(
  stripRgba: Uint8Array,
  width: number,
  height: number,
  center: number
): Record<ItemCategory, number> & { itemCount: number; invested: number } {
  const scaleX = width / HUD_CANON_W;
  const scaleY = height / HUD_TAB_CANON_H;
  const sample = (x: number, y: number, w: number, h: number, outW: number, outH: number) =>
    resampleRgbaRegion(
      stripRgba, width, height,
      x * scaleX, y * scaleY, w * scaleX, h * scaleY, outW, outH
    );

  const readItems = (offset: number) => {
    const found: ItemCategory[] = [];
    let strength = 0;
    for (let i = 0; i < TAB_ITEM_ROWS * 2; i++) {
      const right = center + TAB_ITEM_RIGHT_EDGES[i % 2];
      const top = TAB_ITEM_TOP + offset + Math.floor(i / 2) * TAB_ITEM_PITCH;
      // 3x3 grid over the top-right 5x5 of the tile; keep the cells inside the triangle
      const grid = sample(right - 5, top + 0.3, 4.8, 4.8, 3, 3);
      const cells = [0, 1, 5].map((c) => [grid[c * 4], grid[c * 4 + 1], grid[c * 4 + 2]]);
      const kinds = cells.map(([r, g, b]) => classifyItemCorner(r, g, b));
      const kind = kinds.find((k) => k !== null && kinds.filter((o) => o === k).length >= 2);
      if (!kind) break;
      // Panel right above a tile is never the tile's own color; scenery behind the panel is
      const above = sample(right - 5, top - 1.6, 4.8, 1, 1, 1);
      if (classifyItemCorner(above[0], above[1], above[2]) === kind) break;
      found.push(kind);
      strength += cells.reduce((sum, c) => sum + Math.max(...c) - Math.min(...c), 0);
    }
    return { found, strength };
  };

  const reads = Array.from({ length: 15 }, (_, i) => {
    const offset = -2 + i * 0.5;
    return { offset, ...readItems(offset) };
  });
  const maxStrength = Math.max(...reads.map((read) => read.strength));
  // Several neighboring offsets read equally well; the middle one is the true position
  const good = reads.filter((read) => read.strength >= maxStrength * 0.97);
  const best = maxStrength > 0 ? good[Math.floor(good.length / 2)] : reads[4];
  const bestOffset = best.offset;

  const totals: Record<ItemCategory, number> = { weapon: 0, spirit: 0, vitality: 0 };
  for (const [kind, dx] of TAB_BARS) {
    const steps = 22;
    const bar = sample(center + dx - 0.9, TAB_BAR_TOP + bestOffset, 1.8, TAB_BAR_H, 1, steps);
    let lit = 0;
    // The bar fills from the bottom, so stop at the first unlit step
    for (let y = steps - 1; y >= 0; y--) {
      const peak = Math.max(bar[y * 4], bar[y * 4 + 1], bar[y * 4 + 2]);
      const level = Math.max(0, Math.min(1, (peak - 70) / 110));
      if (level === 0 && y < steps - 3) break;
      lit += level;
    }
    totals[kind] = lit / steps;
  }

  const invested = totals.weapon + totals.spirit + totals.vitality;
  if (invested === 0) {
    for (const kind of best.found) totals[kind] += 1;
  }
  return { ...totals, itemCount: best.found.length, invested };
}

/** Whether the scoreboard's rows are visible in an aligned strip. Only samples a few small areas. */
function hasTabScoreboardRows(
  stripRgba: Uint8Array,
  width: number,
  height: number,
  offsetY = 0
): boolean {
  if (height < 180 || width < 320 || stripRgba.length < width * height * 4) return false;

  const scaleX = width / HUD_CANON_W;
  const scaleY = height / HUD_TAB_CANON_H;

  let purpleCols = 0;
  let abilityCols = 0;
  const allCenters = [...HUD_LEFT_CENTERS, ...HUD_RIGHT_CENTERS];

  for (const c of allCenters) {
    const cx = Math.round(c * scaleX);
    let prp = 0;
    const py0 = Math.max(0, Math.round((123 + offsetY) * scaleY));
    const py1 = Math.min(height, Math.round((129 + offsetY) * scaleY));
    const px0 = Math.max(0, cx);
    const px1 = Math.min(width, Math.round(cx + 14 * scaleX));
    for (let y = py0; y < py1; y++) {
      for (let x = px0; x < px1; x++) {
        const idx = (y * width + x) * 4;
        const r = stripRgba[idx];
        const g = stripRgba[idx + 1];
        const b = stripRgba[idx + 2];
        if (b > 105 && r > 70 && b - g > 14 && r - g > 4) {
          prp += 1;
        }
      }
    }
    if (prp >= 2) purpleCols += 1;

    let brt = 0;
    let drk = 0;
    const ay0 = Math.max(0, Math.round((141 + offsetY) * scaleY));
    const ay1 = Math.min(height, Math.round((151 + offsetY) * scaleY));
    const ax0 = Math.max(0, Math.round(cx - 17 * scaleX));
    const ax1 = Math.min(width, Math.round(cx + 17 * scaleX));
    for (let y = ay0; y < ay1; y++) {
      for (let x = ax0; x < ax1; x++) {
        const idx = (y * width + x) * 4;
        const lum = (stripRgba[idx] + stripRgba[idx + 1] + stripRgba[idx + 2]) / 3;
        if (lum > 115) brt += 1;
        else if (lum < 75) drk += 1;
      }
    }
    if (brt >= 25 && drk >= 80) abilityCols += 1;
  }

  return purpleCols >= 7 && abilityCols >= 7;
}

/**
 * Cheap check for "is TAB held right now", meant to run about once a second during a match.
 * The game nudges the whole bar down slightly while the player is dead, hence the offsets.
 */
export function isTabScoreboardOpen(
  rawStripRgba: Uint8Array,
  width: number,
  height: number,
  alignment: HudAlignment
): boolean {
  const strip = applyHudAlignment(rawStripRgba, width, height, alignment);
  return [0, 3, -3].some((offsetY) => hasTabScoreboardRows(strip, width, height, offsetY));
}

/**
 * Detects whether the TAB scoreboard overlay is open and extracts per-enemy live build lean,
 * item slot count, and fed threat multiplier from the 640x260 canonical strip.
 * Enemy columns inside any `coveredX` range (canonical pixels) are left out.
 */
export function analyzeTabScoreboard(
  stripRgba: Uint8Array,
  width = HUD_CANON_W,
  height = HUD_CANON_H,
  enemyHeroIdsBySlot?: (number | null)[],
  coveredX?: [number, number][] | null
): TabScoreboardAnalysis {
  const slots = HUD_RIGHT_CENTERS.map((center, slotIndex) => ({ center, slotIndex })).filter(
    ({ center }) =>
      !coveredX?.some(
        ([from, to]) => center + TAB_COLUMN_HALF_W > from && center - TAB_COLUMN_HALF_W < to
      )
  );
  if (slots.length === 0 || !hasTabScoreboardRows(stripRgba, width, height)) {
    return { tabOpen: false, inferredStage: 'early', enemySignals: [] };
  }

  const cols = slots.map(({ center, slotIndex }) => ({
    slotIndex,
    ...readTabColumn(stripRgba, width, height, center),
  }));

  // Spent souls decide who is ahead; fall back to item counts if no investment bar was readable
  const hasBars = cols.some((col) => col.invested > 0);
  const powers = cols.map((col) => (hasBars ? col.invested : col.itemCount));
  const avgPower = powers.reduce((sum, p) => sum + p, 0) / powers.length;
  const maxPower = Math.max(0, ...powers);
  const avgItems = cols.reduce((sum, col) => sum + col.itemCount, 0) / cols.length;

  const inferredStage = inferTabStage(avgItems, hasBars ? avgPower : null);

  const enemySignals: TabEnemyBuildSignal[] = cols.map((col, colIndex) => {
    const { slotIndex } = col;
    const scores = { weapon: col.weapon, spirit: col.spirit, vitality: col.vitality };
    const sum = scores.weapon + scores.spirit + scores.vitality;
    let buildLean: TabBuildLean = 'none';
    if (sum > 0) {
      const [top] = (Object.keys(scores) as (keyof typeof scores)[]).sort(
        (a, b) => scores[b] - scores[a]
      );
      buildLean = scores[top] / sum >= 0.52 ? top : 'hybrid';
    }

    const power = powers[colIndex];
    const isFed =
      col.itemCount >= 2 && power >= avgPower * 1.25 && power >= maxPower * 0.85;
    const threatMultiplier = isFed
      ? 1.55
      : col.itemCount >= 2 && power > avgPower * 1.1
        ? 1.25
        : 1.0;

    return {
      slotIndex,
      heroId: enemyHeroIdsBySlot?.[slotIndex] ?? null,
      itemCount: col.itemCount,
      weaponScore: Math.round(scores.weapon * 100),
      vitalityScore: Math.round(scores.vitality * 100),
      spiritScore: Math.round(scores.spirit * 100),
      buildLean,
      isFed,
      threatMultiplier,
    };
  });

  return { tabOpen: true, inferredStage, enemySignals };
}

/**
 * Matches the 6 right-hand enemy portraits and the highlighted self portrait on either a
 * canonical 640x260 strip (with optional TAB scoreboard) or legacy 640x60 top strip.
 */
export function matchHudPortraits(params: {
  stripRgba: Uint8Array;
  width?: number;
  height?: number;
  templates: HeroPortraitTemplate[];
  minConfidence?: number;
  /** Reuse the alignment found on an earlier frame of the same scan. */
  alignment?: HudAlignment;
  /** Horizontal ranges hidden behind our own windows, in canonical pixels. */
  coveredX?: [number, number][] | null;
}): HudScanResult {
  const {
    stripRgba: rawStripRgba,
    width = HUD_CANON_W,
    height = HUD_CANON_H,
    templates,
    minConfidence = 0.25,
  } = params;

  let alignment =
    params.alignment ?? estimateHudAlignment(rawStripRgba, width, height, templates);
  let stripRgba = applyHudAlignment(rawStripRgba, width, height, alignment);
  let presence = detectHudPresence(stripRgba, width, height);
  if (!presence.hudDetected && stripRgba !== rawStripRgba) {
    alignment = IDENTITY_ALIGNMENT;
    stripRgba = rawStripRgba;
    presence = detectHudPresence(stripRgba, width, height);
  }
  if (!presence.hudDetected) {
    return {
      hudDetected: false,
      isPreMatch: false,
      leftTeam: presence.leftTeam,
      selfSlotIndex: null,
      selfHeroId: null,
      selfConfidence: 0,
      enemyHeroIds: [],
      enemyMatches: [],
      tabAnalysis: null,
    };
  }

  const selfDetect = detectSelfHeroSlotIndex(stripRgba, width, height, presence.leftTeam);

  if (templates.length === 0) {
    const emptyMatches = HUD_RIGHT_CENTERS.map((_, slotIndex) => ({
      slotIndex,
      heroId: null,
      confidence: 0,
    }));
    const tab = analyzeTabScoreboard(stripRgba, width, height, undefined, params.coveredX);
    return {
      hudDetected: true,
      isPreMatch: presence.isPreMatch,
      leftTeam: presence.leftTeam,
      selfSlotIndex: selfDetect.slotIndex,
      selfHeroId: null,
      selfConfidence: 0,
      enemyHeroIds: [],
      enemyMatches: emptyMatches,
      tabAnalysis: tab.tabOpen ? tab : null,
    };
  }

  const scaleX = width / HUD_CANON_W;
  const scaleY = resolveTopBarScaleY(height);
  const shiftsX = [-2, 0, 2];

  // Collect slots to assign: 0..5 = enemy slots, 6..11 = ally slots
  interface SlotTarget {
    key: number;
    isAlly: boolean;
    isSelf: boolean;
    slotIndex: number;
    centerX: number;
    overlay: SlotOverlayState;
  }
  const targets: SlotTarget[] = HUD_RIGHT_CENTERS.map((cx, slotIndex) => ({
    key: slotIndex,
    isAlly: false,
    isSelf: false,
    slotIndex,
    centerX: cx,
    overlay: detectSlotOverlayState(stripRgba, width, height, cx),
  }));
  HUD_LEFT_CENTERS.forEach((cx, slotIndex) => {
    targets.push({
      key: 6 + slotIndex,
      isAlly: true,
      isSelf: selfDetect.slotIndex === slotIndex,
      slotIndex,
      centerX: cx,
      overlay: detectSlotOverlayState(stripRgba, width, height, cx),
    });
  });

  // Evaluate best shifted score per (slot, template), caching resampled patches per shift
  const primaryCandidates: { targetKey: number; heroId: number; score: number }[] = [];
  const allyCandidates: { targetKey: number; heroId: number; score: number }[] = [];

  const slotRankings: {
    target: SlotTarget;
    slotMinConf: number;
    ranked: [number, number][];
  }[] = [];

  for (const target of targets) {
    const baseCropW = PORTRAIT_W * scaleX;
    const baseCropH = PORTRAIT_H * scaleY;
    const baseCropX = target.centerX * scaleX - baseCropW / 2;
    const baseCropY = PORTRAIT_Y * scaleY;
    const shiftsY =
      target.isSelf
        ? [-2, 0, 2, 6, 8, 10, 12]
        : [-2, 0, 2];

    const sampledShifts: {
      patch: Uint8Array;
      raw: ReturnType<typeof computeRawPatchFeatures>;
      redMask: Float32Array | null;
    }[] = [];

    for (const dy of shiftsY) {
      for (const dx of shiftsX) {
        const patch = resampleRgbaRegion(
          stripRgba,
          width,
          height,
          baseCropX + dx * scaleX,
          baseCropY + dy * scaleY,
          baseCropW,
          baseCropH,
          TEMPLATE_W,
          TEMPLATE_H
        );
        const raw = computeRawPatchFeatures(patch);
        const redMask = target.overlay.hasRedOverlay ? buildRedExclusionMask(patch) : null;
        sampledShifts.push({ patch, raw, redMask });
      }
    }

    const bestByHero = new Map<number, number>();
    const slotMinConf = target.overlay.isDead ? Math.max(0.22, minConfidence - 0.03) : minConfidence;

    // Dead portraits are grayscale, so color cannot be used to rule heroes out
    const slotTemplates = target.overlay.hasRedOverlay
      ? templates
      : shortlistTemplates(
          sampledShifts.map((s) => s.patch),
          templates
        );
    for (const tpl of slotTemplates) {
      let bestScore = -1;
      for (const sample of sampledShifts) {
        let s: number;
        if (sample.redMask) {
          s = scoreMaskedPatchAgainstTemplate(
            sample.raw,
            sample.redMask,
            tpl,
            target.overlay.isDead
          );
        } else {
          const patchFeats = computeNormalizedFeatures(sample.patch, tpl.maskWeights);
          s = scorePatchAgainstTemplate(patchFeats, tpl);
        }
        if (s > bestScore) bestScore = s;
      }
      bestByHero.set(tpl.heroId, Math.max(bestScore, bestByHero.get(tpl.heroId) ?? -1));
    }

    slotRankings.push({
      target,
      slotMinConf,
      ranked: [...bestByHero.entries()].sort((a, b) => b[1] - a[1]),
    });
  }

  const isClearLead = (ranked: [number, number][]) =>
    ranked.length < 2 ||
    ranked[0][1] >= CLEAR_MATCH_SCORE ||
    ranked[0][1] - ranked[1][1] >= MIN_RUNNER_UP_MARGIN;

  // A hero clearly seen in one slot cannot be the lookalike that blurs another slot
  const claimedBy = new Map<number, { key: number; score: number }>();
  for (const { target, ranked } of slotRankings) {
    if (ranked.length === 0 || ranked[0][1] < CLAIM_SCORE || !isClearLead(ranked)) continue;
    const [heroId, score] = ranked[0];
    if (score > (claimedBy.get(heroId)?.score ?? 0)) claimedBy.set(heroId, { key: target.key, score });
  }

  for (const { target, slotMinConf, ranked } of slotRankings) {
    const open = ranked.filter(([heroId]) => {
      const claim = claimedBy.get(heroId);
      return !claim || claim.key === target.key;
    });
    // Leave the slot empty (shown as "?") when no hero is clearly ahead of the runner-up
    if (!isClearLead(open)) continue;
    const bucket = !target.isAlly || target.isSelf ? primaryCandidates : allyCandidates;
    for (const [heroId, score] of open) {
      if (score >= slotMinConf) bucket.push({ targetKey: target.key, heroId, score });
    }
  }

  // Unique greedy assignment: enemies + detected self slot first, then remaining ally slots
  primaryCandidates.sort((a, b) => b.score - a.score);
  allyCandidates.sort((a, b) => b.score - a.score);
  const assignedTarget = new Map<number, { heroId: number; score: number }>();
  const usedHeroes = new Set<number>();

  for (const c of primaryCandidates) {
    if (assignedTarget.has(c.targetKey) || usedHeroes.has(c.heroId)) continue;
    assignedTarget.set(c.targetKey, { heroId: c.heroId, score: c.score });
    usedHeroes.add(c.heroId);
  }
  for (const c of allyCandidates) {
    if (assignedTarget.has(c.targetKey) || usedHeroes.has(c.heroId)) continue;
    assignedTarget.set(c.targetKey, { heroId: c.heroId, score: c.score });
    usedHeroes.add(c.heroId);
  }

  const enemyMatches: HudSlotMatch[] = HUD_RIGHT_CENTERS.map((_, slotIndex) => {
    const match = assignedTarget.get(slotIndex);
    const slotOverlay = targets[slotIndex]?.overlay;
    return {
      slotIndex,
      heroId: match ? match.heroId : null,
      confidence: match ? Number(match.score.toFixed(3)) : 0,
      isDead: slotOverlay?.isDead ?? false,
    };
  });

  const allyMatches: HudSlotMatch[] = HUD_LEFT_CENTERS.map((_, slotIndex) => {
    const match = assignedTarget.get(6 + slotIndex);
    const slotOverlay = targets[6 + slotIndex]?.overlay;
    return {
      slotIndex,
      heroId: match ? match.heroId : null,
      confidence: match ? Number(match.score.toFixed(3)) : 0,
      isDead: slotOverlay?.isDead ?? false,
    };
  });

  const enemyHeroIds = enemyMatches
    .map((m) => m.heroId)
    .filter((id): id is number => id !== null);

  const selfMatch =
    selfDetect.slotIndex !== null ? assignedTarget.get(6 + selfDetect.slotIndex) : undefined;
  const tab = analyzeTabScoreboard(
    stripRgba,
    width,
    height,
    enemyMatches.map((m) => m.heroId),
    params.coveredX
  );

  return {
    hudDetected: true,
    isPreMatch: presence.isPreMatch,
    leftTeam: presence.leftTeam,
    selfSlotIndex: selfDetect.slotIndex,
    selfHeroId: selfMatch ? selfMatch.heroId : null,
    selfConfidence: selfMatch ? Number(selfMatch.score.toFixed(3)) : 0,
    enemyHeroIds,
    enemyMatches,
    allyMatches,
    tabAnalysis: tab.tabOpen ? tab : null,
    enemyStreakSlots: detectEnemyStreakSlots(stripRgba, width, height),
    alignment,
  };
}

/** Portrait art the game can show for a hero: normal first, then low-health and taunting versions. */
export function getHeroPortraitVariantUrls(cardUrl: string): string[] {
  const m = /^(.*_card)(\.(?:webp|png))$/.exec(cardUrl);
  return m ? [cardUrl, `${m[1]}_critical${m[2]}`, `${m[1]}_gloat${m[2]}`] : [cardUrl];
}

/** Whether one frame is clear enough that capturing more frames would not change the result. */
export function isClearHudScan(scan: HudScanResult): boolean {
  if (!scan.hudDetected || scan.selfHeroId === null) return false;
  return scan.enemyMatches.every((m) => m.heroId !== null && m.confidence >= CLEAR_MATCH_SCORE);
}

/**
 * Merges several frames of the same moment by majority vote, so one frame with a flame effect
 * or a bright background behind a portrait cannot decide a slot on its own.
 */
export function combineHudScans(scans: HudScanResult[]): HudScanResult {
  const frames = scans.filter((s) => s.hudDetected);
  if (frames.length === 0) return scans[0];
  if (frames.length === 1) return frames[0];

  const voteSlots = (pick: (s: HudScanResult) => HudSlotMatch[]): HudSlotMatch[] => {
    const slots = Array.from({ length: 6 }, (_, slotIndex) => {
      const seen = frames
        .map((f) => pick(f).find((m) => m.slotIndex === slotIndex))
        .filter((m): m is HudSlotMatch => m !== undefined);
      const isDead = seen.filter((m) => m.isDead).length * 2 > seen.length;
      const tally = new Map<number, { votes: number; sum: number; max: number }>();
      for (const m of seen) {
        if (m.heroId === null) continue;
        const t = tally.get(m.heroId) ?? { votes: 0, sum: 0, max: 0 };
        t.votes += 1;
        t.sum += m.confidence;
        t.max = Math.max(t.max, m.confidence);
        tally.set(m.heroId, t);
      }
      const ranked = [...tally.entries()].sort((a, b) => b[1].sum - a[1].sum);
      const top = ranked[0];
      const accepted =
        top !== undefined &&
        (top[1].votes * 2 > frames.length ||
          (ranked.length === 1 && top[1].max >= CLEAR_MATCH_SCORE));
      return {
        slotIndex,
        heroId: accepted ? top[0] : null,
        confidence: accepted ? Number((top[1].sum / top[1].votes).toFixed(3)) : 0,
        isDead,
      };
    });
    // Frames can disagree on where a hero sits; keep only the stronger slot
    for (const a of slots) {
      const stronger = slots.some(
        (b) =>
          b !== a &&
          a.heroId !== null &&
          b.heroId === a.heroId &&
          (b.confidence > a.confidence ||
            (b.confidence === a.confidence && b.slotIndex < a.slotIndex))
      );
      if (stronger) {
        a.heroId = null;
        a.confidence = 0;
      }
    }
    return slots;
  };

  const enemyMatches = voteSlots((s) => s.enemyMatches);
  const allyMatches = voteSlots((s) => s.allyMatches ?? []);

  const selfVotes = new Map<number, number>();
  for (const f of frames) {
    if (f.selfSlotIndex !== null) {
      selfVotes.set(f.selfSlotIndex, (selfVotes.get(f.selfSlotIndex) ?? 0) + 1);
    }
  }
  const rankedSelf = [...selfVotes.entries()].sort((a, b) => b[1] - a[1]);
  const selfSlotIndex =
    rankedSelf.length > 0 && (rankedSelf.length === 1 || rankedSelf[0][1] > rankedSelf[1][1])
      ? rankedSelf[0][0]
      : null;
  const selfMatch = selfSlotIndex !== null ? allyMatches[selfSlotIndex] : null;
  const lastTab = [...frames].reverse().find((f) => f.tabAnalysis)?.tabAnalysis ?? null;

  return {
    ...frames[0],
    selfSlotIndex,
    selfHeroId: selfMatch?.heroId ?? null,
    selfConfidence: selfMatch?.confidence ?? 0,
    enemyHeroIds: enemyMatches
      .map((m) => m.heroId)
      .filter((id): id is number => id !== null),
    enemyMatches,
    allyMatches,
    enemyStreakSlots: frames[frames.length - 1].enemyStreakSlots,
    tabAnalysis: lastTab,
  };
}

export type LaneColorKey = 'yellow' | 'blue' | 'green';

export interface LockedMatchRoster {
  /** Enemy hero IDs indexed by top-HUD right slot (0..5). */
  enemySlots: (number | null)[];
  /** Ally hero IDs indexed by top-HUD left slot (0..5), used to infer self lane when picked manually. */
  allySlots?: (number | null)[];
  /** Per-slot match confidence (0..1) when that slot was locked. */
  slotConfidences?: number[];
  /** True when a slot was matched while the hero was dead (eligible for live upgrade later). */
  slotFromDead?: boolean[];
  selfHeroId: number | null;
  selfSlotIndex: number | null;
  leftTeam: 'amber' | 'sapphire';
  lockedAt: number;
}

export function findAllySlotIndexInRoster(
  roster: LockedMatchRoster | null | undefined,
  heroId: number | null | undefined
): number | null {
  if (!roster?.allySlots || !heroId || heroId <= 0) return null;
  const idx = roster.allySlots.findIndex((id) => id === heroId);
  return idx >= 0 && idx < 6 ? idx : null;
}

export function getLanePairIndex(slotIndex: number): 0 | 1 | 2 {
  if (slotIndex <= 1) return 0;
  if (slotIndex <= 3) return 1;
  return 2;
}

export function getLaneEnemySlotIndices(selfSlotIndex: number): [number, number] {
  const pair = getLanePairIndex(selfSlotIndex);
  return [pair * 2, pair * 2 + 1];
}

/**
 * Returns the visual lane color for a left-to-right pair index (0, 1, 2).
 * Amber left-to-right is Yellow / Blue / Green; Sapphire (rotated 180°) is Green / Blue / Yellow.
 */
export function getLaneColorForPair(
  pairIndex: 0 | 1 | 2,
  leftTeam: 'amber' | 'sapphire'
): LaneColorKey {
  if (leftTeam === 'amber') {
    return pairIndex === 0 ? 'yellow' : pairIndex === 1 ? 'blue' : 'green';
  }
  return pairIndex === 0 ? 'green' : pairIndex === 1 ? 'blue' : 'yellow';
}

export function getAllEnemiesFromRoster(roster: LockedMatchRoster): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const id of roster.enemySlots) {
    if (id !== null && Number.isFinite(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function getLaneEnemiesFromRoster(
  roster: LockedMatchRoster,
  pairOverride?: 0 | 1 | 2 | null
): number[] {
  const pair = pairOverride ?? getLanePairIndex(roster.selfSlotIndex ?? 0);
  const slotA = pair * 2;
  const slotB = pair * 2 + 1;
  const seen = new Set<number>();
  const out: number[] = [];
  for (const id of [roster.enemySlots[slotA], roster.enemySlots[slotB]]) {
    if (id !== null && Number.isFinite(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function createLockedMatchRoster(
  scan: HudScanResult,
  now = Date.now()
): LockedMatchRoster {
  const enemySlots: (number | null)[] = Array(6).fill(null);
  const allySlots: (number | null)[] = Array(6).fill(null);
  const slotConfidences: number[] = Array(6).fill(0);
  const slotFromDead: boolean[] = Array(6).fill(false);
  for (const m of scan.enemyMatches) {
    if (m.slotIndex >= 0 && m.slotIndex < 6) {
      enemySlots[m.slotIndex] = m.heroId;
      slotConfidences[m.slotIndex] = m.confidence;
      slotFromDead[m.slotIndex] = Boolean(m.isDead);
    }
  }
  if (scan.allyMatches) {
    for (const m of scan.allyMatches) {
      if (m.slotIndex >= 0 && m.slotIndex < 6) {
        allySlots[m.slotIndex] = m.heroId;
      }
    }
  }
  if (scan.selfSlotIndex !== null && scan.selfSlotIndex >= 0 && scan.selfSlotIndex < 6 && scan.selfHeroId !== null) {
    allySlots[scan.selfSlotIndex] = scan.selfHeroId;
  }
  return {
    enemySlots,
    allySlots,
    slotConfidences,
    slotFromDead,
    selfHeroId: scan.selfHeroId,
    selfSlotIndex: scan.selfSlotIndex,
    leftTeam: scan.leftTeam,
    lockedAt: now,
  };
}

/** Clear, living portraits that must contradict the locked roster before it counts as a new match. */
const NEW_MATCH_MIN_CONTRADICTIONS = 3;

/**
 * Determines whether a fresh scan belongs to the same match as the locked roster.
 * Players nearly always keep their top-bar slot, so both teams are compared slot by slot; a pair
 * that trades places (see findMovedHeroes) is too little to count as a new match. Heroes shared by two matches (common, even on the same team) prove nothing on their own.
 * Dead and unclear portraits never count as evidence of a new match.
 */
export function isSameMatchAsRoster(
  roster: LockedMatchRoster,
  scan: HudScanResult
): boolean {
  if (!roster.enemySlots.some((id) => id !== null && id > 0)) return false;

  let agreements = 0;
  let contradictions = 0;
  const compare = (lockedSlots: (number | null)[], matches: HudSlotMatch[]) => {
    for (const m of matches) {
      const lockedId = lockedSlots[m.slotIndex] ?? null;
      if (m.heroId === null || lockedId === null) continue;
      if (m.heroId === lockedId) agreements += 1;
      else if (!m.isDead && m.confidence >= CLEAR_MATCH_SCORE) contradictions += 1;
    }
  };
  compare(roster.enemySlots, scan.enemyMatches);
  compare(roster.allySlots ?? [], scan.allyMatches ?? []);

  return contradictions < NEW_MATCH_MIN_CONTRADICTIONS || contradictions < agreements;
}

/**
 * Whether a scan shows a running match clearly enough to act on it without the user asking:
 * nearly every enemy alive and recognized, and most of the own team too.
 */
export function isConfidentMatchScan(scan: HudScanResult): boolean {
  if (!scan.hudDetected) return false;
  const isClear = (m: HudSlotMatch) => m.heroId !== null && m.confidence >= CLEAR_MATCH_SCORE;
  const enemies = scan.enemyMatches.filter((m) => isClear(m) && !m.isDead).length;
  const allies = (scan.allyMatches ?? []).filter(isClear).length;
  return enemies >= 5 && allies >= 4;
}

/**
 * Whether a scan made while TAB is open can be used without asking, just like a press on the scan
 * button. A locked roster is only replaced by a clearly different match.
 */
export function canApplyTabScan(roster: LockedMatchRoster | null, scan: HudScanResult): boolean {
  if (!scan.hudDetected || !scan.tabAnalysis?.tabOpen) return false;
  if (!roster) return scan.enemyHeroIds.length > 0;
  return isSameMatchAsRoster(roster, scan) || isConfidentMatchScan(scan);
}

/**
 * Finds locked slots whose hero is clearly standing in another slot now, while a different hero is
 * clearly in theirs. That takes two clear portraits that agree with each other, so unlike a single
 * contradicting portrait it is enough to overrule even a strong lock.
 */
function findMovedHeroes(
  lockedSlots: (number | null)[],
  matches: HudSlotMatch[]
): HudSlotMatch[] {
  const clear = matches.filter(
    (m) =>
      m.slotIndex >= 0 &&
      m.slotIndex < 6 &&
      m.heroId !== null &&
      !m.isDead &&
      m.confidence >= CLEAR_MATCH_SCORE
  );
  return clear.filter((m) => {
    const lockedId = lockedSlots[m.slotIndex];
    return (
      lockedId !== null &&
      lockedId !== m.heroId &&
      clear.some((other) => other.slotIndex !== m.slotIndex && other.heroId === lockedId)
    );
  });
}

/**
 * Safely merges a subsequent same-match scan into a locked roster:
 * - Overwrites a slot locked while alive only when a clear alive match contradicts a weak one,
 *   so a wrong first read can be corrected (manual picks have confidence 1 and are never replaced).
 * - Fills previously empty (null) slots and upgrades tentative dead-matched slots
 *   when a later scan sees those heroes alive (or much more clearly).
 * - Follows heroes that are clearly in another slot than the locked one, on both teams.
 */
export function mergeScanIntoLockedRoster(
  roster: LockedMatchRoster,
  scan: HudScanResult
): { roster: LockedMatchRoster; healedCount: number; selfUpdated: boolean } {
  const nextSlots: (number | null)[] = [...roster.enemySlots];
  const nextAllySlots: (number | null)[] = roster.allySlots
    ? [...roster.allySlots]
    : Array(6).fill(null);
  const nextConfs: number[] = roster.slotConfidences
    ? [...roster.slotConfidences]
    : Array(6).fill(0.75);
  const nextFromDead: boolean[] = roster.slotFromDead
    ? [...roster.slotFromDead]
    : Array(6).fill(false);

  let allyUpdated = false;
  if (scan.allyMatches) {
    const movedAllies = findMovedHeroes(nextAllySlots, scan.allyMatches);
    for (const m of movedAllies) {
      const previousSlot = nextAllySlots.indexOf(m.heroId);
      if (previousSlot >= 0) nextAllySlots[previousSlot] = null;
      nextAllySlots[m.slotIndex] = m.heroId;
      allyUpdated = true;
    }
    for (const m of scan.allyMatches) {
      if (m.slotIndex >= 0 && m.slotIndex < 6 && m.heroId !== null && nextAllySlots[m.slotIndex] === null) {
        nextAllySlots[m.slotIndex] = m.heroId;
        allyUpdated = true;
      }
    }
  }

  let nextSelfHeroId = roster.selfHeroId;
  let nextSelfSlotIndex = roster.selfSlotIndex;
  let selfUpdated = false;
  if (nextSelfHeroId === null && scan.selfHeroId !== null) {
    nextSelfHeroId = scan.selfHeroId;
    nextSelfSlotIndex = scan.selfSlotIndex ?? nextSelfSlotIndex;
    selfUpdated = true;
  } else if (nextSelfSlotIndex === null && scan.selfSlotIndex !== null && (nextSelfHeroId === null || nextSelfHeroId === scan.selfHeroId)) {
    nextSelfSlotIndex = scan.selfSlotIndex;
    selfUpdated = true;
  }
  const movedSelf = (scan.allyMatches ?? []).find(
    (m) =>
      m.heroId === nextSelfHeroId &&
      m.heroId !== null &&
      !m.isDead &&
      m.confidence >= CLEAR_MATCH_SCORE &&
      nextAllySlots[m.slotIndex] === m.heroId
  );
  if (movedSelf && nextSelfSlotIndex !== null && movedSelf.slotIndex !== nextSelfSlotIndex) {
    nextSelfSlotIndex = movedSelf.slotIndex;
    selfUpdated = true;
  }
  if (nextSelfSlotIndex === null && nextSelfHeroId !== null) {
    const inferredIdx = nextAllySlots.findIndex((id) => id === nextSelfHeroId);
    if (inferredIdx >= 0) {
      nextSelfSlotIndex = inferredIdx;
      selfUpdated = true;
    }
  }
  if (nextSelfSlotIndex !== null && nextSelfSlotIndex >= 0 && nextSelfSlotIndex < 6 && nextSelfHeroId !== null && nextAllySlots[nextSelfSlotIndex] === null) {
    nextAllySlots[nextSelfSlotIndex] = nextSelfHeroId;
    allyUpdated = true;
  }

  let healedCount = 0;
  for (const m of findMovedHeroes(nextSlots, scan.enemyMatches)) {
    const previousSlot = nextSlots.indexOf(m.heroId);
    if (previousSlot >= 0) {
      nextSlots[previousSlot] = null;
      nextConfs[previousSlot] = 0;
      nextFromDead[previousSlot] = false;
    }
    nextSlots[m.slotIndex] = m.heroId;
    nextConfs[m.slotIndex] = m.confidence;
    nextFromDead[m.slotIndex] = false;
    healedCount += 1;
  }

  // Confirmed alive heroes must never be duplicated into another slot
  const confirmedUsed = new Set<number>();
  if (nextSelfHeroId !== null) confirmedUsed.add(nextSelfHeroId);
  for (let i = 0; i < 6; i++) {
    const id = nextSlots[i];
    if (id !== null && !nextFromDead[i]) {
      confirmedUsed.add(id);
    }
  }

  for (const m of scan.enemyMatches) {
    if (m.slotIndex < 0 || m.slotIndex >= 6 || m.heroId === null) continue;
    const curId = nextSlots[m.slotIndex];
    const curDead = nextFromDead[m.slotIndex];
    const curConf = nextConfs[m.slotIndex] ?? 0;

    const shouldCorrectWeakLock =
      curId !== null &&
      !curDead &&
      m.heroId !== curId &&
      !m.isDead &&
      curConf < CLEAR_MATCH_SCORE &&
      m.confidence >= CLEAR_MATCH_SCORE &&
      m.confidence >= curConf + 0.15;
    if (curId !== null && !curDead && !shouldCorrectWeakLock) continue;

    // Avoid duplicating a hero already confirmed in another slot
    if (confirmedUsed.has(m.heroId)) continue;

    const shouldFillEmpty = curId === null && m.confidence >= (m.isDead ? 0.34 : 0.28);
    const shouldUpgradeDeadToAlive = curDead && !m.isDead && m.confidence >= 0.36;
    const shouldUpgradeDeadBetter =
      curDead && Boolean(m.isDead) && m.confidence >= curConf + 0.15;

    if (
      shouldFillEmpty ||
      shouldUpgradeDeadToAlive ||
      shouldUpgradeDeadBetter ||
      shouldCorrectWeakLock
    ) {
      // Remove any stale duplicate in another tentative dead slot
      for (let j = 0; j < 6; j++) {
        if (j !== m.slotIndex && nextFromDead[j] && nextSlots[j] === m.heroId) {
          nextSlots[j] = null;
          nextConfs[j] = 0;
          nextFromDead[j] = false;
        }
      }
      const changedHero = curId !== m.heroId;
      if (changedHero && curId !== null) confirmedUsed.delete(curId);
      nextSlots[m.slotIndex] = m.heroId;
      nextConfs[m.slotIndex] = m.confidence;
      nextFromDead[m.slotIndex] = Boolean(m.isDead);
      if (!m.isDead) confirmedUsed.add(m.heroId);
      if (changedHero || (curDead && !m.isDead)) {
        healedCount += 1;
      }
    }
  }

  if (healedCount === 0 && !selfUpdated && !allyUpdated) {
    return { roster, healedCount: 0, selfUpdated: false };
  }

  return {
    roster: {
      ...roster,
      enemySlots: nextSlots,
      allySlots: nextAllySlots,
      slotConfidences: nextConfs,
      slotFromDead: nextFromDead,
      selfHeroId: nextSelfHeroId,
      selfSlotIndex: nextSelfSlotIndex,
    },
    healedCount,
    selfUpdated,
  };
}

/**
 * Maps live TAB scoreboard signals onto the locked roster's hero IDs by fixed slot index (0..5)
 * so dead or killstreak enemies still receive accurate live build & fed indicators.
 */
export function remapTabSignalsToRoster(
  roster: LockedMatchRoster,
  tab: TabScoreboardAnalysis
): Record<number, TabEnemyBuildSignal> {
  const mapped: Record<number, TabEnemyBuildSignal> = {};
  for (const sig of tab.enemySignals) {
    if (sig.slotIndex < 0 || sig.slotIndex >= 6) continue;
    const lockedHeroId = roster.enemySlots[sig.slotIndex];
    if (lockedHeroId === null || lockedHeroId <= 0) continue;
    mapped[lockedHeroId] = {
      ...sig,
      heroId: lockedHeroId,
    };
  }
  return mapped;
}
