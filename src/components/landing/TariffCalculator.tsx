'use client';

// The tariff calculator (owner's prototype «systemic-pricing-prototype»,
// 11.12.2026): sphere → package → team and locations → add-on modules, the
// sum counted as you click, «Спробувати 7 днів безкоштовно» carries the plan
// into registration. Data: the CRM's catalog (src/lib/tariffs.ts), edited
// in the admin panel; texts around it: messages/*.json → «tariffs».
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import AnimateOnScroll from '../ui/AnimateOnScroll';
import NicheIcon from '../ui/NicheIcon';
import {
  formatMoney, quote, registerUrl, type TariffCatalog, type TariffChoice, type TariffNiche, type TariffPackageId,
} from '../../lib/tariffs';

function Check({ className = 'text-emerald-700' }: { className?: string }) {
  return (
    <svg className={`h-[18px] w-[18px] shrink-0 mt-0.5 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function Stepper({ value, min, max, onChange, label, less, more }: {
  value: number; min: number; max: number; onChange: (v: number) => void; label: string; less: string; more: string;
}) {
  const btn = 'w-11 h-11 bg-bg-alt text-text-primary text-xl hover:bg-primary-light disabled:text-slate-400 disabled:cursor-not-allowed disabled:hover:bg-bg-alt';
  return (
    <div className="inline-flex items-stretch border-[1.5px] border-slate-300 rounded-xl overflow-hidden bg-white self-start">
      <button type="button" className={btn} disabled={value <= min} aria-label={less} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <input
        type="number" min={min} max={max} value={value} aria-label={label}
        onChange={(e) => { const v = parseInt(e.target.value, 10); onChange(Number.isNaN(v) ? min : Math.min(max, Math.max(min, v))); }}
        className="w-[72px] h-11 text-center font-semibold text-[17px] border-x border-border [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button type="button" className={btn} disabled={value >= max} aria-label={more} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </div>
  );
}

export default function TariffCalculator({ catalog, preview = false }: { catalog: TariffCatalog; preview?: boolean }) {
  const t = useTranslations('tariffs');
  const money = (v: number) => formatMoney(v, catalog.currency);

  const basicPkg = catalog.packages.find(p => p.id === 'basic')!;
  const [choice, setChoice] = useState<TariffChoice>({
    niche: catalog.niches[0].id, pkg: 'basic', users: basicPkg.users, locations: 1, markets: 0, addons: [], period: 'monthly',
  });
  const set = (patch: Partial<TariffChoice>) => setChoice(c => ({ ...c, ...patch }));

  // On a phone the summary is below all the steps: a bar with the total
  // stays at the bottom while the steps are on screen and the summary isn't.
  const sectionRef = useRef<HTMLElement>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const [bar, setBar] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const vh = window.innerHeight;
      const s = sectionRef.current?.getBoundingClientRect();
      const a = summaryRef.current?.getBoundingClientRect();
      const next = !!s && s.top < vh && s.bottom > vh && !(a && a.top < vh && a.bottom > 0);
      setBar(prev => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);
  const niche: TariffNiche = catalog.niches.find(n => n.id === choice.niche) || catalog.niches[0];
  const yearly = choice.period === 'yearly';
  const factor = yearly ? 1 - catalog.yearlyDiscount : 1;
  const pct = Math.round(catalog.yearlyDiscount * 100);

  const cur = useMemo(() => quote(catalog, niche, choice), [catalog, niche, choice]);
  const pro = useMemo(() => (choice.pkg === 'basic' ? quote(catalog, niche, choice, 'pro') : null), [catalog, niche, choice]);
  const mod = (id: string) => catalog.modules.find(m => m.id === id);
  const market = catalog.modules.find(m => m.perUnit);
  const marketsShown = Math.max(choice.markets, cur.marketsIn);

  const users = (n: number) => t('users', { count: n });
  const locs = (n: number) => t('locations', { count: n });

  // Status of a module for a package in this sphere: in it, an add-on, Pro only.
  const statusOf = (id: string, pkgId: TariffPackageId) => {
    const m = mod(id)!;
    if (niche.packages[pkgId].includes.includes(id)) return 'inc';
    if (m.proOnly && pkgId !== 'pro') return 'pro';
    return 'add';
  };

  // «Pro вийде дешевше / дорожчий лише на …» (prototype): on Basic.
  let hint: { title: string; text: string } | null = null;
  if (pro) {
    const diff = Math.round(pro.perMonth - cur.perMonth);
    const gains = catalog.modules
      .filter(m => !m.perUnit && statusOf(m.id, 'basic') !== 'inc' && statusOf(m.id, 'pro') === 'inc' && !choice.addons.includes(m.id))
      .map(m => m.name);
    if (pro.marketsIn > cur.marketsIn) gains.push(t('gainMarkets', { count: pro.marketsIn }));
    const proPkg = catalog.packages.find(p => p.id === 'pro')!;
    gains.push(t('gainLimits', { locs: locs(proPkg.locations), users: users(proPkg.users) }));
    const list = gains.length > 1 ? `${gains.slice(0, -1).join(', ')} ${t('and')} ${gains[gains.length - 1]}` : gains[0];
    if (diff <= 0) {
      hint = { title: t('proCheaperTitle'), text: t('proCheaperText', { pro: money(pro.perMonth), basic: money(cur.perMonth), gains: list }) };
    } else if (catalog.proHintGap > 0 && diff <= catalog.proHintGap) {
      hint = { title: t('proCloseTitle', { diff: money(diff) }), text: t('proCloseText', { gains: list }) };
    }
  }

  const lineLabel = (id: string) => {
    if (id.startsWith('package:')) return t('linePackage', { name: cur.pkg.name });
    if (id === 'extraUsers') return t('lineUsers');
    if (id === 'extraLocations') return t('lineLocations');
    if (id === 'extraMarketplaces') return market?.name || '';
    return mod(id.replace('module:', ''))?.name || id;
  };
  const lineSub = (l: { id: string; qty: number; unit: number }) => (l.id.startsWith('package:')
    ? t('inPackage', { users: users(cur.pkg.users), locs: locs(cur.pkg.locations) })
    : l.id.startsWith('module:') ? t('addonLine') : `${l.qty} × ${money(l.unit)}`);

  const chips = [
    ...catalog.base.map(b => b.name),
    ...catalog.modules.filter(m => !m.perUnit && (cur.included.has(m.id) || cur.addons.includes(m.id))).map(m => m.name),
    ...(marketsShown > 0 && market ? [`${market.name}: ${marketsShown}`] : []),
  ];

  // Add-ons: recommended first, then the rest; the package's own at the end.
  const addonRows = catalog.modules
    .map((m, i) => {
      const s = m.perUnit ? (cur.marketsIn >= catalog.maxMarketplaces ? 'inc' : 'counter') : statusOf(m.id, choice.pkg);
      const rec = (s === 'add' || s === 'counter') && niche.recommended.includes(m.id);
      return { m, s, rec, order: (s === 'add' || s === 'counter') ? (rec ? 0 : 1) : (s === 'pro' ? 2 : 3), i };
    })
    // A module every package has in this sphere is part of it, not an add-on.
    .filter(r => r.m.perUnit || !(niche.packages.basic.includes.includes(r.m.id) && niche.packages.pro.includes.includes(r.m.id)))
    .sort((a, b) => a.order - b.order || a.i - b.i);

  const cardBase = 'bg-white border border-border rounded-2xl p-6';
  const stepTitle = (n: number, title: string, text: string) => (
    <>
      <h2 className="flex items-center gap-3 text-xl font-extrabold text-text-primary">
        <span className="w-[30px] h-[30px] rounded-full bg-primary-dark text-white inline-flex items-center justify-center text-sm font-bold shrink-0">{n}</span>
        {title}
      </h2>
      <p className="mt-2 mb-5 text-sm text-text-secondary">{text}</p>
    </>
  );

  return (
    <section ref={sectionRef} id="pricing" aria-labelledby="tariffs-heading" className="py-16 bg-bg-alt">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <AnimateOnScroll>
          <div className="mb-10">
            {preview && !catalog.published && (
              <span className="inline-block text-[13px] font-semibold text-amber-900 bg-amber-100 rounded-full px-3 py-1 mb-3">{t('previewPill')}</span>
            )}
            <h1 id="tariffs-heading" className="text-3xl sm:text-4xl font-extrabold text-text-primary max-w-3xl">{t('title')}</h1>
            <p className="mt-3 text-lg text-text-secondary max-w-2xl">{t('lead')}</p>
          </div>
        </AnimateOnScroll>

        <div className="flex flex-wrap gap-6 items-start">
          <div className="flex-[999_1_620px] min-w-0 flex flex-col gap-4">
            {/* 1. Sphere */}
            <section className={cardBase}>
              {stepTitle(1, t('step1'), t('step1Hint'))}
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
                {catalog.niches.map(n => {
                  const on = n.id === niche.id;
                  return (
                    <button key={n.id} type="button" aria-pressed={on}
                      onClick={() => set({ niche: n.id, addons: [] })}
                      className={`flex flex-col items-start gap-2 text-left rounded-2xl p-4 border-[1.5px] transition-colors ${on ? 'border-primary bg-primary-light shadow-[inset_0_0_0_1px_var(--color-primary)]' : 'border-border bg-white hover:border-secondary'}`}>
                      <span className={`w-10 h-10 rounded-xl inline-flex items-center justify-center ${on ? 'bg-primary text-white' : 'bg-primary-light text-primary'}`}><NicheIcon name={n.icon} /></span>
                      <span className="font-bold text-[15px] leading-snug">{n.name}</span>
                      <span className="text-[13px] text-text-secondary leading-snug">{n.example}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Package */}
            <section className={cardBase}>
              {stepTitle(2, t('step2'), t('step2Hint'))}
              <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
                {catalog.packages.map(p => {
                  const on = p.id === choice.pkg;
                  const np = niche.packages[p.id];
                  return (
                    <div key={p.id} className={`flex flex-col gap-2 rounded-2xl p-5 bg-white border-[1.5px] ${on ? 'border-primary shadow-[inset_0_0_0_1px_var(--color-primary)]' : 'border-border'}`}>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="text-[22px] font-extrabold">{p.name}</h3>
                        {p.badge && <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-dark text-white">{p.badge}</span>}
                      </div>
                      <p className="text-sm text-text-secondary min-h-[42px]">{np.for}</p>
                      <div className="flex items-baseline gap-1.5 mt-1">
                        <span className="text-[34px] font-extrabold tracking-tight leading-none">{money(p.price * factor)}</span>
                        <span className="text-sm text-text-secondary">/ {t('month')}</span>
                      </div>
                      <div className="text-[12.5px] text-text-secondary">{yearly ? t('perYearNote') : t('perMonthNote')}</div>
                      <div className="text-[13.5px] font-semibold text-primary bg-primary-light rounded-lg px-2.5 py-2">
                        {t('inPackage', { users: users(p.users), locs: locs(p.locations) })}
                      </div>
                      <ul className="flex flex-col gap-2 my-1 flex-1">
                        {np.points.map((x, i) => <li key={i} className="flex gap-2 text-sm"><Check /><span>{x}</span></li>)}
                      </ul>
                      <button type="button" aria-pressed={on} onClick={() => set({ pkg: p.id })}
                        className={`w-full min-h-11 rounded-xl font-semibold border-[1.5px] ${on ? 'bg-primary border-primary text-white' : 'bg-white border-primary text-primary hover:bg-primary-light'}`}>
                        {on ? t('chosen') : t('choose', { name: p.name })}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 3. Team and locations */}
            <section className={cardBase}>
              {stepTitle(3, t('step3'), t('step3Hint'))}
              <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
                {([
                  ['users', t('usersLabel'), t('usersHint'), choice.users, 999, cur.pkg.users, catalog.extraUserPrice, cur.extraUsers, users],
                  ['locations', t('locationsLabel'), t('locationsHint'), choice.locations, 50, cur.pkg.locations, catalog.extraLocationPrice, cur.extraLocations, locs],
                ] as const).map(([key, label, hintText, value, max, inc, price, extra, word]) => (
                  <div key={key} className="flex flex-col gap-2">
                    <span className="font-bold text-[15px]">{label}</span>
                    <p className="text-[13px] text-text-secondary min-h-[38px]">{hintText}</p>
                    <Stepper value={value} min={1} max={max} onChange={(v) => set({ [key]: v } as Partial<TariffChoice>)} label={label}
                      less={t('less', { what: label })} more={t('more', { what: label })} />
                    <p className="text-[13.5px] text-primary font-medium">
                      {extra > 0
                        ? t('extraNote', { inc, n: extra, price: money(price), sum: money(extra * price) })
                        : t('upToNote', { what: word(inc) })}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* 4. Add-on modules */}
            <section className={cardBase}>
              {stepTitle(4, t('step4'), t('step4Hint'))}
              <div className="flex flex-col gap-2.5">
                {addonRows.map(({ m, s, rec }) => {
                  const on = s === 'add' && choice.addons.includes(m.id);
                  const active = on || (s === 'counter' && marketsShown > cur.marketsIn);
                  return (
                    <div key={m.id} className={`flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-3.5 rounded-xl border-[1.5px] ${s === 'inc' ? 'bg-slate-50 border-border' : active ? 'border-primary bg-primary-light/50' : 'border-border bg-white'}`}>
                      <div className="flex-[1_1_300px] min-w-0">
                        <div className="flex items-center gap-2 flex-wrap font-bold text-[15px]">
                          <span>{m.name}</span>
                          {rec && <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-900">{t('recommended')}</span>}
                        </div>
                        <div className="mt-0.5 text-[13px] text-text-secondary">{m.desc}</div>
                      </div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        {s === 'inc' && (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold text-sm min-h-11">
                            <Check />{m.perUnit ? t('allIncluded', { count: catalog.maxMarketplaces }) : t('included')}
                          </span>
                        )}
                        {s === 'add' && (
                          <>
                            <span className="font-semibold text-sm whitespace-nowrap">+{money((m.price || 0) * factor)} / {t('month')}</span>
                            <button type="button" aria-pressed={on} aria-label={on ? t('removeModule', { name: m.name }) : t('addModule', { name: m.name })}
                              onClick={() => set({ addons: on ? choice.addons.filter(x => x !== m.id) : [...choice.addons, m.id] })}
                              className="inline-flex items-center justify-center w-[60px] min-h-11">
                              <span className={`relative block w-12 h-[26px] rounded-full transition-colors ${on ? 'bg-primary' : 'bg-slate-500'}`}>
                                <span className={`absolute top-[3px] w-5 h-5 rounded-full bg-white shadow transition-[left] ${on ? 'left-[25px]' : 'left-[3px]'}`} />
                              </span>
                            </button>
                          </>
                        )}
                        {s === 'counter' && (
                          <div className="flex items-center gap-3 flex-wrap">
                            <span className="text-[13px] text-text-secondary max-w-[230px]">
                              {cur.marketsIn > 0
                                ? t('marketsIncl', { n: cur.marketsIn, price: money((m.price || 0) * factor) })
                                : t('marketsEach', { price: money((m.price || 0) * factor) })}
                            </span>
                            <Stepper value={marketsShown} min={cur.marketsIn} max={catalog.maxMarketplaces}
                              onChange={(v) => set({ markets: v })} label={m.name} less={t('less', { what: m.name })} more={t('more', { what: m.name })} />
                          </div>
                        )}
                        {s === 'pro' && (
                          <button type="button" onClick={() => set({ pkg: 'pro' })}
                            className="min-h-11 px-3.5 rounded-xl border-[1.5px] border-dashed border-primary-dark bg-white text-primary-dark font-semibold text-[13.5px] hover:bg-slate-100">
                            {t('proOnlyChoose')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Summary */}
          <aside ref={summaryRef} className="flex-[1_1_340px] min-w-0 lg:sticky lg:top-24 scroll-mt-20" aria-label={t('yourPlan')}>
            <div className="bg-white border border-border rounded-2xl p-6 flex flex-col gap-4 shadow-[0_10px_30px_rgba(22,37,58,0.06)]">
              <div>
                <div className="text-xs font-bold tracking-wider uppercase text-text-secondary">{t('yourPlan')}</div>
                <div className="text-xl font-extrabold mt-1">{cur.pkg.name} · {niche.name}</div>
              </div>
              <div className="flex flex-col gap-3 border-t border-slate-100 pt-4">
                {cur.lines.map(l => (
                  <div key={l.id} className="flex justify-between items-start gap-3">
                    <div>
                      <div className="text-sm font-semibold">{lineLabel(l.id)}</div>
                      <div className="text-[12.5px] text-text-secondary">{lineSub(l)}</div>
                    </div>
                    <div className="text-sm font-semibold whitespace-nowrap">{money(l.amount)}</div>
                  </div>
                ))}
                {yearly && (
                  <div className="flex justify-between items-start gap-3">
                    <div>
                      <div className="text-sm font-semibold">{t('yearlyDiscountLine')}</div>
                      <div className="text-[12.5px] text-text-secondary">−{pct}%</div>
                    </div>
                    <div className="text-sm font-semibold whitespace-nowrap">−{money(cur.monthly - cur.perMonth)}</div>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-bg-alt rounded-xl">
                {(['monthly', 'yearly'] as const).map(p => (
                  <button key={p} type="button" aria-pressed={choice.period === p} onClick={() => set({ period: p })}
                    className={`min-h-11 rounded-lg text-sm font-semibold ${choice.period === p ? 'bg-white text-text-primary shadow' : 'text-text-secondary'}`}>
                    {p === 'yearly' ? t('year', { pct }) : t('monthTab')}
                  </button>
                ))}
              </div>
              <div>
                <div className="text-xs font-bold tracking-wider uppercase text-text-secondary">{t('total')}</div>
                <div className="flex items-baseline gap-1.5 mt-1.5">
                  <span className="text-[42px] font-extrabold tracking-tight leading-none">{money(cur.perMonth)}</span>
                  <span className="text-sm text-text-secondary">/ {t('month')}</span>
                </div>
                <div className="text-[13px] text-text-secondary mt-1.5">
                  {yearly
                    ? t('totalYear', { year: money(cur.yearlyTotal), save: money(cur.monthly * 12 - cur.yearlyTotal) })
                    : t('totalMonth', { price: money(cur.monthly * (1 - catalog.yearlyDiscount)) })}
                </div>
              </div>
              {hint && (
                <div className="bg-amber-50 text-amber-950 rounded-xl px-4 py-3.5 text-sm flex flex-col gap-2.5 items-start">
                  <div><strong>{hint.title}</strong> {hint.text}</div>
                  <button type="button" onClick={() => set({ pkg: 'pro' })} className="min-h-11 px-5 rounded-xl bg-primary-dark text-white font-semibold">{t('choosePro')}</button>
                </div>
              )}
              <a href={registerUrl(catalog, niche, choice)}
                className="inline-flex items-center justify-center min-h-12 rounded-xl bg-accent text-white font-semibold hover:bg-accent-hover shadow-lg shadow-accent/25">
                {t('cta')}
              </a>
              <p className="text-[12.5px] text-text-secondary -mt-1">{t('ctaNote')}</p>
              <div>
                <div className="text-xs font-bold tracking-wider uppercase text-text-secondary">{t('whatYouGet')}</div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {chips.map(c => <span key={c} className="text-[12.5px] font-medium px-2.5 py-1 rounded-full bg-primary-light text-primary">{c}</span>)}
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Notes */}
        {catalog.notes.length > 0 && (
          <div className="grid gap-4 mt-10 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
            {catalog.notes.map((x, i) => (
              <div key={i} className="bg-white border border-border rounded-2xl p-5">
                <h3 className="text-[15px] font-bold mb-1.5">{x.title}</h3>
                <p className="text-sm text-text-secondary">{x.text}</p>
              </div>
            ))}
          </div>
        )}

        {/* Basic vs Pro */}
        <div className="mt-12">
          <h2 className="text-2xl sm:text-[28px] font-extrabold">{t('compareTitle')}</h2>
          <p className="text-sm text-text-secondary mt-1.5">{t('compareLead', { niche: niche.name })}</p>
          <div className="overflow-x-auto bg-white border border-border rounded-2xl mt-5">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr>
                  <th className="text-left font-bold text-[15px] px-5 py-4">{t('colModule')}</th>
                  {catalog.packages.map(p => (
                    <th key={p.id} className={`text-left font-bold text-[15px] px-5 py-4 ${p.id === choice.pkg ? 'bg-primary-light/60 text-primary' : ''}`}>
                      {p.name} · {money(p.price)} / {t('month')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const rows: ReactNode[] = [];
                  const group = (title: string) => rows.push(
                    <tr key={`g-${title}`}><td colSpan={3} className="px-5 pt-5 pb-2 border-t border-slate-100 text-xs font-bold tracking-wider uppercase text-text-secondary bg-slate-50">{title}</td></tr>,
                  );
                  const cellCls = (pkgId: string) => `px-5 py-3.5 border-t border-slate-100 ${pkgId === choice.pkg ? 'bg-primary-light/40' : ''}`;
                  const row = (key: string, name: string, desc: string, cells: Record<string, ReactNode>) => rows.push(
                    <tr key={key}>
                      <td className="px-5 py-3.5 border-t border-slate-100">
                        <div className="font-semibold">{name}</div>
                        {desc && <div className="text-[12.5px] text-text-secondary mt-0.5">{desc}</div>}
                      </td>
                      {catalog.packages.map(p => <td key={p.id} className={cellCls(p.id)}>{cells[p.id]}</td>)}
                    </tr>,
                  );
                  const yes = (label = '') => <span className="inline-flex items-center gap-2"><Check className="text-emerald-700" /><span>{label}</span></span>;
                  const byPkg = (f: (id: TariffPackageId) => ReactNode) => Object.fromEntries(catalog.packages.map(p => [p.id, f(p.id)]));

                  group(t('groupPackage'));
                  row('u', t('rowUsers'), t('rowUsersDesc'), byPkg(id => catalog.packages.find(p => p.id === id)!.users));
                  row('xu', t('rowExtraUser'), '', byPkg(() => `${money(catalog.extraUserPrice)} / ${t('month')}`));
                  row('l', t('rowLocations'), t('rowLocationsDesc'), byPkg(id => catalog.packages.find(p => p.id === id)!.locations));
                  row('xl', t('rowExtraLocation'), '', byPkg(() => `${money(catalog.extraLocationPrice)} / ${t('month')}`));
                  group(t('groupBase'));
                  catalog.base.forEach((b, i) => row(`b${i}`, b.name, b.desc, byPkg(() => yes())));
                  group(t('groupModules'));
                  catalog.modules.forEach(m => row(m.id, m.name, m.desc, byPkg((id) => {
                    if (m.perUnit) {
                      const n = niche.packages[id].marketplaces;
                      return n >= catalog.maxMarketplaces ? yes(t('cmpAll', { count: n }))
                        : n > 0 ? yes(t('cmpSome', { n, price: money(m.price || 0) }))
                        : `+${money(m.price || 0)} / ${t('month')} ${t('cmpEach')}`;
                    }
                    const s = statusOf(m.id, id);
                    return s === 'inc' ? yes() : s === 'pro' ? <span className="text-[13px] text-text-secondary">{t('onlyPro')}</span> : `+${money(m.price || 0)} / ${t('month')}`;
                  })));
                  return rows;
                })()}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* The phone's bar with the total */}
      <div aria-hidden={!bar}
        className={`lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-border shadow-[0_-8px_24px_rgba(22,37,58,0.08)] px-4 py-3 flex items-center justify-between gap-3 transition-transform duration-200 ${bar ? 'translate-y-0' : 'translate-y-full'}`}>
        <button type="button" tabIndex={bar ? 0 : -1} className="text-left min-h-11"
          onClick={() => summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          <span className="block text-xs font-bold tracking-wider uppercase text-text-secondary">{t('yourPlan')} · {cur.pkg.name}</span>
          <span className="text-xl font-extrabold">{money(cur.perMonth)}</span>
          <span className="text-sm text-text-secondary"> / {t('month')}</span>
        </button>
        <a href={registerUrl(catalog, niche, choice)} tabIndex={bar ? 0 : -1}
          className="inline-flex items-center justify-center min-h-11 px-4 rounded-xl bg-accent text-white font-semibold text-sm hover:bg-accent-hover">
          {t('ctaShort')}
        </a>
      </div>
    </section>
  );
}
