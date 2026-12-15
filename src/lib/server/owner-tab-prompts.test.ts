import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SiteConfig } from '@/lib/site-config';
import { ownerChangeSetSchema } from './owner-change-schema';
import { ownerTabPrompt } from './owner-tab-prompts';
import { proposeOwnerChanges } from './owner-ai';
import { articleDraftText } from '@/components/owner/owner-change-preview';

const config = { name: 'Honey Co', tagline: 'Raw honey', about: 'We keep bees.' } as SiteConfig;

describe('blog AI prompt', () => {
  const prompt = ownerTabPrompt('blog', config);

  it('is about blog posts and names the fields it fills', () => {
    for (const word of ['Blog section', 'title', 'excerpt', 'tags', 'draft', 'cover image', 'Honey Co']) {
      assert.ok(prompt.toLowerCase().includes(word.toLowerCase()), word);
    }
  });

  it('has no product rules and tells the model not to invent facts or image links', () => {
    assert.ok(!/Product rules|"remove"|useDefaultImage|existing products/i.test(prompt));
    assert.ok(/never invent/i.test(prompt));
    assert.ok(/Never make up a link/i.test(prompt));
  });
});

describe('blog post change set', () => {
  const base = { summary: 'Add post', articles: [{ action: 'create', title: 'T', content: '<p>x</p>' }] };

  it('accepts tags and an https cover image, defaulting to published when no status is given', () => {
    const parsed = ownerChangeSetSchema.parse({
      ...base,
      articles: [{ ...base.articles[0], tags: ['honey', 'spring'], heroImageUrl: 'https://example.com/a.jpg' }],
    });
    assert.deepEqual(parsed.articles?.[0].tags, ['honey', 'spring']);
    assert.equal(parsed.articles?.[0].heroImageUrl, 'https://example.com/a.jpg');
  });

  it('rejects an http cover image and too many tags', () => {
    assert.throws(() =>
      ownerChangeSetSchema.parse({ ...base, articles: [{ ...base.articles[0], heroImageUrl: 'http://example.com/a.jpg' }] })
    );
    assert.throws(() =>
      ownerChangeSetSchema.parse({ ...base, articles: [{ ...base.articles[0], tags: Array.from({ length: 9 }, (_, i) => 't' + i) }] })
    );
  });
});

describe('articleDraftText', () => {
  it('turns the draft HTML into plain text for the preview', () => {
    const text = articleDraftText('<h2>Hi</h2><p>One &amp; two</p><ul><li>a</li><li>b</li></ul><script>x</script>');
    assert.ok(text.includes('One & two'));
    assert.ok(!text.includes('<'));
  });
});

describe('typed shorthand per section', () => {
  const ask = (message: string, editorTab: 'blog' | 'brand') =>
    proposeOwnerChanges({ message, language: 'en', config, history: [], editorTab });

  it('does not turn "a blog post about X" into an About-page change in the Blog section', async () => {
    const r = await ask('Write a blog post about spring honey', 'blog');
    assert.equal(r.changeSet, null);
  });

  it('still reads the blog shorthand in the Blog section', async () => {
    const r = await ask('Add blog post: Welcome: Thanks for visiting!', 'blog');
    assert.equal(r.changeSet?.articles?.[0].title, 'Welcome');
  });

  it('keeps the About shorthand in other sections', async () => {
    const r = await ask('Update about: We bake bread.', 'brand');
    assert.equal(r.changeSet?.siteConfig?.about, 'We bake bread.');
  });
});
