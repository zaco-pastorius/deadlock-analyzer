import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  X,
} from 'lucide-react';
import type {
  MatchContributionAssessment,
  MatchEvaluation,
  MatchRecord,
} from '../types/deadlock';
import type { RecentAverageRadar } from '../utils/objectives';
import {
  buildXShareIntentUrl,
  generateMatchShareCard,
  type ShareCardResult,
} from '../utils/shareCardGenerator';
import { useI18n } from '../i18n';

interface ShareCardModalProps {
  match: MatchRecord;
  diag: MatchEvaluation;
  contribution: MatchContributionAssessment;
  recentAvgRadar?: RecentAverageRadar | null;
  onClose: () => void;
  onToast?: (title: string, msg: string, isError?: boolean) => void;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  match,
  diag,
  contribution,
  recentAvgRadar,
  onClose,
  onToast,
}) => {
  const { lang, tx } = useI18n();
  const [includeIdentity, setIncludeIdentity] = useState(true);
  const [isGenerating, setIsGenerating] = useState(true);
  const [card, setCard] = useState<ShareCardResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsGenerating(true);
    setError(null);
    const siteHost =
      typeof window !== 'undefined' && window.location.host
        ? window.location.host
        : 'deadlock-analyzer.pages.dev';

    void generateMatchShareCard({
      match,
      diag,
      contribution,
      recentAvgRadar,
      lang,
      includeIdentity,
      siteHost,
    })
      .then((res) => {
        if (!cancelled) {
          setCard(res);
          setIsGenerating(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to generate image');
          setIsGenerating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [match, diag, contribution, recentAvgRadar, lang, includeIdentity]);

  const handleDownload = () => {
    if (!card) return;
    const a = document.createElement('a');
    a.href = card.dataUrl;
    a.download = card.filename;
    a.click();
    onToast?.(
      tx('診断カード画像を保存しました', 'Share Card Saved'),
      card.filename
    );
  };

  const handleCopyImage = async () => {
    if (!card) return;
    try {
      if (
        typeof ClipboardItem !== 'undefined' &&
        navigator.clipboard &&
        navigator.clipboard.write
      ) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': card.blob })]);
        setCopiedImg(true);
        setTimeout(() => setCopiedImg(false), 2000);
        onToast?.(
          tx('画像をコピーしました', 'Image Copied'),
          tx(
            'DiscordやXの投稿欄でそのまま Ctrl+V / 貼り付けできます。',
            'Paste directly into Discord or X with Ctrl+V.'
          )
        );
        return;
      }
    } catch {
      // fall through to download fallback note
    }
    onToast?.(
      tx('クリップボード非対応のブラウザです', 'Clipboard Image Copy Unsupported'),
      tx(
        '「PNGをダウンロード」ボタンから保存して添付してください。',
        'Please use "Download PNG" and attach the saved file.'
      ),
      true
    );
  };

  const xIntentUrl = buildXShareIntentUrl({
    match,
    diag,
    contribution,
    lang,
    shareUrl:
      typeof window !== 'undefined' ? window.location.origin : undefined,
  });

  return (
    <div
      id="share-card-modal"
      role="dialog"
      aria-modal="true"
      aria-label={tx('戦績診断カード画像（PNG）', 'Match Diagnosis Share Card')}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-xl bg-dl-panel border border-dl-border shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-dl-border flex items-center justify-between gap-2 bg-dl-card/60">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-dl-amber shrink-0" />
            <h3 className="text-sm font-bold text-white">
              {tx(
                '戦績診断カード画像（X / Discord シェア用 PNG）',
                'Match Diagnosis Share Card (PNG for X / Discord)'
              )}
            </h3>
          </div>
          <button
            id="btn-close-share-card"
            type="button"
            onClick={onClose}
            aria-label={tx('閉じる', 'Close')}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-dl-panel transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeIdentity}
                onChange={(e) => setIncludeIdentity(e.target.checked)}
                className="accent-dl-amber"
              />
              <span>
                {tx(
                  'プレイヤー名・Match IDを画像に含める',
                  'Show Player Name & Match ID on card'
                )}
              </span>
            </label>
            <span className="text-[11px] font-mono text-slate-400">1200 × 675 PNG</span>
          </div>

          <div className="rounded-lg border border-dl-border bg-dl-bg overflow-hidden flex items-center justify-center min-h-[220px]">
            {isGenerating ? (
              <div className="py-12 flex items-center gap-2 text-xs text-slate-300">
                <Loader2 className="w-4 h-4 animate-spin text-dl-amber" />
                <span>{tx('診断カード画像を生成中...', 'Generating diagnosis card...')}</span>
              </div>
            ) : error ? (
              <p className="p-6 text-xs text-dl-danger">{error}</p>
            ) : card ? (
              <img
                id="share-card-preview-img"
                src={card.dataUrl}
                alt={tx('戦績診断カード画像', 'Match diagnosis share card')}
                className="w-full h-auto block"
              />
            ) : null}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              id="btn-copy-share-card"
              type="button"
              disabled={!card || isGenerating}
              onClick={() => void handleCopyImage()}
              className="px-4 py-2 rounded-lg bg-dl-card border border-dl-border text-xs font-semibold text-slate-200 hover:border-dl-spirit hover:text-dl-spirit transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {copiedImg ? <Check className="w-3.5 h-3.5 text-dl-vitality" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copiedImg
                  ? tx('コピー完了', 'Copied!')
                  : tx('画像をクリップボードにコピー', 'Copy PNG to Clipboard')}
              </span>
            </button>

            <a
              id="btn-share-x"
              href={xIntentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-lg bg-dl-spirit/15 border border-dl-spirit/40 text-xs font-semibold text-dl-spirit hover:bg-dl-spirit hover:text-black transition inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{tx('X (Twitter) でシェア', 'Share on X')}</span>
            </a>

            <button
              id="btn-download-share-card"
              type="button"
              disabled={!card || isGenerating}
              onClick={handleDownload}
              className="px-4 py-2 rounded-lg bg-dl-amber text-black text-xs font-bold hover:bg-dl-amberLight transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{tx('PNGをダウンロード', 'Download PNG')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
