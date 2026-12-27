export const HUD_CANON_W = 640;
export const HUD_TOP_BAR_H = 60;
export const HUD_TAB_CANON_H = 230;
export const HUD_CANON_H = HUD_TAB_CANON_H;

// Slot centers inside the canonical 640px-wide strip (500 px per hudScale, centered at x=320)
export const HUD_LEFT_CENTERS = [48.7, 89.5, 130.2, 171.0, 211.7, 252.4] as const;
export const HUD_RIGHT_CENTERS = [387.6, 428.4, 469.1, 509.9, 550.6, 591.3] as const;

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
  rNorm: Float32Array;
  gNorm: Float32Array;
  bNorm: Float32Array;
  gxNorm: Float32Array;
  gyNorm: Float32Array;
}

export interface HudSlotMatch {
  slotIndex: number;
  heroId: number | null;
  confidence: number;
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
  tabAnalysis: TabScoreboardAnalysis | null;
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
  const cropH = Math.min(height, Math.max(60, Math.round(0.46 * hudScale)));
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
    isPreMatch: !badgeDetected && centerBarDetected,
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

  let bestIdx = -1;
  let bestScore = 0;
  let secondScore = 0;

  // Pass 1: Colored banner (Amber / Sapphire / Killstreak Mint / Killstreak Gold)
  HUD_LEFT_CENTERS.forEach((c, idx) => {
    const cx = Math.round(c * scaleX);
    const x0 = Math.max(0, cx - halfW);
    const x1 = Math.min(w, cx + halfW);
    let leftHit = 0;
    let leftTotal = 0;
    let rightHit = 0;
    let rightTotal = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = (y * w + x) * 4;
        const r = stripRgba[p];
        const g = stripRgba[p + 1];
        const b = stripRgba[p + 2];
        const isTeamHighlight =
          leftTeam === 'amber'
            ? r > 175 && g > 75 && g < 225 && b < 130 && r - b > 65
            : b > 170 && g > 95 && g < 240 && r < 150 && b - r > 55;
        const isHighlight =
          isTeamHighlight || isKillstreakMintPixel(r, g, b) || isKillstreakGoldPixel(r, g, b);
        if (x < cx) {
          if (isHighlight) leftHit += 1;
          leftTotal += 1;
        } else {
          if (isHighlight) rightHit += 1;
          rightTotal += 1;
        }
      }
    }
    const leftRatio = leftTotal > 0 ? leftHit / leftTotal : 0;
    const rightRatio = rightTotal > 0 ? rightHit / rightTotal : 0;
    const total = leftTotal + rightTotal;
    const ratio =
      total > 0 && Math.min(leftRatio, rightRatio) >= 0.15
        ? (leftHit + rightHit) / total
        : 0;
    if (ratio > bestScore) {
      secondScore = bestScore;
      bestScore = ratio;
      bestIdx = idx;
    } else if (ratio > secondScore) {
      secondScore = ratio;
    }
  });

  if (bestIdx >= 0 && bestScore >= 0.2 && bestScore >= secondScore * 2.0 + 0.08) {
    return { slotIndex: bestIdx, score: bestScore, secondScore, highlightStyle: 'colored' };
  }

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

function computeNormalizedFeatures(
  rgba: Uint8Array,
  maskWeights: Float32Array
): {
  rNorm: Float32Array;
  gNorm: Float32Array;
  bNorm: Float32Array;
  gxNorm: Float32Array;
  gyNorm: Float32Array;
} {
  const n = TEMPLATE_W * TEMPLATE_H;
  const rBuf = new Float32Array(n);
  const gBuf = new Float32Array(n);
  const bBuf = new Float32Array(n);
  const lum = new Float32Array(n);

  let wSum = 0;
  let rMean = 0;
  let gMean = 0;
  let bMean = 0;

  for (let i = 0; i < n; i++) {
    const w = maskWeights[i];
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    rBuf[i] = r;
    gBuf[i] = g;
    bBuf[i] = b;
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    if (w > 0) {
      wSum += w;
      rMean += r * w;
      gMean += g * w;
      bMean += b * w;
    }
  }

  if (wSum > 0) {
    rMean /= wSum;
    gMean /= wSum;
    bMean /= wSum;
  }

  const normalizeWeighted = (vals: Float32Array, mean: number) => {
    const out = new Float32Array(n);
    let sq = 0;
    for (let i = 0; i < n; i++) {
      const w = maskWeights[i];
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
  };

  const rNorm = normalizeWeighted(rBuf, rMean);
  const gNorm = normalizeWeighted(gBuf, gMean);
  const bNorm = normalizeWeighted(bBuf, bMean);

  const gxBuf = new Float32Array(n);
  const gyBuf = new Float32Array(n);
  let gxMean = 0;
  let gyMean = 0;
  let gwSum = 0;

  for (let y = 1; y < TEMPLATE_H - 1; y++) {
    for (let x = 1; x < TEMPLATE_W - 1; x++) {
      const i = y * TEMPLATE_W + x;
      const w = maskWeights[i];
      if (w <= 0) continue;
      const tl = lum[(y - 1) * TEMPLATE_W + (x - 1)];
      const tc = lum[(y - 1) * TEMPLATE_W + x];
      const tr = lum[(y - 1) * TEMPLATE_W + (x + 1)];
      const ml = lum[y * TEMPLATE_W + (x - 1)];
      const mr = lum[y * TEMPLATE_W + (x + 1)];
      const bl = lum[(y + 1) * TEMPLATE_W + (x - 1)];
      const bc = lum[(y + 1) * TEMPLATE_W + x];
      const br = lum[(y + 1) * TEMPLATE_W + (x + 1)];
      const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const gy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
      gxBuf[i] = gx;
      gyBuf[i] = gy;
      gxMean += gx * w;
      gyMean += gy * w;
      gwSum += w;
    }
  }
  if (gwSum > 0) {
    gxMean /= gwSum;
    gyMean /= gwSum;
  }

  return {
    rNorm,
    gNorm,
    bNorm,
    gxNorm: normalizeWeighted(gxBuf, gxMean),
    gyNorm: normalizeWeighted(gyBuf, gyMean),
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
    gxNorm: Float32Array;
    gyNorm: Float32Array;
  },
  tpl: HeroPortraitTemplate
): number {
  const rgbNcc =
    (dot(patchFeats.rNorm, tpl.rNorm) +
      dot(patchFeats.gNorm, tpl.gNorm) +
      dot(patchFeats.bNorm, tpl.bNorm)) /
    3;
  const gradNcc =
    (dot(patchFeats.gxNorm, tpl.gxNorm) + dot(patchFeats.gyNorm, tpl.gyNorm)) / 2;
  return 0.65 * rgbNcc + 0.35 * gradNcc;
}

/**
 * Detects whether the TAB scoreboard overlay is open and extracts per-enemy live build lean,
 * item slot count, and fed threat multiplier from the 640x230 canonical strip.
 */
export function analyzeTabScoreboard(
  stripRgba: Uint8Array,
  width = HUD_CANON_W,
  height = HUD_CANON_H,
  enemyHeroIdsBySlot?: (number | null)[]
): TabScoreboardAnalysis {
  if (height < 180 || width < 320 || stripRgba.length < width * height * 4) {
    return { tabOpen: false, inferredStage: 'early', enemySignals: [] };
  }

  const scaleX = width / HUD_CANON_W;
  const scaleY = height / HUD_TAB_CANON_H;

  let purpleCols = 0;
  let abilityCols = 0;
  const allCenters = [...HUD_LEFT_CENTERS, ...HUD_RIGHT_CENTERS];

  for (const c of allCenters) {
    const cx = Math.round(c * scaleX);
    let prp = 0;
    const py0 = Math.max(0, Math.round(123 * scaleY));
    const py1 = Math.min(height, Math.round(129 * scaleY));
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
    const ay0 = Math.max(0, Math.round(141 * scaleY));
    const ay1 = Math.min(height, Math.round(151 * scaleY));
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

  if (purpleCols < 7 || abilityCols < 7) {
    return { tabOpen: false, inferredStage: 'early', enemySignals: [] };
  }

  const rawCols: {
    slotIndex: number;
    heroId: number | null;
    itemCount: number;
    weaponScore: number;
    vitalityScore: number;
    spiritScore: number;
    power: number;
  }[] = [];

  HUD_RIGHT_CENTERS.forEach((c, slotIndex) => {
    const cx = Math.round(c * scaleX);
    let weaponScore = 0;
    let vitalityScore = 0;
    let spiritScore = 0;

    // 1. Sample 3 vertical category investment bars (y = 95..106)
    const by0 = Math.max(0, Math.round(95 * scaleY));
    const by1 = Math.min(height, Math.round(106 * scaleY));
    const sampleBar = (dx0: number, dx1: number, mode: 'w' | 's' | 'v') => {
      let hits = 0;
      const x0 = Math.max(0, Math.round(cx + dx0 * scaleX));
      const x1 = Math.min(width, Math.round(cx + dx1 * scaleX));
      for (let y = by0; y < by1; y++) {
        for (let x = x0; x < x1; x++) {
          const idx = (y * width + x) * 4;
          const r = stripRgba[idx];
          const g = stripRgba[idx + 1];
          const b = stripRgba[idx + 2];
          if (mode === 'w' && r > 145 && g > 75 && b < 85 && r - b > 45) hits += 1;
          else if (mode === 's' && b > 120 && r > 80 && b - g > 16) hits += 1;
          else if (mode === 'v' && g > 115 && g - r > 18 && g - b > 12) hits += 1;
        }
      }
      return hits;
    };
    weaponScore += sampleBar(-10, -4, 'w') * 2;
    spiritScore += sampleBar(-3, 3, 's') * 2;
    vitalityScore += sampleBar(4, 10, 'v') * 2;

    // Reference empty dark panel luminance (y = 132..138)
    let refSum = 0;
    let refCnt = 0;
    const ry0 = Math.max(0, Math.round(132 * scaleY));
    const ry1 = Math.min(height, Math.round(138 * scaleY));
    const rx0 = Math.max(0, Math.round(cx - 14 * scaleX));
    const rx1 = Math.min(width, Math.round(cx + 14 * scaleX));
    for (let y = ry0; y < ry1; y++) {
      for (let x = rx0; x < rx1; x++) {
        const idx = (y * width + x) * 4;
        refSum += (stripRgba[idx] + stripRgba[idx + 1] + stripRgba[idx + 2]) / 3;
        refCnt += 1;
      }
    }
    const refLum = refCnt > 0 ? refSum / refCnt : 45;

    // 2. Bounded item tile grid (4 rows x 2 cols, strictly stopping before scene bleed)
    let itemCount = 0;
    let prevRowTiles = 2;
    const tileW = Math.max(6, Math.round(14 * scaleX));
    const tileH = Math.max(6, Math.round(14 * scaleY));

    for (let row = 0; row < 4; row++) {
      const y0 = Math.round((155 + row * 16) * scaleY);
      const y1 = Math.min(height, y0 + tileH);
      if (y0 >= height - 2) break;

      if (row > 0) {
        if (prevRowTiles < 2) break;
        const leftGx = Math.max(0, Math.round(cx - 17 * scaleX));
        const rightGx = Math.min(width - 1, Math.round(cx + 17 * scaleX));
        let gSum = 0;
        let gCnt = 0;
        for (let y = y0; y < y1; y++) {
          const li = (y * width + leftGx) * 4;
          const ri = (y * width + rightGx) * 4;
          gSum += (stripRgba[li] + stripRgba[li + 1] + stripRgba[li + 2]) / 3;
          gSum += (stripRgba[ri] + stripRgba[ri + 1] + stripRgba[ri + 2]) / 3;
          gCnt += 2;
        }
        const gAvg = gCnt > 0 ? gSum / gCnt : 255;
        if (gAvg > 98 || Math.abs(gAvg - refLum) > 20) break;
      }

      let rowTiles = 0;
      for (const offsetDx of [-15, 1]) {
        const x0 = Math.max(0, Math.round(cx + offsetDx * scaleX));
        const x1 = Math.min(width, x0 + tileW);
        let tOrg = 0;
        let tGrn = 0;
        let tPrp = 0;
        let tHi = 0;
        let headerSignal = 0;
        const headerY1 = Math.min(y1, y0 + Math.max(2, Math.round(4 * scaleY)));

        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const idx = (y * width + x) * 4;
            const r = stripRgba[idx];
            const g = stripRgba[idx + 1];
            const b = stripRgba[idx + 2];
            const lum = (r + g + b) / 3;
            if (lum > 110) tHi += 1;
            const isOrg = r > 125 && g > 65 && b < 85 && r - b > 38;
            const isGrn = !isOrg && g > 105 && g - r > 14 && g - b > 8;
            const isPrp = !isOrg && !isGrn && b > 110 && r > 75 && b - g > 14;
            if (isOrg) tOrg += 1;
            else if (isGrn) tGrn += 1;
            else if (isPrp) tPrp += 1;
            if (y < headerY1 && (lum > 95 || isOrg || isGrn || isPrp)) {
              headerSignal += 1;
            }
          }
        }

        const hasFrameContent = row === 0 || headerSignal >= 2;
        if (hasFrameContent && (tHi >= 18 || tOrg + tGrn + tPrp >= 12)) {
          rowTiles += 1;
          itemCount += 1;
          weaponScore += tOrg;
          vitalityScore += tGrn;
          spiritScore += tPrp;
        }
      }

      prevRowTiles = rowTiles;
      if (rowTiles === 0) break;
    }

    const totalScore = weaponScore + vitalityScore + spiritScore;
    const power = itemCount * 10 + Math.round(totalScore / 12);
    rawCols.push({
      slotIndex,
      heroId: enemyHeroIdsBySlot?.[slotIndex] ?? null,
      itemCount,
      weaponScore,
      vitalityScore,
      spiritScore,
      power,
    });
  });

  const avgPower =
    rawCols.reduce((sum, col) => sum + col.power, 0) / Math.max(1, rawCols.length);
  const maxPower = Math.max(0, ...rawCols.map((col) => col.power));
  const avgItems =
    rawCols.reduce((sum, col) => sum + col.itemCount, 0) / Math.max(1, rawCols.length);

  const inferredStage: 'early' | 'mid' | 'late' =
    avgItems <= 3.2 ? 'early' : avgItems <= 7.0 ? 'mid' : 'late';

  const enemySignals: TabEnemyBuildSignal[] = rawCols.map((col) => {
    const sum = col.weaponScore + col.vitalityScore + col.spiritScore;
    let buildLean: TabBuildLean = 'none';
    if (sum >= 10) {
      const wShare = col.weaponScore / sum;
      const sShare = col.spiritScore / sum;
      const vShare = col.vitalityScore / sum;
      const maxShare = Math.max(wShare, sShare, vShare);
      if (maxShare >= 0.52) {
        buildLean =
          wShare === maxShare ? 'weapon' : sShare === maxShare ? 'spirit' : 'vitality';
      } else {
        buildLean = 'hybrid';
      }
    }

    const isFed =
      col.itemCount >= 2 &&
      col.power >= avgPower * 1.25 &&
      col.power >= maxPower * 0.85;
    const threatMultiplier = isFed
      ? 1.55
      : col.itemCount >= 2 && col.power > avgPower * 1.1
        ? 1.25
        : 1.0;

    return {
      slotIndex: col.slotIndex,
      heroId: col.heroId,
      itemCount: col.itemCount,
      weaponScore: col.weaponScore,
      vitalityScore: col.vitalityScore,
      spiritScore: col.spiritScore,
      buildLean,
      isFed,
      threatMultiplier,
    };
  });

  return { tabOpen: true, inferredStage, enemySignals };
}

/**
 * Matches the 6 right-hand enemy portraits and the highlighted self portrait on either a
 * canonical 640x230 strip (with optional TAB scoreboard) or legacy 640x60 top strip.
 */
export function matchHudPortraits(params: {
  stripRgba: Uint8Array;
  width?: number;
  height?: number;
  templates: HeroPortraitTemplate[];
  minConfidence?: number;
}): HudScanResult {
  const {
    stripRgba,
    width = HUD_CANON_W,
    height = HUD_CANON_H,
    templates,
    minConfidence = 0.25,
  } = params;

  const presence = detectHudPresence(stripRgba, width, height);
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
    const tab = analyzeTabScoreboard(stripRgba, width, height);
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

  // Collect slots to assign uniquely: 0..5 = enemy slots, 6 = optional self slot
  interface SlotTarget {
    key: number;
    isSelf: boolean;
    slotIndex: number;
    centerX: number;
  }
  const targets: SlotTarget[] = HUD_RIGHT_CENTERS.map((cx, slotIndex) => ({
    key: slotIndex,
    isSelf: false,
    slotIndex,
    centerX: cx,
  }));
  if (selfDetect.slotIndex !== null) {
    targets.push({
      key: 6,
      isSelf: true,
      slotIndex: selfDetect.slotIndex,
      centerX: HUD_LEFT_CENTERS[selfDetect.slotIndex],
    });
  }

  // Evaluate best shifted score per (slot, template)
  const candidates: { targetKey: number; heroId: number; score: number }[] = [];

  for (const target of targets) {
    const baseCropW = 28 * scaleX;
    const baseCropH = 37 * scaleY;
    const baseCropX = target.centerX * scaleX - baseCropW / 2;
    const baseCropY = 4 * scaleY;
    const shiftsY =
      target.isSelf && selfDetect.highlightStyle === 'dark'
        ? [-2, 0, 2, 6, 8, 10, 12]
        : [-2, 0, 2];

    const bestByHero = new Map<number, number>();

    for (const tpl of templates) {
      let bestScore = -1;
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
          const patchFeats = computeNormalizedFeatures(patch, tpl.maskWeights);
          const s = scorePatchAgainstTemplate(patchFeats, tpl);
          if (s > bestScore) bestScore = s;
        }
      }
      bestByHero.set(tpl.heroId, bestScore);
    }

    for (const [heroId, score] of bestByHero.entries()) {
      if (score >= minConfidence) {
        candidates.push({ targetKey: target.key, heroId, score });
      }
    }
  }

  // Unique greedy maximum-weight assignment (no duplicate hero IDs across the 7 slots)
  candidates.sort((a, b) => b.score - a.score);
  const assignedTarget = new Map<number, { heroId: number; score: number }>();
  const usedHeroes = new Set<number>();

  for (const c of candidates) {
    if (assignedTarget.has(c.targetKey) || usedHeroes.has(c.heroId)) continue;
    assignedTarget.set(c.targetKey, { heroId: c.heroId, score: c.score });
    usedHeroes.add(c.heroId);
  }

  const enemyMatches: HudSlotMatch[] = HUD_RIGHT_CENTERS.map((_, slotIndex) => {
    const match = assignedTarget.get(slotIndex);
    return {
      slotIndex,
      heroId: match ? match.heroId : null,
      confidence: match ? Number(match.score.toFixed(3)) : 0,
    };
  });

  const enemyHeroIds = enemyMatches
    .map((m) => m.heroId)
    .filter((id): id is number => id !== null);

  const selfMatch = assignedTarget.get(6);
  const tab = analyzeTabScoreboard(
    stripRgba,
    width,
    height,
    enemyMatches.map((m) => m.heroId)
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
    tabAnalysis: tab.tabOpen ? tab : null,
  };
}

export type LaneColorKey = 'yellow' | 'blue' | 'green';

export interface LockedMatchRoster {
  /** Enemy hero IDs indexed by top-HUD right slot (0..5). */
  enemySlots: (number | null)[];
  selfHeroId: number | null;
  selfSlotIndex: number | null;
  leftTeam: 'amber' | 'sapphire';
  lockedAt: number;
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
  for (const m of scan.enemyMatches) {
    if (m.slotIndex >= 0 && m.slotIndex < 6) {
      enemySlots[m.slotIndex] = m.heroId;
    }
  }
  return {
    enemySlots,
    selfHeroId: scan.selfHeroId,
    selfSlotIndex: scan.selfSlotIndex,
    leftTeam: scan.leftTeam,
    lockedAt: now,
  };
}

/**
 * Determines whether a fresh scan belongs to the same match as the locked roster.
 * Keeps the locked roster during noisy mid-game scans (dead/killstreak/obscured portraits),
 * and only switches when 4+ high-confidence portraits clearly show a different match.
 */
export function isSameMatchAsRoster(
  roster: LockedMatchRoster,
  scan: HudScanResult
): boolean {
  const lockedSet = new Set<number>();
  for (const id of roster.enemySlots) {
    if (id !== null && id > 0) lockedSet.add(id);
  }
  if (lockedSet.size === 0) return false;

  let exactSlotMatches = 0;
  let setOverlap = 0;
  let highConfFresh = 0;

  for (const m of scan.enemyMatches) {
    if (m.heroId === null) continue;
    if (m.confidence >= 0.46) highConfFresh += 1;
    if (m.slotIndex >= 0 && m.slotIndex < 6 && m.heroId === roster.enemySlots[m.slotIndex]) {
      exactSlotMatches += 1;
    }
    if (lockedSet.has(m.heroId)) {
      setOverlap += 1;
    }
  }

  if (exactSlotMatches >= 2) return true;
  if (setOverlap >= 3) return true;
  if (
    scan.selfHeroId !== null &&
    roster.selfHeroId !== null &&
    scan.selfHeroId === roster.selfHeroId &&
    setOverlap >= 1
  ) {
    return true;
  }
  if (highConfFresh < 4) return true;

  return false;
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
