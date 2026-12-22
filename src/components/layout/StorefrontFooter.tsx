import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { getStrings } from '../../i18n/strings';
import { OFFICIAL_FACEBOOK_URL } from '../../utils/checkoutMath';

const FacebookGlyph: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path
      fill="#1877F2"
      d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
    />
    <path
      fill="#FFFFFF"
      d="M16.671 15.543l.532-3.47h-3.328v-2.25c0-.949.465-1.874 1.956-1.874h1.513V4.996s-1.374-.235-2.686-.235c-2.741 0-4.533 1.662-4.533 4.669v2.643H7.078v3.47h3.047v8.385c.611.096 1.238.146 1.875.146s1.264-.05 1.875-.146v-8.385h2.796z"
    />
  </svg>
);

/**
 * Minimalist Editorial Hardware Footer (White Light / Deep Black Dark).
 * Strictly customer-facing — contains ZERO admin links or `/admin` references.
 */
export const StorefrontFooter: React.FC = () => {
  const { language, isBangla, categories, storeConfig } = useStore();
  const s = getStrings(language);

  const whatsappUrl = `https://api.whatsapp.com/send?phone=${encodeURIComponent(
    storeConfig.supportWhatsAppNumber
  )}&text=${encodeURIComponent(
    isBangla
      ? 'হ্যালো Miles TECH! পণ্য সম্পর্কে জানতে চাই।'
      : 'Hi Miles TECH! I have a question about a gadget.'
  )}`;

  return (
    <footer className="mt-20 border-t border-[#E2E8F0] bg-white pb-24 md:pb-12 dark:border-white/[0.08] dark:bg-[#070709]">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-5">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-black/10 bg-[#111216] dark:border-white/15 dark:bg-[#111216]">
                <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className="h-4.5 w-4.5">
                  <path
                    d="M3.5 24.5L7.6 7.5H11.5L14.2 16.4L19.6 7.5H20.8L14.5 19.6L11.8 11.7L9.3 24.5H3.5Z"
                    fill="#ffffff"
                  />
                  <path
                    d="M18.6 7.5H29L27.1 11.4H24.2L21.3 24.5H17.1L20 11.4H16.6L18.6 7.5Z"
                    fill="#e8262b"
                  />
                </svg>
              </div>
              <span className="text-sm font-bold tracking-[-0.02em] text-[#09090B] dark:text-white">
                Miles <span className="text-[#DC2626] dark:text-[#E8262B]">TECH</span>
              </span>
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#64748B] dark:text-zinc-400">
              {isBangla
                ? 'ওয়্যারলেস ইয়ারবাড, স্মার্ট গ্লাস, স্মার্টওয়াচ এবং পাওয়ার ব্যাংকের নিখুঁত সংগ্রহ—অফিশিয়াল ওয়ারেন্টি ও দ্রুত ডেলিভারিসহ।'
                : 'Precision Wireless Earbuds, Smart Glasses, Smartwatches, and Power Banks—engineered for everyday clarity in Bangladesh.'}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#09090B] transition-all hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/[0.08] dark:bg-[#111216] dark:text-white dark:hover:border-[#E8262B]/70 dark:hover:text-white dark:hover:shadow-[0_0_20px_-6px_rgba(232,38,43,0.45)]"
              >
                <img
                  src="/assets/ic_whatsapp.png"
                  alt=""
                  className="h-4 w-4 object-contain"
                />
                <span>
                  {isBangla ? 'হোয়াটসঅ্যাপ সাপোর্ট' : 'WhatsApp Support'}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href={OFFICIAL_FACEBOOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#09090B] transition-all hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/[0.08] dark:bg-[#111216] dark:text-white dark:hover:border-[#E8262B]/70 dark:hover:text-white dark:hover:shadow-[0_0_20px_-6px_rgba(232,38,43,0.45)]"
              >
                <FacebookGlyph className="h-4 w-4" />
                <span>{isBangla ? 'ফেসবুক পেজ' : 'Facebook Page'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Minimalist Link Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="text-xs font-semibold text-[#09090B] dark:text-white">
                {isBangla ? 'লাইনআপ' : 'Lineup'}
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-xs text-[#64748B] dark:text-zinc-400">
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <Link
                      to={`/search?category=${encodeURIComponent(cat.id)}`}
                      className="transition-colors hover:text-[#09090B] dark:hover:text-white"
                    >
                      {isBangla ? cat.nameBn : cat.nameEn}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#09090B] dark:text-white">
                {isBangla ? 'অ্যাকাউন্ট' : 'Account'}
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-xs text-[#64748B] dark:text-zinc-400">
                <li>
                  <Link
                    to="/profile"
                    className="transition-colors hover:text-[#09090B] dark:hover:text-white"
                  >
                    {s.navProfile}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/orders"
                    className="transition-colors hover:text-[#09090B] dark:hover:text-white"
                  >
                    {isBangla ? 'অর্ডার ট্র্যাকিং' : 'Order History'}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/wishlist"
                    className="transition-colors hover:text-[#09090B] dark:hover:text-white"
                  >
                    {s.navWishlist}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/cart"
                    className="transition-colors hover:text-[#09090B] dark:hover:text-white"
                  >
                    {s.navCart}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-xs font-semibold text-[#09090B] dark:text-white">
                {isBangla ? 'ডেলিভারি ও পেমেন্ট' : 'Shipping & Pay'}
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-xs text-[#64748B] dark:text-zinc-400">
                <li>
                  {isBangla
                    ? 'ঢাকা ৳৭০ · ঢাকার বাইরে ৳১৩০'
                    : 'Dhaka ৳70 · Outside ৳130'}
                </li>
                <li>
                  {isBangla
                    ? '৳ ৩,০০০+ অর্ডারে ফ্রি ডেলিভারি'
                    : 'Free delivery over ৳ 3,000'}
                </li>
                <li>
                  {isBangla
                    ? 'বিকাশ · নগদ · ক্যাশ অন ডেলিভারি'
                    : 'bKash · Nagad · Cash on Delivery'}
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Hairline */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B] sm:flex-row sm:items-center dark:border-white/[0.08] dark:text-zinc-500">
          <p>
            © {new Date().getFullYear()} Miles TECH.{' '}
            {isBangla ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#09090B] dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-300">
              <img
                src="/assets/ic_bkash.png"
                alt="bKash"
                className="h-3.5 w-3.5 rounded-full bg-white object-contain"
              />
              <span>bKash</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#09090B] dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-300">
              <img
                src="/assets/ic_nagad.png"
                alt="Nagad"
                className="h-3.5 w-3.5 rounded-full bg-white object-contain"
              />
              <span>Nagad</span>
            </span>
            <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#09090B] dark:border-white/[0.08] dark:bg-[#111216] dark:text-zinc-300">
              {isBangla ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
