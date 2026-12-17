import type {
  MatchContributionAssessment,
  MatchEvaluation,
  MatchRecord,
} from '../types/deadlock';
import { formatDurationMMSS } from './deadlockLogic';
import {
  computeMatchRadar,
  computeSlotLoadout,
  type RecentAverageRadar,
} from './objectives';
import {
  formatHeroNameForLang,
  formatItemNameForLang,
  formatRoleShortForLang,
  type Language,
} from '../i18n';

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
  recentAvgRadar?: RecentAverageRadar | null;
  lang: Language;
  includeIdentity?: boolean;
  siteHost?: string;
}): Promise<ShareCardResult> {
  const {
    match,
    diag,
    contribution,
    recentAvgRadar,
    lang,
    includeIdentity = true,
    siteHost = 'deadlock-analyzer.pages.dev',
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
  const roleLabel = formatRoleShortForLang(diag.heroRole.role, lang, diag.heroRole.roleShortLabel);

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
  ctx.fillText(`Deadlock Match Analyzer  ·  ${siteHost}`, 40, 634);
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
