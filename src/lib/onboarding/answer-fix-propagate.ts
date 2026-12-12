import type { OnboardingState, PageHeroContent } from './types';
import { ANSWER_TEXT_FIELDS } from './answer-review-fields';
import { pageHeroFromAnswerFixValue } from './onboarding-answer-review-values';

function replaceBusinessNameInHero(
  hero: PageHeroContent | undefined,
  oldName: string,
  newName: string
): PageHeroContent | undefined {
  if (!hero || !oldName || oldName === newName) return hero;
  const next = { ...hero };
  if (next.heading?.includes(oldName)) {
    next.heading = next.heading.split(oldName).join(newName);
  }
  if (next.intro?.includes(oldName)) {
    next.intro = next.intro.split(oldName).join(newName);
  }
  if (next.title?.includes(oldName)) {
    next.title = next.title.split(oldName).join(newName);
  }
  return next;
}

/** Sync dependent onboarding fields after a single answer-review fix is applied. */
export function propagateAnswerFixSideEffects(
  state: OnboardingState,
  field: string,
  value: string,
  before: OnboardingState
): OnboardingState {
  let next: OnboardingState = { ...state };

  if (field === 'whatYouSell' || field === 'description') {
    const sell = value.trim();
    next.whatYouSell = sell;
    next.description = sell;
  }

  if (field === 'companyName') {
    const oldName = before.companyName?.trim() || '';
    const newName = value.trim();
    if (oldName && newName && oldName !== newName) {
      const pageContent = { ...next.pageContent };
      for (const key of ['about', 'contact', 'shop'] as const) {
        const updated = replaceBusinessNameInHero(pageContent[key], oldName, newName);
        if (updated) pageContent[key] = updated;
      }
      next.pageContent = pageContent;
      if (next.aboutContent?.includes(oldName)) {
        next.aboutContent = next.aboutContent.split(oldName).join(newName);
      }
    }
  }

  if (field.startsWith('pageContent.')) {
    const pageKey = field.split('.')[1] as 'about' | 'contact' | 'shop';
    const existing = before.pageContent?.[pageKey];
    const parsed = pageHeroFromAnswerFixValue(field, value, existing);
    if (parsed && pageKey === 'about' && parsed.intro?.trim()) {
      next.aboutContent = parsed.intro.trim();
    }
  }

  return next;
}

const WORD = /[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu;

function words(text: string): string[] {
  return text.match(WORD) ?? [];
}

/** Plain text of a value: page-hero JSON becomes "title heading intro", anything else is itself. */
export function answerFixPlainText(value: string): string {
  const t = value.trim();
  if (t.startsWith('{')) {
    try {
      const hero = JSON.parse(t) as PageHeroContent;
      if (hero && typeof hero === 'object') {
        return [hero.title, hero.heading, hero.intro].filter(Boolean).join(' ');
      }
    } catch {
      /* not JSON — plain text */
    }
  }
  return t;
}

/** Word-level replacements (old phrase -> new phrase) that turn `from` into `to`. */
export function answerFixReplacements(from: string, to: string): [string, string][] {
  const a = words(answerFixPlainText(from));
  const b = words(answerFixPlainText(to));
  const n = a.length;
  const m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out: [string, string][] = [];
  let i = 0;
  let j = 0;
  let removed: string[] = [];
  let added: string[] = [];
  const flush = () => {
    if (removed.length && added.length) {
      let oldText = removed.join(' ');
      let newText = added.join(' ');
      const oldM = /^(\p{Ll}+)(\p{Lu}[\p{L}\p{M}'’-]*)$/u.exec(oldText);
      const newM = /^(\p{Ll}+)(\p{Lu}[\p{L}\p{M}'’-]*)$/u.exec(newText);
      if (oldM && newM && oldM[1] === newM[1]) {
        oldText = oldM[2];
        newText = newM[2];
      }
      if (oldText !== newText && oldText.replace(/\s/g, '').length >= 3) out.push([oldText, newText]);
    }
    removed = [];
    added = [];
  };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      flush();
      i++;
      j++;
    } else if (j >= m || (i < n && lcs[i + 1][j] >= lcs[i][j + 1])) {
      removed.push(a[i++]);
    } else {
      added.push(b[j++]);
    }
  }
  flush();
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replaceAll(text: string, pairs: [string, string][]): string {
  let out = text;
  for (const [oldText, newText] of pairs) {
    const pattern = oldText.split(' ').map(escapeRegExp).join('\\s+');
    const left = /^\p{Lu}/u.test(oldText) ? '(?<![\\p{Lu}\\p{N}])' : '(?<![\\p{L}\\p{M}\\p{N}])';
    out = out.replace(new RegExp(`${left}${pattern}(?![\\p{L}\\p{M}\\p{N}])`, 'gu'), newText);
  }
  return out;
}

/**
 * After a reviewed value changes from `from` to `to`, carry the same correction into every other
 * place that text was copied to.
 */
export function propagateAnswerFix(
  state: OnboardingState,
  from: string,
  to: string
): OnboardingState {
  const pairs = answerFixReplacements(from, to);
  const wholeFrom = from.trim();
  const wholeTo = to.trim();
  const fix = (text: string | undefined): string | undefined => {
    if (!text) return text;
    if (wholeFrom && !wholeFrom.startsWith('{') && text.trim() === wholeFrom) return wholeTo;
    return replaceAll(text, pairs);
  };

  const next: OnboardingState = { ...state };
  for (const key of ANSWER_TEXT_FIELDS) {
    const v = fix(state[key]);
    if (v !== state[key]) next[key] = v;
  }
  const about = fix(state.aboutContent);
  if (about !== state.aboutContent) next.aboutContent = about;

  if (state.pageContent) {
    const pc = { ...state.pageContent };
    for (const key of ['about', 'contact', 'shop'] as const) {
      const hero = state.pageContent[key];
      if (!hero) continue;
      pc[key] = {
        ...hero,
        title: replaceAll(hero.title ?? '', pairs),
        heading: replaceAll(hero.heading ?? '', pairs),
        intro: replaceAll(hero.intro ?? '', pairs),
      };
    }
    next.pageContent = pc;
  }
  if (state.products?.length) {
    next.products = state.products.map((p) => ({
      ...p,
      name: replaceAll(p.name, pairs),
      description: replaceAll(p.description, pairs),
      categoryName: p.categoryName ? replaceAll(p.categoryName, pairs) : p.categoryName,
    }));
  }
  return next;
}