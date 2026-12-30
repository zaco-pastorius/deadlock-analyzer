import React from 'react';
import { Loader2 } from 'lucide-react';
import { useI18n } from '../i18n';

interface MatchWaitNoticeProps {
  matchId: string;
  isDesktop: boolean;
  /** 「ゲームで開いた試合をAPIに登録」がオンか */
  registersOpenedMatches: boolean;
  onStop: () => void;
}

/** まだ API に保存されていない試合を、保存されるまで待っている間の案内 */
export const MatchWaitNotice: React.FC<MatchWaitNoticeProps> = ({
  matchId,
  isDesktop,
  registersOpenedMatches,
  onStop,
}) => {
  const { tx } = useI18n();
  return (
    <div
      role="status"
      className="rounded-lg border border-dl-amber/40 bg-dl-amber/10 p-3.5 text-xs text-slate-200 space-y-2"
    >
      <p className="flex items-center gap-2 font-bold text-dl-amber">
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        {tx(`試合 ${matchId} が保存されるのを待っています`, `Waiting for match ${matchId} to be saved`)}
      </p>
      {isDesktop && (
        <p>
          <span className="font-bold">{tx('早く見るには: ', 'To see it sooner: ')}</span>
          {registersOpenedMatches
            ? tx(
                'Deadlock の対戦履歴で、この試合を開いてください。数分でここに表示される見込みです。',
                'Open this match in your Deadlock match history. It should appear here within a few minutes.'
              )
            : tx(
                'アプリ上部の「ゲームで開いた試合をAPIに登録」をオンにして、Deadlock の対戦履歴でこの試合を開いてください。数分でここに表示される見込みです。',
                'Turn on "Register matches opened in game" at the top of the app, then open this match in your Deadlock match history. It should appear here within a few minutes.'
              )}
        </p>
      )}
      <p className="text-slate-300">
        {tx(
          'Deadlock API にまだ保存されていない試合です。終わってから1〜2時間ほどかかることがあります。この画面を開いておけば、自動で確認して、保存されしだい表示します。表示されない時は、Match ID が正しいかもご確認ください。',
          'The Deadlock API has not saved this match yet, which can take an hour or two after it ends. Keep this page open: it checks automatically and shows the match once it is saved. If it never appears, check that the Match ID is correct.'
        )}
      </p>
      <button
        type="button"
        onClick={onStop}
        className="rounded border border-dl-border px-2.5 py-1 text-slate-300 hover:text-white cursor-pointer"
      >
        {tx('待つのをやめる', 'Stop waiting')}
      </button>
    </div>
  );
};
