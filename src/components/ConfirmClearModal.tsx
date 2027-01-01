import React, { useEffect, useRef } from 'react';
import { useI18n } from '../i18n';

interface ConfirmClearModalProps {
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmClearModal: React.FC<ConfirmClearModalProps> = ({ onConfirm, onClose }) => {
  const { tx } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      id="confirm-clear-modal"
      ref={dialogRef}
      aria-labelledby="confirm-clear-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-dl-border bg-dl-panel p-5 text-slate-100 shadow-2xl backdrop:bg-black/75"
    >
      <h2 id="confirm-clear-title" className="text-base font-bold text-white">
        {tx('全データを消去しますか？', 'Clear all data?')}
      </h2>
      <p className="mt-2 text-xs text-slate-300">
        {tx('次のデータがこの端末から消えます。元には戻せません。', 'This removes the following from this device. It cannot be undone.')}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-200">
        <li>{tx('読み込んだ戦績と、手入力した試合', 'Loaded matches and matches you entered by hand')}</li>
        <li>{tx('「次の試合の目標」と、これまでの達成履歴', 'Your next-match goals and their results so far')}</li>
      </ul>
      <p className="mt-2 text-xs text-slate-400">
        {tx('言語などの設定は残ります。', 'Settings such as the language are kept.')}
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          id="btn-clear-cancel"
          type="button"
          autoFocus
          onClick={onClose}
          className="px-3 py-2 rounded-lg text-xs font-semibold bg-dl-card border border-dl-border text-slate-200 hover:text-white cursor-pointer"
        >
          {tx('キャンセル', 'Cancel')}
        </button>
        <button
          id="btn-clear-confirm"
          type="button"
          onClick={onConfirm}
          className="px-3 py-2 rounded-lg text-xs font-bold bg-dl-danger text-black hover:opacity-90 cursor-pointer"
        >
          {tx('消去する', 'Clear')}
        </button>
      </div>
    </dialog>
  );
};
