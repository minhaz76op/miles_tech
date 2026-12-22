import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, ShieldCheck, Truck, CreditCard } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { OFFICIAL_FACEBOOK_URL } from '../../utils/checkoutMath';
import { MT_EASE_OUT } from '../motion/MotionPrimitives';
import '../../styles/milesLanding.css';

interface MilesTechLandingProps {
  onExploreCatalog: () => void;
}

interface LenisInstance {
  raf: (time: number) => void;
  scrollTo: (target: number | HTMLElement | string, opts?: { offset?: number }) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    Lenis?: new (opts?: {
      lerp?: number;
      wheelMultiplier?: number;
      smoothWheel?: boolean;
    }) => LenisInstance;
  }
}

const FEATURED_BRANDS = [
  'Soundcore',
  'SoundPEATS',
  'Edifier',
  'Baseus',
  'UGREEN',
  'QCY',
  'Haylou',
  'CMF',
] as const;

const STRICT_FOUR_CATEGORIES = [
  {
    id: 'audio',
    num: '/01',
    titleEn: 'Wireless Earbuds',
    titleBn: 'ওয়্যারলেস ইয়ারবাডস',
    descEn: 'Adaptive ANC, LDAC audio and crisp call clarity from top audio brands.',
    descBn: 'শীর্ষ অডিও ব্র্যান্ডের অ্যাডাপ্টিভ ANC, LDAC সাউন্ড এবং পরিষ্কার কল কোয়ালিটি।',
    image: '/assets/landing/cat-earbuds.webp',
    route: '/search?category=audio',
  },
  {
    id: 'smartglasses',
    num: '/02',
    titleEn: 'Smart Glasses',
    titleBn: 'স্মার্ট গ্লাস',
    descEn: 'Open-ear directional sound and UV400 polarized lenses in ultralight frames.',
    descBn: 'হালকা ফ্রেমে ওপেন-ইয়ার অডিও ও UV400 পোলারাইজড লেন্স।',
    image: '/assets/landing/cat-smartglasses.webp',
    route: '/search?category=smartglasses',
  },
  {
    id: 'wearables',
    num: '/03',
    titleEn: 'Smartwatches',
    titleBn: 'স্মার্টওয়াচ',
    descEn: 'AMOLED displays, health tracking and long battery life built for daily wear.',
    descBn: 'প্রতিদিনের ব্যবহারে AMOLED ডিসপ্লে, হেলথ ট্র্যাকিং ও দীর্ঘ ব্যাটারি লাইফ।',
    image: '/assets/landing/cat-smartwatches.webp',
    route: '/search?category=wearables',
  },
  {
    id: 'powerbanks',
    num: '/04',
    titleEn: 'Power Banks',
    titleBn: 'পাওয়ার ব্যাংক',
    descEn: 'High-speed PD charging and compact cells ready for travel and work.',
    descBn: 'ভ্রমণ ও কাজের জন্য হাই-স্পিড PD চার্জিং এবং কমপ্যাক্ট পাওয়ার সেল।',
    image: '/assets/landing/cat-powerbanks.webp',
    route: '/search?category=powerbanks',
  },
] as const;

const ArrowSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M5 12h13M13 6l6 6-6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const MilesTechLanding: React.FC<MilesTechLandingProps> = ({
  onExploreCatalog,
}) => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { isBangla, isDark } = useStore();

  const marqueeTrackRef = useRef<HTMLDivElement | null>(null);
  const [activeTouchCard, setActiveTouchCard] = useState<number | null>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let marqueeOffset = 0;
    let marqueeSetWidth = 0;
    const measureMarquee = () => {
      const track = marqueeTrackRef.current;
      if (!track) return;
      const first = track.children[0] as HTMLElement | undefined;
      const nextSet = track.children[FEATURED_BRANDS.length] as HTMLElement | undefined;
      if (first && nextSet) {
        marqueeSetWidth = nextSet.offsetLeft - first.offsetLeft;
      }
    };
    measureMarquee();
    window.addEventListener('resize', measureMarquee, { passive: true });

    let lenis: LenisInstance | null = null;
    if (!reducedMotion && typeof window.Lenis === 'function') {
      lenis = new window.Lenis({
        lerp: 0.067,
        wheelMultiplier: 1,
        smoothWheel: true,
      });
    }

    let rafId = 0;
    let lastTime = performance.now();

    const raf = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (lenis) lenis.raf(now);

      if (!reducedMotion && marqueeSetWidth > 0 && marqueeTrackRef.current) {
        marqueeOffset += 72 * dt;
        if (marqueeOffset >= marqueeSetWidth) {
          marqueeOffset -= marqueeSetWidth;
        }
        marqueeTrackRef.current.style.transform = `translate3d(${(-marqueeOffset).toFixed(2)}px, 0, 0)`;
      }

      rafId = requestAnimationFrame(raf);
    };

    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureMarquee);
      if (lenis) lenis.destroy();
    };
  }, []);

  const handleCardActivate = (index: number, route: string) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: none)').matches &&
      activeTouchCard !== index
    ) {
      setActiveTouchCard(index);
      return;
    }
    navigate(route);
  };

  return (
    <div
      className="mt-editorial"
      data-mt-theme={isDark ? 'dark' : 'light'}
    >
      <div className="mx-auto max-w-7xl space-y-6 px-4 pt-5 sm:space-y-8 sm:px-6 md:pt-7 lg:px-8">
        {/* =====================================================================
            SECTION 1: HIGH-CONTRAST DARK EDITORIAL HERO
            ===================================================================== */}
        <section
          aria-label="Flagship Hardware Showcase"
          className="mt-editorial-panel overflow-hidden rounded-[28px] p-5 sm:p-8 lg:p-10"
        >
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Editorial Floating Hardware Visual */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: MT_EASE_OUT }}
              className="mt-hero-stage relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[22px] p-6 sm:aspect-[16/11] lg:col-span-6 lg:aspect-square lg:p-10"
            >
              <img
                src="/assets/landing/hero-headphones.webp"
                alt={
                  isBangla
                    ? 'Miles TECH ফ্ল্যাগশিপ ওয়্যারলেস হার্ডওয়্যার'
                    : 'Miles TECH Flagship Wireless Hardware'
                }
                decoding="async"
                fetchPriority="high"
                className="mt-hero-float h-full w-full max-w-[440px] object-contain select-none"
              />
            </motion.div>

            {/* Editorial Copy & Balanced CTAs */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: MT_EASE_OUT }}
              className="flex flex-col justify-center lg:col-span-6"
            >
              <div className="flex items-center gap-2.5 text-xs font-semibold tracking-[0.16em] text-[#64748B] uppercase dark:text-zinc-400">
                <span className="font-mono-tech text-[#E8262B]">/</span>
                <span>
                  {isBangla
                    ? 'ফ্ল্যাগশিপ গ্যাজেট · বাংলাদেশ'
                    : 'Flagship Hardware · Bangladesh'}
                </span>
              </div>

              <h1
                aria-label={
                  isBangla ? 'খাঁটি সাউন্ড, প্রতিদিনের টেক।' : 'Pure Sound, Everyday Tech.'
                }
                className="mt-4 text-4xl font-medium leading-[1.08] tracking-[-0.04em] text-[#09090B] sm:text-5xl lg:text-[3.75rem] dark:text-white"
              >
                <span className="block">
                  {isBangla ? 'খাঁটি সাউন্ড,' : 'Pure Sound,'}
                </span>
                <span className="mt-1.5 flex items-center gap-3">
                  <svg
                    className="h-10 w-10 shrink-0 sm:h-12 sm:w-12 lg:h-14 lg:w-14"
                    viewBox="0 0 75 80"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="mtEdSlabBot" x1="2" y1="58" x2="73" y2="58" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#262934" />
                        <stop offset="100%" stopColor="#14151a" />
                      </linearGradient>
                      <linearGradient id="mtEdSlabMid" x1="2" y1="42" x2="73" y2="42" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#e5e7eb" />
                        <stop offset="100%" stopColor="#cbd5e1" />
                      </linearGradient>
                      <linearGradient id="mtEdSlabTop" x1="2" y1="22" x2="73" y2="22" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#f43f5e" />
                        <stop offset="100%" stopColor="#e8262b" />
                      </linearGradient>
                    </defs>
                    <polygon points="2,58 37.5,72 73,58 73,64 37.5,78 2,64" fill="#0d0e12" />
                    <polygon points="37.5,44 73,58 37.5,72 2,58" fill="url(#mtEdSlabBot)" />
                    <polygon points="2,42 37.5,56 73,42 73,48 37.5,62 2,48" fill="#94a3b8" />
                    <polygon points="37.5,28 73,42 37.5,56 2,42" fill="url(#mtEdSlabMid)" />
                    <polygon points="2,22 37.5,36 73,22 73,28 37.5,42 2,28" fill="#be123c" />
                    <polygon points="37.5,8 73,22 37.5,36 2,22" fill="url(#mtEdSlabTop)" />
                  </svg>
                  <span>{isBangla ? 'প্রতিদিনের টেক।' : 'Everyday Tech.'}</span>
                </span>
              </h1>

              <p className="mt-5 max-w-lg text-base leading-relaxed text-[#475569] sm:text-lg dark:text-zinc-400">
                {isBangla
                  ? 'Miles TECH নিয়ে আসছে অরিজিনাল ওয়্যারলেস ইয়ারবাডস, স্মার্টওয়াচ, স্মার্ট গ্লাস এবং ফাস্ট পাওয়ার ব্যাংক—প্রতিদিনের নির্ভরযোগ্য পারফরম্যান্সের জন্য।'
                  : 'Miles TECH delivers authentic wireless earbuds, smartwatches, smart glasses and fast power banks built for everyday performance.'}
              </p>

              {/* Balanced Primary & Secondary CTAs */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onExploreCatalog}
                  className="mt-btn-crimson inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full px-6 text-sm font-semibold"
                >
                  <span>{isBangla ? 'সব গ্যাজেট দেখুন' : 'Shop Flagship Gear'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <a
                  href={OFFICIAL_FACEBOOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-5 text-sm font-semibold text-[#09090B] transition-all hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white dark:hover:border-[#E8262B]/70 dark:hover:bg-white/[0.08]"
                >
                  <span>
                    {isBangla ? 'ফেসবুকে মেসেজ দিন' : 'Message on Facebook'}
                  </span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>

              {/* Quiet Factual Hardware Assurances (Zero Demo Stats) */}
              <div className="mt-9 grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-6 text-xs sm:grid-cols-3 dark:border-white/[0.08]">
                <div className="flex items-center gap-2 text-[#475569] dark:text-zinc-300">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#E8262B]" />
                  <span>{isBangla ? 'অফিশিয়াল ওয়ারেন্টি' : 'Official Warranty'}</span>
                </div>
                <div className="flex items-center gap-2 text-[#475569] dark:text-zinc-300">
                  <Truck className="h-4 w-4 shrink-0 text-[#E8262B]" />
                  <span>{isBangla ? 'সারা বাংলাদেশে ডেলিভারি' : 'Express Delivery BD'}</span>
                </div>
                <div className="flex items-center gap-2 text-[#475569] dark:text-zinc-300">
                  <CreditCard className="h-4 w-4 shrink-0 text-[#E8262B]" />
                  <span>{isBangla ? 'স্বচ্ছ ৳ মূল্য ও COD' : 'Transparent ৳ & COD'}</span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 2: TRUSTED BRANDS MARQUEE
            ===================================================================== */}
        <section
          id="partners"
          aria-labelledby="mtPartnersHeading"
          className="mt-editorial-panel overflow-hidden rounded-[28px] px-5 py-8 sm:px-8 sm:py-10 lg:px-10"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 sm:flex-row sm:items-end dark:border-white/[0.08]">
            <div>
              <h2
                id="mtPartnersHeading"
                className="text-2xl font-medium tracking-[-0.03em] text-[#09090B] sm:text-4xl dark:text-white"
              >
                {isBangla ? 'বিশ্বস্ত ব্র্যান্ডসমূহ' : 'Trusted Brands'}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#475569] dark:text-zinc-400">
                {isBangla
                  ? 'বিশ্বসেরা টেক ব্র্যান্ডের আসল অডিও ও ওয়্যারেবল গ্যাজেট—অফিশিয়াল ওয়ারেন্টি ও সঠিক ৳ মূল্যে।'
                  : 'We curate genuine audio and wearable hardware from global tech leaders with official warranty support and sharp ৳ pricing in Bangladesh.'}
              </p>
            </div>

            <button
              type="button"
              id="contact"
              onClick={onExploreCatalog}
              className="inline-flex shrink-0 cursor-pointer items-center gap-2.5 self-start text-sm font-semibold text-[#09090B] transition-colors hover:text-[#E8262B] sm:self-end dark:text-white dark:hover:text-[#E8262B]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#09090B] text-white dark:bg-white dark:text-[#070709]">
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
              <span>{isBangla ? 'স্টোর দেখুন' : 'Explore Store'}</span>
            </button>
          </div>

          <div className="mt-marquee-viewport mt-7" aria-label="Featured partner brands">
            <div ref={marqueeTrackRef} className="mt-marquee-track">
              {[0, 1, 2].map((setIdx) =>
                FEATURED_BRANDS.map((brand) => (
                  <button
                    key={`${setIdx}-${brand}`}
                    type="button"
                    aria-hidden={setIdx > 0 ? 'true' : undefined}
                    tabIndex={setIdx > 0 ? -1 : 0}
                    onClick={() => navigate(`/search?brand=${encodeURIComponent(brand)}`)}
                    className="mt-brand-tile flex h-24 w-44 shrink-0 cursor-pointer items-center justify-center rounded-2xl px-4 sm:h-28 sm:w-52"
                  >
                    <span className="text-xl font-medium tracking-[-0.02em] text-[#09090B] sm:text-2xl dark:text-[#eceaf4]">
                      {brand}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 3: STRICT 4-CATEGORY SHOWCASE ("What are you looking for?")
            ===================================================================== */}
        <section
          id="services"
          aria-labelledby="mtServicesHeading"
          className="mt-editorial-panel overflow-hidden rounded-[28px] px-5 py-8 sm:px-8 sm:py-10 lg:px-10"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 sm:flex-row sm:items-end dark:border-white/[0.08]">
            <div>
              <h2
                id="mtServicesHeading"
                className="text-2xl font-medium tracking-[-0.03em] text-[#09090B] sm:text-4xl dark:text-white"
              >
                {isBangla ? 'আপনি কী খুঁজছেন?' : 'What are you looking for?'}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#475569] dark:text-zinc-400">
                {isBangla
                  ? 'অ্যাক্টিভ নয়েজ-ক্যানসেলিং ইয়ারবাডস, স্মার্ট গ্লাস, স্মার্টওয়াচ ও হাই-ওয়াট পাওয়ার ব্যাংক—স্পষ্ট স্পেসিফিকেশন ও স্বচ্ছ ৳ মূল্যে।'
                  : 'From active noise-cancelling earbuds and smart glasses to everyday smartwatches and high-wattage power banks—verified hardware with clean specs and transparent ৳ pricing.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/search')}
              className="inline-flex shrink-0 cursor-pointer items-center gap-2.5 self-start text-sm font-semibold text-[#09090B] transition-colors hover:text-[#E8262B] sm:self-end dark:text-white dark:hover:text-[#E8262B]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#09090B] text-white dark:bg-white dark:text-[#070709]">
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
              <span>{isBangla ? 'সব প্রোডাক্ট দেখুন' : 'View All Products'}</span>
            </button>
          </div>

          {/* Strict 4-Card Grid: 01 Wireless Earbuds, 02 Smart Glasses, 03 Smartwatches, 04 Power Banks */}
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {STRICT_FOUR_CATEGORIES.map((cat, idx) => {
              const title = isBangla ? cat.titleBn : cat.titleEn;
              const desc = isBangla ? cat.descBn : cat.descEn;
              return (
                <article
                  key={cat.id}
                  tabIndex={0}
                  onClick={() => handleCardActivate(idx, cat.route)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(cat.route);
                    }
                  }}
                  aria-label={`${title} — ${isBangla ? 'এখনই কিনুন' : 'Shop now'}`}
                  className={`mt-cat-card${activeTouchCard === idx ? ' on' : ''}`}
                >
                  {/* Base Dark Surface Face */}
                  <div className="mt-cat-face mt-cat-base">
                    <div className="mt-cat-num">{cat.num}</div>
                    <h3 className="mt-cat-title">{title}</h3>
                    <span className="mt-cat-cta" aria-hidden="true">
                      <span className="mt-cat-cta-circle">
                        <ArrowSvg />
                      </span>
                      <span>{isBangla ? 'এখনই কিনুন' : 'Shop now'}</span>
                    </span>
                  </div>

                  {/* Crimson #e8262b Hover Crossfade Face */}
                  <div className="mt-cat-face mt-cat-fill" aria-hidden="true">
                    <div className="mt-cat-num">{cat.num}</div>
                    <h3 className="mt-cat-title">{title}</h3>
                    <p className="mt-cat-desc">{desc}</p>
                    <span className="mt-cat-cta">
                      <span className="mt-cat-cta-circle">
                        <ArrowSvg />
                      </span>
                      <span>{isBangla ? 'এখনই কিনুন' : 'Shop now'}</span>
                    </span>
                  </div>

                  {/* Floating Transparent Studio Hardware Render */}
                  <div className="mt-cat-media" aria-hidden="true">
                    <img src={cat.image} alt="" decoding="async" />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
