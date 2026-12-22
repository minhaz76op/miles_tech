import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  Home,
  MapPin,
  Phone,
  Receipt,
  Tag,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getStrings } from '../i18n/strings';
import type { Address, PaymentMethod } from '../types/models';
import { isInsideDhakaLocation } from '../utils/bangladeshLocations';
import {
  calculateCashout,
  calculateDeliveryFee,
  formatCashoutRatePercent,
} from '../utils/checkoutMath';
import { formatAccountNumber, isValidBdPhone } from '../utils/phoneValidator';
import {
  formatNumberLocalized,
  formatPrice,
  toBanglaNumerals,
} from '../utils/priceFormatter';
import { MilesTechButton } from '../components/ui/MilesTechButton';
import { TransparentProductImage } from '../components/product/TransparentProductImage';
import { LiquidGlassRadio } from '../components/ui/GlassDialog';
import {
  GlassAddAddressSheet,
  GlassSavedAddressesSheet,
} from '../components/glass/GlassAddressSheets';

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    language,
    isBangla,
    user,
    cartSummary,
    savedAddresses,
    saveAddress,
    setDefaultAddress,
    deleteAddress,
    savedPaymentMethods,
    storeConfig,
    applyCoupon,
    removeCoupon,
    placeOrder,
    showToast,
  } = useStore();
  const s = getStrings(language);

  const defaultAddr = useMemo(
    () => savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0] ?? null,
    [savedAddresses]
  );

  const [selectedAddress, setSelectedAddress] = useState<Address | null>(
    defaultAddr
  );
  const [isInsideDhaka, setIsInsideDhaka] = useState(
    defaultAddr
      ? isInsideDhakaLocation(defaultAddr.division, defaultAddr.district)
      : true
  );
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('CASH_ON_DELIVERY');
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [senderError, setSenderError] = useState<string | null>(null);
  const [trxError, setTrxError] = useState<string | null>(null);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [isPlacing, setIsPlacing] = useState(false);

  const [showSavedAddresses, setShowSavedAddresses] = useState(false);
  const [showAddAddress, setShowAddAddress] = useState(false);

  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    setPromoError(null);
    setIsApplyingPromo(true);
    const res = await applyCoupon(promoInput);
    setIsApplyingPromo(false);
    if (res.ok) {
      setPromoInput('');
      showToast(
        isBangla
          ? `প্রোমো কোড প্রয়োগ সফল! ${formatPrice(res.discount ?? 0, true)} ছাড়!`
          : `Promo applied: ${formatPrice(res.discount ?? 0)} off!`
      );
    } else {
      setPromoError(
        res.error ??
          (isBangla ? 'অবৈধ প্রোমো কোড।' : 'Invalid promo code.')
      );
    }
  };

  useEffect(() => {
    if (!selectedAddress && defaultAddr) {
      setSelectedAddress(defaultAddr);
      setIsInsideDhaka(
        isInsideDhakaLocation(defaultAddr.division, defaultAddr.district)
      );
    }
  }, [defaultAddr, selectedAddress]);

  const deliveryFee = useMemo(
    () => calculateDeliveryFee(isInsideDhaka, cartSummary.subtotal, storeConfig),
    [isInsideDhaka, cartSummary.subtotal, storeConfig]
  );

  const baseOrderAmount = Math.max(
    0,
    cartSummary.subtotal - cartSummary.discount + deliveryFee
  );

  const cashout = useMemo(
    () =>
      calculateCashout(
        paymentMethod,
        baseOrderAmount,
        storeConfig.bkashCashoutRate,
        storeConfig.nagadCashoutRate
      ),
    [
      paymentMethod,
      baseOrderAmount,
      storeConfig.bkashCashoutRate,
      storeConfig.nagadCashoutRate,
    ]
  );

  const totalAmount = Math.max(0, baseOrderAmount + cashout.cashoutCharge);

  const handlePaymentMethodSelect = (method: PaymentMethod) => {
    setPaymentMethod(method);
    setSenderError(null);
    setTrxError(null);
    if (method === 'BKASH' || method === 'NAGAD') {
      const saved =
        savedPaymentMethods.find((m) => m.provider === method && m.isDefault) ??
        savedPaymentMethods.find((m) => m.provider === method);
      if (saved) {
        setSenderNumber(saved.accountNumber);
      } else if (!senderNumber && selectedAddress?.phoneNumber) {
        setSenderNumber(selectedAddress.phoneNumber.replace(/\D/g, '').slice(-11));
      }
    }
  };

  const handleCopyNumber = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      showToast(
        isBangla ? `নম্বরটি কপি করা হয়েছে (${num})` : `Number copied (${num})`
      );
    } catch {
      showToast(num);
    }
  };

  const handlePlaceOrder = async () => {
    if (cartSummary.items.length === 0) {
      showToast(
        isBangla
          ? 'কার্ট খালি থাকলে চেকআউট করা সম্ভব নয়'
          : 'Cannot checkout with an empty cart'
      );
      return;
    }

    if (!user) {
      showToast(
        isBangla
          ? 'অর্ডার সম্পন্ন করতে অনুগ্রহ করে সাইন ইন করুন'
          : 'Please sign in or create an account to place an order'
      );
      navigate('/login?redirect=/checkout');
      return;
    }

    let hasErr = false;
    if (!selectedAddress) {
      setAddressError(
        isBangla
          ? 'ডেলিভারি ঠিকানা যুক্ত বা নির্বাচন করুন'
          : 'Please add or select a delivery address'
      );
      hasErr = true;
    } else if (!isValidBdPhone(selectedAddress.phoneNumber)) {
      setAddressError(
        isBangla
          ? 'সঠিক বাংলাদেশী মোবাইল নম্বর দিন (01XXXXXXXXX)'
          : 'Please use a valid BD phone number (01XXXXXXXXX)'
      );
      hasErr = true;
    } else {
      setAddressError(null);
    }

    if (paymentMethod === 'BKASH' || paymentMethod === 'NAGAD') {
      if (!senderNumber.trim()) {
        setSenderError(
          isBangla
            ? 'টাকা প্রেরকের মোবাইল নম্বর দিন'
            : 'Please enter your sender mobile number'
        );
        hasErr = true;
      } else if (!isValidBdPhone(senderNumber)) {
        setSenderError(
          isBangla
            ? 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)'
            : 'Please enter a valid 11-digit mobile number'
        );
        hasErr = true;
      } else {
        setSenderError(null);
      }

      const cleanTrx = transactionId.trim().toUpperCase();
      if (!cleanTrx) {
        setTrxError(
          isBangla
            ? 'ট্রানজেকশন আইডি (TrxID) লিখুন'
            : 'Please enter the Transaction ID (TrxID)'
        );
        hasErr = true;
      } else if (cleanTrx.length < 8) {
        setTrxError(
          isBangla
            ? 'সঠিক ট্রানজেকশন আইডি লিখুন (কমপক্ষে ৮ অক্ষর)'
            : 'Please enter a valid Transaction ID (min 8 characters)'
        );
        hasErr = true;
      } else {
        setTrxError(null);
      }
    }

    if (hasErr || !selectedAddress) {
      showToast(
        isBangla
          ? 'প্রয়োজনীয় তথ্যগুলো সঠিকভাবে পূরণ করুন'
          : 'Please fill all required checkout details'
      );
      return;
    }

    setIsPlacing(true);
    const res = await placeOrder({
      shippingAddress: selectedAddress,
      paymentMethod,
      senderNumber:
        paymentMethod === 'CASH_ON_DELIVERY' ? null : senderNumber.trim(),
      transactionId:
        paymentMethod === 'CASH_ON_DELIVERY'
          ? null
          : transactionId.trim().toUpperCase(),
      cashoutCharge: cashout.cashoutCharge,
      cashoutProvider: cashout.cashoutProvider,
      cashoutRate: cashout.cashoutRate,
      deliveryFee,
    });
    setIsPlacing(false);

    if (res.ok && res.order) {
      navigate(`/order-success/${res.order.orderId}`, { replace: true });
    } else {
      showToast(res.error ?? 'Failed to place order');
    }
  };

  const totalPayableLabel =
    paymentMethod === 'BKASH'
      ? isBangla
        ? 'সর্বমোট প্রদেয় (বিকাশ)'
        : 'Total Payable (bKash)'
      : paymentMethod === 'NAGAD'
        ? isBangla
          ? 'সর্বমোট প্রদেয় (নগদ)'
          : 'Total Payable (Nagad)'
        : isBangla
          ? 'সর্বমোট প্রদেয় (সিওডি)'
          : 'Total Payable (COD)';

  const placeOrderLabel =
    paymentMethod === 'BKASH'
      ? s.actionPlaceOrderBkash
      : paymentMethod === 'NAGAD'
        ? s.actionPlaceOrderNagad
        : s.actionPlaceOrderCod;

  const renderMfsDetails = (provider: 'BKASH' | 'NAGAD') => {
    const isBkash = provider === 'BKASH';
    const brandColor = isBkash ? '#E2136E' : '#F7941D';
    const providerLabel = isBkash ? 'bKash' : 'Nagad';
    const receiverNumber = isBkash
      ? storeConfig.bkashReceiverNumber
      : storeConfig.nagadReceiverNumber;
    const savedForProvider = savedPaymentMethods.filter(
      (m) => m.provider === provider
    );

    return (
      <div
        style={{
          borderColor: `${brandColor}58`,
          backgroundColor: `${brandColor}14`,
        }}
        className="mt-2.5 space-y-3 rounded-2xl border p-3.5"
      >
        {/* Official Miles TECH Receiver Number */}
        <div
          style={{ borderColor: `${brandColor}40` }}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-[var(--surface)] p-3"
        >
          <div className="flex items-center gap-2.5">
            <img
              src={isBkash ? '/assets/ic_bkash.png' : '/assets/ic_nagad.png'}
              alt={providerLabel}
              className="h-9 w-9 rounded-full bg-white object-contain p-0.5"
            />
            <div>
              <span className="block text-xs text-[var(--on-surface-variant)]">
                {isBangla
                  ? 'মাইলস টেক পার্সোনাল নম্বর'
                  : 'Miles TECH Personal Number'}
              </span>
              <span
                style={{ color: brandColor }}
                className="font-mono-tech text-base font-bold tracking-wider"
              >
                {receiverNumber}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleCopyNumber(receiverNumber)}
            style={{
              backgroundColor: `${brandColor}20`,
              color: brandColor,
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition active:scale-95"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{isBangla ? 'কপি করুন' : 'Copy'}</span>
          </button>
        </div>

        {/* Dynamic Send Money Instruction including Cashout Charge */}
        <p className="text-xs leading-relaxed text-[var(--on-surface-variant)]">
          {isBangla
            ? `💡 আপনার ${providerLabel} অ্যাপ থেকে উপরের নম্বরে (ক্যাশআউট চার্জসহ) সর্বমোট ${formatPrice(totalAmount, true)} Send Money করুন। এরপর নিচে আপনার প্রেরক মোবাইল নম্বর ও TrxID লিখে অর্ডার সম্পন্ন করুন।`
            : `💡 Send Money exactly ${formatPrice(totalAmount)} (including ${formatCashoutRatePercent(cashout.cashoutRate)} cashout fee) to the number above via ${providerLabel}. Then enter your Sender Number and Transaction ID (TrxID) below.`}
        </p>

        {/* Saved MFS Accounts Quick-Fill Chips */}
        {savedForProvider.length > 0 && (
          <div>
            <span className="block text-xs font-semibold text-[var(--on-surface)]">
              {isBangla
                ? `সংরক্ষিত ${providerLabel} নম্বরসমূহ (ট্যাপ করে অটো-ফিল করুন):`
                : `Saved ${providerLabel} Accounts (Tap to auto-fill):`}
            </span>
            <div className="no-scrollbar mt-1.5 flex gap-2 overflow-x-auto pb-1">
              {savedForProvider.map((saved) => {
                const selected = senderNumber === saved.accountNumber;
                return (
                  <button
                    key={saved.id}
                    type="button"
                    onClick={() => {
                      setSenderNumber(saved.accountNumber);
                      setSenderError(null);
                    }}
                    style={{
                      backgroundColor: selected ? brandColor : 'var(--surface)',
                      borderColor: selected ? brandColor : 'var(--border)',
                    }}
                    className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      selected ? 'text-white' : 'text-[var(--on-surface)]'
                    }`}
                  >
                    {formatAccountNumber(saved.accountNumber)} ({saved.accountType})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Sender Phone & TrxID Inputs */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla
                ? `আপনার ${providerLabel} নম্বর (১১ ডিজিট) *`
                : `Your ${providerLabel} Number (11-digit) *`}
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--on-surface-variant)]" />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={11}
                value={senderNumber}
                onChange={(e) => {
                  setSenderNumber(e.target.value.replace(/\D/g, '').slice(0, 11));
                  setSenderError(null);
                }}
                placeholder="01XXXXXXXXX"
                className="font-mono-tech h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-3 pl-9 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
              />
            </div>
            {senderError && (
              <p className="mt-1 text-xs font-medium text-[#FF5252]">
                {senderError}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla
                ? 'ট্রানজেকশন আইডি (TrxID) *'
                : 'Transaction ID (TrxID) *'}
            </label>
            <div className="relative">
              <Receipt className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--on-surface-variant)]" />
              <input
                type="text"
                value={transactionId}
                onChange={(e) => {
                  setTransactionId(e.target.value.trim().toUpperCase());
                  setTrxError(null);
                }}
                placeholder="e.g. BL9A7K2M"
                className="font-mono-tech h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-3 pl-9 text-sm uppercase text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
              />
            </div>
            {trxError && (
              <p className="mt-1 text-xs font-medium text-[#FF5252]">
                {trxError}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-[100dvh] pb-36 md:pb-16">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-[var(--border)]/60 bg-[var(--bg)]/92 px-3 py-2.5 backdrop-blur-xl safe-top md:hidden">
        <button
          type="button"
          aria-label="Back"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--on-bg)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-bold text-[var(--on-bg)]">
          {isBangla ? 'চেকআউট' : 'Checkout'}
        </h1>
      </header>

      <div className="mx-auto max-w-5xl px-4 pt-4 md:px-6 md:pt-8">
        <div className="mb-5 hidden items-center gap-3 md:flex">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--on-surface)]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-2xl font-bold text-[var(--on-bg)]">
            {isBangla ? 'চেকআউট' : 'Checkout'}
          </h1>
        </div>

        {/* Auth Warning Banner */}
        {!user && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8262B]/40 bg-[#E8262B]/12 p-4">
            <div className="flex items-center gap-3">
              <User className="h-6 w-6 shrink-0 text-[#E8262B]" />
              <div>
                <h2 className="text-sm font-bold text-[#E8262B]">
                  {isBangla
                    ? 'অর্ডার করতে সাইন ইন আবশ্যক'
                    : 'Sign In Required to Order'}
                </h2>
                <p className="text-xs text-[var(--on-surface-variant)]">
                  {isBangla
                    ? 'অর্ডার ট্র্যাকিং ও অর্ডার নিশ্চিত করতে একাউন্টে প্রবেশ করুন'
                    : 'Sign in or create an account for order confirmation & tracking'}
                </p>
              </div>
            </div>
            <MilesTechButton
              size="sm"
              onClick={() => navigate('/login?redirect=/checkout')}
            >
              {isBangla ? 'সাইন ইন' : 'Sign In'}
            </MilesTechButton>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Left 2 Columns: Zone, Address, Payment */}
          <div className="space-y-4 lg:col-span-2">
            {/* 1. Delivery Zone */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="mb-3 flex items-center gap-2">
                <Truck className="h-5 w-5 text-[#E8262B]" />
                <h2 className="text-base font-bold text-[var(--on-surface)]">
                  {isBangla ? 'ডেলিভারি এলাকা' : 'Delivery Zone'}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setIsInsideDhaka(true)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                    isInsideDhaka
                      ? 'border-[#E8262B] bg-[var(--surface-variant)]'
                      : 'border-[var(--border)] bg-transparent'
                  }`}
                >
                  <LiquidGlassRadio selected={isInsideDhaka} />
                  <div>
                    <div className="text-sm font-bold text-[var(--on-surface)]">
                      {isBangla ? 'ঢাকার ভিতরে' : 'Inside Dhaka'}
                    </div>
                    <div className="text-xs text-[var(--on-surface-variant)]">
                      {isBangla
                        ? '২৪-৪৮ ঘণ্টা • ৳৭০ (৳৩,০০০+ ফ্রি)'
                        : '24-48 Hours • ৳70 (FREE over ৳3,000)'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setIsInsideDhaka(false)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                    !isInsideDhaka
                      ? 'border-[#E8262B] bg-[var(--surface-variant)]'
                      : 'border-[var(--border)] bg-transparent'
                  }`}
                >
                  <LiquidGlassRadio selected={!isInsideDhaka} />
                  <div>
                    <div className="text-sm font-bold text-[var(--on-surface)]">
                      {isBangla ? 'ঢাকার বাইরে' : 'Outside Dhaka'}
                    </div>
                    <div className="text-xs text-[var(--on-surface-variant)]">
                      {isBangla
                        ? '২-৪ দিন কুরিয়ার • ৳১৩০ (৳৩,০০০+ ফ্রি)'
                        : '2-4 Days Courier • ৳130 (FREE over ৳3,000)'}
                    </div>
                  </div>
                </button>
              </div>
            </section>

            {/* 2. Delivery Address */}
            <section
              className={`rounded-2xl border bg-[var(--surface)] p-4 ${
                addressError ? 'border-[#E8262B]' : 'border-[var(--border)]'
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-[#E8262B]" />
                  <h2 className="text-base font-bold text-[var(--on-surface)]">
                    {isBangla ? 'ডেলিভারি ঠিকানা' : 'Delivery Address'}
                  </h2>
                </div>
                {selectedAddress && (
                  <button
                    type="button"
                    onClick={() => setShowSavedAddresses(true)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#E8262B]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>{isBangla ? 'পরিবর্তন' : 'Change'}</span>
                  </button>
                )}
              </div>

              {selectedAddress ? (
                <div
                  onClick={() => setShowSavedAddresses(true)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setShowSavedAddresses(true);
                  }}
                  className="cursor-pointer rounded-xl border border-[#E8262B]/45 bg-[var(--surface-variant)]/55 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--on-surface)]">
                        {selectedAddress.fullName}
                      </span>
                      <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-xs font-semibold text-[var(--on-surface-variant)]">
                        {selectedAddress.label}
                      </span>
                      {selectedAddress.isDefault && (
                        <span className="rounded bg-[#E8262B]/15 px-1.5 py-0.5 text-xs font-bold text-[#E8262B]">
                          {isBangla ? 'ডিফল্ট' : 'Default'}
                        </span>
                      )}
                    </div>
                    <CheckCircle2 className="h-4 w-4 text-[#E8262B]" />
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--on-surface-variant)]">
                    <Phone className="h-3.5 w-3.5" />
                    <span>{selectedAddress.phoneNumber}</span>
                  </div>
                  <div className="mt-1 flex items-start gap-1.5 text-xs text-[var(--on-surface-variant)]">
                    <Home className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      {selectedAddress.streetAddress}
                      {selectedAddress.upazilaThana
                        ? `, ${selectedAddress.upazilaThana}`
                        : ''}
                      , {selectedAddress.district}, {selectedAddress.division}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center rounded-xl border border-dashed border-[var(--border)] p-6 text-center">
                  <MapPin className="h-8 w-8 text-[#E8262B]" />
                  <p className="mt-2 text-sm font-bold text-[var(--on-surface)]">
                    {isBangla
                      ? 'কোনো ডেলিভারি ঠিকানা যুক্ত করা হয়নি'
                      : 'No Delivery Address Added'}
                  </p>
                  <MilesTechButton
                    className="mt-3"
                    size="sm"
                    onClick={() => setShowAddAddress(true)}
                  >
                    {isBangla ? '+ নতুন ঠিকানা যোগ করুন' : '+ Add New Address'}
                  </MilesTechButton>
                </div>
              )}

              {addressError && (
                <p className="mt-2 text-xs font-semibold text-[#FF5252]">
                  {addressError}
                </p>
              )}
            </section>

            {/* 3. Payment Method (COD, bKash Send Money, Nagad Send Money) */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="mb-3 flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-[#E8262B]" />
                <h2 className="text-base font-bold text-[var(--on-surface)]">
                  {isBangla ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
                </h2>
              </div>

              <div className="space-y-2.5">
                {/* Cash on Delivery */}
                <button
                  type="button"
                  onClick={() => handlePaymentMethodSelect('CASH_ON_DELIVERY')}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                    paymentMethod === 'CASH_ON_DELIVERY'
                      ? 'border-[#00C853] bg-[#00C853]/12'
                      : 'border-[var(--border)] bg-[var(--surface-variant)]'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      paymentMethod === 'CASH_ON_DELIVERY'
                        ? 'border-[#00C853]'
                        : 'border-[var(--on-surface-variant)]/40'
                    }`}
                  >
                    {paymentMethod === 'CASH_ON_DELIVERY' && (
                      <span className="h-2.5 w-2.5 rounded-full bg-[#00C853]" />
                    )}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[var(--on-surface)]">
                      {s.paymentCod}
                    </div>
                    <div className="text-xs text-[var(--on-surface-variant)]">
                      {isBangla
                        ? 'পণ্য হাতে পাওয়ার পর নগদ টাকা পরিশোধ করুন'
                        : 'Pay cash when you receive the product (৳0 fee)'}
                    </div>
                  </div>
                </button>

                {/* bKash (Send Money) */}
                <div>
                  <button
                    type="button"
                    onClick={() => handlePaymentMethodSelect('BKASH')}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                      paymentMethod === 'BKASH'
                        ? 'border-[#E2136E] bg-[#E2136E]/12'
                        : 'border-[var(--border)] bg-[var(--surface-variant)]'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        paymentMethod === 'BKASH'
                          ? 'border-[#E2136E]'
                          : 'border-[var(--on-surface-variant)]/40'
                      }`}
                    >
                      {paymentMethod === 'BKASH' && (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#E2136E]" />
                      )}
                    </span>
                    <img
                      src="/assets/ic_bkash.png"
                      alt="bKash"
                      className="h-9 w-9 shrink-0 rounded-full bg-white object-contain p-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[var(--on-surface)]">
                          {isBangla
                            ? 'বিকাশ (সেন্ড মানি)'
                            : 'bKash (Send Money)'}
                        </span>
                        <span className="rounded bg-[#E2136E]/18 px-1.5 py-0.5 text-xs font-bold text-[#E2136E]">
                          Instant
                        </span>
                      </div>
                      <div className="text-xs text-[var(--on-surface-variant)]">
                        {isBangla
                          ? `ক্যাশআউট চার্জ ${toBanglaNumerals(formatCashoutRatePercent(storeConfig.bkashCashoutRate))} প্রযোজ্য`
                          : `Send Money to Miles TECH Personal (+${formatCashoutRatePercent(storeConfig.bkashCashoutRate)} cashout fee)`}
                      </div>
                    </div>
                  </button>

                  {paymentMethod === 'BKASH' && renderMfsDetails('BKASH')}
                </div>

                {/* Nagad (Send Money) */}
                <div>
                  <button
                    type="button"
                    onClick={() => handlePaymentMethodSelect('NAGAD')}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                      paymentMethod === 'NAGAD'
                        ? 'border-[#F7941D] bg-[#F7941D]/12'
                        : 'border-[var(--border)] bg-[var(--surface-variant)]'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        paymentMethod === 'NAGAD'
                          ? 'border-[#F7941D]'
                          : 'border-[var(--on-surface-variant)]/40'
                      }`}
                    >
                      {paymentMethod === 'NAGAD' && (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#F7941D]" />
                      )}
                    </span>
                    <img
                      src="/assets/ic_nagad.png"
                      alt="Nagad"
                      className="h-9 w-9 shrink-0 rounded-full bg-white object-contain p-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[var(--on-surface)]">
                          {isBangla ? 'নগদ (সেন্ড মানি)' : 'Nagad (Send Money)'}
                        </span>
                        <span className="rounded bg-[#F7941D]/18 px-1.5 py-0.5 text-xs font-bold text-[#F7941D]">
                          Instant
                        </span>
                      </div>
                      <div className="text-xs text-[var(--on-surface-variant)]">
                        {isBangla
                          ? `ক্যাশআউট চার্জ ${toBanglaNumerals(formatCashoutRatePercent(storeConfig.nagadCashoutRate))} প্রযোজ্য`
                          : `Send Money to Miles TECH Personal (+${formatCashoutRatePercent(storeConfig.nagadCashoutRate)} cashout fee)`}
                      </div>
                    </div>
                  </button>

                  {paymentMethod === 'NAGAD' && renderMfsDetails('NAGAD')}
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Items Preview & Order Summary */}
          <div className="space-y-4">
            {/* Items Preview */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="text-sm font-bold text-[var(--on-surface)]">
                {isBangla
                  ? `অর্ডারের পণ্যসমূহ (${formatNumberLocalized(cartSummary.totalItemCount, true)})`
                  : `Items in Order (${cartSummary.totalItemCount})`}
              </h2>
              <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {cartSummary.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex shrink-0 flex-col items-center gap-1"
                  >
                    <div className="product-image-well relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl p-2">
                      <TransparentProductImage
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-full w-full rounded-md object-contain"
                      />
                      <span className="absolute right-1 bottom-1 z-10 rounded bg-[#E8262B] px-1 py-0.5 text-xs font-bold text-white">
                        x{formatNumberLocalized(item.quantity, isBangla)}
                      </span>
                    </div>
                    {item.variantName &&
                      item.variantName.toLowerCase() !== 'standard' && (
                        <span
                          title={item.variantName}
                          className="max-w-[76px] truncate text-xs font-medium text-[var(--on-surface-variant)]"
                        >
                          {item.variantName}
                        </span>
                      )}
                  </div>
                ))}
              </div>
            </section>

            {/* Promo Code Box (Zero demo codes — live Firestore validation) */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-[var(--on-surface)]">
                <Tag className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                <span>{isBangla ? 'প্রোমো কোড' : 'Promo Code'}</span>
              </div>

              {cartSummary.appliedPromo ? (
                <div className="flex items-center justify-between rounded-xl border border-[#00C853]/35 bg-[#00C853]/10 px-3 py-2.5">
                  <div>
                    <span className="font-mono-tech text-xs font-bold text-[#00A143] dark:text-[#4ADE80]">
                      {cartSummary.appliedPromo.code}
                    </span>
                    <span className="ml-2 text-xs font-semibold text-[var(--on-surface)]">
                      (-{formatPrice(cartSummary.appliedPromo.discountAmount, isBangla)})
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={isBangla ? 'কোড সরান' : 'Remove promo code'}
                    onClick={() => {
                      removeCoupon();
                      setPromoError(null);
                    }}
                    className="cursor-pointer rounded p-1 text-[var(--on-surface-variant)] hover:text-[#DC2626]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyPromo} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value.toUpperCase());
                        if (promoError) setPromoError(null);
                      }}
                      placeholder={
                        isBangla ? 'প্রোমো কোড লিখুন' : 'Enter promo code'
                      }
                      className="font-mono-tech h-10 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-semibold uppercase text-[var(--on-surface)] outline-none focus:border-[#DC2626] dark:focus:border-[#E8262B]"
                    />
                    <MilesTechButton
                      type="submit"
                      size="sm"
                      isLoading={isApplyingPromo}
                      disabled={!promoInput.trim() || cartSummary.items.length === 0}
                    >
                      {s.actionApply}
                    </MilesTechButton>
                  </div>
                  {promoError && (
                    <p className="text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]">
                      {promoError}
                    </p>
                  )}
                </form>
              )}
            </section>

            {/* Cost Breakdown */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="text-sm font-bold text-[var(--on-surface)]">
                {isBangla ? 'অর্ডার সারাংশ' : 'Order Summary'}
              </h2>
              <div className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--on-surface-variant)]">
                    {isBangla ? 'সাবটোটাল' : 'Subtotal'}
                  </span>
                  <span className="font-semibold text-[var(--on-surface)]">
                    {formatPrice(cartSummary.subtotal, isBangla)}
                  </span>
                </div>

                {cartSummary.discount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--on-surface-variant)]">
                      {isBangla ? 'প্রোমো ছাড়' : 'Promo Discount'}
                      {cartSummary.appliedPromo
                        ? ` (${cartSummary.appliedPromo.code})`
                        : ''}
                    </span>
                    <span className="font-semibold text-[#00C853]">
                      -{formatPrice(cartSummary.discount, isBangla)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-[var(--on-surface-variant)]">
                    {isBangla ? 'ডেলিভারি চার্জ' : 'Delivery Fee'}
                  </span>
                  <span
                    className={`font-semibold ${
                      deliveryFee === 0
                        ? 'text-[#00C853]'
                        : 'text-[var(--on-surface)]'
                    }`}
                  >
                    {deliveryFee === 0
                      ? s.deliveryFree
                      : formatPrice(deliveryFee, isBangla)}
                  </span>
                </div>

                {cashout.cashoutCharge > 0 && cashout.cashoutProvider && (
                  <div className="flex justify-between">
                    <span className="text-[var(--on-surface-variant)]">
                      {isBangla
                        ? `${cashout.cashoutProvider === 'bKash' ? 'বিকাশ' : 'নগদ'} ক্যাশআউট চার্জ (${toBanglaNumerals(formatCashoutRatePercent(cashout.cashoutRate))})`
                        : `${cashout.cashoutProvider} Cashout Charge (${formatCashoutRatePercent(cashout.cashoutRate)})`}
                    </span>
                    <span
                      style={{
                        color:
                          cashout.cashoutProvider === 'bKash'
                            ? '#E2136E'
                            : '#F7941D',
                      }}
                      className="font-bold"
                    >
                      {formatPrice(cashout.cashoutCharge, isBangla)}
                    </span>
                  </div>
                )}

                <div className="border-t border-[var(--border)] pt-3 flex items-center justify-between">
                  <span className="font-bold text-[var(--on-surface)]">
                    {totalPayableLabel}
                  </span>
                  <span className="text-xl font-extrabold text-[#E8262B]">
                    {formatPrice(totalAmount, isBangla)}
                  </span>
                </div>
              </div>

              <div className="mt-4 hidden md:block">
                <MilesTechButton
                  fullWidth
                  isLoading={isPlacing}
                  disabled={cartSummary.items.length === 0}
                  onClick={
                    user
                      ? handlePlaceOrder
                      : () => navigate('/login?redirect=/checkout')
                  }
                >
                  {user
                    ? placeOrderLabel
                    : isBangla
                      ? 'লগইন করে অর্ডার করুন'
                      : 'Sign In to Place Order'}
                </MilesTechButton>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Place Order Footer */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/96 px-4 py-3 backdrop-blur-xl safe-bottom md:hidden">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--on-surface-variant)]">
            {totalPayableLabel}:
          </span>
          <span className="text-lg font-extrabold text-[#E8262B]">
            {formatPrice(totalAmount, isBangla)}
          </span>
        </div>
        <MilesTechButton
          fullWidth
          isLoading={isPlacing}
          disabled={cartSummary.items.length === 0}
          onClick={
            user
              ? handlePlaceOrder
              : () => navigate('/login?redirect=/checkout')
          }
        >
          {user
            ? placeOrderLabel
            : isBangla
              ? 'লগইন করে অর্ডার করুন'
              : 'Sign In to Place Order'}
        </MilesTechButton>
      </div>

      {/* Liquid Glass Address Sheets */}
      <GlassSavedAddressesSheet
        open={showSavedAddresses}
        addresses={savedAddresses}
        selectedAddressId={selectedAddress?.id}
        isBangla={isBangla}
        onSelectAddress={(addr) => {
          setSelectedAddress(addr);
          setIsInsideDhaka(isInsideDhakaLocation(addr.division, addr.district));
          setAddressError(null);
        }}
        onAddNew={() => {
          setShowSavedAddresses(false);
          setShowAddAddress(true);
        }}
        onSetDefault={setDefaultAddress}
        onDelete={deleteAddress}
        onClose={() => setShowSavedAddresses(false)}
      />

      <GlassAddAddressSheet
        open={showAddAddress}
        isBangla={isBangla}
        defaultName={user?.fullName ?? ''}
        defaultPhone={user?.phoneNumber ?? ''}
        onSave={(addrData) => {
          const saved = saveAddress(addrData);
          setSelectedAddress(saved);
          setIsInsideDhaka(
            isInsideDhakaLocation(saved.division, saved.district)
          );
          setAddressError(null);
          showToast(
            isBangla ? 'ঠিকানা সংরক্ষিত হয়েছে' : 'Address saved successfully'
          );
        }}
        onClose={() => setShowAddAddress(false)}
      />
    </div>
  );
};
