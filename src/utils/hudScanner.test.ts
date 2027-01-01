import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HUD_CANON_H,
  HUD_CANON_W,
  HUD_LEFT_CENTERS,
  HUD_RIGHT_CENTERS,
  buildHeroTemplateFromRgba,
  inferTabStage,
  canApplyTabScan,
  combineHudScans,
  createLockedMatchRoster,
  cropCanonicalStripFromFullRgba,
  decodeBase64ToBytes,
  detectEnemyStreakSlots,
  detectHudPresence,
  detectSelfHeroSlotIndex,
  detectSlotOverlayState,
  findAllySlotIndexInRoster,
  getAllEnemiesFromRoster,
  getHeroPortraitVariantUrls,
  getLaneColorForPair,
  getLaneEnemiesFromRoster,
  getLaneEnemySlotIndices,
  getLanePairIndex,
  isClearHudScan,
  isConfidentMatchScan,
  isSameMatchAsRoster,
  isTabScoreboardOpen,
  matchHudPortraits,
  mergeScanIntoLockedRoster,
  remapTabSignalsToRoster,
  resampleRgbaRegion,
  type HeroPortraitTemplate,
  type HudScanResult,
  type HudSlotMatch,
} from './hudScanner';

function fillRect(
  buf: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r: number,
  g: number,
  b: number,
  a = 255
) {
  const sx = Math.max(0, Math.round(x0));
  const ex = Math.min(w, Math.round(x1));
  const sy = Math.max(0, Math.round(y0));
  const ey = Math.min(h, Math.round(y1));
  for (let y = sy; y < ey; y++) {
    for (let x = sx; x < ex; x++) {
      const i = (y * w + x) * 4;
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
      buf[i + 3] = a;
    }
  }
}

/**
 * Generates a distinctive synthetic portrait (with transparent outer border so foreground masking
 * mirrors Deadlock's hero card PNG/WebP assets).
 */
function makeSyntheticPortrait(seed: number, w = 56, h = 74): Uint8Array {
  const rgba = new Uint8Array(w * h * 4);
  const baseR = (seed * 73 + 40) % 215 + 30;
  const baseG = (seed * 137 + 90) % 215 + 30;
  const baseB = (seed * 193 + 15) % 215 + 30;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - w / 2) / (w * 0.42);
      const ny = (y - h * 0.44) / (h * 0.42);
      if (nx * nx + ny * ny > 1.0) continue; // transparent background

      const periodX = 7 + (seed % 5) * 2;
      const periodY = 8 + ((seed * 3) % 7);
      const diag = (x + (seed % 4 === 0 ? y : -y) + seed * 3) % periodX < Math.max(2, periodX >> 1) ? 45 : -25;
      const stripeY = ((y + seed * 5) % periodY) < 3 ? -40 : 20;
      const eyeY = 0.30 + ((seed % 4) * 0.06);
      const eyeSpan = 0.28 + ((seed % 3) * 0.06);
      const eyeMask =
        (Math.hypot(x - w * eyeSpan, y - h * eyeY) < 4.5 ||
          Math.hypot(x - w * (1 - eyeSpan), y - h * eyeY) < 4.5)
          ? 75
          : 0;
      const hatBand = y > h * (0.12 + (seed % 5) * 0.07) && y < h * (0.24 + (seed % 5) * 0.07) ? -85 : 0;

      const idx = (y * w + x) * 4;
      rgba[idx] = Math.max(0, Math.min(255, baseR + diag + eyeMask + hatBand));
      rgba[idx + 1] = Math.max(0, Math.min(255, baseG + stripeY - (seed % 2 ? 40 : 0) + hatBand));
      rgba[idx + 2] = Math.max(0, Math.min(255, baseB + ((seed * 31) % 60) + (y > h * (0.5 + (seed % 3) * 0.08) ? 55 : 0)));
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

function compositePortrait(
  dst: Uint8Array,
  dstW: number,
  dstH: number,
  src: Uint8Array,
  srcW: number,
  srcH: number,
  cx: number,
  yTop: number,
  targetW: number,
  targetH: number
) {
  // Area-average like the game's own scaling; nearest-neighbor would alias the fine stripes
  const x0 = Math.floor(cx - targetW / 2);
  const y0 = Math.floor(yTop);
  const w = Math.ceil(targetW) + 1;
  const h = Math.ceil(targetH) + 1;
  const pxW = srcW / targetW;
  const pxH = (srcH * 0.88) / targetH;
  const art = resampleRgbaRegion(
    src, srcW, srcH,
    (x0 - (cx - targetW / 2)) * pxW, (y0 - yTop) * pxH,
    w * pxW, h * pxH, w, h
  );
  for (let y = 0; y < h; y++) {
    const dy = y0 + y;
    if (dy < 0 || dy >= dstH || y0 + y + 1 > yTop + targetH) continue;
    for (let x = 0; x < w; x++) {
      const dx = x0 + x;
      const si = (y * w + x) * 4;
      if (dx < 0 || dx >= dstW || art[si + 3] <= 96) continue;
      const di = (dy * dstW + dx) * 4;
      dst[di] = art[si];
      dst[di + 1] = art[si + 1];
      dst[di + 2] = art[si + 2];
      dst[di + 3] = 255;
    }
  }
}

test('decodeBase64ToBytes decodes standard base64 cleanly', () => {
  const bytes = decodeBase64ToBytes('Zm9vYmFy');
  assert.equal(new TextDecoder().decode(bytes), 'foobar');
});

test('detectHudPresence rejects blank/non-HUD frames and detects Amber/Sapphire teams', () => {
  const blank = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  const blankRes = detectHudPresence(blank);
  assert.equal(blankRes.hudDetected, false);

  // Amber left, Sapphire right
  const amberStrip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(amberStrip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 40, 50, 70);
  for (const cx of HUD_LEFT_CENTERS) {
    fillRect(amberStrip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 212, 138, 16);
  }
  for (const cx of HUD_RIGHT_CENTERS) {
    fillRect(amberStrip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 78, 118, 196);
  }
  // Highlight left slot 4 (index 4 = 5th hero)
  const selfCx = HUD_LEFT_CENTERS[4];
  fillRect(amberStrip, HUD_CANON_W, HUD_CANON_H, selfCx - 18, 1, selfCx + 18, 41, 200, 128, 30);

  const presAmber = detectHudPresence(amberStrip);
  assert.equal(presAmber.hudDetected, true);
  assert.equal(presAmber.leftTeam, 'amber');
  assert.equal(presAmber.leftCount, 6);
  assert.equal(presAmber.rightCount, 6);
  assert.equal(detectSelfHeroSlotIndex(amberStrip, HUD_CANON_W, HUD_CANON_H, 'amber').slotIndex, 4);

  // Sapphire left, Amber right
  const sapphStrip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(sapphStrip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 40, 50, 70);
  for (const cx of HUD_LEFT_CENTERS) {
    fillRect(sapphStrip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 78, 118, 196);
  }
  for (const cx of HUD_RIGHT_CENTERS) {
    fillRect(sapphStrip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 212, 138, 16);
  }
  const sCx = HUD_LEFT_CENTERS[1];
  fillRect(sapphStrip, HUD_CANON_W, HUD_CANON_H, sCx - 18, 1, sCx + 18, 41, 55, 160, 235);

  const presSapph = detectHudPresence(sapphStrip);
  assert.equal(presSapph.hudDetected, true);
  assert.equal(presSapph.leftTeam, 'sapphire');
  assert.equal(detectSelfHeroSlotIndex(sapphStrip, HUD_CANON_W, HUD_CANON_H, 'sapphire').slotIndex, 1);
});

test('matchHudPortraits accurately matches all 6 enemies + self hero with jitter and background variation', () => {
  const portraits = new Map<number, Uint8Array>();
  const templates: HeroPortraitTemplate[] = [];
  for (let id = 1; id <= 12; id++) {
    const rgba = makeSyntheticPortrait(id);
    portraits.set(id, rgba);
    templates.push(buildHeroTemplateFromRgba(id, rgba, 56, 74));
  }

  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  // Fill noisy background
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 60, 88, 120);

  const selfHero = 5;
  const enemies = [7, 8, 9, 10, 11, 12];
  const allies = [1, 2, 3, 4, selfHero, 6];

  // Draw amber soul badges + allies (with bright orange highlight behind slot 4)
  allies.forEach((heroId, idx) => {
    const cx = HUD_LEFT_CENTERS[idx];
    if (idx === 4) {
      fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 18, 2, cx + 18, 42, 200, 128, 32);
    }
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 212, 138, 16);
    compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, portraits.get(heroId)!, 56, 74, cx, 1.5, 32.5, 36.5);
  });

  // Draw sapphire soul badges + enemies with +-2px jitter and red diagonal corner accents
  enemies.forEach((heroId, idx) => {
    const cx = HUD_RIGHT_CENTERS[idx];
    const jitterX = idx % 2 === 0 ? 1.5 : -1.5;
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx + 12, 10, cx + 16, 26, 240, 80, 80);
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 78, 118, 196);
    compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, portraits.get(heroId)!, 56, 74, cx + jitterX, 1.5, 32.5, 36.5);
  });

  const result = matchHudPortraits({ stripRgba: strip, templates });
  assert.equal(result.hudDetected, true);
  assert.equal(result.leftTeam, 'amber');
  assert.equal(result.selfSlotIndex, 4);
  assert.equal(result.selfHeroId, selfHero);
  assert.deepEqual(result.enemyHeroIds, enemies);
  assert.equal(new Set([result.selfHeroId, ...result.enemyHeroIds]).size, 7);
});

test('cropCanonicalStripFromFullRgba crops 1920x1080 top center identically to Rust formula', () => {
  const full = new Uint8Array(640 * 360 * 4);
  // Put an amber band in the top center
  fillRect(full, 640, 360, 120, 0, 520, 36, 210, 140, 20);
  const strip = cropCanonicalStripFromFullRgba(full, 640, 360);
  assert.equal(strip.length, HUD_CANON_W * HUD_CANON_H * 4);
  assert.equal(strip[(10 * HUD_CANON_W + 320) * 4], 210);
});

test('detects self hero and HUD presence when self is on a killstreak (mint-green banner & badge)', () => {
  const portraits = new Map<number, Uint8Array>();
  const templates: HeroPortraitTemplate[] = [];
  for (let id = 1; id <= 12; id++) {
    const rgba = makeSyntheticPortrait(id);
    portraits.set(id, rgba);
    templates.push(buildHeroTemplateFromRgba(id, rgba, 56, 74));
  }

  // Case 1: Sapphire left, Amber right, self hero at slot 0 with killstreak mint-green banner & badge
  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 42, 52, 68);
  const selfHero = 1;
  const allies = [selfHero, 2, 3, 4, 5, 6];
  const enemies = [7, 8, 9, 10, 11, 12];

  allies.forEach((heroId, idx) => {
    const cx = HUD_LEFT_CENTERS[idx];
    if (idx === 0) {
      // Killstreak mint-green top highlight banner & mint soul badge (mirrors Deadlock Vyper screenshot)
      fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 18, 1, cx + 18, 41, 147, 254, 215);
      fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 145, 255, 227);
    } else {
      fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 78, 118, 196);
    }
    compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, portraits.get(heroId)!, 56, 74, cx, 1.5, 32.5, 36.5);
  });

  enemies.forEach((heroId, idx) => {
    const cx = HUD_RIGHT_CENTERS[idx];
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 212, 138, 16);
    compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, portraits.get(heroId)!, 56, 74, cx, 1.5, 32.5, 36.5);
  });

  const pres = detectHudPresence(strip);
  assert.equal(pres.hudDetected, true);
  assert.equal(pres.leftTeam, 'sapphire');
  assert.equal(pres.leftCount, 6);
  assert.equal(pres.rightCount, 6);

  const res = matchHudPortraits({ stripRgba: strip, templates });
  assert.equal(res.hudDetected, true);
  assert.equal(res.leftTeam, 'sapphire');
  assert.equal(res.selfSlotIndex, 0);
  assert.equal(res.selfHeroId, selfHero);
  assert.deepEqual(res.enemyHeroIds, enemies);

  // Case 2: Amber left with 3 killstreak allies (mint badges) + self killstreak at slot 3
  const amberKs = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(amberKs, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 40, 45, 55);
  HUD_LEFT_CENTERS.forEach((cx, idx) => {
    if (idx === 3) {
      fillRect(amberKs, HUD_CANON_W, HUD_CANON_H, cx - 18, 1, cx + 18, 41, 145, 250, 212);
    }
    if (idx < 3 || idx === 3) {
      // 4 mint badges + 2 pure amber badges on left
      fillRect(amberKs, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 145, 255, 227);
    } else {
      fillRect(amberKs, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 212, 138, 16);
    }
  });
  for (const cx of HUD_RIGHT_CENTERS) {
    fillRect(amberKs, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 78, 118, 196);
  }
  const presAmberKs = detectHudPresence(amberKs);
  assert.equal(presAmberKs.hudDetected, true);
  assert.equal(presAmberKs.leftTeam, 'amber');
  assert.equal(detectSelfHeroSlotIndex(amberKs, HUD_CANON_W, HUD_CANON_H, 'amber').slotIndex, 3);

  // Case 3: Pure all-mint non-HUD frame must still be rejected
  const allMint = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(allMint, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 145, 255, 227);
  assert.equal(detectHudPresence(allMint).hudDetected, false);
});

test('detectHudPresence supports pre-match screen using center team bars without soul badges', () => {
  const preMatch = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(preMatch, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 45, 55, 65);
  // Center Sapphire left bar (278..314, y=22..35) and Amber right bar (326..362, y=22..35)
  fillRect(preMatch, HUD_CANON_W, HUD_CANON_H, 278, 22, 314, 35, 78, 118, 196);
  fillRect(preMatch, HUD_CANON_W, HUD_CANON_H, 326, 22, 362, 35, 212, 138, 16);
  // Self highlight on Sapphire slot 0
  const sCx = HUD_LEFT_CENTERS[0];
  fillRect(preMatch, HUD_CANON_W, HUD_CANON_H, sCx - 16, 2, sCx + 16, 10, 60, 165, 235);

  const pres = detectHudPresence(preMatch);
  assert.equal(pres.hudDetected, true);
  assert.equal(pres.isPreMatch, true);
  assert.equal(pres.leftTeam, 'sapphire');

  const self = detectSelfHeroSlotIndex(preMatch, HUD_CANON_W, HUD_CANON_H, pres.leftTeam);
  assert.equal(self.slotIndex, 0);
});

test('matchHudPortraits detects open TAB scoreboard, build lean, and fed enemies', () => {
  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 44, 48, 56);

  // Team soul badges
  for (const cx of HUD_LEFT_CENTERS) {
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 78, 118, 196);
  }
  for (const cx of HUD_RIGHT_CENTERS) {
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 212, 138, 16);
  }

  // Draw TAB signature across all 12 columns (purple resist icon y=123..129 + bright ability icons y=141..151)
  for (const cx of [...HUD_LEFT_CENTERS, ...HUD_RIGHT_CENTERS]) {
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx + 2, 123, cx + 10, 128, 115, 88, 175);
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 14, 143, cx - 8, 149, 175, 175, 175);
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 4, 143, cx + 2, 149, 175, 175, 175);
  }

  const colors = { w: [200, 125, 25], s: [165, 110, 235], v: [90, 170, 30] } as const;
  /** Item tiles (beige with a colored top-right corner) plus investment bars, like the real scoreboard. */
  const drawColumn = (slot: number, items: string, fills: [number, number, number], offset = 0) => {
    const cx = HUD_RIGHT_CENTERS[slot];
    [...items].forEach((kind, i) => {
      const right = cx + (i % 2 ? 14.8 : -1.4);
      const top = 156.5 + offset + Math.floor(i / 2) * 16.2;
      fillRect(strip, HUD_CANON_W, HUD_CANON_H, right - 12.5, top, right, top + 12.5, 205, 190, 180);
      const [r, g, b] = colors[kind as keyof typeof colors];
      fillRect(strip, HUD_CANON_W, HUD_CANON_H, right - 5, top, right, top + 5, r, g, b);
    });
    fills.forEach((fill, i) => {
      const x = cx + [-5.6, -0.5, 4.6][i];
      const bottom = 106 + offset;
      fillRect(strip, HUD_CANON_W, HUD_CANON_H, x - 1.5, bottom - 11, x + 1.5, bottom, 28, 24, 30);
      fillRect(strip, HUD_CANON_W, HUD_CANON_H, x - 1.5, bottom - 11 * fill, x + 1.5, bottom, 230, 200, 240);
    });
  };
  drawColumn(0, 's', [0, 0.2, 0]);
  for (let i = 1; i <= 3; i++) drawColumn(i, 'w', [0.2, 0, 0]);
  // A long player name pushes this column down by 2px
  drawColumn(4, 'vwvsss', [0.1, 0.1, 0.1], 2);
  // Fed weapon carry whose 9th item sits on the fifth row
  drawColumn(5, 'wwwwvwwsw', [0.7, 0.1, 0.1]);

  const res = matchHudPortraits({ stripRgba: strip, templates: [] });
  assert.equal(res.hudDetected, true);
  assert.equal(res.tabAnalysis?.tabOpen, true);
  assert.equal(res.tabAnalysis?.enemySignals[0].buildLean, 'spirit');
  assert.deepEqual(res.tabAnalysis?.enemySignals.map((e) => e.itemCount), [1, 1, 1, 1, 6, 9]);
  assert.equal(res.tabAnalysis?.enemySignals[4].buildLean, 'hybrid');
  assert.equal(res.tabAnalysis?.enemySignals[5].buildLean, 'weapon');
  assert.equal(res.tabAnalysis?.enemySignals[5].isFed, true);
  assert.equal(res.tabAnalysis?.enemySignals[0].isFed, false);

  // The quick check used while playing sees the same scoreboard, also when the bar is nudged down
  const none = { scale: 1, dx: 0, dy: 0 };
  assert.equal(isTabScoreboardOpen(strip, HUD_CANON_W, HUD_CANON_H, none), true);
  assert.equal(isTabScoreboardOpen(strip, HUD_CANON_W, HUD_CANON_H, { ...none, dy: 3 }), true);
  const closed = strip.slice();
  fillRect(closed, HUD_CANON_W, HUD_CANON_H, 0, 60, HUD_CANON_W, HUD_CANON_H, 44, 48, 56);
  assert.equal(isTabScoreboardOpen(closed, HUD_CANON_W, HUD_CANON_H, none), false);

  // Columns behind our own overlay are left out instead of being misread
  const covered = matchHudPortraits({ stripRgba: strip, templates: [], coveredX: [[0, 60], [540, 640]] });
  assert.deepEqual(covered.tabAnalysis?.enemySignals.map((e) => e.slotIndex), [0, 1, 2, 3]);
});

test('locked match roster maps lane pairs/colors, resists mid-game mis-IDs, detects new matches, and remaps TAB signals', () => {
  // Lane pair indices and colors
  assert.equal(getLanePairIndex(0), 0);
  assert.equal(getLanePairIndex(1), 0);
  assert.equal(getLanePairIndex(2), 1);
  assert.equal(getLanePairIndex(3), 1);
  assert.equal(getLanePairIndex(4), 2);
  assert.equal(getLanePairIndex(5), 2);

  assert.deepEqual(getLaneEnemySlotIndices(0), [0, 1]);
  assert.deepEqual(getLaneEnemySlotIndices(3), [2, 3]);
  assert.deepEqual(getLaneEnemySlotIndices(5), [4, 5]);

  assert.equal(getLaneColorForPair(0, 'amber'), 'yellow');
  assert.equal(getLaneColorForPair(1, 'amber'), 'blue');
  assert.equal(getLaneColorForPair(2, 'amber'), 'green');

  assert.equal(getLaneColorForPair(0, 'sapphire'), 'green');
  assert.equal(getLaneColorForPair(1, 'sapphire'), 'blue');
  assert.equal(getLaneColorForPair(2, 'sapphire'), 'yellow');

  const initialScan: HudScanResult = {
    hudDetected: true,
    isPreMatch: true,
    leftTeam: 'sapphire',
    selfSlotIndex: 0,
    selfHeroId: 25, // Warden
    selfConfidence: 0.85,
    enemyHeroIds: [85, 79, 77, 17, 20, 6],
    enemyMatches: [
      { slotIndex: 0, heroId: 85, confidence: 0.72 },
      { slotIndex: 1, heroId: 79, confidence: 0.7 },
      { slotIndex: 2, heroId: 77, confidence: 0.68 },
      { slotIndex: 3, heroId: 17, confidence: 0.75 },
      { slotIndex: 4, heroId: 20, confidence: 0.69 },
      { slotIndex: 5, heroId: 6, confidence: 0.74 },
    ],
    tabAnalysis: null,
  };

  const roster = createLockedMatchRoster(initialScan, 1000);
  assert.deepEqual(getAllEnemiesFromRoster(roster), [85, 79, 77, 17, 20, 6]);
  assert.deepEqual(getLaneEnemiesFromRoster(roster), [85, 79]);
  assert.deepEqual(getLaneEnemiesFromRoster(roster, 1), [77, 17]);
  assert.deepEqual(getLaneEnemiesFromRoster(roster, 2), [20, 6]);

  // Noisy mid-game scan (3 enemies dead/killstreak mis-IDed with low confidence) -> MUST keep locked roster
  const noisyMidMatch: HudScanResult = {
    ...initialScan,
    isPreMatch: false,
    selfHeroId: null,
    enemyHeroIds: [85, 99, 100, 101, 20, 102],
    enemyMatches: [
      { slotIndex: 0, heroId: 85, confidence: 0.61 },
      { slotIndex: 1, heroId: 99, confidence: 0.31 },
      { slotIndex: 2, heroId: 100, confidence: 0.29 },
      { slotIndex: 3, heroId: 101, confidence: 0.33 },
      { slotIndex: 4, heroId: 20, confidence: 0.63 },
      { slotIndex: 5, heroId: 102, confidence: 0.28 },
    ],
  };
  assert.equal(isSameMatchAsRoster(roster, noisyMidMatch), true);

  // Remap TAB signals by fixed slot index even when scan mis-IDed slots 1 and 5
  const remapped = remapTabSignalsToRoster(roster, {
    tabOpen: true,
    inferredStage: 'mid',
    enemySignals: [
      { slotIndex: 0, heroId: 999, itemCount: 2, weaponScore: 5, vitalityScore: 0, spiritScore: 25, buildLean: 'spirit', isFed: false, threatMultiplier: 1.0 },
      { slotIndex: 5, heroId: null, itemCount: 5, weaponScore: 95, vitalityScore: 10, spiritScore: 0, buildLean: 'weapon', isFed: true, threatMultiplier: 1.55 },
    ],
  });
  assert.equal(remapped[85]?.buildLean, 'spirit');
  assert.equal(remapped[6]?.buildLean, 'weapon');
  assert.equal(remapped[6]?.isFed, true);
  assert.equal(remapped[999], undefined);

  // Clearly different brand-new match (all 6 high-confidence heroes replaced) -> MUST unlock & switch
  const newMatch: HudScanResult = {
    ...initialScan,
    selfHeroId: 58,
    enemyHeroIds: [1, 2, 3, 4, 7, 8],
    enemyMatches: [
      { slotIndex: 0, heroId: 1, confidence: 0.78 },
      { slotIndex: 1, heroId: 2, confidence: 0.76 },
      { slotIndex: 2, heroId: 3, confidence: 0.79 },
      { slotIndex: 3, heroId: 4, confidence: 0.74 },
      { slotIndex: 4, heroId: 7, confidence: 0.71 },
      { slotIndex: 5, heroId: 8, confidence: 0.8 },
    ],
  };
  assert.equal(isSameMatchAsRoster(roster, newMatch), false);

  // TAB works like the scan button: it fills an unlocked roster and updates the locked one, but an
  // unclear look at other heroes never replaces the lineup
  const tabAnalysis = { tabOpen: true, inferredStage: 'mid' as const, enemySignals: [] };
  assert.equal(canApplyTabScan(null, { ...initialScan, tabAnalysis }), true);
  assert.equal(canApplyTabScan(roster, { ...initialScan, tabAnalysis }), true);
  assert.equal(canApplyTabScan(null, { ...initialScan, tabAnalysis: null }), false);
  assert.equal(canApplyTabScan(null, { ...initialScan, tabAnalysis, enemyHeroIds: [] }), false);
  assert.equal(canApplyTabScan(roster, { ...newMatch, allyMatches: [], tabAnalysis }), false);
  const allyMatches = [11, 12, 13, 14].map((heroId, slotIndex) => ({
    slotIndex,
    heroId,
    confidence: 0.8,
  }));
  assert.equal(canApplyTabScan(roster, { ...newMatch, allyMatches, tabAnalysis }), true);
});

test('detects black/dark translucent self-hero card with +10px vertical shift and ignores one-sided warm glow', () => {
  const heroIds = [1, 2, 85, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const portraits = new Map<number, Uint8Array>();
  const templates: HeroPortraitTemplate[] = [];
  for (const id of heroIds) {
    const rgba = makeSyntheticPortrait(id);
    portraits.set(id, rgba);
    templates.push(buildHeroTemplateFromRgba(id, rgba, 56, 74));
  }

  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  // Bright warm Hideout background
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 155, 105, 65);
  // Pre-match center team bars (Amber left, Sapphire right)
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 278, 22, 314, 35, 212, 138, 16);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 326, 22, 362, 35, 78, 118, 196);

  const allies = [1, 2, 85, 4, 5, 6];
  const enemies = [7, 8, 9, 10, 11, 12];

  allies.forEach((heroId, idx) => {
    const cx = HUD_LEFT_CENTERS[idx];
    if (idx === 2) {
      // Dark translucent rectangular banner behind Solomon (L2)
      fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 17, 0, cx + 17, 48, 80, 52, 30);
      // Dropped portrait shifted down by +10px (y=14 instead of y=4)
      compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, portraits.get(heroId)!, 56, 74, cx, 11.5, 32.5, 36.5);
    } else {
      if (idx === 4) {
        // One-sided warm orange glow/flame on L4 (simulating Infernus flame/wall)
        fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx + 2, 2, cx + 16, 8, 225, 145, 40);
      }
      compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, portraits.get(heroId)!, 56, 74, cx, 1.5, 32.5, 36.5);
    }
  });

  enemies.forEach((heroId, idx) => {
    const cx = HUD_RIGHT_CENTERS[idx];
    compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, portraits.get(heroId)!, 56, 74, cx, 1.5, 32.5, 36.5);
  });

  const selfDetect = detectSelfHeroSlotIndex(strip, HUD_CANON_W, HUD_CANON_H, 'amber');
  assert.equal(selfDetect.slotIndex, 2);
  assert.equal(selfDetect.highlightStyle, 'dark');

  const res = matchHudPortraits({ stripRgba: strip, templates });
  assert.equal(res.hudDetected, true);
  assert.equal(res.isPreMatch, true);
  assert.equal(res.leftTeam, 'amber');
  assert.equal(res.selfSlotIndex, 2);
  assert.equal(res.selfHeroId, 85);
  assert.deepEqual(res.enemyHeroIds, enemies);
});

test('detects dark self-card over pitch-black background using unique bright green soul counter', () => {
  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 12, 12, 12);
  const cx = HUD_LEFT_CENTERS[2];
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 4, 83, cx + 4, 91, 38, 255, 176);

  const selfDetect = detectSelfHeroSlotIndex(strip, HUD_CANON_W, HUD_CANON_H, 'amber');
  assert.equal(selfDetect.slotIndex, 2);
  assert.equal(selfDetect.highlightStyle, 'dark');

  // Legacy 60px-tall strip should not trigger Pass 2b out of bounds
  const shortStrip = new Uint8Array(HUD_CANON_W * 60 * 4);
  fillRect(shortStrip, HUD_CANON_W, 60, 0, 0, HUD_CANON_W, 60, 12, 12, 12);
  const shortDetect = detectSelfHeroSlotIndex(shortStrip, HUD_CANON_W, 60, 'amber');
  assert.equal(shortDetect.slotIndex, null);
  assert.equal(shortDetect.highlightStyle, 'none');
});

test('rejects one-sided dark wall and one-sided warm glow as self-hero highlight', () => {
  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 150, 110, 75);

  // One-sided dark wall covering only left corners of L1
  const l1 = HUD_LEFT_CENTERS[1];
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, l1 - 16, 0, l1 - 6, 44, 30, 25, 22);

  // One-sided warm orange glow on only right half of L4
  const l4 = HUD_LEFT_CENTERS[4];
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, l4 + 1, 2, l4 + 16, 8, 230, 140, 30);

  const selfDetect = detectSelfHeroSlotIndex(strip, HUD_CANON_W, HUD_CANON_H, 'amber');
  assert.equal(selfDetect.slotIndex, null);
  assert.equal(selfDetect.highlightStyle, 'none');
});

test('matches dead grayscale enemies with red respawn timers via shape features and masks red digits', () => {
  const heroIds = [1, 2, 3, 4, 6, 7, 10, 11, 13, 14, 15, 16];
  const templates: HeroPortraitTemplate[] = [];
  const portraits = new Map<number, Uint8Array>();

  for (const id of heroIds) {
    const rgba = makeSyntheticPortrait(id * 7 + 3);
    portraits.set(id, rgba);
    templates.push(buildHeroTemplateFromRgba(id, rgba, 56, 74));
  }

  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 36, 42, 52);

  // Team soul badges
  HUD_LEFT_CENTERS.forEach((cx) =>
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 52, 224, 152, 36)
  );
  HUD_RIGHT_CENTERS.forEach((cx) =>
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 52, 92, 136, 218)
  );

  // Alive allies on left (L2 highlighted as self)
  const selfHeroId = 1;
  fillRect(
    strip,
    HUD_CANON_W,
    HUD_CANON_H,
    HUD_LEFT_CENTERS[2] - 18,
    2,
    HUD_LEFT_CENTERS[2] + 18,
    9,
    235,
    165,
    40
  );
  compositePortrait(
    strip,
    HUD_CANON_W,
    HUD_CANON_H,
    portraits.get(selfHeroId)!,
    56,
    74,
    HUD_LEFT_CENTERS[2],
    1.5,
    32.5,
    36.5
  );

  // Dead grayscale enemies on right with vivid #FE430F respawn numbers stamped across center-lower face
  const enemies = [2, 3, 4, 6, 7, 10];
  enemies.forEach((heroId, idx) => {
    const cx = HUD_RIGHT_CENTERS[idx];
    const src = portraits.get(heroId)!;
    // Desaturate and darken portrait to simulate Deadlock dead portrait state
    const gray = new Uint8Array(src.length);
    for (let i = 0; i < src.length; i += 4) {
      const lum = Math.round((0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) * 0.65);
      gray[i] = lum;
      gray[i + 1] = lum;
      gray[i + 2] = lum;
      gray[i + 3] = src[i + 3];
    }
    compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, gray, 56, 74, cx, 1.5, 32.5, 36.5);
    // Draw vivid orange-red respawn countdown strokes (#FE430F = 254, 67, 15) across y=21..31
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 6, 21, cx - 2, 30, 254, 67, 15);
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx + 2, 21, cx + 6, 30, 254, 67, 15);
  });

  // Alive self slot must NOT be flagged dead; all 6 enemy slots MUST be flagged dead
  assert.equal(
    detectSlotOverlayState(strip, HUD_CANON_W, HUD_CANON_H, HUD_LEFT_CENTERS[2]).isDead,
    false
  );
  for (const cx of HUD_RIGHT_CENTERS) {
    const ov = detectSlotOverlayState(strip, HUD_CANON_W, HUD_CANON_H, cx);
    assert.equal(ov.hasRedOverlay, true);
    assert.equal(ov.isDead, true);
  }

  const res = matchHudPortraits({ stripRgba: strip, templates });
  assert.equal(res.hudDetected, true);
  assert.equal(res.selfHeroId, selfHeroId);
  assert.deepEqual(res.enemyHeroIds, enemies);
  assert.equal(res.enemyMatches.every((m) => m.isDead === true), true);
});

test('isSameMatchAsRoster never switches away from locked roster when fresh scan only sees dead enemies', () => {
  const locked = createLockedMatchRoster({
    hudDetected: true,
    isPreMatch: false,
    leftTeam: 'amber',
    selfSlotIndex: 2,
    selfHeroId: 85,
    selfConfidence: 0.72,
    enemyHeroIds: [13, 6, 16, 80, 19, 10],
    enemyMatches: [
      { slotIndex: 0, heroId: 13, confidence: 0.81, isDead: false },
      { slotIndex: 1, heroId: 6, confidence: 0.79, isDead: false },
      { slotIndex: 2, heroId: 16, confidence: 0.76, isDead: false },
      { slotIndex: 3, heroId: 80, confidence: 0.84, isDead: false },
      { slotIndex: 4, heroId: 19, confidence: 0.8, isDead: false },
      { slotIndex: 5, heroId: 10, confidence: 0.78, isDead: false },
    ],
    tabAnalysis: null,
  });

  // Noisy scan where all 6 enemies are dead and hypothetically misread with high scores
  const noisyDeadScan: HudScanResult = {
    hudDetected: true,
    isPreMatch: false,
    leftTeam: 'amber',
    selfSlotIndex: 2,
    selfHeroId: null,
    selfConfidence: 0,
    enemyHeroIds: [1, 2, 3, 4, 7, 11],
    enemyMatches: [
      { slotIndex: 0, heroId: 1, confidence: 0.7, isDead: true },
      { slotIndex: 1, heroId: 2, confidence: 0.72, isDead: true },
      { slotIndex: 2, heroId: 3, confidence: 0.68, isDead: true },
      { slotIndex: 3, heroId: 4, confidence: 0.75, isDead: true },
      { slotIndex: 4, heroId: 7, confidence: 0.66, isDead: true },
      { slotIndex: 5, heroId: 11, confidence: 0.71, isDead: true },
    ],
    tabAnalysis: null,
  };

  assert.equal(isSameMatchAsRoster(locked, noisyDeadScan), true);
});

test('mergeScanIntoLockedRoster heals null and dead tentative slots without overwriting alive-confirmed heroes', () => {
  // Initial lock captured 4 alive enemies, 1 null slot (Abrams), and 1 tentative dead slot (wrong hero 99 instead of Calico 16)
  const partialRoster = createLockedMatchRoster({
    hudDetected: true,
    isPreMatch: false,
    leftTeam: 'amber',
    selfSlotIndex: 2,
    selfHeroId: 85,
    selfConfidence: 0.72,
    enemyHeroIds: [13, 99, 80, 19, 10],
    enemyMatches: [
      { slotIndex: 0, heroId: 13, confidence: 0.81, isDead: false },
      { slotIndex: 1, heroId: null, confidence: 0, isDead: true },
      { slotIndex: 2, heroId: 99, confidence: 0.35, isDead: true },
      { slotIndex: 3, heroId: 80, confidence: 0.84, isDead: false },
      { slotIndex: 4, heroId: 19, confidence: 0.8, isDead: false },
      { slotIndex: 5, heroId: 10, confidence: 0.78, isDead: false },
    ],
    tabAnalysis: null,
  });

  // Later scan: Abrams (slot 1) & Calico (slot 2) respawned alive, while Haze (slot 0) is now dead & misread as 77
  const followUpScan: HudScanResult = {
    hudDetected: true,
    isPreMatch: false,
    leftTeam: 'amber',
    selfSlotIndex: 2,
    selfHeroId: 85,
    selfConfidence: 0.72,
    enemyHeroIds: [77, 6, 16, 80, 19, 10],
    enemyMatches: [
      { slotIndex: 0, heroId: 77, confidence: 0.6, isDead: true },
      { slotIndex: 1, heroId: 6, confidence: 0.75, isDead: false },
      { slotIndex: 2, heroId: 16, confidence: 0.73, isDead: false },
      { slotIndex: 3, heroId: 80, confidence: 0.84, isDead: false },
      { slotIndex: 4, heroId: 19, confidence: 0.8, isDead: false },
      { slotIndex: 5, heroId: 10, confidence: 0.78, isDead: false },
    ],
    tabAnalysis: null,
  };

  const merged = mergeScanIntoLockedRoster(partialRoster, followUpScan);
  assert.equal(merged.healedCount, 2);
  // Slot 0 MUST remain Haze (13), NOT overwritten by dead misread 77; Slots 1 & 2 healed to Abrams (6) & Calico (16)
  assert.deepEqual(merged.roster.enemySlots, [13, 6, 16, 80, 19, 10]);
  assert.deepEqual(merged.roster.slotFromDead, [false, false, false, false, false, false]);
});

test('detectSelfHeroSlotIndex detects tall-hair self card (e.g. Shiv pompadour) via outer upper corners and ignores teammate killstreak flame', () => {
  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 45, 55, 70);
  for (const cx of HUD_LEFT_CENTERS) {
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 212, 138, 16);
  }
  for (const cx of HUD_RIGHT_CENTERS) {
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 78, 118, 196);
  }

  // Slot 2 (Shiv): Amber self-card behind portrait, with tall dark pompadour covering cx-12..cx in y=0..18
  const shivCx = HUD_LEFT_CENTERS[2];
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, shivCx - 18, 0, shivCx + 18, 40, 220, 155, 68);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, shivCx - 13, 0, shivCx + 2, 22, 32, 30, 34);

  // Slot 3 (teammate on killstreak): Mint flame aura around top of slot 3
  const ksCx = HUD_LEFT_CENTERS[3];
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, ksCx - 17, 1, ksCx + 17, 20, 110, 238, 205);

  const detected = detectSelfHeroSlotIndex(strip, HUD_CANON_W, HUD_CANON_H, 'amber');
  assert.equal(detected.slotIndex, 2);
  assert.equal(detected.highlightStyle, 'colored');

  // When NO slot has a team-colored card and player (slot 0) is on a mint killstreak, Pass 1B still detects slot 0
  const ksOnlyStrip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(ksOnlyStrip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 40, 48, 62);
  const selfKsCx = HUD_LEFT_CENTERS[0];
  fillRect(ksOnlyStrip, HUD_CANON_W, HUD_CANON_H, selfKsCx - 18, 0, selfKsCx + 18, 40, 115, 240, 208);
  const ksDetected = detectSelfHeroSlotIndex(ksOnlyStrip, HUD_CANON_W, HUD_CANON_H, 'sapphire');
  assert.equal(ksDetected.slotIndex, 0);
  assert.equal(ksDetected.highlightStyle, 'colored');
});

test('matchHudPortraits populates allyMatches and findAllySlotIndexInRoster resolves manual self-hero lane accurately', () => {
  const portraits = new Map<number, Uint8Array>();
  const templates: HeroPortraitTemplate[] = [];
  for (let id = 1; id <= 12; id++) {
    const rgba = makeSyntheticPortrait(id);
    portraits.set(id, rgba);
    templates.push(buildHeroTemplateFromRgba(id, rgba, 56, 74));
  }

  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 38, 44, 58);
  for (const cx of HUD_LEFT_CENTERS) {
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 212, 138, 16);
  }
  for (const cx of HUD_RIGHT_CENTERS) {
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 78, 118, 196);
  }

  // Place 6 allies (IDs 1..6, no self-card highlight) and 6 enemies (IDs 7..12)
  const allyIds = [1, 2, 3, 4, 5, 6];
  const enemyIds = [7, 8, 9, 10, 11, 12];
  allyIds.forEach((id, idx) => {
    compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, portraits.get(id)!, 56, 74, HUD_LEFT_CENTERS[idx], 1.5, 32.5, 36.5);
  });
  enemyIds.forEach((id, idx) => {
    compositePortrait(strip, HUD_CANON_W, HUD_CANON_H, portraits.get(id)!, 56, 74, HUD_RIGHT_CENTERS[idx], 1.5, 32.5, 36.5);
  });

  const scan = matchHudPortraits({ stripRgba: strip, templates });
  assert.equal(scan.selfSlotIndex, null);
  assert.equal(scan.selfHeroId, null);
  assert.deepEqual(scan.enemyHeroIds, enemyIds);
  assert.deepEqual(
    scan.allyMatches?.map((m) => m.heroId),
    allyIds
  );

  // Locking roster stores allySlots so selecting ally hero ID 3 (slot 2 = Blue lane) resolves enemy slots 2 & 3 (IDs 9 & 10)
  const roster = createLockedMatchRoster(scan);
  assert.equal(findAllySlotIndexInRoster(roster, 3), 2);
  assert.equal(findAllySlotIndexInRoster(roster, 99), null);
  const bluePair = getLanePairIndex(findAllySlotIndexInRoster(roster, 3)!);
  assert.equal(bluePair, 1);
  assert.deepEqual(getLaneEnemiesFromRoster(roster, bluePair), [9, 10]);
});

/** Draws a full top bar whose scale and offset differ from the canonical layout. */
function makeShiftedHudStrip(
  portraitFor: (heroId: number) => Uint8Array,
  heroIds: number[],
  scale: number,
  dx: number,
  dy: number
): Uint8Array {
  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 38, 44, 58);
  const mapX = (x: number) => 320 + (x - 320) * scale + dx;
  const mapY = (y: number) => y * scale + dy;
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, mapX(278), mapY(22), mapX(314), mapY(35), 230, 150, 40);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, mapX(326), mapY(22), mapX(362), mapY(35), 80, 150, 230);
  [...HUD_LEFT_CENTERS, ...HUD_RIGHT_CENTERS].forEach((cx, idx) => {
    compositePortrait(
      strip, HUD_CANON_W, HUD_CANON_H, portraitFor(heroIds[idx]), 56, 74,
      mapX(cx), mapY(1.5), 32.5 * scale, 36.5 * scale
    );
  });
  return strip;
}

test('matchHudPortraits finds the bar when HUD scale or position differs from the default', () => {
  const ids = Array.from({ length: 20 }, (_, i) => i + 1);
  const portraits = new Map(ids.map((id) => [id, makeSyntheticPortrait(id)]));
  const templates = ids.map((id) => buildHeroTemplateFromRgba(id, portraits.get(id)!, 56, 74));
  const heroIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  for (const [scale, dx, dy] of [[0.9, 0, 0], [1, 6, 0], [1, 0, 5]]) {
    const strip = makeShiftedHudStrip((id) => portraits.get(id)!, heroIds, scale, dx, dy);
    const scan = matchHudPortraits({ stripRgba: strip, templates });
    assert.equal(scan.hudDetected, true);
    assert.deepEqual(scan.enemyMatches.map((m) => m.heroId), heroIds.slice(6), `${scale}/${dx}/${dy}`);
  }
});

test('matchHudPortraits accepts any portrait variant of a hero and leaves unknown heroes empty', () => {
  const ids = Array.from({ length: 20 }, (_, i) => i + 1);
  const normal = new Map(ids.map((id) => [id, makeSyntheticPortrait(id)]));
  const variant = new Map(ids.map((id) => [id, makeSyntheticPortrait(id + 50)]));
  const templates = [normal, variant].flatMap((art) =>
    ids.map((id) => buildHeroTemplateFromRgba(id, art.get(id)!, 56, 74))
  );
  const heroIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const strip = makeShiftedHudStrip(
    (id) => (id % 2 ? variant : normal).get(id)!, heroIds, 1, 0, 0
  );
  const scan = matchHudPortraits({ stripRgba: strip, templates });
  assert.deepEqual(scan.enemyMatches.map((m) => m.heroId), heroIds.slice(6));

  // A portrait that resembles no known hero must stay empty instead of taking the closest hero
  const flat = makeShiftedHudStrip((id) => normal.get(id)!, heroIds, 1, 0, 0);
  const cx = HUD_RIGHT_CENTERS[0];
  fillRect(flat, HUD_CANON_W, HUD_CANON_H, cx - 17, 1, cx + 17, 41, 90, 90, 90);
  const blankScan = matchHudPortraits({ stripRgba: flat, templates });
  assert.equal(blankScan.enemyMatches[0].heroId, null);
  assert.deepEqual(blankScan.enemyMatches.slice(1).map((m) => m.heroId), heroIds.slice(7));
});

test('getHeroPortraitVariantUrls derives low-health and taunt art only for hero cards', () => {
  assert.deepEqual(getHeroPortraitVariantUrls('https://x.test/heroes/inferno_card.webp'), [
    'https://x.test/heroes/inferno_card.webp',
    'https://x.test/heroes/inferno_card_critical.webp',
    'https://x.test/heroes/inferno_card_gloat.webp',
  ]);
  assert.deepEqual(getHeroPortraitVariantUrls('https://x.test/heroes/inferno_sm.webp'), [
    'https://x.test/heroes/inferno_sm.webp',
  ]);
});

function makeScan(enemies: [number | null, number][], selfSlotIndex: number | null = 0): HudScanResult {
  const enemyMatches: HudSlotMatch[] = enemies.map(([heroId, confidence], slotIndex) => ({
    slotIndex, heroId, confidence, isDead: false,
  }));
  const allyMatches: HudSlotMatch[] = [21, 22, 23, 24, 25, 26].map((heroId, slotIndex) => ({
    slotIndex, heroId, confidence: 0.8, isDead: false,
  }));
  return {
    hudDetected: true,
    isPreMatch: false,
    leftTeam: 'amber',
    selfSlotIndex,
    selfHeroId: selfSlotIndex === null ? null : 21 + selfSlotIndex,
    selfConfidence: 0.8,
    enemyHeroIds: enemies.map(([id]) => id).filter((id): id is number => id !== null),
    enemyMatches,
    allyMatches,
    tabAnalysis: null,
  };
}

test('combineHudScans decides each slot by majority and leaves split slots empty', () => {
  const rest: [number | null, number][] = [[3, 0.8], [4, 0.8], [5, 0.8], [6, 0.8]];
  const combined = combineHudScans([
    makeScan([[99, 0.5], [2, 0.4], ...rest], null),
    makeScan([[1, 0.7], [50, 0.4], ...rest]),
    makeScan([[1, 0.72], [51, 0.4], ...rest]),
  ]);
  assert.deepEqual(combined.enemyMatches.map((m) => m.heroId), [1, null, 3, 4, 5, 6]);
  assert.deepEqual(combined.enemyHeroIds, [1, 3, 4, 5, 6]);
  assert.equal(combined.selfSlotIndex, 0);
  assert.equal(combined.selfHeroId, 21);
  assert.equal(isClearHudScan(combined), false);
  assert.equal(isClearHudScan(makeScan([[1, 0.8], [2, 0.8], ...rest])), true);
});

test('isSameMatchAsRoster notices a new match that shares heroes with the previous one', () => {
  const previous = createLockedMatchRoster(
    makeScan([[1, 0.8], [2, 0.8], [3, 0.8], [4, 0.8], [5, 0.8], [6, 0.8]])
  );
  // Same own hero in the same slot, three enemies seen again (one even in the same slot)
  const next = makeScan([[1, 0.8], [3, 0.8], [2, 0.8], [40, 0.8], [41, 0.8], [42, 0.8]]);
  next.allyMatches = [21, 32, 33, 34, 35, 36].map((heroId, slotIndex) => ({
    slotIndex, heroId, confidence: 0.8, isDead: false,
  }));
  assert.equal(isSameMatchAsRoster(previous, next), false);

  // The whole new enemy team is already dead: the own team still tells the matches apart
  const wiped = { ...next, enemyMatches: next.enemyMatches.map((m) => ({ ...m, isDead: true })) };
  assert.equal(isSameMatchAsRoster(previous, wiped), false);

  // Same match with four enemies misread: the own team still matches, so keep the roster
  const noisy = makeScan([[1, 0.8], [2, 0.8], [50, 0.7], [51, 0.7], [52, 0.7], [53, 0.7]]);
  assert.equal(isSameMatchAsRoster(previous, noisy), true);
});

test('isConfidentMatchScan only accepts scans that clearly show both teams', () => {
  const full = makeScan([[1, 0.8], [2, 0.8], [3, 0.8], [4, 0.8], [5, 0.8], [null, 0]]);
  assert.equal(isConfidentMatchScan(full), true);
  assert.equal(isConfidentMatchScan({ ...full, hudDetected: false }), false);
  assert.equal(isConfidentMatchScan({ ...full, allyMatches: [] }), false);
  assert.equal(
    isConfidentMatchScan(makeScan([[1, 0.8], [2, 0.8], [3, 0.8], [4, 0.8], [5, 0.4], [6, 0.4]])),
    false
  );
});

test('mergeScanIntoLockedRoster corrects a weak wrong lock but keeps strong and manual picks', () => {
  const rest: [number | null, number][] = [[4, 0.8], [5, 0.8], [6, 0.8]];
  const roster = createLockedMatchRoster(makeScan([[99, 0.4], [2, 0.75], [3, 1], ...rest]));
  const later = makeScan([[1, 0.85], [98, 0.9], [97, 0.95], ...rest]);
  const merged = mergeScanIntoLockedRoster(roster, later);
  assert.deepEqual(merged.roster.enemySlots, [1, 2, 3, 4, 5, 6]);
  assert.equal(merged.healedCount, 1);
});

test('mergeScanIntoLockedRoster follows heroes that changed slots after the lineup was locked', () => {
  const roster = createLockedMatchRoster(
    makeScan([[19, 0.8], [2, 0.8], [3, 0.8], [7, 0.8], [5, 0.8], [6, 0.8]], 1)
  );
  assert.deepEqual(getLaneEnemiesFromRoster(roster), [19, 2]);

  // Two enemies trade places: both are clearly seen in each other's slot
  const swapped = makeScan([[7, 0.86], [2, 0.8], [3, 0.8], [19, 0.79], [5, 0.8], [6, 0.8]], 1);
  const merged = mergeScanIntoLockedRoster(roster, swapped);
  assert.deepEqual(merged.roster.enemySlots, [7, 2, 3, 19, 5, 6]);
  assert.ok(merged.healedCount > 0);
  assert.deepEqual(getLaneEnemiesFromRoster(merged.roster), [7, 2]);
  assert.equal(mergeScanIntoLockedRoster(merged.roster, swapped).healedCount, 0);

  // A wrong strong lock is corrected once that hero is clearly seen in another slot
  const misread = { ...roster, enemySlots: [19, 2, 3, null, 5, 6] };
  assert.deepEqual(
    mergeScanIntoLockedRoster(misread, swapped).roster.enemySlots,
    [7, 2, 3, 19, 5, 6]
  );

  // Unclear or dead portraits prove nothing
  const unclear = makeScan([[7, 0.86], [2, 0.8], [3, 0.8], [19, 0.5], [5, 0.8], [6, 0.8]], 1);
  assert.deepEqual(mergeScanIntoLockedRoster(roster, unclear).roster.enemySlots, roster.enemySlots);
  const dead = makeScan([[7, 0.86], [2, 0.8], [3, 0.8], [19, 0.8], [5, 0.8], [6, 0.8]], 1);
  dead.enemyMatches[3].isDead = true;
  assert.deepEqual(mergeScanIntoLockedRoster(roster, dead).roster.enemySlots, roster.enemySlots);
});

test('mergeScanIntoLockedRoster moves the own slot when the own team changed slots', () => {
  const enemies: [number | null, number][] = [1, 2, 3, 4, 5, 6].map((id) => [id, 0.8]);
  const roster = createLockedMatchRoster(makeScan(enemies, 1));
  const later = makeScan(enemies, 4);
  const allies = later.allyMatches ?? [];
  [allies[1].heroId, allies[4].heroId] = [allies[4].heroId, allies[1].heroId];
  later.selfHeroId = 22;
  const merged = mergeScanIntoLockedRoster(roster, later);
  assert.equal(merged.roster.selfSlotIndex, 4);
  assert.equal(merged.selfUpdated, true);
  assert.deepEqual(merged.roster.allySlots, [21, 25, 23, 24, 22, 26]);
  assert.deepEqual(getLaneEnemiesFromRoster(merged.roster), [5, 6]);
});

test('detectSelfHeroSlotIndex ignores a red damage flash and still sees a dark green killstreak card', () => {
  const flash = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(flash, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 110, 38, 52);
  // Red-orange flash spreading across slot 3 and both of its neighbors' edges
  fillRect(
    flash, HUD_CANON_W, HUD_CANON_H,
    HUD_LEFT_CENTERS[3] - 24, 0, HUD_LEFT_CENTERS[3] + 24, 45, 245, 90, 105
  );
  assert.equal(detectSelfHeroSlotIndex(flash, HUD_CANON_W, HUD_CANON_H, 'amber').slotIndex, null);

  const streak = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(streak, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 40, 32, 30);
  const cx = HUD_LEFT_CENTERS[2];
  fillRect(streak, HUD_CANON_W, HUD_CANON_H, cx - 17, 0, cx + 17, 50, 27, 141, 96);
  assert.equal(detectSelfHeroSlotIndex(streak, HUD_CANON_W, HUD_CANON_H, 'amber').slotIndex, 2);
});

test('detectSlotOverlayState does not call a burning LOW HP hero dead', () => {
  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  const cx = HUD_RIGHT_CENTERS[1];
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 16, 1, cx + 16, 41, 235, 160, 40);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 5, 17, cx + 5, 24, 254, 67, 15);
  const burning = detectSlotOverlayState(strip, HUD_CANON_W, HUD_CANON_H, cx);
  assert.equal(burning.hasRedOverlay, true);
  assert.equal(burning.isDead, false);

  fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 16, 1, cx + 16, 41, 70, 70, 74);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 5, 17, cx + 5, 24, 254, 67, 15);
  assert.equal(detectSlotOverlayState(strip, HUD_CANON_W, HUD_CANON_H, cx).isDead, true);
});

test('detectHudPresence tells pre-match lane icons apart from a wiped enemy team', () => {
  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 0, 0, HUD_CANON_W, HUD_CANON_H, 90, 60, 40);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 278, 22, 314, 35, 212, 138, 16);
  fillRect(strip, HUD_CANON_W, HUD_CANON_H, 326, 22, 362, 35, 78, 118, 196);
  const badge = (cx: number) =>
    fillRect(strip, HUD_CANON_W, HUD_CANON_H, cx - 9, 44, cx + 9, 53, 212, 138, 16);

  HUD_LEFT_CENTERS.slice(0, 2).forEach(badge);
  assert.equal(detectHudPresence(strip).isPreMatch, true);

  HUD_LEFT_CENTERS.forEach(badge);
  const wiped = detectHudPresence(strip);
  assert.equal(wiped.hudDetected, true);
  assert.equal(wiped.isPreMatch, false);
});

test('a hero clearly seen in one slot does not blur a lookalike in another slot', () => {
  const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const art = new Map(ids.map((id) => [id, makeSyntheticPortrait(id)]));
  // Hero 7's portrait on screen is halfway between heroes 7 and 1
  const blend = art.get(7)!.map((v, i) => (i % 4 === 3 ? v : Math.round(v * 0.5 + art.get(1)![i] * 0.5)));
  const templates = ids.map((id) => buildHeroTemplateFromRgba(id, art.get(id)!, 56, 74));
  const strip = makeShiftedHudStrip((id) => (id === 7 ? blend : art.get(id)!), ids, 1, 0, 0);
  const scan = matchHudPortraits({ stripRgba: strip, templates });
  assert.deepEqual(scan.enemyMatches.map((m) => m.heroId), [7, 8, 9, 10, 11, 12]);
});

test('a mint souls badge marks an enemy on a kill streak', () => {
  const strip = new Uint8Array(HUD_CANON_W * HUD_CANON_H * 4);
  HUD_RIGHT_CENTERS.forEach((center, slot) => {
    const color = slot === 1 || slot === 4 ? [120, 245, 205] : [80, 122, 203];
    for (let y = 42; y < 54; y += 1) {
      for (let x = Math.round(center) - 8; x < center + 8; x += 1) {
        strip.set([...color, 255], (y * HUD_CANON_W + x) * 4);
      }
    }
  });
  assert.deepEqual(detectEnemyStreakSlots(strip, HUD_CANON_W, HUD_CANON_H), [1, 4]);
});

test('the TAB stage turns late only once the enemies can afford 6,400 items', () => {
  assert.equal(inferTabStage(1, 0.05), 'early');
  // Fills read from real scoreboards at 11:05, 14:47 and 14:32
  assert.equal(inferTabStage(8.3, 0.59), 'mid');
  assert.equal(inferTabStage(6.3, 0.62), 'mid');
  assert.equal(inferTabStage(9, 0.84), 'mid');
  assert.equal(inferTabStage(8, 1.1), 'late');
  // No readable bar: item counts decide
  assert.equal(inferTabStage(9, null), 'mid');
  assert.equal(inferTabStage(9.5, null), 'late');
});
