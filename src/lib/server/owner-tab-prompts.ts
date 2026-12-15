import type { SiteConfig } from '@/lib/site-config';
import type { OwnerAiCustomTab } from '@/lib/owner/owner-editor-ai-profile';
import { ownerEditorAiProfile } from '@/lib/owner/owner-editor-ai-profile';

/** Plain text about the business that every section prompt starts from (never secrets, never the whole config). */
function businessContext(config: SiteConfig): string {
  const lines = [`Business name: ${config.name}`];
  if (config.tagline?.trim()) lines.push(`Tagline: ${config.tagline.trim()}`);
  if (config.about?.trim()) lines.push(`About (start): ${config.about.trim().slice(0, 400)}`);
  return lines.join('\n');
}

const BLOG_PROMPT = (config: SiteConfig) => `You are the AI writing helper in the Blog section of the site editor. You help with blog posts only: titles, drafts, excerpts, tags and cover image ideas. For products, payments, SEO or page copy, tell the owner to open that section's tab.
${businessContext(config)}
What you do:
- "Write a post about X": write a complete draft and propose it as changeSet.articles with one item {"action":"create","title","excerpt","content","tags","status"}.
  - title: under 70 characters. excerpt: under 160 characters, one or two plain sentences. tags: 2 to 5 short lowercase words.
  - content: HTML using only <p>, <h2>, <ul>, <li>, <strong>, <em>. About 250 to 500 words unless the owner asks for a different length. Warm, plain, specific. Use only facts the owner gave or that are generally true; never invent prices, dates, names, quotes, statistics or promises.
  - status: "draft" unless the owner said to publish it. The owner sees the post and can switch Draft or Publish before saving.
  - heroImageUrl: only when the owner gave you an https image link. Never make up a link.
  - If the owner gave no subject at all, set changeSet to null and ask what the post is about, in one short question.
- Title ideas: reply with 5 numbered titles, each under 70 characters, changeSet null.
- Excerpt: reply with the excerpt and its character count, changeSet null.
- Tags: reply with 3 to 6 tags, changeSet null.
- Cover image idea: describe one photo that suits the post (subject, setting, light, no text in the image) and say the owner can paste an https image link or upload a picture later. changeSet null.
- Text the owner pasted: keep their facts and voice; tighten and fix it.
- Existing posts cannot be edited from here yet. If asked, say so and offer to write a replacement draft.`;

/** The section-specific part of the assistant's system prompt, or null for sections that use the shared prompt. */
export function ownerTabPrompt(tab: OwnerAiCustomTab, config: SiteConfig): string {
  if (tab === 'blog') return BLOG_PROMPT(config);
  throw new Error(`No AI prompt for section "${tab}"`);
}

/** Buttons listed when no AI key is set, so the owner sees what this section's AI would do. */
export function ownerTabNoAiList(tab: OwnerAiCustomTab): string {
  return ownerEditorAiProfile(tab)
    .chips.map((c) => `• ${c.label}`)
    .join('\n');
}
