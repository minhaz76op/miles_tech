import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Camera,
  Check,
  ChevronRight,
  Globe,
  Heart,
  LogOut,
  MapPin,
  Moon,
  ReceiptText,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getStrings } from '../i18n/strings';
import type {
  AppLanguage,
  ThemeMode,
  UserPaymentMethod,
} from '../types/models';
import { maskAccountNumber } from '../utils/phoneValidator';
import { formatNumberLocalized } from '../utils/priceFormatter';
import { OFFICIAL_FACEBOOK_URL } from '../utils/checkoutMath';
import {
  MT_SPRING_SMOOTH,
  MT_SPRING_SNAPPY,
} from '../components/motion/MotionPrimitives';
import { MilesTechButton } from '../components/ui/MilesTechButton';
import { GlassModal, LiquidGlassRadio } from '../components/ui/GlassDialog';
import {
  GlassAddAddressSheet,
  GlassSavedAddressesSheet,
} from '../components/glass/GlassAddressSheets';
import {
  GlassAddEditPaymentMethodSheet,
  GlassPaymentMethodsSheet,
} from '../components/glass/GlassPaymentSheets';

const INTEREST_OPTIONS = [
  { key: 'Wireless Earbuds', en: 'Wireless Earbuds', bn: 'ওয়্যারলেস ইয়ারবাড' },
  { key: 'Smart Glasses', en: 'Smart Glasses', bn: 'স্মার্ট গ্লাস' },
  { key: 'Smartwatches', en: 'Smartwatches', bn: 'স্মার্টওয়াচ' },
  { key: 'Power Banks', en: 'Power Banks', bn: 'পাওয়ার ব্যাংক' },
];

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    language,
    isBangla,
    setLanguage,
    themeMode,
    setThemeMode,
    user,
    isAdmin,
    signOut,
    updateUserProfile,
    updateAvatar,
    userOrders,
    wishlistCount,
    savedAddresses,
    saveAddress,
    setDefaultAddress,
    deleteAddress,
    savedPaymentMethods,
    savePaymentMethod,
    setDefaultPaymentMethod,
    deletePaymentMethod,
    showToast,
  } = useStore();
  const s = getStrings(language);

  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showAddresses, setShowAddresses] = useState(false);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [showPayments, setShowPayments] = useState(false);
  const [showAddEditPayment, setShowAddEditPayment] = useState(false);
  const [editingPayment, setEditingPayment] =
    useState<UserPaymentMethod | null>(null);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);

  // Edit profile form state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editGender, setEditGender] = useState<string | null>(null);
  const [editAge, setEditAge] = useState('');
  const [editInterests, setEditInterests] = useState<string[]>([]);

  const openEditProfile = () => {
    if (!user) return;
    setEditName(user.fullName);
    setEditPhone(user.phoneNumber ?? '');
    setEditGender(user.gender ?? null);
    setEditAge(user.age ? String(user.age) : '');
    setEditInterests(user.interests ?? []);
    setShowEditProfile(true);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const defaultPayment =
    savedPaymentMethods.find((m) => m.isDefault) ?? savedPaymentMethods[0];
  const paymentSubtitle = defaultPayment
    ? `${defaultPayment.provider === 'BKASH' ? 'bKash' : 'Nagad'} (${maskAccountNumber(defaultPayment.accountNumber)}) • ${formatNumberLocalized(savedPaymentMethods.length, isBangla)} ${isBangla ? 'টি একাউন্ট' : savedPaymentMethods.length === 1 ? 'account' : 'accounts'}`
    : isBangla
      ? 'বিকাশ ও নগদ একাউন্ট পরিচালনা করুন'
      : 'Manage bKash & Nagad accounts';

  const themeSubtitle =
    themeMode === 'system'
      ? isBangla
        ? 'সিস্টেম ডিফল্ট'
        : 'System Default'
      : themeMode === 'dark'
        ? isBangla
          ? 'ডার্ক থিম'
          : 'Dark Theme'
        : isBangla
          ? 'লাইট থিম'
          : 'Light Theme';

  const menuRows = [
    {
      icon: ReceiptText,
      title: isBangla ? 'আমার অর্ডারসমূহ' : 'My Orders',
      subtitle: isBangla
        ? 'অর্ডার ইতিহাস ও লাইভ ট্র্যাকিং দেখুন'
        : 'View order history & live tracking',
      onClick: () => navigate('/orders'),
    },
    {
      icon: Heart,
      title: isBangla ? 'পছন্দের তালিকা' : 'My Wishlist',
      subtitle: isBangla
        ? `${formatNumberLocalized(wishlistCount, true)}টি পছন্দের পণ্য`
        : `${wishlistCount} saved gadgets`,
      onClick: () => navigate('/wishlist'),
    },
    {
      icon: MapPin,
      title: isBangla ? 'সংরক্ষিত ডেলিভারি ঠিকানা' : 'Saved Delivery Addresses',
      subtitle: isBangla
        ? 'দ্রুত চেকআউটের জন্য ঠিকানা পরিচালনা করুন'
        : 'Manage locations for faster checkout',
      onClick: () => setShowAddresses(true),
    },
    {
      icon: Wallet,
      title: isBangla ? 'পেমেন্ট মাধ্যম' : 'Payment Methods',
      subtitle: paymentSubtitle,
      onClick: () => setShowPayments(true),
    },
    {
      icon: Globe,
      title: isBangla ? 'অ্যাপের ভাষা' : 'App Language',
      subtitle: language === 'bn' ? 'বাংলা (Bangla)' : 'English',
      onClick: () => setShowLanguageModal(true),
    },
    {
      icon: Moon,
      title: isBangla ? 'থিম মোড' : 'Theme Mode',
      subtitle: themeSubtitle,
      onClick: () => setShowThemeModal(true),
    },
  ];

  return (
    <div className="min-h-[100dvh] pb-32 md:pb-16">
      <div className="mx-auto max-w-3xl space-y-5 px-4 pt-6 sm:px-6 md:pt-10">
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#09090B] sm:text-3xl dark:text-white">
          {s.navProfile}
        </h1>

        {/* 1. User Account Header Card */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 dark:border-white/10 dark:bg-[#0E0E12]">
          {user ? (
            <div className="flex items-center gap-3.5">
              <div className="relative h-[74px] w-[74px] shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-[68px] w-[68px] cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-[#E8262B] bg-[var(--surface-variant)]"
                >
                  {user.profileImageUrl ? (
                    <img
                      src={user.profileImageUrl}
                      alt={user.fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-2xl font-extrabold text-[#E8262B]">
                      {user.fullName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Change profile picture"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute right-0 bottom-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--surface)] bg-[#E8262B] text-white shadow"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={openEditProfile}
                className="flex min-w-0 flex-1 cursor-pointer items-center justify-between text-left"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-base font-bold text-[var(--on-surface)]">
                      {user.fullName}
                    </span>
                    {isAdmin && (
                      <span className="rounded bg-[#E8262B] px-1.5 py-0.5 text-xs font-bold text-white">
                        ADMIN
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--on-surface-variant)]">
                    {user.email || user.phoneNumber || 'Verified Customer'}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-[var(--on-surface-variant)]" />
              </button>
            </div>
          ) : (
            <div>
              <h2 className="text-base font-bold text-[var(--on-surface)]">
                {isBangla ? 'মাইলস টেক-এ স্বাগতম' : 'Welcome to Miles TECH'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--on-surface-variant)]">
                {isBangla
                  ? 'একাধিক ঠিকানা সংরক্ষণ, অর্ডার ট্র্যাকিং এবং পছন্দের গ্যাজেট সিঙ্ক করতে সাইন ইন করুন।'
                  : 'Sign in to save multiple addresses, track orders, and sync your wishlist across devices.'}
              </p>
              <MilesTechButton
                className="mt-4"
                fullWidth
                onClick={() => navigate('/login')}
              >
                {isBangla ? 'লগইন / রেজিস্টার করুন' : 'Sign In / Register'}
              </MilesTechButton>
            </div>
          )}
        </section>

        {/* 2. Quick Stats Row */}
        <section className="grid grid-cols-3 gap-3">
          {[
            {
              count: userOrders.length,
              label: isBangla ? 'অর্ডার' : 'Orders',
              onClick: () => navigate('/orders'),
            },
            {
              count: wishlistCount,
              label: isBangla ? 'পছন্দ' : 'Wishlist',
              onClick: () => navigate('/wishlist'),
            },
            {
              count: savedAddresses.length,
              label: isBangla ? 'ঠিকানা' : 'Addresses',
              onClick: () => setShowAddresses(true),
            },
          ].map((stat) => (
            <motion.button
              key={stat.label}
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              transition={MT_SPRING_SMOOTH}
              onClick={stat.onClick}
              className="cursor-pointer rounded-2xl border border-[#E2E8F0] bg-white py-3.5 text-center transition-colors hover:border-[#DC2626]/55 dark:border-white/10 dark:bg-[#0E0E12] dark:hover:border-[#E8262B]/55"
            >
              <div className="font-mono-tech text-xl font-bold text-[#DC2626] dark:text-[#E8262B]">
                {formatNumberLocalized(stat.count, isBangla)}
              </div>
              <div className="mt-0.5 text-xs font-medium text-[#64748B] dark:text-zinc-400">
                {stat.label}
              </div>
            </motion.button>
          ))}
        </section>

        {/* 3. Navigation Menu Items */}
        <section className="divide-y divide-[#E2E8F0] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#0E0E12]">
          {menuRows.map((item) => {
            const Icon = item.icon;
            return (
              <motion.button
                key={item.title}
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                transition={MT_SPRING_SNAPPY}
                onClick={item.onClick}
                className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#141419]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-white">
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#09090B] dark:text-white">
                      {item.title}
                    </div>
                    <div className="truncate text-xs text-[#64748B] dark:text-zinc-400">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8] dark:text-zinc-500" />
              </motion.button>
            );
          })}

          <a
            href={OFFICIAL_FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#141419]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] dark:border-white/10 dark:bg-[#141419]">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[18px] w-[18px]">
                  <path
                    fill="#1877F2"
                    d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
                  />
                  <path
                    fill="#FFFFFF"
                    d="M16.671 15.543l.532-3.47h-3.328v-2.25c0-.949.465-1.874 1.956-1.874h1.513V4.996s-1.374-.235-2.686-.235c-2.741 0-4.533 1.662-4.533 4.669v2.643H7.078v3.47h3.047v8.385c.611.096 1.238.146 1.875.146s1.264-.05 1.875-.146v-8.385h2.796z"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#09090B] dark:text-white">
                  {isBangla ? 'ফেসবুকে আমাদের ফলো করুন' : 'Follow us on Facebook'}
                </div>
                <div className="truncate text-xs text-[#64748B] dark:text-zinc-400">
                  {isBangla
                    ? 'অফিসিয়াল মাইলস টেক আপডেট ও সাপোর্ট'
                    : 'Official Miles TECH updates & support'}
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8] dark:text-zinc-500" />
          </a>

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#E8262B]/10"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8262B]/15 text-[#E8262B]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#E8262B]">
                    {isBangla ? 'এডমিন প্যানেল' : 'Admin Panel'}
                  </div>
                  <div className="truncate text-xs text-[var(--on-surface-variant)]">
                    {isBangla
                      ? 'পণ্য, ফ্ল্যাশ সেল ও অর্ডার পরিচালনা'
                      : 'Manage products, flash sales, and orders'}
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#E8262B]" />
            </button>
          )}
        </section>

        {/* 4. Sign Out Card */}
        {user && (
          <button
            type="button"
            onClick={() => setShowSignOutModal(true)}
            className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-sm font-bold text-[#E8262B] transition hover:border-[#E8262B]/50"
          >
            <LogOut className="h-5 w-5" />
            <span>{isBangla ? 'সাইন আউট' : 'Sign Out'}</span>
          </button>
        )}
      </div>

      {/* Liquid Glass Edit Profile Sheet */}
      <GlassModal
        open={showEditProfile}
        onClose={() => setShowEditProfile(false)}
        variant="sheet"
        title={isBangla ? 'অ্যাকাউন্টের বিবরণ' : 'Account Details'}
        subtitle={
          isBangla
            ? 'আপনার প্রোফাইল তথ্য দেখুন এবং আপডেট করুন'
            : 'View & update your Miles TECH profile info'
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editName.trim()) return;
            updateUserProfile({
              fullName: editName.trim(),
              phoneNumber: editPhone.trim() || null,
              gender: editGender,
              age: editAge ? Number(editAge) : null,
              interests: editInterests,
            });
            setShowEditProfile(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla ? 'পুরো নাম' : 'Full Name'}
            </label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla ? 'ইমেইল ঠিকানা' : 'Email Address'}
            </label>
            <input
              type="email"
              value={user?.email ?? ''}
              disabled
              className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface-variant)] opacity-75"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                {isBangla ? 'ফোন নম্বর' : 'Phone Number'}
              </label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
                {isBangla ? 'বয়স' : 'Age'}
              </label>
              <input
                type="number"
                min={10}
                max={120}
                value={editAge}
                onChange={(e) => setEditAge(e.target.value)}
                placeholder="24"
                className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla ? 'লিঙ্গ' : 'Gender'}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['Male', 'Female', 'Other'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setEditGender(editGender === g ? null : g)}
                  className={`cursor-pointer rounded-xl border py-2 text-xs font-bold transition ${
                    editGender === g
                      ? 'border-[#E8262B] bg-[#E8262B] text-white'
                      : 'border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] text-[var(--on-surface)]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla ? 'পছন্দের ক্যাটাগরি' : 'Interested In'}
            </span>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((opt) => {
                const selected = editInterests.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setEditInterests((prev) =>
                        selected
                          ? prev.filter((x) => x !== opt.key)
                          : [...prev, opt.key]
                      )
                    }
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? 'border-[#E8262B] bg-[#E8262B]/18 text-[#E8262B]'
                        : 'border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] text-[var(--on-surface)]'
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                    <span>{isBangla ? opt.bn : opt.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <MilesTechButton type="submit" fullWidth>
            {isBangla ? 'সংরক্ষণ করুন' : 'Save Changes'}
          </MilesTechButton>
        </form>
      </GlassModal>

      {/* Saved Addresses & Add Address Glass Sheets */}
      <GlassSavedAddressesSheet
        open={showAddresses}
        addresses={savedAddresses}
        isBangla={isBangla}
        onAddNew={() => {
          setShowAddresses(false);
          setShowAddAddress(true);
        }}
        onSetDefault={setDefaultAddress}
        onDelete={deleteAddress}
        onClose={() => setShowAddresses(false)}
      />

      <GlassAddAddressSheet
        open={showAddAddress}
        isBangla={isBangla}
        defaultName={user?.fullName ?? ''}
        defaultPhone={user?.phoneNumber ?? ''}
        onSave={(addr) => {
          saveAddress(addr);
          showToast(isBangla ? 'ঠিকানা সংরক্ষিত হয়েছে' : 'Address saved');
        }}
        onClose={() => setShowAddAddress(false)}
      />

      {/* Payment Methods Glass Sheets */}
      <GlassPaymentMethodsSheet
        open={showPayments}
        methods={savedPaymentMethods}
        isBangla={isBangla}
        onAddNew={() => {
          setEditingPayment(null);
          setShowPayments(false);
          setShowAddEditPayment(true);
        }}
        onEdit={(m) => {
          setEditingPayment(m);
          setShowPayments(false);
          setShowAddEditPayment(true);
        }}
        onSetDefault={setDefaultPaymentMethod}
        onDelete={deletePaymentMethod}
        onClose={() => setShowPayments(false)}
      />

      <GlassAddEditPaymentMethodSheet
        open={showAddEditPayment}
        initialMethod={editingPayment}
        isBangla={isBangla}
        onSave={(m) => {
          savePaymentMethod(m);
          showToast(
            isBangla ? 'পেমেন্ট একাউন্ট সংরক্ষিত হয়েছে' : 'Payment account saved'
          );
        }}
        onClose={() => setShowAddEditPayment(false)}
      />

      {/* Language Liquid Glass Dialog */}
      <GlassModal
        open={showLanguageModal}
        onClose={() => setShowLanguageModal(false)}
        variant="dialog"
        title={isBangla ? 'অ্যাপের ভাষা নির্বাচন করুন' : 'Choose App Language'}
      >
        <div className="space-y-2.5">
          {(
            [
              { code: 'en', title: 'English', sub: 'Default International' },
              { code: 'bn', title: 'বাংলা', sub: 'Bangla (Bangladesh)' },
            ] as { code: AppLanguage; title: string; sub: string }[]
          ).map((item) => {
            const selected = language === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setLanguage(item.code);
                  setShowLanguageModal(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border p-3.5 text-left transition ${
                  selected
                    ? 'border-[#D32F2F] bg-[#D32F2F]/16'
                    : 'border-[var(--glass-item-border)] bg-[var(--glass-item-bg)]'
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-[var(--on-surface)]">
                    {item.title}
                  </div>
                  <div className="text-xs text-[var(--on-surface-variant)]">
                    {item.sub}
                  </div>
                </div>
                <LiquidGlassRadio selected={selected} />
              </button>
            );
          })}
        </div>
      </GlassModal>

      {/* Theme Mode Liquid Glass Dialog */}
      <GlassModal
        open={showThemeModal}
        onClose={() => setShowThemeModal(false)}
        variant="dialog"
        title={isBangla ? 'থিম মোড নির্বাচন করুন' : 'Select Theme Mode'}
      >
        <div className="space-y-2.5">
          {(
            [
              {
                mode: 'dark',
                title: isBangla ? 'ডার্ক থিম' : 'Dark Theme',
                sub: isBangla
                  ? 'মাইলস টেক প্রিমিয়াম অবসিডিয়ান লুক'
                  : 'Miles TECH signature obsidian dark look',
              },
              {
                mode: 'light',
                title: isBangla ? 'লাইট থিম' : 'Light Theme',
                sub: isBangla ? 'দিনের বেলার জন্য পরিষ্কার থিম' : 'Crisp daylight aesthetic',
              },
              {
                mode: 'system',
                title: isBangla ? 'সিস্টেম ডিফল্ট' : 'System Default',
                sub: isBangla ? 'ডিভাইসের থিম অনুসরণ করুন' : 'Match device appearance',
              },
            ] as { mode: ThemeMode; title: string; sub: string }[]
          ).map((item) => {
            const selected = themeMode === item.mode;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => {
                  setThemeMode(item.mode);
                  setShowThemeModal(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border p-3.5 text-left transition ${
                  selected
                    ? 'border-[#D32F2F] bg-[#D32F2F]/16'
                    : 'border-[var(--glass-item-border)] bg-[var(--glass-item-bg)]'
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-[var(--on-surface)]">
                    {item.title}
                  </div>
                  <div className="text-xs text-[var(--on-surface-variant)]">
                    {item.sub}
                  </div>
                </div>
                <LiquidGlassRadio selected={selected} />
              </button>
            );
          })}
        </div>
      </GlassModal>

      {/* Sign Out Confirmation Dialog */}
      <GlassModal
        open={showSignOutModal}
        onClose={() => setShowSignOutModal(false)}
        variant="dialog"
        title={isBangla ? 'সাইন আউট' : 'Sign Out'}
      >
        <p className="text-sm text-[var(--on-surface-variant)]">
          {isBangla
            ? 'আপনি কি নিশ্চিতভাবে মাইলস টেক অ্যাকাউন্ট থেকে সাইন আউট করতে চান?'
            : 'Are you sure you want to sign out of Miles TECH?'}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <MilesTechButton
            variant="ghost"
            onClick={() => setShowSignOutModal(false)}
          >
            {s.actionCancel}
          </MilesTechButton>
          <MilesTechButton
            onClick={async () => {
              await signOut();
              setShowSignOutModal(false);
            }}
          >
            {isBangla ? 'সাইন আউট' : 'Sign Out'}
          </MilesTechButton>
        </div>
      </GlassModal>
    </div>
  );
};
