'use client';

import { createContext, useContext } from 'react';

/** Lets the wizard toolbar reopen the first-visit walkthrough ("How it works"). */
export type WalkthroughControls = {
  reopen: (lang: string) => void;
};

export const WalkthroughControlsContext = createContext<WalkthroughControls | null>(null);

export function useWalkthroughControls(): WalkthroughControls | null {
  return useContext(WalkthroughControlsContext);
}
