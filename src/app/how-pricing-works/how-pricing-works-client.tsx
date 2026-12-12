'use client';

import { useEffect, useState } from 'react';
import { FirstVisitWalkthrough } from '@/components/onboarding/first-visit-walkthrough';
import { asScriptedChatLang, type ScriptedChatLang } from '@/lib/i18n/scripted-chat-lang';
import { loadOnboardingProgress } from '@/lib/onboarding/onboarding-persist';

/** Same walkthrough, opened at the pricing step. Never reads or writes sb_walkthrough_v1. */
export function HowPricingWorksClient() {
  const [lang, setLang] = useState<ScriptedChatLang | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- saved wizard language lives in localStorage
    setLang(asScriptedChatLang(loadOnboardingProgress()?.state?.chatLanguage));
  }, []);
  if (!lang) return <div className="min-h-[100dvh]" aria-busy="true" />;
  return <FirstVisitWalkthrough mode="page" initialLang={lang} initialStep="pricing" />;
}
