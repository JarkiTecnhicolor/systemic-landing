# Systemic Landing — Project Instructions

## Stack
- Next.js 16, React 19, TypeScript, Tailwind CSS 4
- i18n: next-intl (uk default + en, es, fr, it, pl)
- Deploy: Vercel (systemic-landing.vercel.app)
- Repo: github.com/JarkiTecnhicolor/systemic-landing

## Structure
- `messages/{uk,en,es,fr,it,pl}.json` — all content (6 languages)
- `src/components/landing/` — 9 section components
- `src/components/layout/` — Header, Footer, LocaleSwitcher, MobileMenu
- `src/components/ui/` — Button, Badge, Accordion, FeatureCard, AnimateOnScroll
- `src/app/[locale]/page.tsx` — main landing page
- `src/app/[locale]/pricing/page.tsx` — pricing page

## Brand colors (from CRM)
- Primary: #1D546D (teal), Dark: #061E29 (navy)
- Accent: #6366F1 (indigo), Hover: #4F46E5
- Font: Inter

## Rules
- No database, no client-side API calls. One exception (owner, 11.12.2026): the tariff catalog is read on the server from the CRM's public endpoint `GET {APP_URL}/api/public/tariffs?lang=uk|en` (`src/lib/tariffs.ts`, cached 2 min, 5 s timeout). If it fails, the pages fall back to the old plan cards — never break a page because the CRM is down.
- Tariff constructor: `/pricing` shows `TariffCalculator` when the catalog is published in the admin panel, or with `?preview=1` before that; the home page shows `TariffTeaser` once published. Catalog texts (packages, modules, spheres) come from the CRM in uk or en (other languages get en); texts around them live in messages → `tariffs`. The sphere chosen here goes to registration as `niche` (the CRM shows the same sphere cards there).
- All text content lives in messages/*.json, not hardcoded
- All 6 languages must stay in sync
