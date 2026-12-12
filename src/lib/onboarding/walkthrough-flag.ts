/**
 * Show-once rule for the first-visit walkthrough: shown on the unlaunched builder at "/"
 * while localStorage has no `sb_walkthrough_v1`. Skip and finish both set it.
 * Bump the key (v2) on purpose when the pricing story changes a lot.
 */
export const WALKTHROUGH_STORAGE_KEY = 'sb_walkthrough_v1';

export type WalkthroughExit = 'skipped' | 'completed';

/** True when this browser has already skipped or finished the walkthrough. */
export function walkthroughSeen(storage: Pick<Storage, 'getItem'>): boolean {
  return storage.getItem(WALKTHROUGH_STORAGE_KEY) !== null;
}

export function markWalkthroughSeen(storage: Pick<Storage, 'setItem'>, exit: WalkthroughExit): void {
  storage.setItem(WALKTHROUGH_STORAGE_KEY, JSON.stringify({ exit, at: new Date().toISOString() }));
}
