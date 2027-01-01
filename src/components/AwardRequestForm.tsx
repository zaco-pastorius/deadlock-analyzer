import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { trackEvent } from '../utils/analytics';
import { publicSiteOrigin } from '../utils/siteOrigin';

export type AwardRequestCategory = 'title' | 'medal' | 'spicy';

interface AwardRequestFormProps {
  defaultCategory?: AwardRequestCategory;
}

const TITLE_MAX = 40;
const CONDITION_MAX = 200;
const DESC_MAX = 160;
const SUBMITTER_MAX = 32;

export const AwardRequestForm: React.FC<AwardRequestFormProps> = ({
  defaultCategory = 'spicy',
}) => {
  const { lang, tx } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [category, setCategory] = useState<AwardRequestCategory>(defaultCategory);
  const [title, setTitle] = useState('');
  const [conditionIdea, setConditionIdea] = useState('');
  const [description, setDescription] = useState('');
  const [submitter, setSubmitter] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) setCategory(defaultCategory);
  }, [defaultCategory, isOpen]);

  const categories: {
    key: AwardRequestCategory;
    label: string;
    sublabel: string;
    icon: React.ReactNode;
    activeClass: string;
    idleClass: string;
  }[] = [
    {
      key: 'medal',
      label: tx('勲章', 'Medal'),
      sublabel: tx('通算・キャラ別', 'Career / Hero'),
      icon: <Award className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-dl-spirit/20 border-dl-spirit text-dl-spirit ring-1 ring-dl-spirit/40',
      idleClass: 'bg-dl-bg border-dl-border text-slate-300 hover:border-dl-spirit/50',
    },
    {
      key: 'title',
      label: tx('称号', 'Title'),
      sublabel: tx('1試合ごとの二つ名', 'Per-Match'),
      icon: <Sparkles className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-dl-amber/20 border-dl-amber text-dl-amberLight ring-1 ring-dl-amber/40',
      idleClass: 'bg-dl-bg border-dl-border text-slate-300 hover:border-dl-amber/50',
    },
    {
      key: 'spicy',
      label: tx('ネタ枠', 'Playful'),
      sublabel: tx('辛口・おもしろ枠', 'Funny / Spicy'),
      icon: <Flame className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-dl-danger/20 border-dl-danger text-rose-200 ring-1 ring-dl-danger/40',
      idleClass: 'bg-dl-bg border-dl-border text-slate-300 hover:border-dl-danger/50',
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTitle = title.trim();
    const cleanCondition = conditionIdea.trim();
    if (!cleanTitle) {
      setErrorMsg(tx('称号・勲章の名前を入力してください。', 'Please enter a badge name.'));
      return;
    }
    if (!cleanCondition) {
      setErrorMsg(
        tx('獲得条件のアイデアを入力してください。', 'Please describe an unlock condition idea.')
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${publicSiteOrigin()}/api/award-requests`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          category,
          title: cleanTitle,
          conditionIdea: cleanCondition,
          description: description.trim(),
          submitter: submitter.trim(),
          lang,
          website,
        }),
      });
      if (res.status === 429) {
        setErrorMsg(
          tx(
            '送信回数の上限（1時間に5件）に達しました。少し時間を置いてからお試しください。',
            'Rate limit reached (5 requests/hour). Please try again later.'
          )
        );
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.error === 'D1 binding DB is not configured') {
          setErrorMsg(
            tx(
              '現在リクエスト受付の準備中です。しばらくしてからお試しください。',
              'Request submissions are not configured yet. Please try again later.'
            )
          );
        } else {
          setErrorMsg(
            tx(
              '送信に失敗しました。入力内容を確認して再度お試しください。',
              'Failed to submit your request. Please check the fields and try again.'
            )
          );
        }
        return;
      }
      trackEvent('award_request', lang);
      setSubmitted(true);
      setTitle('');
      setConditionIdea('');
      setDescription('');
    } catch {
      setErrorMsg(
        tx(
          '通信エラーが発生しました。ネットワーク状態を確認してお試しください。',
          'Network error occurred. Please check your connection and try again.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-dl-amber/35 bg-gradient-to-r from-dl-amber/10 via-dl-card/90 to-dl-card/90 overflow-hidden">
      <button
        id="award-request-toggle-btn"
        type="button"
        aria-expanded={isOpen}
        aria-controls="award-request-form-panel"
        onClick={() => {
          setIsOpen((prev) => !prev);
          setErrorMsg('');
        }}
        className="w-full px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 text-left hover:bg-dl-amber/5 transition cursor-pointer"
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-dl-amber/20 border border-dl-amber/45 text-dl-amberLight flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
            <MessageSquarePlus className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-white leading-snug">
              {tx(
                '欲しい称号・勲章・ネタ枠をリクエスト！',
                'Request a New Title, Medal or Playful Badge!'
              )}
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed mt-0.5">
              {tx(
                '「こんな条件でこれ付けたい！」というアイデアを管理人へ直接送れます',
                'Share your badge name & unlock condition ideas directly with the maintainer'
              )}
            </p>
          </div>
        </div>
        <span className="self-end sm:self-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-dl-amber text-black text-[11px] font-bold shrink-0">
          <span>{isOpen ? tx('閉じる', 'Close') : tx('応募する', 'Submit')}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </span>
      </button>

      {isOpen && (
        <div id="award-request-form-panel" className="px-4 pb-4 pt-2 border-t border-dl-border/70">
          {submitted ? (
            <div className="py-5 text-center space-y-3">
              <div className="mx-auto w-10 h-10 rounded-full bg-dl-vitality/20 border border-dl-vitality/50 text-dl-vitality flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">
                  {tx('リクエストを受け付けました！', 'Request received! Thank you!')}
                </p>
                <p className="text-xs text-slate-300">
                  {tx(
                    '管理画面で確認し、採用されたら専用アイコン付きで一覧に追加されます！',
                    'We will review your idea in the admin panel and add favorites with a custom icon.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-3.5 py-1.5 rounded-lg bg-dl-card border border-dl-border text-xs font-semibold text-slate-200 hover:border-dl-amber hover:text-dl-amberLight transition cursor-pointer"
              >
                {tx('もう1件応募する', 'Submit another idea')}
              </button>
            </div>
          ) : (
            <form id="award-request-form" onSubmit={handleSubmit} className="space-y-3.5 pt-2">
              {/* Category Selector */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-300">
                  {tx('カテゴリ', 'Category')} <span className="text-dl-danger">*</span>
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {categories.map((cat) => {
                    const active = category === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        aria-pressed={active}
                        data-request-category={cat.key}
                        onClick={() => setCategory(cat.key)}
                        className={`px-2.5 py-2 rounded-lg border text-left transition cursor-pointer flex items-center gap-2 ${
                          active ? cat.activeClass : cat.idleClass
                        }`}
                      >
                        {cat.icon}
                        <div className="min-w-0">
                          <div className="text-xs font-bold leading-tight">{cat.label}</div>
                          <div className="text-[10px] opacity-80 truncate hidden sm:block">
                            {cat.sublabel}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title + Submitter row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="award-req-title" className="font-semibold text-slate-300">
                      {tx('称号・勲章の名前', 'Badge Name')} <span className="text-dl-danger">*</span>
                    </label>
                    <span className="font-mono text-[10px] text-slate-500">
                      {title.length}/{TITLE_MAX}
                    </span>
                  </div>
                  <input
                    id="award-req-title"
                    type="text"
                    required
                    maxLength={TITLE_MAX}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={tx(
                      '例: パトロン前で散歩勢 / 歩くウルト誘発機',
                      'e.g. Objective Aficionado / Clutch Magnet'
                    )}
                    className="w-full px-3 py-2 rounded-lg bg-dl-bg border border-dl-border text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-dl-amber"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="award-req-submitter" className="font-semibold text-slate-300">
                      {tx('ニックネーム（任意）', 'Nickname (optional)')}
                    </label>
                    <span className="font-mono text-[10px] text-slate-500">
                      {submitter.length}/{SUBMITTER_MAX}
                    </span>
                  </div>
                  <input
                    id="award-req-submitter"
                    type="text"
                    maxLength={SUBMITTER_MAX}
                    value={submitter}
                    onChange={(e) => setSubmitter(e.target.value)}
                    placeholder={tx('Discord名など', 'Discord handle')}
                    className="w-full px-3 py-2 rounded-lg bg-dl-bg border border-dl-border text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-dl-amber"
                  />
                </div>
              </div>

              {/* Condition Idea */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="award-req-condition" className="font-semibold text-slate-300">
                    {tx('獲得条件のアイデア', 'Unlock Condition Idea')}{' '}
                    <span className="text-dl-danger">*</span>
                  </label>
                  <span className="font-mono text-[10px] text-slate-500">
                    {conditionIdea.length}/{CONDITION_MAX}
                  </span>
                </div>
                <textarea
                  id="award-req-condition"
                  required
                  rows={2}
                  maxLength={CONDITION_MAX}
                  value={conditionIdea}
                  onChange={(e) => setConditionIdea(e.target.value)}
                  placeholder={tx(
                    '例: 勝利試合で対物ダメ0・与ダメ5,000未満、または直近5戦すべて負けなど',
                    'e.g. Win with 0 objective damage, or 3+ wins in a row with 0 deaths'
                  )}
                  className="w-full px-3 py-2 rounded-lg bg-dl-bg border border-dl-border text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-dl-amber resize-y"
                />
              </div>

              {/* Optional Flavor Description */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="award-req-desc" className="font-semibold text-slate-300">
                    {tx('ホバー時の説明文・ツッコミ（任意）', 'Hover Flavor Text (optional)')}
                  </label>
                  <span className="font-mono text-[10px] text-slate-500">
                    {description.length}/{DESC_MAX}
                  </span>
                </div>
                <input
                  id="award-req-desc"
                  type="text"
                  maxLength={DESC_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={tx(
                    '例: 気づいたら勝利画面。観光しながら勝つ達人。',
                    'e.g. Somehow ended up on the victory screen while sightseeing.'
                  )}
                  className="w-full px-3 py-2 rounded-lg bg-dl-bg border border-dl-border text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-dl-amber"
                />
              </div>

              {/* Honeypot field for bots */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="hidden"
              />

              {errorMsg && (
                <p id="award-req-error" className="text-xs text-dl-danger font-medium">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[10.5px] text-slate-500">
                  {tx(
                    '※ 送信内容は管理画面で確認されます（IPアドレス等は保存されません）',
                    '* Submitted ideas are reviewed by the maintainer (no raw IPs stored).'
                  )}
                </span>
                <button
                  id="award-req-submit-btn"
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-dl-amber text-black text-xs font-bold hover:bg-dl-amberLight transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{submitting ? tx('送信中...', 'Sending...') : tx('リクエストを送る', 'Send Request')}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
