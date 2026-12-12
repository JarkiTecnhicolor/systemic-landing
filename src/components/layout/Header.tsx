'use client';

import { useState, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import Button from '../ui/Button';
import LocaleSwitcher from './LocaleSwitcher';
import MobileMenu from './MobileMenu';
import { APP_URL, REGISTER_URL } from '../../lib/constants';

/**
 * `solid` — for pages without the dark hero (pricing, legal): the header is
 * white with dark text from the top, and the menu leads back to the home
 * page's sections and to /pricing (their anchors are not on these pages).
 */
export default function Header({ solid = false }: { solid?: boolean }) {
  const t = useTranslations('nav');
  const locale = useLocale();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    // Functional setState avoids triggering a render when the value hasn't
    // actually crossed the threshold — every scroll tick was re-rendering
    // <Header> + the (possibly mounted) <MobileMenu> on iOS, which made
    // touches feel sluggish. passive:true is also critical on iOS — without
    // it, the event blocks the rendering pipeline.
    const onScroll = () => {
      const next = window.scrollY > 20;
      setScrolled(prev => prev === next ? prev : next);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // A light page under the header: dark text from the start.
  const light = solid || scrolled;
  const home = `/${locale}`;
  const navLinks = solid
    ? [
      { label: t('features'), href: `${home}#features` },
      { label: t('pricing'), href: `${home}/pricing` },
      { label: t('faq'), href: `${home}#faq` },
    ]
    : [
      { label: t('features'), href: '#features' },
      { label: t('pricing'), href: '#pricing' },
      { label: t('faq'), href: '#faq' },
    ];

  return (
    <>
      <header className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${light ? 'bg-white shadow-sm' : 'bg-transparent'}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <a href={solid ? home : '#'} className="flex items-center gap-2">
              <img src="/images/logo.png" alt="Systemic" className="h-8 w-8 rounded-lg" />
              <img
                src="/images/logo-text.png"
                alt="Systemic"
                className={`h-5 transition-all ${light ? 'brightness-0' : 'brightness-0 invert'}`}
              />
            </a>

            <nav aria-label="Main navigation" className="hidden md:flex items-center gap-8">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-medium transition-colors hover:text-accent ${light ? 'text-text-secondary' : 'text-white/80 hover:text-white'}`}
                >
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="hidden md:flex items-center gap-4">
              <LocaleSwitcher scrolled={light} />
              <a
                href={APP_URL}
                className={`text-sm font-medium transition-colors ${light ? 'text-text-secondary hover:text-primary' : 'text-white/80 hover:text-white'}`}
              >
                {t('login')}
              </a>
              <Button href={REGISTER_URL} size="sm">
                {t('tryFree')}
              </Button>
            </div>

            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className={`md:hidden p-2 cursor-pointer ${light ? 'text-text-primary' : 'text-white'}`}
              style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <MobileMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} navLinks={navLinks} />
    </>
  );
}
