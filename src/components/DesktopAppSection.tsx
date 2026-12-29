import React, { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Download,
  ExternalLink,
  Monitor,
  Pin,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { DESKTOP_APP_VERSION, isTauriDesktop } from '../utils/desktopBridge';

const RELEASES_PAGE_URL =
  'https://github.com/zaco-pastorius/deadlock-analyzer/releases/latest';
const RELEASES_API_URL =
  'https://api.github.com/repos/zaco-pastorius/deadlock-analyzer/releases/latest';

interface DesktopReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface DesktopReleaseInfo {
  tagName: string;
  htmlUrl: string;
  exeAsset: DesktopReleaseAsset | null;
  msiAsset: DesktopReleaseAsset | null;
  loaded: boolean;
}

let cachedReleaseInfo: DesktopReleaseInfo | null = null;

function formatMb(bytes: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getExternalReferrerHost(): string {
  try {
    if (typeof document === 'undefined' || !document.referrer) return '';
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    if (!host || host === window.location.hostname.replace(/^www\./, '')) return '';
    return host;
  } catch {
    return '';
  }
}

function buildTrackedDesktopDownloadUrl(opts: {
  channel: 'exe' | 'msi' | 'releases';
  version?: string;
  asset?: string;
  lang: 'ja' | 'en';
  fallbackUrl: string;
}): string {
  if (!import.meta.env.PROD || isTauriDesktop()) {
    return opts.fallbackUrl;
  }
  const params = new URLSearchParams();
  params.set('channel', opts.channel);
  if (opts.version) params.set('version', opts.version);
  if (opts.asset) params.set('asset', opts.asset);
  params.set('lang', opts.lang);
  const extRef = getExternalReferrerHost();
  if (extRef) params.set('r', extRef);
  return `/api/download/desktop?${params.toString()}`;
}

export const DesktopAppSection: React.FC = () => {
  const { tx, isEn, lang } = useI18n();
  const [release, setRelease] = useState<DesktopReleaseInfo>(
    () =>
      cachedReleaseInfo || {
        tagName: `v${DESKTOP_APP_VERSION}`,
        htmlUrl: RELEASES_PAGE_URL,
        exeAsset: null,
        msiAsset: null,
        loaded: false,
      }
  );

  useEffect(() => {
    if (cachedReleaseInfo) return;
    let cancelled = false;
    fetch(RELEASES_API_URL, { headers: { accept: 'application/vnd.github+json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.assets)) return;
        const assets = data.assets as DesktopReleaseAsset[];
        const exeAsset =
          assets.find((a) => /\.exe$/i.test(a.name) && /setup/i.test(a.name)) ||
          assets.find((a) => /\.exe$/i.test(a.name)) ||
          null;
        const msiAsset = assets.find((a) => /\.msi$/i.test(a.name)) || null;
        const info: DesktopReleaseInfo = {
          tagName: typeof data.tag_name === 'string' ? data.tag_name : `v${DESKTOP_APP_VERSION}`,
          htmlUrl: typeof data.html_url === 'string' ? data.html_url : RELEASES_PAGE_URL,
          exeAsset,
          msiAsset,
          loaded: true,
        };
        cachedReleaseInfo = info;
        setRelease(info);
      })
      .catch(() => {
        // Fallback link to GitHub Releases stays active
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const primaryDirectUrl = release.exeAsset?.browser_download_url || release.htmlUrl || RELEASES_PAGE_URL;
  const primaryUrl = buildTrackedDesktopDownloadUrl({
    channel: 'exe',
    version: release.exeAsset ? release.tagName : undefined,
    asset: release.exeAsset?.name,
    lang,
    fallbackUrl: primaryDirectUrl,
  });
  const msiUrl = release.msiAsset
    ? buildTrackedDesktopDownloadUrl({
        channel: 'msi',
        version: release.tagName,
        asset: release.msiAsset.name,
        lang,
        fallbackUrl: release.msiAsset.browser_download_url,
      })
    : '';
  const releasesPageUrl = buildTrackedDesktopDownloadUrl({
    channel: 'releases',
    version: release.loaded ? release.tagName : undefined,
    lang,
    fallbackUrl: release.htmlUrl || RELEASES_PAGE_URL,
  });
  const primarySize = release.exeAsset ? formatMb(release.exeAsset.size) : '';
  const msiSize = release.msiAsset ? formatMb(release.msiAsset.size) : '';

  const features = isEn
    ? [
        {
          icon: UserCheck,
          tone: 'text-dl-spirit bg-dl-spirit/15 border-dl-spirit/35',
          title: 'Zero-Copy Steam ID Auto-Detection',
          desc: 'Reads Steam’s local loginusers.vdf file automatically on launch. Switch between multiple Steam accounts with one click — no need to look up or paste IDs.',
        },
        {
          icon: Pin,
          tone: 'text-dl-amberLight bg-dl-amber/15 border-dl-amber/35',
          title: 'System Tray Resident & Auto-Fetch',
          desc: 'Closing the window minimizes quietly to the Windows system tray. It checks for newly finished matches every 90 seconds and loads full 12-player data automatically.',
        },
        {
          icon: BellRing,
          tone: 'text-dl-vitality bg-dl-vitality/15 border-dl-vitality/35',
          title: 'Clickable Post-Match Title Alerts',
          desc: 'Receive a Windows toast notification with your hero, WIN/LOSS result, K/D/A, and earned match title. Click the alert (or "Open Match") to jump straight to that diagnosis.',
        },
        {
          icon: ShieldCheck,
          tone: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/35',
          title: 'Auto-Update, Ultra-Light & No Game Tampering',
          desc: 'Built-in SHA-256 verified one-click and opt-in auto-updates. No game memory reading, no DLL injection, and zero DirectX hooks — only public API data and local Steam config.',
        },
      ]
    : [
        {
          icon: UserCheck,
          tone: 'text-dl-spirit bg-dl-spirit/15 border-dl-spirit/35',
          title: 'Steam ID 自動検出（コピペ不要）',
          desc: '起動時に PC 内の Steam 設定ファイル（loginusers.vdf）からログイン中のアカウントを自動検出。複数アカウントのワンクリック切替にも対応しています。',
        },
        {
          icon: Pin,
          tone: 'text-dl-amberLight bg-dl-amber/15 border-dl-amber/35',
          title: 'タスクトレイ常駐 ＆ 試合終了の自動取得',
          desc: '×ボタンでタスクバー右端に静かに常駐。90秒ごとに新着試合を自動検知し、最新戦績・全12人スコアボード・ビルド情報を自動で取り込みます。',
        },
        {
          icon: BellRing,
          tone: 'text-dl-vitality bg-dl-vitality/15 border-dl-vitality/35',
          title: '試合後の「称号」通知 ＆ クリックで診断へ',
          desc: '試合データが届くとヒーロー名・勝敗・K/D/A・獲得した称号（「観戦席から勝利」など）を Windows 通知でお知らせ。通知（または「診断を開く」）をクリックするとその試合の診断画面が開きます。',
        },
        {
          icon: ShieldCheck,
          tone: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/35',
          title: 'アプリ内自動更新 ＆ 超軽量・ゲームに干渉しない設計',
          desc: 'SHA-256 検証付きのワンクリック更新・自動アップデート設定を搭載。ゲームメモリ読み取りや DLL 注入は一切行わず、公開 API と Steam の設定ファイル参照のみで軽量動作します。',
        },
      ];

  return (
    <section
      id="guide-desktop-app"
      aria-labelledby="desktop-app-heading"
      className="px-5 sm:px-8 py-6 sm:py-7 border-b border-dl-border bg-gradient-to-br from-dl-spirit/10 via-dl-panel to-dl-amber/8 space-y-5"
    >
      {/* Top Hero */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-dl-spirit/15 border border-dl-spirit/40 text-[11px] font-bold text-dl-spirit">
              <Monitor className="w-3.5 h-3.5" />
              <span>{tx('Windows デスクトップ版 (.exe)', 'Windows Desktop App (.exe)')}</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-dl-card border border-dl-border text-[10.5px] font-mono text-dl-amberLight">
              {release.tagName}
              {primarySize ? ` · ${primarySize}` : ''}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-[10.5px] font-semibold text-emerald-300">
              {tx('無料・登録不要', 'Free · No Login')}
            </span>
          </div>
          <h3 id="desktop-app-heading" className="text-lg sm:text-xl font-bold text-white leading-snug">
            {tx(
              'コピペ不要＆試合終了を自動通知！Windows アプリ版が登場',
              'Download the Windows Desktop App — Auto Steam ID & Post-Match Alerts'
            )}
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {tx(
              'Web版の全機能（戦績診断・Tier表・アイテム＆ブローカー67種図鑑・称号42種）に加え、「Steam ID自動検出」「タスクトレイ常駐」「通知クリックで該当試合を開く」「アプリ内アップデート＆自動更新（SHA-256検証）」を軽量な Tauri v2 (.exe) にまとめました。',
              'Everything from the web app (match diagnostics, hero tier list, items & 67 Broker items, 42 badges) wrapped in a tiny Tauri v2 desktop app with automatic Steam ID detection, system tray mode, clickable post-match alerts, and SHA-256 verified auto-updates.'
            )}
          </p>
        </div>

        {/* Download CTA Buttons */}
        <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0">
          <a
            id="btn-download-desktop-exe"
            href={primaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-3 rounded-xl bg-dl-amber hover:bg-dl-amberLight text-black font-bold text-xs sm:text-sm transition inline-flex items-center justify-center gap-2 shadow-lg shadow-dl-amber/15 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>
              {release.exeAsset
                ? tx('Windows版をダウンロード (.exe)', 'Download for Windows (.exe)')
                : tx('GitHub Releases から DL (.exe)', 'Download from Releases (.exe)')}
            </span>
          </a>

          <div className="flex items-center gap-2">
            {release.msiAsset && (
              <a
                id="btn-download-desktop-msi"
                href={msiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border hover:border-dl-spirit text-[11px] font-semibold text-slate-200 hover:text-dl-spirit transition inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Download className="w-3 h-3 shrink-0" />
                <span>MSI{msiSize ? ` (${msiSize})` : ''}</span>
              </a>
            )}
            <a
              id="btn-download-desktop-releases"
              href={releasesPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border hover:border-slate-400 text-[11px] font-semibold text-slate-300 hover:text-white transition inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <ExternalLink className="w-3 h-3 shrink-0" />
              <span>{tx('全リリース・変更履歴', 'All Releases')}</span>
            </a>
          </div>
          <p className="text-[10px] text-slate-400 text-center">
            {tx('対応OS: Windows 10 / 11 (64-bit)', 'Requires Windows 10 / 11 (64-bit)')}
          </p>
        </div>
      </div>

      {/* 4 Desktop Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {features.map((feat) => {
          const Icon = feat.icon;
          return (
            <div
              key={feat.title}
              className="rounded-xl bg-dl-card/85 border border-dl-border p-4 flex items-start gap-3"
            >
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${feat.tone}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="text-sm font-bold text-white leading-snug">{feat.title}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{feat.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* SmartScreen Note & Roadmap */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-xl bg-dl-bg/75 border border-dl-amber/30 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-dl-amberLight">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {tx(
                '初回起動時に「WindowsによってPCが保護されました」と出た場合',
                'First Launch Tip (Windows SmartScreen Prompt)'
              )}
            </span>
          </div>
          <p className="text-[11.5px] text-slate-300 leading-relaxed">
            {tx(
              '個人開発の未署名アプリのため初回のみ SmartScreen 警告が表示されることがあります。ソースコードは GitHub で全公開しており、安全性を確認できます。',
              'Because this indie app is not EV code-signed, Windows SmartScreen may show a warning on first launch. Full source code is public on GitHub.'
            )}
          </p>
          <ol className="text-[11.5px] text-slate-200 space-y-1 pl-4 list-decimal">
            <li>
              {tx(
                '警告画面内の「詳細情報」をクリック',
                'Click "More info" on the SmartScreen dialog'
              )}
            </li>
            <li>
              {tx(
                '右下に表示される「実行」をクリックしてインストール',
                'Click "Run anyway" to complete installation'
              )}
            </li>
            <li>
              {tx(
                '起動後は自動で Steam ID を読み込み、常駐監視が始まります',
                'Launch the app — Steam ID detection & tray monitoring start automatically'
              )}
            </li>
          </ol>
        </div>

        <div className="rounded-xl bg-dl-bg/75 border border-dl-border p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-dl-spirit">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{tx('今後のアップデート予定（ロードマップ）', 'Upcoming Desktop Roadmap')}</span>
          </div>
          <ul className="space-y-1.5 text-[11.5px] text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-dl-vitality shrink-0 mt-0.5" />
              <span>
                {tx(
                  'v1.0.0（実装済）：Steam ID自動検出・タスクトレイ常駐・試合終了の自動取得＆通知',
                  'v1.0.0 (Live): Steam ID auto-detect, tray resident mode & post-match alerts'
                )}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-dl-vitality shrink-0 mt-0.5" />
              <span>
                {tx(
                  'v1.1.0（実装済）：通知クリックで該当試合を開く・アプリ内アップデート通知＆自動更新（SHA-256検証）',
                  'v1.1.0 (Live): Clickable match alerts, in-app update banner & opt-in auto-update (SHA-256 verified)'
                )}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-dl-vitality shrink-0 mt-0.5" />
              <span>
                {tx(
                  'v1.2.0（実装済）：新勲章「ゲームメーカー」採用（全42種）・プレイヤー検索を50〜100件に拡大',
                  'v1.2.0 (Live): New "Playmaker" community medal (42 total) & expanded player search (50–100 results)'
                )}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Zap className="w-3.5 h-3.5 text-dl-amber shrink-0 mt-0.5" />
              <span>
                {tx(
                  '予定：グローバルホットキー（Alt+D）で開くミニカウンター装備＆ブローカー早見表',
                  'Planned: Global hotkey (Alt+D) quick counter & Broker cheat sheet popup'
                )}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Zap className="w-3.5 h-3.5 text-dl-spirit shrink-0 mt-0.5" />
              <span>
                {tx(
                  '予定：OBS配信者向け「今日の戦績＆最新称号」オーバーレイウィジェット',
                  'Planned: OBS browser-source widget showing daily W/L & latest match title'
                )}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Code signing policy (SignPath Foundation requirement) */}
      <div
        id="code-signing-policy"
        className="rounded-xl bg-dl-bg/75 border border-dl-border p-3.5 sm:p-4 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>
              {tx('Code signing policy（コード署名ポリシー）', 'Code signing policy')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <a
              href="https://github.com/zaco-pastorius/deadlock-analyzer#code-signing-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-dl-spirit underline hover:text-white inline-flex items-center gap-1"
            >
              <span>{tx('GitHub ポリシー全文', 'Full Policy on GitHub')}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
            <a
              href={isEn ? '/privacy.html?lang=en' : '/privacy.html'}
              className="text-dl-spirit underline hover:text-white"
            >
              {tx('プライバシーポリシー', 'Privacy Policy')}
            </a>
          </div>
        </div>
        <p className="text-[11.5px] text-slate-300 leading-relaxed">
          Free code signing provided by{' '}
          <a
            href="https://signpath.io/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-dl-amberLight underline hover:text-white"
          >
            SignPath.io
          </a>
          , certificate by{' '}
          <a
            href="https://signpath.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-dl-amberLight underline hover:text-white"
          >
            SignPath Foundation
          </a>
          .
        </p>
        <p className="text-[11.5px] text-slate-400 leading-relaxed">
          {tx(
            'デスクトップアプリ版は利用統計を送信しません。戦績の取得には、PC 内の Steam の設定から見つけたアカウント ID を公開コミュニティ Deadlock API に問い合わせます。ほかの通信は、お知らせ・フォントの読み込みと更新の確認です。Discord へ利用中と伝えるのは、同意した場合だけです。これまでに公開した版には、まだ署名が付いていません。',
            'The desktop app sends no usage statistics. To load match history, it looks up the account ID found in your local Steam settings with the public community Deadlock API. It also loads announcements and fonts and checks for updates. Discord is told that you are using the app only if you agree. Releases published so far are not signed yet.'
          )}
        </p>
      </div>
    </section>
  );
};
