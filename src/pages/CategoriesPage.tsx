import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isCategoryEquivalent } from '../utils/checkoutMath';
import { formatNumberLocalized } from '../utils/priceFormatter';
import {
  MT_SPRING_SMOOTH,
  MT_SPRING_SNAPPY,
  MT_STAGGER_CONTAINER,
  MT_STAGGER_ITEM,
} from '../components/motion/MotionPrimitives';
import { TransparentProductImage } from '../components/product/TransparentProductImage';

const CATEGORY_SPEC_META: Record<
  string,
  { subtitleEn: string; subtitleBn: string; specsEn: string[]; specsBn: string[] }
> = {
  audio: {
    subtitleEn: 'Hybrid ANC & low-latency wireless audio',
    subtitleBn: 'হাইব্রিড ANC ও লো-ল্যাটেন্সি ওয়্যারলেস অডিও',
    specsEn: ['ANC 45dB+', '12mm Drivers', 'BT 5.4'],
    specsBn: ['ANC 45dB+', '১২mm ড্রাইভার', 'BT 5.4'],
  },
  smartglasses: {
    subtitleEn: 'Open-ear directional sound in ultralight frames',
    subtitleBn: 'হালকা ফ্রেমে ওপেন-ইয়ার ডিরেকশনাল সাউন্ড',
    specsEn: ['Open-Ear Audio', 'UV400 Polarized', 'TR90 Frame'],
    specsBn: ['ওপেন-ইয়ার অডিও', 'UV400 পোলারাইজড', 'TR90 ফ্রেম'],
  },
  wearables: {
    subtitleEn: 'AMOLED displays with Bluetooth calling & health tracking',
    subtitleBn: 'অ্যামোলেড ডিসপ্লে, ব্লুটুথ কলিং ও হেলথ ট্র্যাকিং',
    specsEn: ['AMOLED AOD', 'BT Calling', '5ATM / IP68'],
    specsBn: ['AMOLED AOD', 'ব্লুটুথ কলিং', '5ATM / IP68'],
  },
  powerbanks: {
    subtitleEn: 'High-wattage PD & GaN portable power banks',
    subtitleBn: 'হাই-ওয়াটেজ PD ও GaN পোর্টেবল পাওয়ার ব্যাংক',
    specsEn: ['20,000mAh', '65W PD / GaN', 'Dual USB-C'],
    specsBn: ['২০,০০০mAh', '৬৫W PD / GaN', 'ডুয়াল USB-C'],
  },
};

export const CategoriesPage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { isBangla, categories, products } = useStore();

  return (
    <div className="pb-16 md:pb-8">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 md:pt-12 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[#09090B] sm:text-4xl dark:text-white">
              {isBangla ? 'হার্ডওয়্যার লাইনআপ' : 'Hardware Lineup'}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[#64748B] dark:text-zinc-400">
              {isBangla
                ? 'আমাদের চারটি কমপ্যাক্ট স্মার্ট গ্যাজেট ক্যাটাগরি নির্বাচন করে স্পেসিফিকেশন অনুযায়ী ফিল্টার করুন।'
                : 'Select one of our four compact hardware categories to browse live inventory with technical spec filters.'}
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
            transition={MT_SPRING_SNAPPY}
            onClick={() => navigate('/search')}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/12 dark:bg-[#0E0E12] dark:text-white dark:hover:border-[#E8262B]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>
              {isBangla ? 'সব পণ্য ও স্পেক ফিল্টার' : 'Browse All & Spec Filters'}
            </span>
          </motion.button>
        </div>

        <motion.div
          variants={MT_STAGGER_CONTAINER}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 gap-5 sm:grid-cols-2"
        >
          {categories.slice(0, 4).map((category, idx) => {
            const primaryName = isBangla ? category.nameBn : category.nameEn;
            const meta = CATEGORY_SPEC_META[category.id];
            const specs = meta ? (isBangla ? meta.specsBn : meta.specsEn) : [];
            const count = products.filter(
              (p) =>
                p.isActive &&
                (p.categoryId.toLowerCase() === category.id.toLowerCase() ||
                  isCategoryEquivalent(p.categoryId, category.id) ||
                  isCategoryEquivalent(p.categoryName, category.id))
            ).length;

            return (
              <motion.button
                key={category.id}
                type="button"
                variants={MT_STAGGER_ITEM}
                whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                transition={MT_SPRING_SMOOTH}
                onClick={() => navigate(`/search?category=${category.id}`)}
                className="group flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-left transition-all duration-300 hover:border-[#DC2626]/60 hover:bg-white sm:flex-row sm:items-center sm:gap-6 sm:p-7 dark:border-white/[0.08] dark:bg-[#111216] dark:hover:border-[#E8262B]/60 dark:hover:bg-[#14151A] dark:hover:shadow-[0_18px_40px_-16px_rgba(232,38,43,0.28)]"
              >
                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-xs font-semibold text-[#E8262B]">
                        /{formatNumberLocalized(`0${idx + 1}`, isBangla)} ·{' '}
                        <span className="text-[#64748B] dark:text-zinc-400">
                          {formatNumberLocalized(count, isBangla)}{' '}
                          {isBangla ? 'টি পণ্য' : count === 1 ? 'item' : 'items'}
                        </span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#64748B] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626] dark:text-zinc-400 dark:group-hover:text-[#E8262B]" />
                    </div>

                    <h2 className="mt-3 text-xl font-semibold tracking-tight text-[#09090B] transition-colors group-hover:text-[#DC2626] sm:text-2xl dark:text-white dark:group-hover:text-[#E8262B]">
                      {primaryName}
                    </h2>

                    {meta && (
                      <p className="mt-1.5 text-sm leading-relaxed text-[#475569] dark:text-zinc-400">
                        {isBangla ? meta.subtitleBn : meta.subtitleEn}
                      </p>
                    )}
                  </div>

                  {specs.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {specs.map((spec) => (
                        <span
                          key={spec}
                          className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#475569] dark:border-white/[0.08] dark:bg-[#070709] dark:text-zinc-300"
                        >
                          {spec}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="product-image-well mt-5 flex h-40 w-full shrink-0 items-center justify-center overflow-hidden rounded-2xl p-4 sm:mt-0 sm:h-44 sm:w-44">
                  <TransparentProductImage
                    src={category.iconUrl}
                    alt={primaryName}
                    className="h-full w-full rounded-xl object-contain transition-all duration-500 ease-out group-hover:scale-[1.06]"
                  />
                </div>
              </motion.button>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
};
