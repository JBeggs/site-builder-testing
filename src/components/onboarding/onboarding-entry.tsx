'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { OnboardingApp } from '@/components/onboarding/onboarding-app';
import { FirstVisitWalkthrough } from '@/components/onboarding/first-visit-walkthrough';
import { WalkthroughControlsContext } from '@/components/onboarding/walkthrough-controls';
import { asScriptedChatLang, type ScriptedChatLang } from '@/lib/i18n/scripted-chat-lang';
import { loadOnboardingProgress } from '@/lib/onboarding/onboarding-persist';
import {
  markWalkthroughSeen,
  walkthroughSeen,
  type WalkthroughExit,
} from '@/lib/onboarding/walkthrough-flag';

type View =
  | { kind: 'pending' }
  | { kind: 'walkthrough'; mode: 'first-visit' | 'reopen'; lang: ScriptedChatLang }
  | { kind: 'wizard' };

/** Language already chosen in the wizard (saved progress), else English. */
function savedWizardLang(): ScriptedChatLang {
  return asScriptedChatLang(loadOnboardingProgress()?.state?.chatLanguage);
}

/**
 * Unlaunched builder at "/": the first-visit walkthrough (show once, sb_walkthrough_v1),
 * then the chat wizard. "How it works" in the wizard reopens it without unmounting the wizard.
 */
export function OnboardingEntry() {
  const [view, setView] = useState<View>({ kind: 'pending' });

  useEffect(() => {
    let seen: boolean;
    try {
      seen = walkthroughSeen(window.localStorage);
    } catch (err) {
      console.error('[walkthrough] localStorage could not be read; showing the walkthrough', err);
      seen = false;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
    setView(seen ? { kind: 'wizard' } : { kind: 'walkthrough', mode: 'first-visit', lang: savedWizardLang() });
  }, []);

  const onExit = useCallback(
    (exit: WalkthroughExit) => {
      if (view.kind === 'walkthrough' && view.mode === 'first-visit') {
        try {
          markWalkthroughSeen(window.localStorage, exit);
        } catch (err) {
          console.error('[walkthrough] localStorage could not be written; it will show again next visit', err);
        }
      }
      setView({ kind: 'wizard' });
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('[data-testid="walkthrough-reopen"]')?.focus();
      });
    },
    [view]
  );

  const controls = useMemo(
    () => ({
      reopen: (lang: string) => {
        setView({ kind: 'walkthrough', mode: 'reopen', lang: asScriptedChatLang(lang) });
        window.scrollTo({ top: 0 });
      },
    }),
    []
  );

  if (view.kind === 'pending') {
    return <div className="min-h-[100dvh]" aria-busy="true" data-testid="onboarding-entry-pending" />;
  }

  const walkthroughOpen = view.kind === 'walkthrough';
  const mountWizard = view.kind === 'wizard' || (view.kind === 'walkthrough' && view.mode === 'reopen');

  return (
    <WalkthroughControlsContext.Provider value={controls}>
      {walkthroughOpen ? (
        <FirstVisitWalkthrough key={view.mode} mode={view.mode} initialLang={view.lang} onExit={onExit} />
      ) : null}
      {mountWizard ? (
        <div className={walkthroughOpen ? 'hidden' : 'contents'} data-testid="onboarding-wizard-host">
          <OnboardingApp />
        </div>
      ) : null}
    </WalkthroughControlsContext.Provider>
  );
}
