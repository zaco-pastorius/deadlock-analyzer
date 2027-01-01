import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n';

const FIELD = 'w-full px-3 py-2 rounded-lg bg-dl-bg border border-dl-border text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-dl-spirit';

/** Browser only: the desktop app sends nothing to the site. */
export function DesktopFeedbackForm({ version: latest }: { version: string }) {
  const { tx, lang } = useI18n();
  const [kind, setKind] = useState<'bug' | 'idea' | 'impression'>('bug');
  const [version, setVersion] = useState(latest);
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<'' | 'rate' | 'failed'>('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState('sending');
    setError('');
    try {
      const res = await fetch('/api/beta-feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, version, message, contact, lang, website }),
      });
      if (!res.ok) {
        setError(res.status === 429 ? 'rate' : 'failed');
        setState('idle');
        return;
      }
      setMessage('');
      setState('sent');
    } catch {
      setError('failed');
      setState('idle');
    }
  };

  const kinds = [
    ['bug', tx('不具合', 'Bug')],
    ['idea', tx('要望', 'Request')],
    ['impression', tx('感想', 'Impression')],
  ] as const;

  return (
    <details className="rounded-xl bg-dl-bg/75 border border-dl-border">
      <summary className="px-4 py-3 text-sm font-semibold text-white cursor-pointer">
        {tx('不具合・感想を送る', 'Send feedback')}
      </summary>
      {state === 'sent' ? (
        <div role="status" className="px-4 pb-4 space-y-3">
          <p className="text-sm text-slate-200">{tx('届きました。ありがとうございます。', 'Received. Thank you.')}</p>
          <button type="button" onClick={() => setState('idle')} className="px-3 py-1.5 rounded-lg border border-dl-border text-xs cursor-pointer">
            {tx('もう1件送る', 'Send another')}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="px-4 pb-4 space-y-3">
          <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-200">
            <legend className="sr-only">{tx('種類', 'Type')}</legend>
            {kinds.map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="beta-feedback-kind" checked={kind === key} onChange={() => setKind(key)} className="accent-dl-spirit" />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">{tx('内容', 'Message')}</span>
            <textarea
              required
              rows={4}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                kind === 'bug'
                  ? tx('例：試合が始まってもオーバーレイが出ない。画面は 2560×1440。', 'Example: the overlay does not appear when a match starts. My screen is 2560×1440.')
                  : ''
              }
              className={`${FIELD} resize-y`}
            />
          </label>
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">{tx('使った版', 'Version used')}</span>
              <input type="text" maxLength={20} value={version} onChange={(e) => setVersion(e.target.value)} className={FIELD} />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs text-slate-300">{tx('連絡先（任意・返信がほしい場合）', 'Contact (optional, if you want a reply)')}</span>
              <input type="text" maxLength={80} value={contact} onChange={(e) => setContact(e.target.value)} placeholder={tx('Discord 名など', 'Discord name, for example')} className={FIELD} />
            </label>
          </div>
          {/* Hidden from people; bots fill it in */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">{tx('書いた内容は開発者だけが読みます。', 'Only the developer reads what you write.')}</p>
            <button type="submit" disabled={state === 'sending'} className="px-4 py-2 rounded-lg bg-dl-spirit text-black text-sm font-bold cursor-pointer disabled:opacity-50">
              {state === 'sending' ? tx('送信中…', 'Sending…') : tx('送る', 'Send')}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-dl-danger">
              {error === 'rate'
                ? tx('続けて送れるのは1時間に5件までです。時間をおいて送ってください。', 'You can send up to 5 messages an hour. Please try again later.')
                : tx('送れませんでした。少し待ってからもう一度送ってください。', 'Could not send. Please wait a moment and try again.')}
            </p>
          )}
        </form>
      )}
    </details>
  );
}
