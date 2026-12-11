import { cookies } from 'next/headers';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import HeroSection from '../../components/landing/HeroSection';
import PainPointsSection from '../../components/landing/PainPointsSection';
import FeaturesSection from '../../components/landing/FeaturesSection';
import FeatureShowcase from '../../components/landing/FeatureShowcase';
import HowItWorksSection from '../../components/landing/HowItWorksSection';
import PricingPreview from '../../components/landing/PricingPreview';
import TariffTeaser from '../../components/landing/TariffTeaser';
import TestimonialsSection from '../../components/landing/TestimonialsSection';
import FAQSection from '../../components/landing/FAQSection';
import CTASection from '../../components/landing/CTASection';
import {
  OrganizationJsonLd,
  SoftwareApplicationJsonLd,
  WebSiteJsonLd,
  FAQPageJsonLd,
} from '../../components/seo/JsonLd';
import { fetchTariffs } from '../../lib/tariffs';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const cookieStore = await cookies();
  const region = cookieStore.get('region')?.value || 'ua';

  // The tariff constructor, once published in the admin panel: its packages
  // instead of the old plan cards (the calculator itself is on /pricing).
  const catalog = await fetchTariffs(locale);
  const tariffs = catalog?.published ? catalog : null;
  const prices = tariffs?.packages.map(p => p.price) ?? [];

  const t = await getTranslations({ locale, namespace: 'faq' });
  const faqItems = [0, 1, 2, 3, 4, 5].map((i) => ({
    question: t(`items.${i}.question`),
    answer: t(tariffs && i === 2 ? 'items.2.answerTariffs' : `items.${i}.answer`),
  }));

  return (
    <>
      <OrganizationJsonLd />
      <WebSiteJsonLd />
      <SoftwareApplicationJsonLd
        locale={locale}
        offers={tariffs && prices.length
          ? { low: Math.min(...prices), high: Math.max(...prices), currency: tariffs.currency, count: prices.length }
          : undefined}
      />
      <FAQPageJsonLd items={faqItems} />
      <Header />
      <main>
        <HeroSection />
        <PainPointsSection />
        <FeaturesSection />
        <FeatureShowcase />
        <HowItWorksSection />
        {tariffs ? <TariffTeaser catalog={tariffs} /> : <PricingPreview region={region} />}
        <TestimonialsSection />
        <FAQSection tariffs={!!tariffs} />
        <CTASection />
      </main>
      <Footer />
    </>
  );
}
