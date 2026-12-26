export const HUD_CANON_W = 640;
export const HUD_CANON_H = 60;

// Slot centers inside the canonical 640x60 strip (500 px per hudScale, centered at x=320)
export const HUD_LEFT_CENTERS = [48.7, 89.5, 130.2, 171.0, 211.7, 252.4] as const;
export const HUD_RIGHT_CENTERS = [387.6, 428.4, 469.1, 509.9, 550.6, 591.3] as const;

export const TEMPLATE_W = 24;
export const TEMPLATE_H = 30;

export interface HudPresenceResult {
  hudDetected: boolean;
  leftTeam: 'amber' | 'sapphire';
  leftCount: number;
  rightCount: number;
}

export interface SelfHeroSlotResult {
  slotIndex: number | null;
  score: number;
  secondScore: number;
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
  leftTeam: 'amber' | 'sapphire';
  selfSlotIndex: number | null;
  selfHeroId: number | null;
  selfConfidence: number;
  enemyHeroIds: number[];
  enemyMatches: HudSlotMatch[];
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
  const cropH = Math.min(height, Math.max(16, Math.round(0.12 * hudScale)));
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
  const scaleY = h / HUD_CANON_H;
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

  const left = measureBoxes(HUD_LEFT_CENTERS);
  const right = measureBoxes(HUD_RIGHT_CENTERS);

  const amberLeftScore = left.amber + right.sapphire;
  const sapphireLeftScore = left.sapphire + right.amber;
  const leftTeam: 'amber' | 'sapphire' = amberLeftScore >= sapphireLeftScore ? 'amber' : 'sapphire';
  const leftPure = leftTeam === 'amber' ? left.amber : left.sapphire;
  const rightPure = leftTeam === 'amber' ? right.sapphire : right.amber;
  const leftCount = Math.min(6, leftPure + left.mint);
  const rightCount = Math.min(6, rightPure + right.mint);

  return {
    hudDetected: leftCount >= 3 && rightCount >= 3 && leftPure + rightPure >= 4,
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
  const scaleY = h / HUD_CANON_H;
  const y0 = Math.max(0, Math.round(2 * scaleY));
  const y1 = Math.min(h, Math.round(8 * scaleY));
  const halfW = Math.max(4, Math.round(16 * scaleX));

  let bestIdx = -1;
  let bestScore = 0;
  let secondScore = 0;

  HUD_LEFT_CENTERS.forEach((c, idx) => {
    const cx = Math.round(c * scaleX);
    const x0 = Math.max(0, cx - halfW);
    const x1 = Math.min(w, cx + halfW);
    let hit = 0;
    let total = 0;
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
        if (isHighlight) hit += 1;
        total += 1;
      }
    }
    const ratio = total > 0 ? hit / total : 0;
    if (ratio > bestScore) {
      secondScore = bestScore;
      bestScore = ratio;
      bestIdx = idx;
    } else if (ratio > secondScore) {
      secondScore = ratio;
    }
  });

  if (bestIdx >= 0 && bestScore >= 0.2 && bestScore >= secondScore * 2.0 + 0.08) {
    return { slotIndex: bestIdx, score: bestScore, secondScore };
  }
  return { slotIndex: null, score: bestScore, secondScore };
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
 * Matches the 6 right-hand enemy portraits and the highlighted self portrait on a 640x60 strip.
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
      leftTeam: presence.leftTeam,
      selfSlotIndex: null,
      selfHeroId: null,
      selfConfidence: 0,
      enemyHeroIds: [],
      enemyMatches: [],
    };
  }

  const selfDetect = detectSelfHeroSlotIndex(stripRgba, width, height, presence.leftTeam);

  if (templates.length === 0) {
    return {
      hudDetected: true,
      leftTeam: presence.leftTeam,
      selfSlotIndex: selfDetect.slotIndex,
      selfHeroId: null,
      selfConfidence: 0,
      enemyHeroIds: [],
      enemyMatches: HUD_RIGHT_CENTERS.map((_, slotIndex) => ({
        slotIndex,
        heroId: null,
        confidence: 0,
      })),
    };
  }

  const scaleX = width / HUD_CANON_W;
  const scaleY = height / HUD_CANON_H;
  const shifts = [-2, 0, 2];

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

    const bestByHero = new Map<number, number>();

    for (const tpl of templates) {
      let bestScore = -1;
      for (const dy of shifts) {
        for (const dx of shifts) {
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

  return {
    hudDetected: true,
    leftTeam: presence.leftTeam,
    selfSlotIndex: selfDetect.slotIndex,
    selfHeroId: selfMatch ? selfMatch.heroId : null,
    selfConfidence: selfMatch ? Number(selfMatch.score.toFixed(3)) : 0,
    enemyHeroIds,
    enemyMatches,
  };
}
