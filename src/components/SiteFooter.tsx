import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText, Mail, Monitor, ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { InstagramFollowButton } from './InstagramFollowButton';
import { XLogo } from './XLogo';

const OFFICIAL_X_URL = 'https://x.com/DLAZ_zaco';
const OFFICIAL_X_HANDLE = '@DLAZ_zaco';

type LegalModalKey = 'privacy' | 'contact' | 'disclaimer' | null;

interface SiteFooterProps {
  onOpenDesktopApp?: () => void;
  /** False in the Microsoft Store copy, which must not point to the GitHub installer. */
  canOfferInstaller: boolean;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ onOpenDesktopApp, canOfferInstaller }) => {
  const { lang, isEn, tx } = useI18n();
  const [activeModal, setActiveModal] = useState<LegalModalKey>(null);

  const langSuffix = isEn ? '?lang=en' : '';

  const legalMeta: Record<
    Exclude<LegalModalKey, null>,
    { title: string; href: string; subtitle: string }
  > = {
    privacy: {
      title: tx('プライバシーポリシー', 'Privacy Policy'),
      href: `/privacy.html${langSuffix}`,
      subtitle: tx(
        '広告配信（Cookie）・アクセス解析・ローカル保存に関する方針',
        'Advertising (Cookies), analytics, browser storage, and external API calls'
      ),
    },
    contact: {
      title: tx('お問い合わせ', 'Contact'),
      href: `/contact.html${langSuffix}`,
      subtitle: tx(
        '不具合報告・機能要望・権利表記や広告に関するご連絡窓口',
        'Bug reports, feature requests, copyright notices, and inquiries'
      ),
    },
    disclaimer: {
      title: tx('免責事項', 'Disclaimer'),
      href: `/disclaimer.html${langSuffix}`,
      subtitle: tx(
        '非公式ファンツールとしての位置づけ・著作権・データの正確性について',
        'Unofficial fan tool notice, Valve copyright attribution, and data disclaimer'
      ),
    },
  };

  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  const handleOpenModal = (
    e: React.MouseEvent<HTMLAnchorElement>,
    key: Exclude<LegalModalKey, null>
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    setActiveModal(key);
  };

  return (
    <>
      <footer className="mt-10 border-t border-dl-border bg-dl-panel/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-sm font-bold text-white">
                DLAZ - Deadlock Analyzer
              </p>
              <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
                {tx(
                  '本サイトは Valve Corporation とは一切関係のない非公式のファン制作ツールです。Deadlock、Steam およびゲーム関連アセットの著作権・商標権は Valve Corporation および各権利所有者に帰属します。',
                  'This site is an unofficial, fan-made tool and is not affiliated with, endorsed, or sponsored by Valve Corporation. Deadlock, Steam, and all related assets and trademarks belong to Valve Corporation and their respective owners.'
                )}
              </p>
            </div>

            <nav
              aria-label={tx('フッターナビゲーション', 'Footer navigation')}
              className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs lg:justify-end min-w-0"
            >
              {!canOfferInstaller ? null : onOpenDesktopApp ? (
                <button
                  id="footer-link-desktop-app"
                  type="button"
                  onClick={onOpenDesktopApp}
                  className="px-3 py-1.5 rounded-lg bg-dl-spirit/15 border border-dl-spirit/45 text-dl-spirit hover:bg-dl-spirit hover:text-black font-semibold transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>{tx('Windowsアプリ (.exe) 無料DL', 'Windows App (.exe)')}</span>
                </button>
              ) : (
                <a
                  id="footer-link-desktop-app"
                  href={`/guide${langSuffix}#guide-desktop-app`}
                  className="px-3 py-1.5 rounded-lg bg-dl-spirit/15 border border-dl-spirit/45 text-dl-spirit hover:bg-dl-spirit hover:text-black font-semibold transition inline-flex items-center gap-1.5"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>{tx('Windowsアプリ (.exe) 無料DL', 'Windows App (.exe)')}</span>
                </a>
              )}
              <InstagramFollowButton id="footer-link-instagram" />
              <a
                id="footer-link-x"
                href={OFFICIAL_X_URL}
                target="_blank"
                rel="noopener noreferrer"
                title={OFFICIAL_X_HANDLE}
                className="px-3 py-1.5 rounded-lg bg-black border border-slate-500/70 text-slate-100 hover:border-white hover:text-white font-semibold transition inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <XLogo className="w-3 h-3 shrink-0" />
                <span>{tx('Xをフォロー', 'Follow on X')}</span>
              </a>
              <a
                id="footer-link-privacy"
                href={legalMeta.privacy.href}
                onClick={(e) => handleOpenModal(e, 'privacy')}
                className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber/60 hover:text-dl-amberLight transition inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-dl-vitality" />
                <span>{legalMeta.privacy.title}</span>
              </a>
              <a
                id="footer-link-contact"
                href={legalMeta.contact.href}
                onClick={(e) => handleOpenModal(e, 'contact')}
                className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber/60 hover:text-dl-amberLight transition inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-dl-spirit" />
                <span>{legalMeta.contact.title}</span>
              </a>
              <a
                id="footer-link-disclaimer"
                href={legalMeta.disclaimer.href}
                onClick={(e) => handleOpenModal(e, 'disclaimer')}
                className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber/60 hover:text-dl-amberLight transition inline-flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-dl-amber" />
                <span>{legalMeta.disclaimer.title}</span>
              </a>
            </nav>
          </div>

          <div className="pt-4 border-t border-dl-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
            <p>
              Data powered by community Deadlock API (api.deadlock-api.com). Not affiliated with or endorsed by Valve Corporation.
            </p>
            <p>
              © 2026 DLAZ - Deadlock Analyzer
            </p>
          </div>
        </div>
      </footer>

      {/* Accessible Legal / Info Modal (backed by standalone static HTML pages) */}
      {activeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-dl-border bg-dl-panel shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-dl-border bg-dl-card/70 flex items-start justify-between gap-3">
              <div>
                <h2 id="legal-modal-title" className="text-base sm:text-lg font-bold text-white">
                  {legalMeta[activeModal].title}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {legalMeta[activeModal].subtitle}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={legalMeta[activeModal].href}
                  className="px-2.5 py-1.5 rounded-lg bg-dl-panel border border-dl-border text-[11px] font-medium text-slate-300 hover:text-dl-amberLight hover:border-dl-amber/50 transition inline-flex items-center gap-1"
                >
                  <span>{tx('専用ページで開く', 'Open Full Page')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  aria-label={tx('閉じる', 'Close')}
                  onClick={() => setActiveModal(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-dl-panel transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto text-xs sm:text-sm text-slate-300 leading-relaxed space-y-5">
              {activeModal === 'privacy' && (
                isEn ? (
                  <>
                    <p>
                      DLAZ - Deadlock Analyzer (&ldquo;this site&rdquo;) respects your privacy and is committed to protecting personal information.
                    </p>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">1. Advertising (Google AdSense & Third-Party Vendors)</h3>
                      <p>
                        This site may display advertisements served by third-party vendors, including Google AdSense. Third-party vendors use cookies (such as the DoubleClick cookie) to serve ads based on a user&apos;s prior visits to this website or other websites. These cookies do not contain personally identifiable information such as your name, address, email address, or phone number.
                      </p>
                      <p>
                        You may opt out of personalized advertising by visiting{' '}
                        <a
                          href="https://adssettings.google.com/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-dl-spirit underline hover:text-white"
                        >
                          Google Ads Settings
                        </a>
                        , learn more at{' '}
                        <a
                          href="https://policies.google.com/technologies/ads"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-dl-spirit underline hover:text-white"
                        >
                          Google Advertising Policies
                        </a>
                        , or opt out of third-party vendor cookies at{' '}
                        <a
                          href="https://www.aboutads.info/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-dl-spirit underline hover:text-white"
                        >
                          www.aboutads.info
                        </a>
                        .
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">2. Analytics</h3>
                      <p>
                        We may use privacy-conscious analytics services (such as Google Analytics or Cloudflare Web Analytics) to understand traffic and improve site usability. Collected data is anonymous and cannot identify you personally. You can disable cookies in your browser settings at any time.
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">3. Local Storage & External API Requests</h3>
                      <p>
                        Hero/item dictionary caches, language preferences, match memos, and the players and matches you have loaded are stored locally in your browser (<code className="text-slate-200">localStorage</code> / <code className="text-slate-200">IndexedDB</code>) and are never sent to a custom backend server. Player names, account IDs, and match IDs used in a match search are recorded with the time of the search (to the minute) and kept with no set time limit (search counts collected before this statement was published are deleted after 30 days). Details of the person who searched (hash, country, device, and so on) are not stored with them, but because the usage statistics also carry a time, comparing the two may suggest which visit a search belongs to. Match data and notes are never sent. Match and game data is fetched directly from the public community Deadlock API (<code className="text-slate-200">api.deadlock-api.com</code> / <code className="text-slate-200">assets.deadlock-api.com</code>).
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">4. Windows Desktop App</h3>
                      <p>
                        The desktop app sends no usage statistics. On launch it reads the Steam account IDs saved on your PC and looks up match history with the Deadlock API. The in-game overlay reads parts of the game screen as images on your PC only, and never saves or sends them. Only if you agree, it also sends the Deadlock API the number and download key of matches you opened in the game, without account details. A title or medal request goes to dlaz.win only when you submit one. It also loads announcements from dlaz.win and fonts from Google Fonts, and the installer version checks GitHub for updates. Discord is told that you are using the app only if you agree.{' '}
                        <a href="/privacy.html?lang=en" className="text-dl-spirit underline hover:text-white">
                          Full Privacy Policy
                        </a>
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">5. Policy Updates</h3>
                      <p>
                        This Privacy Policy may be updated without prior notice to reflect legal or service changes. Updates take effect once posted on this page.
                      </p>
                      <p className="text-xs text-slate-400">Effective Date: December 17, 2026</p>
                    </section>
                  </>
                ) : (
                  <>
                    <p>
                      「DLAZ - Deadlock Analyzer」（以下、「当サイト」）は、利用者のプライバシーを尊重し、個人情報の保護に努めます。
                    </p>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">1. 広告の配信について（Google AdSense 等）</h3>
                      <p>
                        当サイトでは、第三者配信の広告サービス（Google AdSense 等）を利用する場合があります。広告配信事業者は、利用者の興味に応じた広告を表示するため、当サイトや他サイトへのアクセスに関する情報（Cookie・DoubleClick Cookie 等）を使用することがあります。なお、これらの情報に氏名・住所・メールアドレス・電話番号などの個人を特定する情報は含まれません。
                      </p>
                      <p>
                        パーソナライズ広告を無効にする方法や、Google による広告におけるデータ利用の詳細は、
                        <a
                          href="https://adssettings.google.com/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-dl-spirit underline hover:text-white mx-1"
                        >
                          Google 広告設定
                        </a>
                        および
                        <a
                          href="https://policies.google.com/technologies/ads"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-dl-spirit underline hover:text-white mx-1"
                        >
                          Google ポリシーと規約（広告）
                        </a>
                        をご確認ください。また、
                        <a
                          href="https://www.aboutads.info/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-dl-spirit underline hover:text-white mx-1"
                        >
                          www.aboutads.info
                        </a>
                        から第三者配信事業者の Cookie 利用を無効にすることもできます。
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">2. アクセス解析ツールについて</h3>
                      <p>
                        当サイトでは、サイト改善や利用状況の把握のためにアクセス解析ツール（Google アナリティクス、Cloudflare Web Analytics 等）を利用する場合があります。データ収集のために Cookie を使用することがありますが、収集されるデータは匿名であり、個人を特定するものではありません。Cookie はブラウザの設定により拒否することができます。
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">3. ブラウザ保存（localStorage）と外部 API 通信</h3>
                      <p>
                        試合メモ・ヒーローおよびアイテムの辞書キャッシュ・一度読み込んだ戦績は、ご利用のブラウザ内（localStorage / IndexedDB）にのみ保存されます。戦績検索で使われたプレイヤー名・アカウント ID・Match ID は、検索された時刻（分単位）とともに記録し、期限を定めずに保存します（この記載の公開前に集めた検索回数は、30 日を過ぎたら削除します）。検索した人の情報（ハッシュ・国・端末など）は一緒に保存しませんが、利用統計にも時刻があるため、見比べると同じ訪問の記録だと推測できる場合があります。試合データやメモは送信されません。
                      </p>
                      <p>
                        戦績データ・統計情報・ゲームアセットの取得にあたり、利用者のブラウザから公開コミュニティ API（<code className="text-slate-200">api.deadlock-api.com</code> / <code className="text-slate-200">assets.deadlock-api.com</code> 等）へ直接リクエストを送信します。
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">4. Windows デスクトップアプリ版について</h3>
                      <p>
                        デスクトップアプリ版は利用統計を送信しません。起動時に PC 内の Steam アカウント ID を読み取り、Deadlock API へ戦績を問い合わせます。試合中オーバーレイはゲーム画面の一部を画像として読み取りますが、処理は PC 内だけで行い、保存も送信もしません。同意した場合だけ、ゲーム内で開いた試合の番号と取得用の鍵も Deadlock API に送ります（アカウント情報は付けません）。「称号・勲章リクエスト」は、送信した時だけ dlaz.win に送ります。ほかに、dlaz.win からお知らせ、Google Fonts からフォントを読み込み、インストーラー版は GitHub で更新を確認します。Discord へ利用中であることを伝えるのは、同意した場合だけです。
                        <a href="/privacy.html" className="text-dl-spirit underline hover:text-white ml-1">
                          プライバシーポリシー全文
                        </a>
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">5. プライバシーポリシーの変更</h3>
                      <p>
                        当サイトは、法令の変更やサービス内容の更新に応じて本ポリシーを予告なく見直すことがあります。改定後のプライバシーポリシーは本ページに掲載された時点から効力を生じるものとします。
                      </p>
                      <p className="text-xs text-slate-400">制定日：2026年12月17日</p>
                    </section>
                  </>
                )
              )}

              {activeModal === 'contact' && (
                isEn ? (
                  <>
                    <p>
                      For bug reports, feature suggestions, copyright or trademark notices, or advertising inquiries regarding DLAZ - Deadlock Analyzer, please contact us via email below.
                    </p>
                    <div className="rounded-xl bg-dl-card border border-dl-border p-4 space-y-2.5">
                      <h3 className="text-sm font-bold text-white">Contact via Email</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Click the button below to open your email client and message us directly.
                      </p>
                      <div className="pt-1 flex flex-wrap gap-2">
                        <a
                          href="mailto:support@dlaz.win?subject=%5BDeadlock%20Analyzer%5D%20Inquiry"
                          className="px-3.5 py-2 rounded-lg bg-dl-amber text-black font-bold text-xs hover:bg-dl-amberLight transition inline-flex items-center gap-1.5"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email Us (support@dlaz.win)</span>
                        </a>
                      </div>
                    </div>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">Helpful Details to Include</h3>
                      <ul className="list-disc pl-5 space-y-1 text-xs text-slate-300">
                        <li>Category (Bug Report / Feature Request / Rights & Attribution / Other)</li>
                        <li>For bugs: device, browser, steps to reproduce, and optional Match ID</li>
                        <li>Your return email address if a response is needed</li>
                      </ul>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">Privacy Notice</h3>
                      <p className="text-xs text-slate-300">
                        Information provided when contacting us is used solely to respond to your inquiry in accordance with our Privacy Policy. For official Deadlock game support, please contact Valve Corporation directly.
                      </p>
                    </section>
                  </>
                ) : (
                  <>
                    <p>
                      当サイト「DLAZ - Deadlock Analyzer」に関する不具合報告、機能改善のご要望、著作権・権利表記に関するご連絡、広告掲載等のお問い合わせは、以下の窓口よりご連絡ください。
                    </p>
                    <div className="rounded-xl bg-dl-card border border-dl-border p-4 space-y-2.5">
                      <h3 className="text-sm font-bold text-white">メールでのお問い合わせ</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        以下のメールアドレス宛にお問い合わせください（クリックするとお使いのメールソフトが起動します）。
                      </p>
                      <div className="pt-1 flex flex-wrap gap-2">
                        <a
                          href="mailto:support@dlaz.win?subject=%5BDeadlock%20Analyzer%5D%20%E3%81%8A%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B"
                          className="px-3.5 py-2 rounded-lg bg-dl-amber text-black font-bold text-xs hover:bg-dl-amberLight transition inline-flex items-center gap-1.5"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>メールで問い合わせる（support@dlaz.win）</span>
                        </a>
                      </div>
                    </div>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">ご連絡の際にご記載いただきたい内容</h3>
                      <ul className="list-disc pl-5 space-y-1 text-xs text-slate-300">
                        <li>お問い合わせの種類（不具合報告 / 機能リクエスト / 権利に関するご連絡 / その他）</li>
                        <li>不具合の場合は、ご利用端末・ブラウザ名・発生手順・該当する Match ID（任意）</li>
                        <li>返信が必要な場合はご連絡先メールアドレス</li>
                      </ul>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">個人情報の取り扱いについて</h3>
                      <p className="text-xs text-slate-300">
                        お問い合わせを通じてご提供いただいたメールアドレスやご連絡内容は、回答および必要なご連絡のみに利用し、プライバシーポリシーに基づき適切に管理いたします。内容によっては返信にお時間をいただく場合や、回答いたしかねる場合がありますのであらかじめご了承ください。
                      </p>
                    </section>
                  </>
                )
              )}

              {activeModal === 'disclaimer' && (
                isEn ? (
                  <>
                    <div className="rounded-xl bg-dl-amber/10 border border-dl-amber/40 p-4 space-y-1.5">
                      <h3 className="text-sm font-bold text-dl-amberLight">
                        1. Unofficial Fan Tool (Not Affiliated with Valve Corporation)
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-200">
                        DLAZ - Deadlock Analyzer is an <strong>unofficial, fan-made community tool</strong> and is not affiliated with, endorsed, sponsored, or approved by Valve Corporation or its affiliates.
                      </p>
                      <p className="text-xs text-slate-300">
                        Deadlock, Steam, hero names, item names, icons, and all related game assets and trademarks are the property of Valve Corporation or their respective owners. Rights holders may contact us anytime for prompt removal or modification.
                      </p>
                    </div>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">2. Data Accuracy & Analysis</h3>
                      <p>
                        Match records, statistics, and item data are sourced from the public community Deadlock API. Due to game patches, balance updates, or external API changes, displayed data may differ from current in-game values. Grades, build evaluations, counter suggestions, and AI coaching prompts are provided for informational reference only and do not guarantee win-rate improvements.
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">3. Limitation of Liability</h3>
                      <p>
                        The site operator assumes no liability for any direct or indirect damages arising from the use or inability to use this tool, or from third-party websites linked from this site.
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">4. Original Content Copyright</h3>
                      <p>
                        Original guides, UI layout, and diagnostic logic on this site are copyrighted by the site operator (excluding game assets owned by Valve Corporation or third parties). Unauthorized reproduction is prohibited.
                      </p>
                    </section>
                  </>
                ) : (
                  <>
                    <div className="rounded-xl bg-dl-amber/10 border border-dl-amber/40 p-4 space-y-1.5">
                      <h3 className="text-sm font-bold text-dl-amberLight">
                        1. 非公式ファンツールであることの明示（Valve 社とは無関係）
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-200">
                        当サイト「DLAZ - Deadlock Analyzer」は、<strong>Valve Corporation およびその関連会社とは一切関係のない、個人・有志による非公式のファン制作ツール</strong>です。
                      </p>
                      <p className="text-xs text-slate-300">
                        『Deadlock』、Steam、およびゲーム内に登場するヒーロー名・アイテム名・アイコン画像・その他一切の知的財産に関する著作権および商標権は、Valve Corporation または各権利所有者に帰属します。権利所有者様からの削除・修正等のご要請があった場合は、お問い合わせ窓口よりご連絡いただければ速やかに対応いたします。
                      </p>
                    </div>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">2. 掲載情報・分析結果の正確性について</h3>
                      <p>
                        当サイトで表示する戦績・統計データ・ビルド情報・アイテム解説は、コミュニティ提供の公開 API（Deadlock API 等）および独自集計ロジックに基づいています。ゲームのパッチアップデート・バランス調整・外部 API の仕様変更や障害等により、最新のゲーム内仕様と差異が生じる場合があります。
                      </p>
                      <p>
                        診断ランク・ビルド適正度・カウンター提案・AI コーチング用プロンプトは試合振り返りの参考情報として提供するものであり、正確性・完全性・最新性や勝率向上を保証するものではありません。
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">3. 損害等の責任について</h3>
                      <p>
                        当サイトの利用または利用できなかったことによって生じた直接的・間接的ないかなる損害・トラブルについても、当サイト運営者は一切の責任を負いません。また、当サイトからリンクされた外部サイトで提供される情報・サービス等についても責任を負いかねます。
                      </p>
                    </section>
                    <section className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white">4. 著作権・コンテンツの利用について</h3>
                      <p>
                        当サイトに掲載されているオリジナルの解説文章・構成・UI・分析ロジックの著作権は当サイト運営者に帰属します（Valve Corporation 等の権利に属する部分を除く）。法令で認められた引用の範囲を超えた無断転載・複製はご遠慮ください。
                      </p>
                    </section>
                  </>
                )
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 sm:px-6 py-3 border-t border-dl-border bg-dl-card/40 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {(['privacy', 'contact', 'disclaimer'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveModal(key)}
                    className={`cursor-pointer transition ${
                      activeModal === key
                        ? 'text-dl-amberLight font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {legalMeta[key].title}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3.5 py-1.5 rounded-lg bg-dl-card border border-dl-border text-xs font-semibold text-slate-200 hover:border-dl-amber/60 transition cursor-pointer"
              >
                {tx('閉じる', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
