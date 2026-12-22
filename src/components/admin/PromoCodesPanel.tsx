import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  Pause,
  Play,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type {
  PromoCode,
  PromoDiscountType,
  PromoScopeType,
} from '../../types/models';
import {
  ALLOWED_PROMO_CATEGORIES,
  getPromoStatus,
  normalizePromoCode,
  PROMO_DURATION_PRESETS,
  type PromoDraftInput,
  type PromoStatus,
} from '../../utils/promoCodeUtils';
import {
  formatDateTime,
  formatNumberLocalized,
  formatPrice,
} from '../../utils/priceFormatter';
import { MilesTechButton } from '../ui/MilesTechButton';
import { GlassModal } from '../ui/GlassDialog';

function toDatetimeLocalValue(millis: number): string {
  const d = new Date(millis);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function getStatusStyle(status: PromoStatus): {
  labelEn: string;
  labelBn: string;
  className: string;
} {
  switch (status) {
    case 'ACTIVE':
      return {
        labelEn: 'Active',
        labelBn: 'সক্রিয়',
        className:
          'border-[#00C853]/35 bg-[#00C853]/12 text-[#00A143] dark:text-[#4ADE80]',
      };
    case 'PAUSED':
      return {
        labelEn: 'Paused',
        labelBn: 'বন্ধ',
        className:
          'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300',
      };
    case 'EXPIRED':
      return {
        labelEn: 'Expired',
        labelBn: 'মেয়াদোত্তীর্ণ',
        className:
          'border-[#DC2626]/35 bg-[#DC2626]/12 text-[#DC2626] dark:text-[#FCA5A5]',
      };
    case 'SCHEDULED':
      return {
        labelEn: 'Scheduled',
        labelBn: 'নির্ধারিত',
        className:
          'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300',
      };
    case 'EXHAUSTED':
      return {
        labelEn: 'Limit Reached',
        labelBn: 'সীমা শেষ',
        className:
          'border-zinc-500/35 bg-zinc-500/12 text-zinc-700 dark:text-zinc-300',
      };
  }
}

export const PromoCodesPanel: React.FC = () => {
  const {
    isBangla,
    products,
    promoCodes,
    isPromoCodesLoading,
    adminCreatePromoCode,
    adminUpdatePromoCode,
    adminTogglePromoCode,
    adminDeletePromoCode,
    showToast,
  } = useStore();

  const [formOpen, setFormOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PromoCode | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Form fields
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<PromoDiscountType>('PERCENT');
  const [discountValue, setDiscountValue] = useState('10');
  const [maxDiscountCap, setMaxDiscountCap] = useState('');
  const [scopeType, setScopeType] = useState<PromoScopeType>('ALL');
  const [allowedCategories, setAllowedCategories] = useState<string[]>([]);
  const [allowedProductIds, setAllowedProductIds] = useState<string[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [minSubtotal, setMinSubtotal] = useState('0');
  const [maxSubtotal, setMaxSubtotal] = useState('');
  const [durationDays, setDurationDays] = useState<number>(7);
  const [expiresAtInput, setExpiresAtInput] = useState(() =>
    toDatetimeLocalValue(Date.now() + 7 * 86_400_000)
  );
  const [usageLimitTotal, setUsageLimitTotal] = useState('');
  const [perUserLimit, setPerUserLimit] = useState('1');
  const [isActive, setIsActive] = useState(true);

  const resetForm = () => {
    setEditingCode(null);
    setCode('');
    setDiscountType('PERCENT');
    setDiscountValue('10');
    setMaxDiscountCap('');
    setScopeType('ALL');
    setAllowedCategories([]);
    setAllowedProductIds([]);
    setProductSearch('');
    setMinSubtotal('0');
    setMaxSubtotal('');
    setDurationDays(7);
    setExpiresAtInput(toDatetimeLocalValue(Date.now() + 7 * 86_400_000));
    setUsageLimitTotal('');
    setPerUserLimit('1');
    setIsActive(true);
    setFormError(null);
  };

  const openCreateModal = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditModal = (promo: PromoCode) => {
    setEditingCode(promo.code);
    setCode(promo.code);
    setDiscountType(promo.discountType);
    setDiscountValue(String(promo.discountValue));
    setMaxDiscountCap(
      promo.maxDiscountCap != null ? String(promo.maxDiscountCap) : ''
    );
    setScopeType(promo.scopeType);
    setAllowedCategories([...promo.allowedCategories]);
    setAllowedProductIds([...promo.allowedProductIds]);
    setProductSearch('');
    setMinSubtotal(String(promo.minSubtotal));
    setMaxSubtotal(promo.maxSubtotal != null ? String(promo.maxSubtotal) : '');
    setDurationDays(promo.durationDays ?? 7);
    setExpiresAtInput(toDatetimeLocalValue(promo.expiresAtMillis));
    setUsageLimitTotal(
      promo.usageLimitTotal != null ? String(promo.usageLimitTotal) : ''
    );
    setPerUserLimit(String(promo.perUserLimit));
    setIsActive(promo.isActive);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSelectDuration = (days: number) => {
    setDurationDays(days);
    setExpiresAtInput(toDatetimeLocalValue(Date.now() + days * 86_400_000));
  };

  const toggleCategory = (catName: string) => {
    setAllowedCategories((prev) =>
      prev.includes(catName)
        ? prev.filter((c) => c !== catName)
        : [...prev, catName]
    );
  };

  const toggleProductId = (pid: string) => {
    setAllowedProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedExpires = new Date(expiresAtInput).getTime();
    if (!Number.isFinite(parsedExpires)) {
      setFormError(
        isBangla
          ? 'সঠিক মেয়াদ শেষের তারিখ ও সময় দিন।'
          : 'Please enter a valid expiry date and time.'
      );
      return;
    }

    const draft: PromoDraftInput = {
      code: editingCode ?? code,
      discountType,
      discountValue: Number(discountValue),
      maxDiscountCap:
        discountType === 'PERCENT' && maxDiscountCap.trim()
          ? Number(maxDiscountCap)
          : null,
      scopeType,
      allowedCategories,
      allowedProductIds,
      minSubtotal: Number(minSubtotal) || 0,
      maxSubtotal: maxSubtotal.trim() ? Number(maxSubtotal) : null,
      durationDays,
      startsAtMillis: Date.now() - 60_000,
      expiresAtMillis: parsedExpires,
      usageLimitTotal: usageLimitTotal.trim() ? Number(usageLimitTotal) : null,
      perUserLimit: Number(perUserLimit) || 1,
      isActive,
    };

    setSaving(true);
    const res = editingCode
      ? await adminUpdatePromoCode(editingCode, draft)
      : await adminCreatePromoCode(draft);
    setSaving(false);

    if (res.ok) {
      setFormOpen(false);
      resetForm();
    } else {
      setFormError(res.error ?? 'Failed to save promo code.');
    }
  };

  const handleCopyCode = async (promoCode: string) => {
    try {
      await navigator.clipboard.writeText(promoCode);
      showToast(
        isBangla ? `কপি হয়েছে: ${promoCode}` : `Copied code: ${promoCode}`
      );
    } catch {
      showToast(promoCode);
    }
  };

  const filteredPromos = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return promoCodes;
    return promoCodes.filter(
      (p) =>
        p.code.toLowerCase().includes(q) ||
        p.scopeType.toLowerCase().includes(q) ||
        p.allowedCategories.some((c) => c.toLowerCase().includes(q))
    );
  }, [promoCodes, searchTerm]);

  const selectableProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const active = products.filter((p) => p.isActive);
    if (!q) return active.slice(0, 40);
    return active
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [products, productSearch]);

  const activeCount = promoCodes.filter(
    (p) => getPromoStatus(p) === 'ACTIVE'
  ).length;
  const totalUses = promoCodes.reduce((sum, p) => sum + p.usedCount, 0);

  return (
    <div className="space-y-4">
      {/* Header & Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0E0E12]">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DC2626]/12 text-[#DC2626] dark:bg-[#E8262B]/15 dark:text-[#E8262B]">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#09090B] dark:text-white">
                {isBangla ? 'প্রোমো কোড ম্যানেজার' : 'Promo Codes'}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-zinc-400">
                {isBangla
                  ? `${formatNumberLocalized(activeCount, true)} সক্রিয় • মোট ব্যবহার ${formatNumberLocalized(totalUses, true)}`
                  : `${activeCount} active • ${totalUses} total redemptions`}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-zinc-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isBangla ? 'কোড খুঁজুন...' : 'Search codes...'}
              className="h-9 w-44 rounded-xl border border-[#E2E8F0] bg-white pr-3 pl-9 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
            />
          </div>
          <MilesTechButton size="sm" pill onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            <span>{isBangla ? 'নতুন কোড তৈরি করুন' : 'Create Promo Code'}</span>
          </MilesTechButton>
        </div>
      </div>

      {/* Table / Empty State */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white dark:border-white/10 dark:bg-[#08080A]">
        {isPromoCodesLoading ? (
          <div className="p-8 text-center text-xs text-[#64748B] dark:text-zinc-400">
            {isBangla ? 'প্রোমো কোড লোড হচ্ছে...' : 'Loading promo codes...'}
          </div>
        ) : filteredPromos.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Tag className="h-8 w-8 text-[#64748B] dark:text-zinc-500" />
            <p className="mt-2.5 text-sm font-bold text-[#09090B] dark:text-white">
              {isBangla ? 'কোনো প্রোমো কোড পাওয়া যায়নি' : 'No Promo Codes Yet'}
            </p>
            <p className="mt-1 max-w-sm text-xs text-[#64748B] dark:text-zinc-400">
              {isBangla
                ? 'কাস্টমার চেকআউটে ছাড় দিতে Firestore-এ প্রথম প্রোমো কোড তৈরি করুন।'
                : 'Create your first live promo code in Firestore to enable customer checkout discounts.'}
            </p>
            <MilesTechButton className="mt-4" size="sm" pill onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              <span>{isBangla ? 'প্রোমো কোড যোগ করুন' : 'Add Promo Code'}</span>
            </MilesTechButton>
          </div>
        ) : (
          <div className="mt-scrollbar overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] uppercase dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-400">
                  <th className="px-4 py-3 font-bold">{isBangla ? 'কোড' : 'Code'}</th>
                  <th className="px-4 py-3 font-bold">{isBangla ? 'ডিসকাউন্ট' : 'Discount'}</th>
                  <th className="px-4 py-3 font-bold">{isBangla ? 'পরিধি' : 'Scope'}</th>
                  <th className="px-4 py-3 font-bold">{isBangla ? 'সীমা' : 'Order Range'}</th>
                  <th className="px-4 py-3 font-bold">{isBangla ? 'ব্যবহার' : 'Usage'}</th>
                  <th className="px-4 py-3 font-bold">{isBangla ? 'মেয়াদ ও অবস্থা' : 'Status / Expiry'}</th>
                  <th className="px-4 py-3 text-right font-bold">{isBangla ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/8">
                {filteredPromos.map((promo) => {
                  const status = getPromoStatus(promo);
                  const style = getStatusStyle(status);
                  const discountLabel =
                    promo.discountType === 'PERCENT'
                      ? `${promo.discountValue}%${
                          promo.maxDiscountCap
                            ? ` (max ${formatPrice(promo.maxDiscountCap, isBangla)})`
                            : ''
                        }`
                      : `${formatPrice(promo.discountValue, isBangla)} OFF`;

                  const scopeLabel =
                    promo.scopeType === 'ALL'
                      ? isBangla
                        ? 'সব পণ্য'
                        : 'All Products'
                      : promo.scopeType === 'CATEGORIES'
                        ? promo.allowedCategories.join(', ')
                        : isBangla
                          ? `${formatNumberLocalized(promo.allowedProductIds.length, true)}টি পণ্য`
                          : `${promo.allowedProductIds.length} product(s)`;

                  return (
                    <tr
                      key={promo.code}
                      className="transition hover:bg-[#F8FAFC]/80 dark:hover:bg-[#111216]"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-tech rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-bold tracking-wider text-[#09090B] dark:border-white/12 dark:bg-[#141419] dark:text-white">
                            {promo.code}
                          </span>
                          <button
                            type="button"
                            aria-label={`Copy ${promo.code}`}
                            onClick={() => handleCopyCode(promo.code)}
                            className="cursor-pointer rounded-md p-1 text-[#64748B] hover:text-[#DC2626] dark:text-zinc-400 dark:hover:text-[#E8262B]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-semibold text-[#09090B] dark:text-white">
                        {discountLabel}
                      </td>

                      <td className="max-w-[200px] px-4 py-3.5 text-[#475569] dark:text-zinc-300">
                        <span className="line-clamp-2">{scopeLabel}</span>
                      </td>

                      <td className="px-4 py-3.5 text-[#475569] dark:text-zinc-300">
                        <div>
                          {isBangla ? 'সর্বনিম্ন' : 'Min'}:{' '}
                          {formatPrice(promo.minSubtotal, isBangla)}
                        </div>
                        {promo.maxSubtotal != null && (
                          <div className="text-[#64748B] dark:text-zinc-500">
                            {isBangla ? 'সর্বোচ্চ' : 'Max'}:{' '}
                            {formatPrice(promo.maxSubtotal, isBangla)}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 font-mono-tech text-[#09090B] dark:text-white">
                        <div>
                          {promo.usedCount} / {promo.usageLimitTotal ?? '∞'}
                        </div>
                        <div className="font-sans text-[#64748B] dark:text-zinc-500">
                          {promo.perUserLimit}x / {isBangla ? 'ইউজার' : 'user'}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold ${style.className}`}
                        >
                          {isBangla ? style.labelBn : style.labelEn}
                        </span>
                        <div className="mt-1 text-[#64748B] dark:text-zinc-400">
                          {formatDateTime(promo.expiresAtMillis)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title={
                              promo.isActive
                                ? isBangla
                                  ? 'বন্ধ করুন'
                                  : 'Pause'
                                : isBangla
                                  ? 'চালু করুন'
                                  : 'Activate'
                            }
                            onClick={() =>
                              adminTogglePromoCode(promo.code, !promo.isActive)
                            }
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]"
                          >
                            {promo.isActive ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            title={isBangla ? 'সম্পাদনা' : 'Edit'}
                            onClick={() => openEditModal(promo)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300 dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title={isBangla ? 'মুছে ফেলুন' : 'Delete'}
                            onClick={() => setDeleteTarget(promo)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/8 text-[#DC2626] transition hover:bg-[#DC2626] hover:text-white dark:border-[#E8262B]/30 dark:text-[#FCA5A5] dark:hover:bg-[#E8262B] dark:hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Promo Code Modal */}
      <GlassModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        variant="dialog"
        wide
      >
        <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Tag className="h-5 w-5 text-[#DC2626] dark:text-[#E8262B]" />
              <h3 className="text-base font-bold text-[#09090B] dark:text-white">
                {editingCode
                  ? isBangla
                    ? `প্রোমো কোড সম্পাদনা (${editingCode})`
                    : `Edit Promo Code (${editingCode})`
                  : isBangla
                    ? 'নতুন প্রোমো কোড তৈরি করুন'
                    : 'Create Promo Code'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#64748B] hover:bg-[#F1F5F9] dark:text-zinc-400 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-scrollbar max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            {/* Code + Status */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                  {isBangla ? 'প্রোমো কোড *' : 'Promo Code *'}
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingCode)}
                  value={code}
                  onChange={(e) => setCode(normalizePromoCode(e.target.value))}
                  placeholder={isBangla ? 'যেমন: EID15' : 'e.g. SAVE15'}
                  className="font-mono-tech h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-bold uppercase text-[#09090B] outline-none focus:border-[#DC2626] disabled:opacity-60 dark:border-white/12 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                  {isBangla ? 'অবস্থা' : 'Status'}
                </label>
                <button
                  type="button"
                  onClick={() => setIsActive((v) => !v)}
                  className={`flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-xs font-bold transition ${
                    isActive
                      ? 'border-[#00C853]/40 bg-[#00C853]/12 text-[#00A143] dark:text-[#4ADE80]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-400'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isActive
                      ? isBangla
                        ? 'সক্রিয়'
                        : 'Active'
                      : isBangla
                        ? 'বন্ধ'
                        : 'Paused'}
                  </span>
                </button>
              </div>
            </div>

            {/* Discount Type, Value & Max Cap */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                  {isBangla ? 'ডিসকাউন্ট ধরন' : 'Discount Type'}
                </label>
                <select
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value as PromoDiscountType)
                  }
                  className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                >
                  <option value="PERCENT">
                    {isBangla ? 'শতকরা (%)' : 'Percentage (%)'}
                  </option>
                  <option value="FIXED">
                    {isBangla ? 'নির্দিষ্ট (৳)' : 'Fixed Amount (৳)'}
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                  {discountType === 'PERCENT'
                    ? isBangla
                      ? 'ডিসকাউন্ট (%) *'
                      : 'Discount Value (%) *'
                    : isBangla
                      ? 'ডিসকাউন্ট (৳) *'
                      : 'Discount Value (৳) *'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={discountType === 'PERCENT' ? 100 : undefined}
                  step="any"
                  required
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                />
              </div>

              {discountType === 'PERCENT' && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                    {isBangla ? 'সর্বোচ্চ ছাড় (৳)' : 'Max Cap (৳, optional)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={maxDiscountCap}
                    onChange={(e) => setMaxDiscountCap(e.target.value)}
                    placeholder={isBangla ? 'সীমাহীন' : 'No cap'}
                    className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                  />
                </div>
              )}
            </div>

            {/* Scope Selector */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                {isBangla ? 'প্রযোজ্য পরিধি' : 'Applicability Scope'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'ALL', en: 'All Products', bn: 'সব পণ্য' },
                    { id: 'CATEGORIES', en: 'Categories', bn: 'ক্যাটাগরি' },
                    { id: 'PRODUCTS', en: 'Specific Products', bn: 'নির্দিষ্ট পণ্য' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScopeType(s.id)}
                    className={`h-9 cursor-pointer rounded-xl border px-2 text-xs font-bold transition ${
                      scopeType === s.id
                        ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#DC2626]/50 dark:border-white/10 dark:bg-[#141419] dark:text-zinc-300'
                    }`}
                  >
                    {isBangla ? s.bn : s.en}
                  </button>
                ))}
              </div>

              {scopeType === 'CATEGORIES' && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {ALLOWED_PROMO_CATEGORIES.map((cat) => {
                    const checked = allowedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          checked
                            ? 'border-[#DC2626] bg-[#DC2626]/12 text-[#DC2626] dark:border-[#E8262B] dark:bg-[#E8262B]/18 dark:text-white'
                            : 'border-[#E2E8F0] bg-white text-[#475569] dark:border-white/12 dark:bg-[#08080A] dark:text-zinc-400'
                        }`}
                      >
                        {checked ? '✓ ' : ''}
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}

              {scopeType === 'PRODUCTS' && (
                <div className="mt-2.5 space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-white/10 dark:bg-[#0E0E12]">
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder={
                      isBangla ? 'পণ্য খুঁজুন...' : 'Filter products by name or brand...'
                    }
                    className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A] dark:text-white"
                  />
                  <div className="mt-scrollbar max-h-40 space-y-1 overflow-y-auto pr-1">
                    {selectableProducts.map((p) => {
                      const checked = allowedProductIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleProductId(p.id)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                            checked
                              ? 'border-[#DC2626] bg-[#DC2626]/10 font-semibold text-[#09090B] dark:border-[#E8262B] dark:bg-[#E8262B]/15 dark:text-white'
                              : 'border-transparent bg-white text-[#475569] hover:border-[#E2E8F0] dark:bg-[#141419] dark:text-zinc-300'
                          }`}
                        >
                          <span className="truncate pr-2">{p.title}</span>
                          <span className="shrink-0 font-bold text-[#DC2626] dark:text-[#E8262B]">
                            {checked ? '✓' : '+'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400">
                    {isBangla
                      ? `${formatNumberLocalized(allowedProductIds.length, true)}টি পণ্য নির্বাচিত`
                      : `${allowedProductIds.length} product(s) selected`}
                  </p>
                </div>
              )}
            </div>

            {/* Min / Max Subtotal */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                  {isBangla ? 'সর্বনিম্ন অর্ডার (৳)' : 'Min Subtotal (৳)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={minSubtotal}
                  onChange={(e) => setMinSubtotal(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                  {isBangla ? 'সর্বোচ্চ অর্ডার (৳, ঐচ্ছিক)' : 'Max Subtotal (৳, optional)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxSubtotal}
                  onChange={(e) => setMaxSubtotal(e.target.value)}
                  placeholder={isBangla ? 'সীমাহীন' : 'No max'}
                  className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                />
              </div>
            </div>

            {/* Duration Presets & Expiry Timestamp */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                {isBangla ? 'মেয়াদ (দিন ও তারিখ)' : 'Duration Preset & Expiry'}
              </label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {PROMO_DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.days}
                    type="button"
                    onClick={() => handleSelectDuration(preset.days)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      durationDays === preset.days
                        ? 'border-[#DC2626] bg-[#DC2626] text-white dark:border-[#E8262B] dark:bg-[#E8262B]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] dark:border-white/12 dark:bg-[#141419] dark:text-zinc-300'
                    }`}
                  >
                    {isBangla ? preset.labelBn : preset.labelEn}
                  </button>
                ))}
              </div>
              <input
                type="datetime-local"
                required
                value={expiresAtInput}
                onChange={(e) => setExpiresAtInput(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
              />
            </div>

            {/* Usage Limits */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                  {isBangla ? 'মোট ব্যবহারের সীমা (ঐচ্ছিক)' : 'Total Usage Limit (optional)'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={usageLimitTotal}
                  onChange={(e) => setUsageLimitTotal(e.target.value)}
                  placeholder={isBangla ? 'সীমাহীন' : 'Unlimited'}
                  className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#09090B] dark:text-zinc-200">
                  {isBangla ? 'প্রতি ব্যবহারকারীর সীমা *' : 'Per-User Limit *'}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={perUserLimit}
                  onChange={(e) => setPerUserLimit(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#09090B] outline-none focus:border-[#DC2626] dark:border-white/12 dark:bg-[#08080A] dark:text-white dark:focus:border-[#E8262B]"
                />
              </div>
            </div>
          </div>

          {formError && (
            <p className="rounded-xl border border-[#DC2626]/35 bg-[#DC2626]/10 px-3 py-2 text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
            <MilesTechButton
              type="button"
              variant="outlined"
              size="sm"
              onClick={() => setFormOpen(false)}
            >
              {isBangla ? 'বাতিল' : 'Cancel'}
            </MilesTechButton>
            <MilesTechButton type="submit" size="sm" isLoading={saving}>
              {editingCode
                ? isBangla
                  ? 'আপডেট করুন'
                  : 'Save Changes'
                : isBangla
                  ? 'কোড সংরক্ষণ করুন'
                  : 'Create Code'}
            </MilesTechButton>
          </div>
        </form>
      </GlassModal>

      {/* Delete Confirmation Modal */}
      <GlassModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        variant="dialog"
      >
        <div className="p-5 text-center">
          <h3 className="text-base font-bold text-[#09090B] dark:text-white">
            {isBangla ? 'প্রোমো কোড মুছে ফেলবেন?' : 'Delete Promo Code?'}
          </h3>
          <p className="mt-1.5 text-xs text-[#64748B] dark:text-zinc-400">
            {isBangla
              ? `"${deleteTarget?.code ?? ''}" কোডটি স্থায়ীভাবে মুছে ফেলা হবে।`
              : `This will permanently delete "${deleteTarget?.code ?? ''}" from Firestore.`}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <MilesTechButton
              variant="outlined"
              size="sm"
              onClick={() => setDeleteTarget(null)}
            >
              {isBangla ? 'বাতিল' : 'Cancel'}
            </MilesTechButton>
            <MilesTechButton
              size="sm"
              onClick={async () => {
                if (deleteTarget) {
                  await adminDeletePromoCode(deleteTarget.code);
                }
                setDeleteTarget(null);
              }}
            >
              {isBangla ? 'মুছে ফেলুন' : 'Delete'}
            </MilesTechButton>
          </div>
        </div>
      </GlassModal>
    </div>
  );
};
