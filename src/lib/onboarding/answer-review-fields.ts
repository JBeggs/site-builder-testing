import type { UiKey } from '@/lib/i18n/onboarding-ui';
import type { OnboardingState } from './types';

/** Scalar free-text answers the review may correct (and that typos get propagated into). */
export const ANSWER_TEXT_FIELDS = [
  'companyName',
  'whatYouSell',
  'description',
  'targetCustomers',
  'toneOfVoice',
  'uniqueSellingPoints',
  'serviceArea',
  'openingHours',
  'primaryCta',
  'addressLine',
] as const;
export type AnswerTextField = (typeof ANSWER_TEXT_FIELDS)[number];

export function isAnswerTextField(field: string): field is AnswerTextField {
  return (ANSWER_TEXT_FIELDS as readonly string[]).includes(field);
}

export type AnswerReviewFieldMeta = {
  uiKey?: UiKey;
};

const PAGE_CONTENT_KEYS: Record<string, UiKey> = {
  about: 'reviewPageAbout',
  contact: 'reviewPageContact',
  shop: 'reviewPageShop',
};

export function answerReviewUiKeyForField(field: string): UiKey | null {
  const base: Record<string, UiKey> = {
    companyName: 'companyName',
    email: 'ownerEmail',
    contactEmail: 'contactEmail',
    contactPhone: 'reviewPhone',
    whatYouSell: 'whatYouSell',
    description: 'whatYouSell',
    addressLine: 'address',
    serviceArea: 'reviewServiceArea',
    primaryCta: 'reviewPrimaryCta',
    targetCustomers: 'reviewIdealCustomers',
    toneOfVoice: 'reviewTone',
    uniqueSellingPoints: 'reviewUnique',
    openingHours: 'reviewHours',
    featureConsent: 'reviewSectionFeatures',
  };
  if (base[field]) return base[field];
  if (field.startsWith('social.')) return null;
  if (field.startsWith('pageContent.')) {
    const page = field.split('.')[1];
    return PAGE_CONTENT_KEYS[page] ?? null;
  }
  return null;
}

/** The value currently stored for a review field, as the string the proposal compares against. */
export function answerReviewFieldValue(state: OnboardingState, field: string): string {
  if (isAnswerTextField(field)) return state[field]?.trim() ?? '';
  if (field === 'email' || field === 'contactEmail' || field === 'contactPhone') {
    return state[field]?.trim() ?? '';
  }
  if (field.startsWith('social.')) {
    const key = field.slice(7) as keyof NonNullable<OnboardingState['social']>;
    return state.social?.[key]?.trim() ?? '';
  }
  if (field.startsWith('pageContent.')) {
    const page = field.slice(12) as 'about' | 'contact' | 'shop';
    const hero = state.pageContent?.[page];
    return hero ? JSON.stringify(hero) : '';
  }
  return '';
}

export function isKnownAnswerReviewField(field: string): boolean {
  if (field.startsWith('featureConsent.')) return true;
  if (field.startsWith('social.')) return true;
  return (
    answerReviewUiKeyForField(field) !== null || field.startsWith('pageContent.')
  );
}