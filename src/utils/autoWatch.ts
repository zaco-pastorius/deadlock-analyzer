/** What the desktop app does after asking the API for the player's newest match */
export type LatestMatchAction =
  /** A new match: load it and notify once it is on screen */
  | 'load-new'
  /** Nothing to compare with yet: just load the player's matches */
  | 'load'
  /** A new match, but something else is on screen: notify and leave the screen alone */
  | 'notify-only'
  /** First answer for this player while something else is loaded: remember it, change nothing */
  | 'remember'
  | 'up-to-date';

export function decideLatestMatchAction(state: {
  latestMatchId: string;
  /** Newest match already loaded or reported for this player. Not the newest match on screen. */
  knownMatchId: string | undefined;
  isListEmpty: boolean;
  /** The selected match belongs to this player */
  isShowingPlayer: boolean;
  /** The user asked for the check, so switching to their own matches is expected */
  manual: boolean;
}): LatestMatchAction {
  const { latestMatchId, knownMatchId, isListEmpty, isShowingPlayer, manual } = state;
  const isNew = knownMatchId !== undefined && knownMatchId !== latestMatchId;
  if (manual) {
    if (isNew) return 'load-new';
    return knownMatchId !== undefined && isShowingPlayer ? 'up-to-date' : 'load';
  }
  if (knownMatchId === undefined) return isListEmpty ? 'load' : 'remember';
  if (!isNew) return 'up-to-date';
  return isListEmpty || isShowingPlayer ? 'load-new' : 'notify-only';
}
