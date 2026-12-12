import { cookies } from 'next/headers';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import Header from '../../../components/layout/Header';
import Footer from '../../../components/layout/Footer';
import PricingPreview from '../../../components/landing/PricingPreview';
import TariffCalculator from '../../../components/landing/TariffCalculator';
import FAQSection from '../../../components/landing/FAQSection';
import CTASection from '../../../components/landing/CTASection';
import { FAQPageJsonLd, BreadcrumbJsonLd } from '../../../components/seo/JsonLd';
import { SITE_URL } from '../../../lib/constants';
import { fetchTariffs, formatMoney } from '../../../lib/tariffs';
import type { Metadata } from 'next';

const pricingMeta: Record<string, { title: string; description: string }> = {
  uk: { title: 'Тарифи — Systemic CRM', description: 'Прозорі тарифи Systemic CRM. Start від 399 грн/міс, Business 799 грн, Pro 1799 грн. Всі модулі включено.' },
  en: { title: 'Pricing — Systemic CRM', description: 'Transparent Systemic CRM pricing. Start from €5.99/mo, Business €14.99, Pro €28.99. All modules included.' },
  es: { title: 'Precios — Systemic CRM', description: 'Precios transparentes de Systemic CRM. Start desde €5,99/mes, Business €14,99, Pro €28,99. Todos los módulos incluidos.' },
  fr: { title: 'Tarifs — Systemic CRM', description: 'Tarifs transparents Systemic CRM. Start à partir de 5,99 €/mois, Business 14,99 €, Pro 28,99 €. Tous les modules inclus.' },
  it: { title: 'Prezzi — Systemic CRM', description: 'Prezzi trasparenti Systemic CRM. Start da €5,99/mese, Business €14,99, Pro €28,99. Tutti i moduli inclusi.' },
  pl: { title: 'Cennik — Systemic CRM', description: 'Przejrzyste ceny Systemic CRM. Start od €5,99/mies., Business €14,99, Pro €28,99. Wszystkie moduły w cenie.' },
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const meta = pricingMeta[locale] ?? pricingMeta.en;
  const catalog = await fetchTariffs(locale);
  const basic = catalog?.published ? catalog.packages.find(p => p.id === 'basic') : null;
  if (!catalog || !basic) return { title: meta.title, description: meta.description };
  const t = await getTranslations({ locale, namespace: 'tariffs' });
  return { title: meta.title, description: t('metaDescription', { price: formatMoney(basic.price, catalog.currency) }) };
}

export default async function PricingPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const cookieStore = await cookies();
  const region = cookieStore.get('region')?.value || 'ua';

  // The tariff constructor: for everyone once published in the admin panel;
  // before that only with ?preview=1 (the admin's «Подивитися на сайті»).
  // No catalog (the CRM didn't answer) — the old plan cards.
  const catalog = await fetchTariffs(locale);
  const preview = (await searchParams).preview === '1';
  const calculator = catalog && (catalog.published || preview) ? catalog : null;

  const t = await getTranslations({ locale, namespace: 'faq' });
  const faqItems = [0, 1, 2, 3, 4, 5].map((i) => ({
    question: t(`items.${i}.question`),
    answer: t(calculator && i === 2 ? 'items.2.answerTariffs' : `items.${i}.answer`),
  }));

  const homeLabel: Record<string, string> = { uk: 'Головна', en: 'Home', es: 'Inicio', fr: 'Accueil', it: 'Home', pl: 'Strona główna' };
  const pricingLabel: Record<string, string> = { uk: 'Тарифи', en: 'Pricing', es: 'Precios', fr: 'Tarifs', it: 'Prezzi', pl: 'Cennik' };

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: homeLabel[locale] ?? 'Home', url: `${SITE_URL}/${locale}` },
          { name: pricingLabel[locale] ?? 'Pricing', url: `${SITE_URL}/${locale}/pricing` },
        ]}
      />
      <FAQPageJsonLd items={faqItems} />
      <Header solid />
      <main className="pt-16">
        {calculator
          ? <TariffCalculator catalog={calculator} preview={preview} />
          : <PricingPreview region={region} />}
        <FAQSection tariffs={!!calculator} />
        <CTASection />
      </main>
      <Footer />
    </>
  );
}
