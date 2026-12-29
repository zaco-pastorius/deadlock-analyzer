import type {
  MatchAccountabilityBreakdown,
  MatchContributionAssessment,
  MatchEvaluation,
  MatchRecord,
} from '../types/deadlock';
import { getMainRole } from '../data/heroRoleTags';
import { formatDurationMMSS } from './deadlockLogic';
import {
  computeMatchRadar,
  computeSlotLoadout,
  type RecentAverageRadar,
} from './objectives';
import {
  formatHeroNameForLang,
  formatHeroShortNameForLang,
  formatItemNameForLang,
  formatRoleShortForLang,
  type Language,
} from '../i18n';
import { computeMatchTitles, type AwardBadge, type AwardTone } from './awards';

function awardToneColors(tone: AwardTone): { bg: string; border: string; text: string } {
  switch (tone) {
    case 'gold':
      return { bg: 'rgba(217, 155, 38, 0.16)', border: '#d99b26', text: '#f5be4f' };
    case 'vitality':
      return { bg: 'rgba(74, 222, 128, 0.14)', border: '#4ade80', text: '#4ade80' };
    case 'spirit':
      return { bg: 'rgba(56, 189, 248, 0.14)', border: '#38bdf8', text: '#38bdf8' };
    case 'weapon':
      return { bg: 'rgba(251, 146, 60, 0.15)', border: '#fb923c', text: '#fdba74' };
    case 'danger':
      return { bg: 'rgba(248, 113, 113, 0.16)', border: '#f87171', text: '#fecdd3' };
    default:
      return { bg: 'rgba(148, 163, 184, 0.14)', border: '#64748b', text: '#e2e8f0' };
  }
}

export interface ShareCardResult {
  dataUrl: string;
  blob: Blob;
  filename: string;
}

const FONT_SANS = '"Plus Jakarta Sans", "Noto Sans JP", system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, monospace';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawRoundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 1
): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) {
    s = s.slice(0, -1);
  }
  return `${s}…`;
}

function slotColorHex(slot?: string): string {
  const s = (slot || '').toLowerCase();
  if (s === 'weapon' || s === 'mods_weapon') return '#fb923c';
  if (s === 'vitality' || s === 'mods_armor') return '#4ade80';
  if (s === 'spirit' || s === 'mods_tech') return '#38bdf8';
  return '#d99b26';
}

export async function generateMatchShareCard(params: {
  match: MatchRecord;
  diag: MatchEvaluation;
  contribution: MatchContributionAssessment;
  matchTitles?: AwardBadge[];
  recentAvgRadar?: RecentAverageRadar | null;
  lang: Language;
  includeIdentity?: boolean;
  siteHost?: string;
}): Promise<ShareCardResult> {
  const {
    match,
    diag,
    contribution,
    matchTitles,
    recentAvgRadar,
    lang,
    includeIdentity = true,
    siteHost = 'dlaz.win',
  } = params;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => setTimeout(resolve, 400)),
    ]);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable');
  }

  const isEn = lang === 'en';
  const isWin = match.result === 'Win';
  const heroName = formatHeroNameForLang(match.hero, lang);
  const roleLabel =
    getMainRole(match.heroId, isEn)?.name ??
    formatRoleShortForLang(diag.heroRole.role, lang, diag.heroRole.roleShortLabel);

  // 1. Background gradient
  const bg = ctx.createLinearGradient(0, 0, 1200, 675);
  bg.addColorStop(0, '#090b10');
  bg.addColorStop(0.55, '#101521');
  bg.addColorStop(1, '#0c0e14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 675);

  // Subtle decorative glow
  const glow = ctx.createRadialGradient(930, 320, 10, 930, 320, 340);
  glow.addColorStop(0, isWin ? 'rgba(74, 222, 128, 0.12)' : 'rgba(217, 155, 38, 0.12)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 675);

  // Outer card frame
  drawRoundedBox(ctx, 20, 20, 1160, 635, 18, 'rgba(20, 24, 32, 0.72)', '#283141', 1.5);

  // 2. Top Header Strip
  drawRoundedBox(
    ctx,
    40,
    40,
    126,
    36,
    8,
    isWin ? 'rgba(74, 222, 128, 0.18)' : 'rgba(248, 113, 113, 0.18)',
    isWin ? '#4ade80' : '#f87171',
    1.5
  );
  ctx.font = `700 16px ${FONT_MONO}`;
  ctx.fillStyle = isWin ? '#4ade80' : '#f87171';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isWin ? 'VICTORY' : 'DEFEAT', 103, 58);

  // Duration & Match ID Pill
  ctx.textAlign = 'left';
  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = '#94a3b8';
  const durStr = formatDurationMMSS(match);
  const idPart = includeIdentity && match.matchId ? `  ·  Match #${match.matchId}` : '';
  const playerPart =
    includeIdentity && match.personaName ? `  ·  ${match.personaName}` : '';
  ctx.fillText(`${durStr}${idPart}${playerPart}`, 182, 58);

  // Hero Name & Role Badge
  ctx.font = `800 38px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  const heroClip = truncateText(ctx, heroName, 560);
  ctx.fillText(heroClip, 42, 112);

  const heroWidth = ctx.measureText(heroClip).width;
  ctx.font = `700 13px ${FONT_SANS}`;
  const roleBoxW = Math.min(220, ctx.measureText(roleLabel).width + 26);
  drawRoundedBox(ctx, 42 + heroWidth + 16, 94, roleBoxW, 30, 7, 'rgba(56, 189, 248, 0.14)', '#38bdf8', 1);
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'center';
  ctx.fillText(truncateText(ctx, roleLabel, roleBoxW - 14), 42 + heroWidth + 16 + roleBoxW / 2, 109);

  // Top-right Contribution Score Box
  drawRoundedBox(ctx, 845, 42, 315, 90, 12, '#1a202b', '#d99b26', 1.4);
  ctx.textAlign = 'left';
  ctx.font = `600 12px ${FONT_SANS}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    isEn ? 'CONTRIBUTION / IMPACT' : '試合寄与スコア / 判定',
    864,
    64
  );
  ctx.font = `800 34px ${FONT_MONO}`;
  ctx.fillStyle = '#f5be4f';
  ctx.fillText(`${contribution.contributionScore}`, 864, 102);
  ctx.font = `600 14px ${FONT_MONO}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('/ 100', 918, 107);

  ctx.font = `700 14px ${FONT_SANS}`;
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'right';
  ctx.fillText(truncateText(ctx, contribution.verdictLabel, 175), 1142, 102);

  // Divider
  ctx.strokeStyle = '#283141';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, 146);
  ctx.lineTo(1160, 146);
  ctx.stroke();

  // 3. Left Column: 6 Key Stats + 9 Base / 3 Flex Slot Grid
  ctx.textAlign = 'left';
  const kdaRatio = ((match.kills + match.assists) / Math.max(1, match.deaths)).toFixed(2);
  const statBoxes = [
    {
      label: 'K / D / A',
      val: `${match.kills} / ${match.deaths} / ${match.assists}`,
      sub: `${kdaRatio} KDA`,
      color: '#ffffff',
    },
    {
      label: isEn ? 'SOULS' : '総ソウル',
      val: match.souls.toLocaleString(),
      sub: `${diag.spm.toLocaleString()}/min`,
      color: '#f5be4f',
    },
    {
      label: isEn ? 'HERO DMG' : '対人Dmg',
      val: match.playerDamage.toLocaleString(),
      sub: `${diag.heroDmgPerMin.toLocaleString()}/min`,
      color: '#38bdf8',
    },
    {
      label: isEn ? 'OBJ DMG' : '対物Dmg',
      val: match.objectiveDamage.toLocaleString(),
      sub: `${diag.objRatio}% share`,
      color: '#fb923c',
    },
    {
      label: 'LH / DENIES',
      val: `${match.lastHits} / ${match.denies}`,
      sub: `${diag.csPerMin} CS/m`,
      color: '#e2e8f0',
    },
    {
      label: isEn ? 'WALKERS / MID' : 'Walker / Mid',
      val: `${typeof match.walkerKills === 'number' ? `${match.walkerKills}/3 W` : '—'}`,
      sub:
        typeof match.midBossTokens === 'number'
          ? `Mid Boss x${match.midBossTokens}`
          : 'Rejuv —',
      color: '#4ade80',
    },
  ];

  const boxW = 212;
  const boxH = 66;
  statBoxes.forEach((sb, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 40 + col * (boxW + 12);
    const y = 164 + row * (boxH + 10);
    drawRoundedBox(ctx, x, y, boxW, boxH, 10, '#1a202b', '#283141', 1);
    ctx.font = `600 11px ${FONT_SANS}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(sb.label, x + 12, y + 18);
    ctx.font = `700 20px ${FONT_MONO}`;
    ctx.fillStyle = sb.color;
    ctx.fillText(sb.val, x + 12, y + 40);
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    ctx.fillText(sb.sub, x + boxW - 10, y + 54);
    ctx.textAlign = 'left';
  });

  // Slot Loadout Grid (9 Base + 3 Flex)
  const loadout = computeSlotLoadout(match);
  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(
    isEn
      ? `ITEM SLOTS (${loadout.activeCount} / ${9 + loadout.flexSlots} OPEN · ${loadout.flexSlots}/3 FLEX)`
      : `装備スロット状況（${loadout.activeCount} / ${9 + loadout.flexSlots}枠 · Flex ${loadout.flexSlots}/3解放）`,
    40,
    330
  );

  const cellW = 212;
  const cellH = 44;
  loadout.cells.forEach((cell, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const isFlex = cell.zone === 'flex';
    const x = 40 + col * (cellW + 12);
    const y = 344 + row * (cellH + 8) + (isFlex ? 8 : 0);

    if (cell.locked) {
      drawRoundedBox(ctx, x, y, cellW, cellH, 8, 'rgba(12, 14, 18, 0.7)', '#283141', 1);
      ctx.font = `600 12px ${FONT_MONO}`;
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'center';
      ctx.fillText(`LOCKED FLEX ${cell.flexNo}`, x + cellW / 2, y + cellH / 2);
      ctx.textAlign = 'left';
      return;
    }

    const accent = cell.item ? slotColorHex(cell.item.slot) : isFlex ? '#4ade80' : '#475569';
    drawRoundedBox(
      ctx,
      x,
      y,
      cellW,
      cellH,
      8,
      cell.item ? '#1a202b' : 'rgba(26, 32, 43, 0.45)',
      isFlex ? 'rgba(74, 222, 128, 0.45)' : '#283141',
      1
    );
    // Left color indicator bar
    drawRoundedBox(ctx, x + 2, y + 6, 4, cellH - 12, 2, accent);

    ctx.font = `700 10px ${FONT_MONO}`;
    ctx.fillStyle = isFlex ? '#4ade80' : '#64748b';
    ctx.fillText(isFlex ? `F${cell.flexNo}` : `#${cell.index + 1}`, x + 12, y + 14);

    if (cell.item) {
      const iName = formatItemNameForLang(cell.item, lang);
      ctx.font = `600 12px ${FONT_SANS}`;
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(truncateText(ctx, iName, cellW - 26), x + 12, y + 31);
    } else {
      ctx.font = `500 11px ${FONT_SANS}`;
      ctx.fillStyle = '#64748b';
      ctx.fillText(isEn ? 'Empty Slot' : '空き枠', x + 42, y + 24);
    }
  });

  // Earned Match Titles strip (open area between slot grid bottom y=552 and footer y=634)
  const resolvedTitles = (
    matchTitles ?? computeMatchTitles({ player: match, diag, lang })
  ).slice(0, 2);
  if (resolvedTitles.length > 0) {
    ctx.font = `700 10.5px ${FONT_MONO}`;
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText(isEn ? 'EARNED TITLES' : '獲得称号', 40, 566);

    const pillY = 576;
    const pillH = 34;
    const gap = 12;
    const areaW = 660;
    const pillW = resolvedTitles.length === 1 ? areaW : Math.floor((areaW - gap) / 2);

    resolvedTitles.forEach((title, idx) => {
      const px = 40 + idx * (pillW + gap);
      const colors = awardToneColors(title.tone);
      drawRoundedBox(ctx, px, pillY, pillW, pillH, 8, colors.bg, colors.border, 1.2);

      // Minimal emblem square + diamond glyph (avoids ctx.arc for broad compatibility)
      drawRoundedBox(ctx, px + 8, pillY + 6, 22, 22, 6, colors.bg, colors.border, 1);
      const ecx = px + 19;
      const ecy = pillY + 17;
      ctx.beginPath();
      ctx.moveTo(ecx, ecy - 6);
      ctx.lineTo(ecx + 5.5, ecy);
      ctx.lineTo(ecx, ecy + 6);
      ctx.lineTo(ecx - 5.5, ecy);
      ctx.closePath();
      ctx.fillStyle = colors.text;
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 13px ${FONT_SANS}`;
      ctx.fillStyle = colors.text;
      const labelClip = truncateText(
        ctx,
        title.label,
        resolvedTitles.length === 1 ? 230 : pillW - 46
      );
      ctx.fillText(labelClip, px + 38, ecy);

      if (resolvedTitles.length === 1) {
        const labelW = ctx.measureText(labelClip).width;
        const subX = px + 38 + labelW + 14;
        const maxSubW = px + pillW - subX - 14;
        if (maxSubW > 90) {
          ctx.font = `500 11.5px ${FONT_SANS}`;
          ctx.fillStyle = '#cbd5e1';
          ctx.fillText(truncateText(ctx, `·  ${title.subtitle}`, maxSubW), subX, ecy);
        }
      }
    });
  }

  // 4. Right Column: 5-Axis Radar Chart + Bars + Takeaway
  drawRoundedBox(ctx, 720, 164, 440, 446, 14, '#141820', '#283141', 1.2);
  ctx.font = `700 14px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    isEn ? '5-Axis Performance Radar' : '5大指標レーダーチャート',
    742,
    188
  );

  const axes = computeMatchRadar(match, diag);
  const cx = 940;
  const cy = 326;
  const rad = 96;
  const axisShortLabels: Record<string, string> = isEn
    ? {
        souls: 'Souls',
        survival: 'Survival',
        objective: 'Obj Dmg',
        cs: 'CS',
        speed: 'Obj Speed',
      }
    : {
        souls: 'ソウル',
        survival: '生存',
        objective: 'Obj関与',
        cs: 'CS精度',
        speed: 'Obj速度',
      };

  const ptAt = (idx: number, pct: number) => {
    const a = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
    const r = (Math.max(6, Math.min(100, pct)) / 100) * rad;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  };

  // Rings
  [25, 50, 75, 100].forEach((pct) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const p = ptAt(i, pct);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = pct === 100 ? 'rgba(148,163,184,0.38)' : 'rgba(148,163,184,0.16)';
    ctx.lineWidth = pct === 100 ? 1.2 : 0.8;
    ctx.stroke();
  });

  // Spokes & Labels
  axes.forEach((ax, idx) => {
    const p = ptAt(idx, 100);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const a = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
    const lx = cx + (rad + 22) * Math.cos(a);
    const ly = cy + (rad + 18) * Math.sin(a);
    ctx.font = `600 12px ${FONT_SANS}`;
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = Math.abs(lx - cx) < 12 ? 'center' : lx > cx ? 'left' : 'right';
    ctx.fillText(axisShortLabels[ax.key], lx, ly);
  });
  ctx.textAlign = 'left';

  // Average Overlay Polygon
  if (recentAvgRadar) {
    ctx.save();
    ctx.beginPath();
    recentAvgRadar.axes.forEach((ax, idx) => {
      const p = ptAt(idx, ax.available ? ax.score : 15);
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fill();
    ctx.setLineDash([5, 3]);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Current Match Polygon
  ctx.beginPath();
  axes.forEach((ax, idx) => {
    const p = ptAt(idx, ax.available ? ax.score : 15);
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
  ctx.fill();
  ctx.strokeStyle = '#f5be4f';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Radar Legend + Axis Scores inside Right Box
  if (recentAvgRadar) {
    ctx.font = `600 11px ${FONT_SANS}`;
    ctx.fillStyle = '#f5be4f';
    ctx.fillText(isEn ? '● This Match' : '● 今回の試合', 742, 456);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(
      isEn
        ? `◌ Last ${recentAvgRadar.sampleSize} Avg`
        : `◌ 直近${recentAvgRadar.sampleSize}戦平均`,
      850,
      456
    );
  }

  axes.forEach((ax, idx) => {
    const y = 482 + idx * 24;
    const avgAx = recentAvgRadar?.axes.find((a) => a.key === ax.key);
    ctx.font = `600 12px ${FONT_SANS}`;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(axisShortLabels[ax.key], 742, y);

    // Bar track
    drawRoundedBox(ctx, 825, y - 5, 220, 9, 4, '#0c0e12');
    const barW = ax.available ? Math.max(8, Math.round((ax.score / 100) * 220)) : 16;
    const barColor = !ax.available
      ? '#475569'
      : ax.score >= 75
        ? '#4ade80'
        : ax.score >= 50
          ? '#f5be4f'
          : '#f87171';
    drawRoundedBox(ctx, 825, y - 5, barW, 9, 4, barColor);

    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(ax.available ? `${ax.score}` : 'N/A', 1085, y);

    if (ax.available && avgAx && avgAx.available) {
      const delta = ax.score - avgAx.score;
      ctx.fillStyle = delta > 0 ? '#4ade80' : delta < 0 ? '#f87171' : '#94a3b8';
      ctx.fillText(`${delta >= 0 ? '+' : ''}${delta}`, 1140, y);
    }
    ctx.textAlign = 'left';
  });

  // 5. Footer Watermark
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = '#64748b';
  ctx.fillText(`DLAZ - Deadlock Analyzer  ·  ${siteHost}`, 40, 634);
  ctx.textAlign = 'right';
  ctx.fillText(isEn ? 'Generated for X / Discord Share' : 'X / Discord シェア用診断カード', 1160, 634);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });

  const dataUrl = canvas.toDataURL('image/png');
  const safeHero = heroName.replace(/[^a-zA-Z0-9\u3040-\u30ff\u4e00-\u9faf_-]/g, '_');
  const filename = `deadlock-${safeHero}-${match.result.toLowerCase()}.png`;
  return { dataUrl, blob, filename };
}

export function buildXShareIntentUrl(params: {
  match: MatchRecord;
  diag: MatchEvaluation;
  contribution: MatchContributionAssessment;
  lang: Language;
  shareUrl?: string;
}): string {
  const { match, diag, contribution, lang, shareUrl } = params;
  const hero = formatHeroNameForLang(match.hero, lang);
  const text =
    lang === 'en'
      ? `[Deadlock] ${hero} (${match.result === 'Win' ? 'VICTORY' : 'DEFEAT'} · ${formatDurationMMSS(match)}) | ${match.kills}/${match.deaths}/${match.assists} · ${diag.spm.toLocaleString()} Souls/min · Score ${contribution.contributionScore}/100 (${contribution.verdictLabel}) #Deadlock`
      : `【Deadlock戦績診断】${hero} (${match.result === 'Win' ? '勝利' : '敗北'} · ${formatDurationMMSS(match)}) | ${match.kills}/${match.deaths}/${match.assists} · 分速${diag.spm.toLocaleString()} · 貢献スコア${contribution.contributionScore}/100 (${contribution.verdictLabel}) #Deadlock`;

  const url = new URL('https://twitter.com/intent/tweet');
  url.searchParams.set('text', text);
  if (shareUrl) url.searchParams.set('url', shareUrl);
  return url.toString();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned || maxLines <= 0) return [];
  if (ctx.measureText(cleaned).width <= maxWidth) return [cleaned];

  const lines: string[] = [];
  let remaining = cleaned;

  while (remaining.length > 0 && lines.length < maxLines) {
    if (lines.length === maxLines - 1) {
      lines.push(truncateText(ctx, remaining, maxWidth));
      break;
    }

    let cut = remaining.length;
    while (cut > 1 && ctx.measureText(remaining.slice(0, cut)).width > maxWidth) {
      cut -= 1;
    }

    // Prefer breaking on a space for Latin text if close enough to the end
    const slice = remaining.slice(0, cut);
    const lastSpace = slice.lastIndexOf(' ');
    if (lastSpace > Math.floor(cut * 0.55) && remaining[cut] !== ' ') {
      cut = lastSpace;
    }

    lines.push(remaining.slice(0, cut).trimEnd());
    remaining = remaining.slice(cut).trimStart();
  }

  return lines;
}

export async function generateSpotlightShareCard(params: {
  match: MatchRecord;
  accountability: MatchAccountabilityBreakdown;
  lang: Language;
  includeIdentity?: boolean;
  siteHost?: string;
}): Promise<ShareCardResult> {
  const {
    match,
    accountability,
    lang,
    includeIdentity = false,
    siteHost = 'dlaz.win',
  } = params;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => setTimeout(resolve, 400)),
    ]);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable');
  }

  const isEn = lang === 'en';
  const isWin = match.result === 'Win';
  const durStr = formatDurationMMSS(match);

  const formatPlayerTitle = (p: { hero: string; personaName?: string | null; isCurrentPlayer: boolean }) => {
    const heroLabel = formatHeroShortNameForLang(p.hero, lang);
    const namePart = includeIdentity && p.personaName ? ` (${p.personaName})` : '';
    const youPart = p.isCurrentPlayer ? (isEn ? ' [You]' : ' [あなた]') : '';
    return `${heroLabel}${namePart}${youPart}`;
  };

  // 1. Background & Subtle Dual-Tone Glows
  const bg = ctx.createLinearGradient(0, 0, 1200, 675);
  bg.addColorStop(0, '#090b10');
  bg.addColorStop(0.5, '#101521');
  bg.addColorStop(1, '#0c0e14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 675);

  const leftGlow = ctx.createRadialGradient(260, 320, 10, 260, 320, 360);
  leftGlow.addColorStop(0, 'rgba(74, 222, 128, 0.09)');
  leftGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, 1200, 675);

  const rightGlow = ctx.createRadialGradient(940, 320, 10, 940, 320, 360);
  rightGlow.addColorStop(0, 'rgba(248, 113, 113, 0.10)');
  rightGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, 1200, 675);

  // Outer Frame
  drawRoundedBox(ctx, 20, 20, 1160, 635, 18, 'rgba(20, 24, 32, 0.78)', '#283141', 1.5);

  // 2. Top Header
  ctx.textBaseline = 'middle';
  drawRoundedBox(ctx, 40, 36, 152, 28, 6, 'rgba(217, 155, 38, 0.16)', '#d99b26', 1.2);
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = '#f5be4f';
  ctx.textAlign = 'center';
  ctx.fillText(isEn ? 'MATCH SPOTLIGHT' : '勝敗スポットライト', 116, 50);

  ctx.textAlign = 'left';
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.fillStyle = '#94a3b8';
  const idStr = includeIdentity && match.matchId ? `  ·  Match #${match.matchId}` : '';
  const anonTag = !includeIdentity
    ? isEn
      ? '  ·  Hero-Only Mode'
      : '  ·  匿名モード（ヒーロー名のみ）'
    : '';
  ctx.fillText(`${durStr}${idStr}${anonTag}`, 206, 50);

  // Top-right player result pill
  drawRoundedBox(
    ctx,
    1024,
    36,
    136,
    30,
    7,
    isWin ? 'rgba(74, 222, 128, 0.16)' : 'rgba(248, 113, 113, 0.16)',
    isWin ? '#4ade80' : '#f87171',
    1.2
  );
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillStyle = isWin ? '#4ade80' : '#f87171';
  ctx.textAlign = 'center';
  ctx.fillText(
    isWin ? (isEn ? 'YOUR SIDE: WIN' : 'あなた：勝利側') : isEn ? 'YOUR SIDE: LOSS' : 'あなた：敗北側',
    1092,
    51
  );

  // Main Heading
  ctx.textAlign = 'left';
  ctx.font = `800 24px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    truncateText(
      ctx,
      isEn
        ? 'Match Impact Spotlight — Win Drivers, Loss Factors & Top Effort'
        : '勝因・敗因 ＆ 抗戦スポットライト',
      1116
    ),
    40,
    88
  );

  // 3. Current Player Standing Banner
  const cur = accountability.currentPlayerVerdict;
  let splitTopY = 114;
  if (cur) {
    const isCulprit = accountability.currentPlayerIsCulprit;
    const isLossTop = cur.result === 'Loss' && cur.teamRank <= 2;
    const bannerFill = isCulprit
      ? 'rgba(248, 113, 113, 0.11)'
      : isLossTop
        ? 'rgba(56, 189, 248, 0.11)'
        : cur.result === 'Win'
          ? 'rgba(74, 222, 128, 0.10)'
          : '#161c27';
    const bannerStroke = isCulprit
      ? 'rgba(248, 113, 113, 0.55)'
      : isLossTop
        ? 'rgba(56, 189, 248, 0.55)'
        : cur.result === 'Win'
          ? 'rgba(74, 222, 128, 0.45)'
          : '#334155';

    drawRoundedBox(ctx, 40, 112, 1120, 62, 10, bannerFill, bannerStroke, 1.2);

    ctx.textAlign = 'left';
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = isCulprit ? '#fca5a5' : isLossTop ? '#7dd3fc' : cur.result === 'Win' ? '#86efac' : '#e2e8f0';
    const standingHeader = isEn
      ? `Your Standing (${cur.result === 'Win' ? 'Winning Side' : 'Losing Side'} #${cur.teamRank} · ${formatHeroShortNameForLang(cur.hero, lang)} · ${cur.roleLabel})`
      : `あなたの立ち位置（${cur.result === 'Win' ? '勝利側' : '敗北側'} 第${cur.teamRank}位 · ${formatHeroShortNameForLang(cur.hero, lang)} · ${cur.roleLabel}）`;
    ctx.fillText(truncateText(ctx, standingHeader, 880), 56, 132);

    ctx.font = `500 12.5px ${FONT_SANS}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(truncateText(ctx, accountability.currentPlayerResistanceSummary, 880), 56, 155);

    // Right metric pill inside banner
    ctx.textAlign = 'right';
    if (cur.result === 'Loss') {
      ctx.font = `700 15px ${FONT_MONO}`;
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(isEn ? `Effort ${cur.resistanceScore}` : `抗戦 ${cur.resistanceScore}点`, 1142, 134);
      ctx.font = `700 13px ${FONT_MONO}`;
      ctx.fillStyle = isCulprit ? '#f87171' : '#94a3b8';
      ctx.fillText(isEn ? `Pressure ${cur.burdenScore}` : `負荷 ${cur.burdenScore}`, 1142, 155);
    } else {
      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(isEn ? 'WIN IMPACT' : '勝利寄与', 1142, 131);
      ctx.font = `800 19px ${FONT_MONO}`;
      ctx.fillStyle = '#4ade80';
      ctx.fillText(isEn ? `${cur.impactScore} pts` : `${cur.impactScore}点`, 1142, 154);
    }
    ctx.textAlign = 'left';
    splitTopY = 188;
  }

  // 4. Two-Column Split Panel
  const colH = 610 - splitTopY;
  const colW = 550;
  const leftX = 40;
  const rightX = 610;

  // --- LEFT COLUMN: WINNING SIDE ---
  drawRoundedBox(ctx, leftX, splitTopY, colW, colH, 12, '#131822', 'rgba(74, 222, 128, 0.35)', 1.2);
  ctx.font = `700 14px ${FONT_SANS}`;
  ctx.fillStyle = '#4ade80';
  ctx.fillText(
    isEn ? 'WINNING SIDE — Top Win Drivers' : '勝利側：勝利の立役者 TOP',
    leftX + 16,
    splitTopY + 24
  );
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'right';
  ctx.fillText(isEn ? 'IMPACT' : '勝利貢献', leftX + colW - 16, splitTopY + 24);
  ctx.textAlign = 'left';

  const winMvps = accountability.winMvps.slice(0, 2);
  const winWeakLinks = accountability.winWeakLinks.slice(0, 2);
  const mvpCardH = winWeakLinks.length > 0 ? 124 : 152;
  let curY = splitTopY + 44;

  winMvps.forEach((vp, idx) => {
    const cardX = leftX + 14;
    const cardW = colW - 28;
    drawRoundedBox(
      ctx,
      cardX,
      curY,
      cardW,
      mvpCardH,
      9,
      vp.isCurrentPlayer ? 'rgba(217, 155, 38, 0.10)' : '#1a202b',
      vp.isCurrentPlayer ? '#d99b26' : 'rgba(74, 222, 128, 0.32)',
      1.2
    );

    // Rank + Hero Name
    ctx.font = `800 15px ${FONT_MONO}`;
    ctx.fillStyle = '#4ade80';
    ctx.fillText(`#${idx + 1}`, cardX + 12, curY + 22);

    ctx.font = `700 16px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(truncateText(ctx, formatPlayerTitle(vp), 330), cardX + 42, curY + 22);

    // Right Score & Role
    ctx.textAlign = 'right';
    ctx.font = `800 17px ${FONT_MONO}`;
    ctx.fillStyle = '#4ade80';
    ctx.fillText(isEn ? `${vp.impactScore} pts` : `${vp.impactScore}点`, cardX + cardW - 12, curY + 20);
    ctx.font = `600 11px ${FONT_SANS}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(truncateText(ctx, vp.roleLabel, 130), cardX + cardW - 12, curY + 38);
    ctx.textAlign = 'left';

    // Stats line
    ctx.font = `600 11.5px ${FONT_MONO}`;
    ctx.fillStyle = '#94a3b8';
    const vpStats = isEn
      ? `${vp.kills}/${vp.deaths}/${vp.assists}  ·  Dmg ${vp.dmgSharePct}%  ·  Obj ${vp.objSharePct}%  ·  KP ${vp.kpPct}%`
      : `${vp.kills}/${vp.deaths}/${vp.assists}  ·  与ダメ${vp.dmgSharePct}%  ·  対物${vp.objSharePct}%  ·  KP ${vp.kpPct}%`;
    ctx.fillText(vpStats, cardX + 12, curY + 46);

    // Progress bar
    drawRoundedBox(ctx, cardX + 12, curY + 60, cardW - 24, 6, 3, '#0c0e12');
    drawRoundedBox(
      ctx,
      cardX + 12,
      curY + 60,
      Math.max(8, Math.round(((cardW - 24) * Math.min(100, vp.impactScore)) / 100)),
      6,
      3,
      '#4ade80'
    );

    // Wrapped reason (up to 2 lines)
    ctx.font = `500 12px ${FONT_SANS}`;
    ctx.fillStyle = '#e2e8f0';
    const reasonPrefix = isEn ? 'Key Factor: ' : '勝因: ';
    const reasonLines = wrapTextLines(ctx, `${reasonPrefix}${vp.primaryReason}`, cardW - 24, 2);
    reasonLines.forEach((line, lIdx) => {
      ctx.fillText(line, cardX + 12, curY + 83 + lIdx * 18);
    });

    curY += mvpCardH + 10;
  });

  // Winning side weak links / carried section (or 3rd contributor)
  if (winWeakLinks.length > 0) {
    const wlTop = Math.max(curY + 2, splitTopY + colH - (winWeakLinks.length === 2 ? 104 : 66));
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftX + 14, wlTop - 6);
    ctx.lineTo(leftX + colW - 14, wlTop - 6);
    ctx.stroke();

    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = '#f5be4f';
    ctx.fillText(
      isEn
        ? 'Winning Side Quiet Games (Room to Scale):'
        : '勝利側の要改善・乗り枠（味方キャリーに救われた側）:',
      leftX + 16,
      wlTop + 10
    );

    winWeakLinks.forEach((wl, wIdx) => {
      const ry = wlTop + 26 + wIdx * 36;
      drawRoundedBox(ctx, leftX + 14, ry, colW - 28, 30, 6, '#1a202b', 'rgba(217, 155, 38, 0.3)', 1);
      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      const label = `${formatPlayerTitle(wl)}  ·  ${wl.primaryReason}`;
      ctx.fillText(truncateText(ctx, label, colW - 130), leftX + 24, ry + 15);
      ctx.textAlign = 'right';
      ctx.font = `700 11.5px ${FONT_MONO}`;
      ctx.fillStyle = '#f5be4f';
      ctx.fillText(isEn ? `Pressure ${wl.burdenScore}` : `負荷 ${wl.burdenScore}`, leftX + colW - 24, ry + 15);
      ctx.textAlign = 'left';
    });
  }

  // --- RIGHT COLUMN: LOSING SIDE (Culprits + Resisters) ---
  drawRoundedBox(ctx, rightX, splitTopY, colW, colH, 12, '#131822', 'rgba(248, 113, 113, 0.35)', 1.2);
  ctx.font = `700 14px ${FONT_SANS}`;
  ctx.fillStyle = '#f87171';
  ctx.fillText(
    isEn
      ? 'LOSING SIDE — Loss Factors & Tough Matchups'
      : '敗北側：主な敗因・負荷ワースト',
    rightX + 16,
    splitTopY + 24
  );
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'right';
  ctx.fillText(isEn ? 'PRESSURE' : '敗戦負荷', rightX + colW - 16, splitTopY + 24);
  ctx.textAlign = 'left';

  const lossCulprits = accountability.lossCulprits.slice(0, 2);
  const lossResisters = accountability.lossResisters.slice(0, 2);
  const culpritCardH = 108;
  let rY = splitTopY + 44;

  lossCulprits.forEach((cp, idx) => {
    const cardX = rightX + 14;
    const cardW = colW - 28;
    drawRoundedBox(
      ctx,
      cardX,
      rY,
      cardW,
      culpritCardH,
      9,
      cp.isCurrentPlayer ? 'rgba(217, 155, 38, 0.10)' : '#1a202b',
      cp.isCurrentPlayer ? '#d99b26' : 'rgba(248, 113, 113, 0.38)',
      1.2
    );

    ctx.font = `800 13px ${FONT_MONO}`;
    ctx.fillStyle = '#f87171';
    ctx.fillText(isEn ? `#${idx + 1}` : `要因${idx + 1}`, cardX + 12, rY + 20);

    ctx.font = `700 15px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(truncateText(ctx, formatPlayerTitle(cp), 310), cardX + (isEn ? 40 : 54), rY + 20);

    ctx.textAlign = 'right';
    ctx.font = `800 15px ${FONT_MONO}`;
    ctx.fillStyle = '#f87171';
    ctx.fillText(isEn ? `Pressure ${cp.burdenScore}` : `負荷 ${cp.burdenScore}`, cardX + cardW - 12, rY + 18);
    ctx.font = `600 10.5px ${FONT_SANS}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(truncateText(ctx, cp.roleLabel, 130), cardX + cardW - 12, rY + 35);
    ctx.textAlign = 'left';

    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.fillStyle = '#94a3b8';
    const cpStats = isEn
      ? `${cp.kills}/${cp.deaths}/${cp.assists}  ·  Death ${cp.deathSharePct}%  ·  Dmg ${cp.dmgSharePct}%  ·  KP ${cp.kpPct}%`
      : `${cp.kills}/${cp.deaths}/${cp.assists}  ·  デス占有${cp.deathSharePct}%  ·  与ダメ${cp.dmgSharePct}%  ·  KP ${cp.kpPct}%`;
    ctx.fillText(cpStats, cardX + 12, rY + 42);

    // Progress bar
    drawRoundedBox(ctx, cardX + 12, rY + 55, cardW - 24, 5.5, 3, '#0c0e12');
    drawRoundedBox(
      ctx,
      cardX + 12,
      rY + 55,
      Math.max(8, Math.round(((cardW - 24) * Math.min(100, cp.burdenScore)) / 100)),
      5.5,
      3,
      '#f87171'
    );

    // Wrapped reason (up to 2 lines)
    ctx.font = `500 11.5px ${FONT_SANS}`;
    ctx.fillStyle = '#fecdd3';
    const prefix = isEn ? 'Main Factor: ' : '主な敗因: ';
    const lines = wrapTextLines(ctx, `${prefix}${cp.primaryReason}`, cardW - 24, 2);
    lines.forEach((line, lIdx) => {
      ctx.fillText(line, cardX + 12, rY + 75 + lIdx * 16.5);
    });

    rY += culpritCardH + 8;
  });

  // Hardest Resisters (抗戦MVP)
  const resTop = Math.max(rY + 4, splitTopY + colH - (lossResisters.length === 2 ? 128 : 80));
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rightX + 14, resTop - 6);
  ctx.lineTo(rightX + colW - 14, resTop - 6);
  ctx.stroke();

  ctx.font = `700 12.5px ${FONT_SANS}`;
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(
    isEn ? 'LOSING SIDE STANDOUTS (Top Effort)' : '敗北側で最も抗った人（抗戦MVP）',
    rightX + 16,
    resTop + 10
  );
  ctx.font = `600 10.5px ${FONT_MONO}`;
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'right';
  ctx.fillText(isEn ? 'EFFORT' : '抗戦スコア', rightX + colW - 16, resTop + 10);
  ctx.textAlign = 'left';

  lossResisters.forEach((rs, rIdx) => {
    const ry = resTop + 26 + rIdx * 48;
    const cardX = rightX + 14;
    const cardW = colW - 28;
    drawRoundedBox(
      ctx,
      cardX,
      ry,
      cardW,
      42,
      8,
      rs.isCurrentPlayer ? 'rgba(56, 189, 248, 0.14)' : '#18212f',
      rs.isCurrentPlayer ? '#d99b26' : 'rgba(56, 189, 248, 0.35)',
      1.1
    );

    ctx.font = `800 12.5px ${FONT_MONO}`;
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`#${rIdx + 1}`, cardX + 10, ry + 15);

    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    const titleStr = `${formatPlayerTitle(rs)}  (${rs.kills}/${rs.deaths}/${rs.assists})`;
    ctx.fillText(truncateText(ctx, titleStr, cardW - 140), cardX + 34, ry + 15);

    ctx.font = `500 11px ${FONT_SANS}`;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(truncateText(ctx, rs.primaryReason, cardW - 140), cardX + 34, ry + 31);

    ctx.textAlign = 'right';
    ctx.font = `800 13.5px ${FONT_MONO}`;
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(
      isEn ? `Effort ${rs.resistanceScore}` : `抗戦 ${rs.resistanceScore}点`,
      cardX + cardW - 12,
      ry + 21
    );
    ctx.textAlign = 'left';
  });

  // 5. Footer Watermark
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = '#64748b';
  ctx.fillText(`DLAZ - Deadlock Analyzer  ·  ${siteHost}`, 40, 634);
  ctx.textAlign = 'right';
  ctx.fillText(
    isEn ? 'Match Impact Spotlight Card for X / Discord' : '勝因・敗因＆抗戦スポットライト（X / Discord シェア用）',
    1160,
    634
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });

  const dataUrl = canvas.toDataURL('image/png');
  const safeId = match.matchId ? String(match.matchId).replace(/[^0-9a-zA-Z_-]/g, '') : 'match';
  const filename = `deadlock-spotlight-${safeId}.png`;
  return { dataUrl, blob, filename };
}

export function buildSpotlightXShareIntentUrl(params: {
  match: MatchRecord;
  accountability: MatchAccountabilityBreakdown;
  lang: Language;
  shareUrl?: string;
}): string {
  const { match, accountability, lang, shareUrl } = params;
  const topWin = accountability.winMvps[0];
  const topResister = accountability.lossResisters[0];
  const winHero = topWin ? formatHeroShortNameForLang(topWin.hero, lang) : '';
  const resHero = topResister ? formatHeroShortNameForLang(topResister.hero, lang) : '';
  const dur = formatDurationMMSS(match);

  const text =
    lang === 'en'
      ? `[Deadlock Match Spotlight · ${dur}] Top Win Driver: ${winHero} (${topWin?.impactScore ?? 0} pts) | Top Losing Effort: ${resHero} (${topResister?.resistanceScore ?? 0}) #Deadlock`
      : `【Deadlock 勝因・敗因＆抗戦スポットライト · ${dur}】勝利立役者: ${winHero}(${topWin?.impactScore ?? 0}点) / 敗北側抗戦MVP: ${resHero}(抗戦${topResister?.resistanceScore ?? 0}点) #Deadlock`;

  const url = new URL('https://twitter.com/intent/tweet');
  url.searchParams.set('text', text);
  if (shareUrl) url.searchParams.set('url', shareUrl);
  return url.toString();
}
