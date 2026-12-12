import { notFound } from 'next/navigation';
import { loadBakedSiteConfigFromDisk } from '@/lib/server/load-site-config';
import { HowPricingWorksClient } from './how-pricing-works-client';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'How pricing works',
  description: 'What the site builder costs: R0 to build and launch, and what each plan adds.',
};

/** Builder-only explainer. A launched customer site never serves it. */
export default async function HowPricingWorksPage() {
  const config = await loadBakedSiteConfigFromDisk();
  if (config) notFound();
  return <HowPricingWorksClient />;
}
