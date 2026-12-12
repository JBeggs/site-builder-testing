import type { OnboardingState, PageHeroContent } from './types';
import { ANSWER_TEXT_FIELDS } from './answer-review-fields';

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
      // Bantu-language noun prefixes attach to proper nouns (kwiAfirka, baseAfirka): when both
      // sides carry the same lowercase prefix, correct the proper-noun stem so it also reaches
      // the same name under other prefixes.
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
    // A capitalised stem (a proper noun) may follow a lowercase noun prefix: baseAfirka.
    const left = /^\p{Lu}/u.test(oldText) ? '(?<![\\p{Lu}\\p{N}])' : '(?<![\\p{L}\\p{M}\\p{N}])';
    out = out.replace(new RegExp(`${left}${pattern}(?![\\p{L}\\p{M}\\p{N}])`, 'gu'), newText);
  }
  return out;
}

/**
 * After a reviewed value changes from `from` to `to`, carry the same correction into every other
 * place that text was copied to: the business answers, the drafted page copy, the published About
 * body and the product text. Exact matches of the whole old value are replaced as well.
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
