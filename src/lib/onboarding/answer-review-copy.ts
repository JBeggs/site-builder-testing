import { uiString } from '@/lib/i18n/onboarding-ui';
import { asScriptedChatLang } from '@/lib/i18n/scripted-chat-lang';
import { answerReviewUiKeyForField } from './answer-review-fields';

/** Localized label for answer-review rows (rules, AI, and review UI). */
export function answerReviewFieldLabel(lang: string | undefined, field: string): string {
  const code = asScriptedChatLang(lang);
  const key = answerReviewUiKeyForField(field);
  if (key) return uiString(code, key);
  if (field.startsWith('social.instagram')) return 'Instagram';
  if (field.startsWith('social.facebook')) return 'Facebook';
  if (field.startsWith('social.twitter')) return 'Twitter';
  if (field.startsWith('social.linkedin')) return 'LinkedIn';
  if (field.startsWith('social.website')) return 'Website';
  if (field.startsWith('featureConsent.')) return uiString(code, 'reviewSectionFeatures');
  return field;
}

export function answerReviewText(lang: string | undefined, key: 'infoOnly'): string {
  const code = asScriptedChatLang(lang);
  const rows = {
    infoOnly: {
      en: 'There is nothing to accept here — fix it in the review step.',
      af: 'Daar is niks om te aanvaar nie — maak dit reg in die hersieningstap.',
      zu: 'Akukho okungamukelwa lapha — kulungise esinyathelweni sokubuyekeza.',
      xh: 'Akukho nto yokwamkela apha — yilungise kwinyathelo loPhononongo.',
    },
  };
  return rows[key][code];
}