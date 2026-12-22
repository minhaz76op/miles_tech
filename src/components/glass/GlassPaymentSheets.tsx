import React, { useEffect, useState } from 'react';
import { Pencil, Trash2, Wallet } from 'lucide-react';
import type {
  PaymentAccountType,
  PaymentProvider,
  UserPaymentMethod,
} from '../../types/models';
import {
  formatAccountNumber,
  isValidBdPhone,
} from '../../utils/phoneValidator';
import { formatNumberLocalized } from '../../utils/priceFormatter';
import { GlassModal } from '../ui/GlassDialog';
import { MilesTechButton } from '../ui/MilesTechButton';

interface PaymentMethodsSheetProps {
  open: boolean;
  methods: UserPaymentMethod[];
  isBangla: boolean;
  onAddNew: () => void;
  onEdit: (method: UserPaymentMethod) => void;
  onSetDefault: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const GlassPaymentMethodsSheet: React.FC<PaymentMethodsSheetProps> = ({
  open,
  methods,
  isBangla,
  onAddNew,
  onEdit,
  onSetDefault,
  onDelete,
  onClose,
}) => {
  return (
    <GlassModal
      open={open}
      onClose={onClose}
      variant="sheet"
      title={
        isBangla
          ? `পেমেন্ট মাধ্যম (${formatNumberLocalized(methods.length, true)})`
          : `Payment Methods (${methods.length})`
      }
    >
      {methods.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-9 text-center dark:border-white/10 dark:bg-[#0E0E12]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-[#E8262B]">
            <Wallet className="h-7 w-7" />
          </div>
          <p className="mt-3.5 max-w-xs text-sm text-[#475569] dark:text-zinc-400">
            {isBangla
              ? 'কোনো বিকাশ বা নগদ একাউন্ট সংরক্ষিত নেই। চেকআউটে স্বয়ংক্রিয় পূরণের জন্য যোগ করুন।'
              : 'No payment methods saved yet. Add your bKash or Nagad number to auto-fill during checkout.'}
          </p>
          <MilesTechButton pill className="mt-5" onClick={onAddNew}>
            {isBangla ? '+ একাউন্ট যোগ করুন' : '+ Add bKash / Nagad'}
          </MilesTechButton>
        </div>
      ) : (
        <div className="space-y-2.5">
          {methods.map((method) => {
            const isBkash = method.provider === 'BKASH';
            const brandColor = isBkash ? '#E2136E' : '#F7941D';
            return (
              <div
                key={method.id}
                onClick={() => onSetDefault(method.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSetDefault(method.id);
                }}
                style={{
                  borderColor: method.isDefault
                    ? `${brandColor}B0`
                    : 'var(--glass-item-border)',
                }}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border bg-[var(--glass-item-bg)] p-3.5 transition"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
                    <img
                      src={isBkash ? '/assets/ic_bkash.png' : '/assets/ic_nagad.png'}
                      alt={method.provider}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-[var(--on-surface)]">
                        {isBkash ? 'bKash' : 'Nagad'}
                      </span>
                      <span className="rounded bg-[var(--surface-variant)] px-1.5 py-0.5 text-xs font-medium text-[var(--on-surface-variant)]">
                        {method.accountType === 'PERSONAL'
                          ? isBangla
                            ? 'পার্সোনাল'
                            : 'Personal'
                          : isBangla
                            ? 'এজেন্ট'
                            : 'Agent'}
                      </span>
                      {method.isDefault && (
                        <span
                          style={{
                            color: brandColor,
                            backgroundColor: `${brandColor}24`,
                          }}
                          className="rounded px-1.5 py-0.5 text-xs font-bold"
                        >
                          {isBangla ? 'ডিফল্ট' : 'Default'}
                        </span>
                      )}
                    </div>
                    <p className="font-mono-tech mt-0.5 text-sm font-semibold text-[var(--on-surface)]">
                      {formatAccountNumber(method.accountNumber)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label="Edit"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(method);
                    }}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(method.id);
                    }}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--on-surface-variant)] hover:bg-[#E8262B]/15 hover:text-[#E8262B]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
          <MilesTechButton fullWidth className="mt-3" onClick={onAddNew}>
            {isBangla ? '+ একাউন্ট যোগ করুন' : '+ Add bKash / Nagad'}
          </MilesTechButton>
        </div>
      )}
    </GlassModal>
  );
};

interface AddEditPaymentMethodSheetProps {
  open: boolean;
  initialMethod?: UserPaymentMethod | null;
  isBangla: boolean;
  onSave: (method: {
    id?: string;
    provider: PaymentProvider;
    accountNumber: string;
    accountType: PaymentAccountType;
    isDefault: boolean;
  }) => void;
  onClose: () => void;
}

export const GlassAddEditPaymentMethodSheet: React.FC<
  AddEditPaymentMethodSheetProps
> = ({ open, initialMethod, isBangla, onSave, onClose }) => {
  const [provider, setProvider] = useState<PaymentProvider>('BKASH');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountType, setAccountType] = useState<PaymentAccountType>('PERSONAL');
  const [isDefault, setIsDefault] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setProvider(initialMethod?.provider ?? 'BKASH');
      setAccountNumber(initialMethod?.accountNumber ?? '');
      setAccountType(initialMethod?.accountType ?? 'PERSONAL');
      setIsDefault(initialMethod?.isDefault ?? true);
      setError(null);
    }
  }, [open, initialMethod]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = accountNumber.replace(/[^0-9]/g, '');
    if (!isValidBdPhone(digits) || digits.length !== 11) {
      setError(
        isBangla
          ? 'সঠিক ১১ ডিজিটের বিকাশ/নগদ নম্বর দিন (01XXXXXXXXX)'
          : 'Enter a valid 11-digit bKash/Nagad number (01XXXXXXXXX)'
      );
      return;
    }
    onSave({
      id: initialMethod?.id,
      provider,
      accountNumber: digits,
      accountType,
      isDefault,
    });
    onClose();
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      variant="sheet"
      title={
        initialMethod
          ? isBangla
            ? 'পেমেন্ট একাউন্ট এডিট করুন'
            : 'Edit Payment Account'
          : isBangla
            ? 'নতুন পেমেন্ট একাউন্ট'
            : 'Add Payment Account'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {(['BKASH', 'NAGAD'] as PaymentProvider[]).map((p) => {
            const active = provider === p;
            const color = p === 'BKASH' ? '#E2136E' : '#F7941D';
            return (
              <button
                key={p}
                type="button"
                onClick={() => setProvider(p)}
                style={{
                  borderColor: active ? color : 'var(--glass-item-border)',
                  backgroundColor: active ? `${color}1C` : 'var(--glass-item-bg)',
                }}
                className="flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 py-3 transition"
              >
                <img
                  src={p === 'BKASH' ? '/assets/ic_bkash.png' : '/assets/ic_nagad.png'}
                  alt={p}
                  className="h-7 w-7 rounded-full bg-white object-contain p-0.5"
                />
                <span className="text-sm font-bold text-[var(--on-surface)]">
                  {p === 'BKASH' ? 'bKash' : 'Nagad'}
                </span>
              </button>
            );
          })}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
            {isBangla ? 'একাউন্ট নম্বর (১১ ডিজিট)' : 'Account Number (11-digit)'}
          </label>
          <input
            type="tel"
            inputMode="numeric"
            maxLength={11}
            value={accountNumber}
            onChange={(e) =>
              setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 11))
            }
            placeholder="01XXXXXXXXX"
            className="font-mono-tech h-12 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {(['PERSONAL', 'AGENT'] as PaymentAccountType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setAccountType(type)}
              className={`cursor-pointer rounded-xl border py-2.5 text-xs font-bold transition ${
                accountType === type
                  ? 'border-[#E8262B] bg-[#E8262B] text-white'
                  : 'border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] text-[var(--on-surface)]'
              }`}
            >
              {type === 'PERSONAL'
                ? isBangla
                  ? 'পার্সোনাল'
                  : 'Personal'
                : isBangla
                  ? 'এজেন্ট'
                  : 'Agent'}
            </button>
          ))}
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--on-surface)]">
          <span>{isBangla ? 'ডিফল্ট হিসেবে সেট করুন' : 'Set as default account'}</span>
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="h-4 w-4 accent-[#E8262B]"
          />
        </label>

        {error && <p className="text-xs font-semibold text-[#FF5252]">{error}</p>}

        <MilesTechButton type="submit" fullWidth>
          {isBangla ? 'সংরক্ষণ করুন' : 'Save Payment Method'}
        </MilesTechButton>
      </form>
    </GlassModal>
  );
};
