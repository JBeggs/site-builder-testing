import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { draftPageHero } from './onboarding-page-content';
import { emptyOnboardingState } from './types';
import { formatShopReadyCtaPhrase, isDeliveryScopeAreaLabel } from './onboarding-public-copy';

describe('onboarding public copy', () => {
  it('does not paste About notes into intro', () => {
    const state = {
      ...emptyOnboardingState(),
      companyName: 'Sunrise',
      toneOfVoice: 'Friendly and helpful',
      whatYouSell: 'Bread',
      contextSkipped: {
        target_customers: true,
        usp: true,
        service_area: true,
        hours: true,
        social: true,
        cta: true,
      },
    };
    const hero = draftPageHero(state, 'about', 'Friendly and helpful.');
    assert.ok(hero.intro);
    assert.doesNotMatch(hero.intro, /^Friendly and helpful\./);
  });

  it('avoids Based in / We serve templates for delivery-scope labels', () => {
    const area = 'Nationwide delivery across South Africa';
    assert.equal(isDeliveryScopeAreaLabel(area), true);
    const state = {
      ...emptyOnboardingState(),
      companyName: 'Sunrise',
      whatYouSell: 'Bread',
      serviceArea: area,
      primaryCta: 'Shop now',
      contextSkipped: {
        target_customers: true,
        tone: true,
        usp: true,
        service_area: true,
        hours: true,
        social: true,
      },
    };
    const about = draftPageHero(state, 'about');
    assert.doesNotMatch(about.intro, /Based in Nationwide/);
    const contact = draftPageHero(state, 'contact');
    assert.doesNotMatch(contact.intro, /We serve Nationwide/);
    const shop = draftPageHero(state, 'shop');
    assert.match(shop.intro, /Ready to shop\?/i);
    assert.doesNotMatch(shop.intro, /Ready to Shop now\?/);
    assert.equal(formatShopReadyCtaPhrase('en', 'Shop now'), 'Ready to shop?');
  });
});

describe('isiXhosa drafted page copy (retest6)', () => {
  const st = {
    ...emptyOnboardingState(),
    chatLanguage: 'xh',
    companyName: 'Green Co',
    whatYouSell: 'Home & garden',
    primaryCta: 'Thenga ngoku',
  } as Parameters<typeof draftPageHero>[0];
  it('localizes what-you-sell and contracts the locative', () => {
    const about = draftPageHero(st, 'about').intro;
    assert.ok(!about.includes('Home & garden'), about);
    assert.ok(about.includes('igxile kwikhaya negadi'), about);
  });
  it('maps a typed localized CTA back to the canonical phrase', () => {
    const shop = draftPageHero(st, 'shop');
    assert.ok(shop.intro.includes('Ukulungele ukuthenga?'), shop.intro);
    assert.ok(!shop.intro.includes('uku-thenga'), shop.intro);
    assert.equal(shop.heading, 'Iimveliso ezivela ku-Green Co');
  });
});

