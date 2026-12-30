/** 外部へ情報を送る機能のうち、利用者に先に確認するもの */
export type DesktopConsentId = 'discord' | 'matchSalts';

/** true = 同意、false = 断った、null = まだ答えていない */
export type DesktopConsentAnswers = Record<DesktopConsentId, boolean | null>;

const CONSENT_ORDER: DesktopConsentId[] = ['discord', 'matchSalts'];

/** まだ答えていない項目だけを返す。答えた項目は聞き直さない */
export function unansweredConsents(answers: DesktopConsentAnswers): DesktopConsentId[] {
  return CONSENT_ORDER.filter((id) => answers[id] === null);
}

/** 聞いた項目すべてに答えたか。1つでも未回答なら決定できない（既定の答えは入れない） */
export function isConsentComplete(asked: DesktopConsentId[], draft: DesktopConsentAnswers): boolean {
  return asked.length > 0 && asked.every((id) => draft[id] !== null);
}
