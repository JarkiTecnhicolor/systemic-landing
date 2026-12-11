// Tariffs on the site (owner, 11.12.2026): managed in the admin panel, sold
// here, used in the CRM — one catalog for all three, kept by the CRM
// (customer-cards api/_lib/tariffCatalog.js, served by api/public/tariffs).
// The page reads it on the server and keeps it a couple of minutes; the
// calculator counts the sum with the same rules as the CRM's checkout
// (quoteTariff there), so the sum here is the sum the client will pay.
import { APP_URL, REGISTER_URL } from './constants';

export type TariffModule = {
  id: string;
  name: string;
  desc: string;
  price: number | null;
  proOnly: boolean;
  perUnit: boolean;
};

export type TariffPackageId = 'basic' | 'pro';

export type TariffPackage = {
  id: TariffPackageId;
  name: string;
  price: number;
  users: number;
  locations: number;
  badge: string;
};

export type NichePackage = {
  includes: string[];
  marketplaces: number;
  for: string;
  points: string[];
};

export type TariffNiche = {
  id: string;
  icon: string;
  name: string;
  example: string;
  recommended: string[];
  packages: Record<TariffPackageId, NichePackage>;
};

export type TariffCatalog = {
  published: boolean;
  currency: string;
  yearlyDiscount: number;
  extraUserPrice: number;
  extraLocationPrice: number;
  proHintGap: number;
  maxMarketplaces: number;
  packages: TariffPackage[];
  modules: TariffModule[];
  base: { name: string; desc: string }[];
  notes: { title: string; text: string }[];
  niches: TariffNiche[];
};

/** The catalog from the CRM, or null (the page then shows its old plan cards). */
export async function fetchTariffs(locale: string): Promise<TariffCatalog | null> {
  // TARIFFS_API_URL: another CRM to read from (a dev deployment, a local mock).
  const base = process.env.TARIFFS_API_URL || APP_URL;
  try {
    const res = await fetch(`${base}/api/public/tariffs?lang=${locale === 'uk' ? 'uk' : 'en'}`, {
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.niches) || !data.niches.length) return null;
    return data as TariffCatalog;
  } catch {
    return null;
  }
}

const SIGNS: Record<string, string> = { UAH: '₴', EUR: '€', USD: '$' };

/**
 * «1 320 ₴». By hand, not Intl: the server's and the browser's ICU may space
 * numbers differently, and React then says the page doesn't match.
 */
export function formatMoney(v: number, currency = 'UAH') {
  const n = Math.round(v);
  const digits = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${n < 0 ? '−' : ''}${digits} ${SIGNS[currency] || currency}`;
}

export type TariffChoice = {
  niche: string;
  pkg: TariffPackageId;
  users: number;
  locations: number;
  markets: number; // in total: the package's plus the bought ones
  addons: string[];
  period: 'monthly' | 'yearly';
};

export type QuoteLine = { id: string; qty: number; unit: number; amount: number };

/**
 * The CRM's quoteTariff for one sphere: package + users and locations past
 * it + marketplaces past it + add-on modules; a year is 12 months less the
 * yearly discount, on everything.
 */
export function quote(catalog: TariffCatalog, niche: TariffNiche, choice: TariffChoice, pkgId: TariffPackageId = choice.pkg) {
  const pkg = catalog.packages.find(p => p.id === pkgId)!;
  const np = niche.packages[pkgId];
  const included = new Set(np.includes);
  const byId = (id: string) => catalog.modules.find(m => m.id === id);
  const addons = catalog.modules
    .filter(m => choice.addons.includes(m.id) && !included.has(m.id) && !m.perUnit && !(m.proOnly && pkgId !== 'pro'))
    .map(m => m.id);
  const extraUsers = Math.max(0, choice.users - pkg.users);
  const extraLocations = Math.max(0, choice.locations - pkg.locations);
  const marketsIn = Math.min(np.marketplaces, catalog.maxMarketplaces);
  const extraMarketplaces = Math.max(0, Math.min(choice.markets, catalog.maxMarketplaces) - marketsIn);

  const lines: QuoteLine[] = [{ id: `package:${pkgId}`, qty: 1, unit: pkg.price, amount: pkg.price }];
  if (extraUsers) lines.push({ id: 'extraUsers', qty: extraUsers, unit: catalog.extraUserPrice, amount: extraUsers * catalog.extraUserPrice });
  if (extraLocations) lines.push({ id: 'extraLocations', qty: extraLocations, unit: catalog.extraLocationPrice, amount: extraLocations * catalog.extraLocationPrice });
  const marketPrice = byId('market')?.price ?? 0;
  if (extraMarketplaces) lines.push({ id: 'extraMarketplaces', qty: extraMarketplaces, unit: marketPrice, amount: extraMarketplaces * marketPrice });
  for (const id of addons) {
    const unit = byId(id)?.price ?? 0;
    lines.push({ id: `module:${id}`, qty: 1, unit, amount: unit });
  }
  const monthly = lines.reduce((s, l) => s + l.amount, 0);
  const yearlyTotal = Math.round(monthly * 12 * (1 - catalog.yearlyDiscount));
  return {
    pkg, np, included, addons, marketsIn, extraUsers, extraLocations, extraMarketplaces, lines, monthly,
    yearlyTotal,
    // What a month costs in the chosen period.
    perMonth: choice.period === 'yearly' ? yearlyTotal / 12 : monthly,
  };
}

/**
 * «Спробувати 7 днів безкоштовно»: registration in the CRM with the plan
 * put together here (LoginPage.siteTariffChoice there).
 */
export function registerUrl(catalog: TariffCatalog, niche: TariffNiche, choice: TariffChoice) {
  const q = quote(catalog, niche, choice);
  const p = new URLSearchParams({
    pkg: choice.pkg,
    xu: String(q.extraUsers),
    xl: String(q.extraLocations),
    xm: String(q.extraMarketplaces),
    addons: q.addons.join(','),
    period: choice.period,
    niche: niche.id,
  });
  return `${REGISTER_URL}&${p.toString()}`;
}
