// The home page's pricing block once the tariff constructor is published:
// the two packages with their price and the spheres, and the way to the
// calculator on /pricing. Data: the CRM's catalog (src/lib/tariffs.ts).
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import AnimateOnScroll from '../ui/AnimateOnScroll';
import NicheIcon from '../ui/NicheIcon';
import { formatMoney, type TariffCatalog } from '../../lib/tariffs';

export default function TariffTeaser({ catalog }: { catalog: TariffCatalog }) {
  const t = useTranslations('tariffs');
  const locale = useLocale();
  const money = (v: number) => formatMoney(v, catalog.currency);

  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="py-24 bg-bg-alt">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <AnimateOnScroll>
          <div className="text-center mb-12">
            <h2 id="pricing-heading" className="text-3xl sm:text-4xl font-bold text-text-primary mb-4">{t('teaserTitle')}</h2>
            <p className="text-lg text-text-secondary max-w-2xl mx-auto">{t('teaserLead')}</p>
          </div>
        </AnimateOnScroll>

        <div className="grid md:grid-cols-2 gap-6">
          {catalog.packages.map(p => (
            <AnimateOnScroll key={p.id}>
              <div className="h-full bg-white border border-border rounded-2xl p-7 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-2xl font-extrabold text-text-primary">{p.name}</h3>
                  {p.badge && <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-dark text-white">{p.badge}</span>}
                </div>
                <div className="text-3xl font-extrabold text-text-primary">{t('teaserFrom', { price: money(p.price) })}</div>
                <div className="text-sm font-semibold text-primary bg-primary-light rounded-lg px-3 py-2 self-start">
                  {t('inPackage', { users: t('users', { count: p.users }), locs: t('locations', { count: p.locations }) })}
                </div>
              </div>
            </AnimateOnScroll>
          ))}
        </div>

        <AnimateOnScroll>
          <div className="flex flex-wrap justify-center gap-2 mt-8">
            {catalog.niches.map(n => (
              <span key={n.id} className="inline-flex items-center gap-2 text-sm font-medium px-3 py-1.5 rounded-full bg-white border border-border text-text-primary">
                <span className="text-primary"><NicheIcon name={n.icon} /></span>{n.name}
              </span>
            ))}
          </div>
          <div className="flex flex-col items-center gap-3 mt-10">
            <Link href={`/${locale}/pricing`}
              className="inline-flex items-center justify-center font-semibold rounded-xl px-8 py-4 text-lg bg-accent text-white hover:bg-accent-hover shadow-lg shadow-accent/25 transition-all duration-200">
              {t('teaserCta')}
            </Link>
            <span className="text-sm text-text-secondary">{t('teaserTrial')}</span>
          </div>
        </AnimateOnScroll>
      </div>
    </section>
  );
}
