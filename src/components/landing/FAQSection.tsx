import { useTranslations } from 'next-intl';
import Accordion from '../ui/Accordion';
import AnimateOnScroll from '../ui/AnimateOnScroll';

// tariffs: the tariff constructor is on the site, so the answer about
// integrations no longer says every plan has them all.
export default function FAQSection({ tariffs = false }: { tariffs?: boolean }) {
  const t = useTranslations('faq');

  const items = [0, 1, 2, 3, 4, 5].map((i) => ({
    question: t(`items.${i}.question`),
    answer: t(tariffs && i === 2 ? 'items.2.answerTariffs' : `items.${i}.answer`),
  }));

  return (
    <section id="faq" aria-labelledby="faq-heading" className="py-24 bg-bg-alt">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <AnimateOnScroll>
          <h2 id="faq-heading" className="text-3xl sm:text-4xl font-bold text-text-primary text-center mb-16">{t('title')}</h2>
        </AnimateOnScroll>
        <AnimateOnScroll>
          <Accordion items={items} />
        </AnimateOnScroll>
      </div>
    </section>
  );
}
