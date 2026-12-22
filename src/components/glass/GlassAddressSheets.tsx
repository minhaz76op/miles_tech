import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MapPin, Trash2 } from 'lucide-react';
import type { Address } from '../../types/models';
import {
  BANGLADESH_DIVISIONS,
  getDistrictsForDivision,
} from '../../utils/bangladeshLocations';
import { isValidBdPhone } from '../../utils/phoneValidator';
import { formatNumberLocalized } from '../../utils/priceFormatter';
import { GlassModal } from '../ui/GlassDialog';
import { MilesTechButton } from '../ui/MilesTechButton';

interface SavedAddressesSheetProps {
  open: boolean;
  addresses: Address[];
  selectedAddressId?: string | null;
  isBangla: boolean;
  onSelectAddress?: (address: Address) => void;
  onAddNew: () => void;
  onSetDefault: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const GlassSavedAddressesSheet: React.FC<SavedAddressesSheetProps> = ({
  open,
  addresses,
  selectedAddressId,
  isBangla,
  onSelectAddress,
  onAddNew,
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
          ? `সংরক্ষিত ঠিকানা (${formatNumberLocalized(addresses.length, true)})`
          : `Saved Addresses (${addresses.length})`
      }
    >
      {addresses.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-9 text-center dark:border-white/10 dark:bg-[#0E0E12]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-[#DC2626] dark:border-white/10 dark:bg-[#141419] dark:text-[#E8262B]">
            <MapPin className="h-7 w-7" />
          </div>
          <p className="mt-3.5 max-w-xs text-sm text-[#475569] dark:text-zinc-400">
            {isBangla
              ? 'এখনও কোনো ঠিকানা সংরক্ষিত নেই। দ্রুত চেকআউটের জন্য নতুন ঠিকানা যোগ করুন।'
              : 'No saved delivery addresses yet. Add an address for faster checkout.'}
          </p>
          <MilesTechButton pill className="mt-5" onClick={onAddNew}>
            {isBangla ? '+ নতুন ঠিকানা যোগ করুন' : '+ Add New Address'}
          </MilesTechButton>
        </div>
      ) : (
        <div className="space-y-2.5">
          {addresses.map((addr) => {
            const isSelected = selectedAddressId
              ? selectedAddressId === addr.id
              : addr.isDefault;
            return (
              <div
                key={addr.id}
                onClick={() => {
                  if (onSelectAddress) {
                    onSelectAddress(addr);
                    onClose();
                  } else {
                    onSetDefault(addr.id);
                  }
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (onSelectAddress) {
                      onSelectAddress(addr);
                      onClose();
                    } else {
                      onSetDefault(addr.id);
                    }
                  }
                }}
                className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                  isSelected
                    ? 'border-[#D32F2F]/80 bg-[#D32F2F]/12'
                    : 'border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] hover:border-[#D32F2F]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-[var(--on-surface)]">
                        {addr.fullName}
                      </span>
                      <span className="rounded-md bg-[var(--surface-variant)] px-1.5 py-0.5 text-xs font-semibold text-[var(--on-surface-variant)]">
                        {addr.label}
                      </span>
                      {addr.isDefault && (
                        <span className="rounded-md bg-[#E8262B]/18 px-1.5 py-0.5 text-xs font-bold text-[#E8262B]">
                          {isBangla ? 'ডিফল্ট' : 'Default'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-medium text-[var(--on-surface-variant)]">
                      {addr.phoneNumber}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--on-surface-variant)]">
                      {addr.streetAddress}
                      {addr.upazilaThana ? `, ${addr.upazilaThana}` : ''},{' '}
                      {addr.district}, {addr.division}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {isSelected && (
                      <CheckCircle2 className="h-4 w-4 text-[#E8262B]" />
                    )}
                    <button
                      type="button"
                      aria-label="Delete address"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(addr.id);
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--on-surface-variant)] hover:bg-[#E8262B]/15 hover:text-[#E8262B]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          <MilesTechButton fullWidth className="mt-3" onClick={onAddNew}>
            {isBangla ? '+ নতুন ঠিকানা যোগ করুন' : '+ Add New Address'}
          </MilesTechButton>
        </div>
      )}
    </GlassModal>
  );
};

interface AddAddressSheetProps {
  open: boolean;
  isBangla: boolean;
  defaultName?: string;
  defaultPhone?: string;
  onSave: (address: Omit<Address, 'id'>) => void;
  onClose: () => void;
}

export const GlassAddAddressSheet: React.FC<AddAddressSheetProps> = ({
  open,
  isBangla,
  defaultName = '',
  defaultPhone = '',
  onSave,
  onClose,
}) => {
  const [fullName, setFullName] = useState(defaultName);
  const [phoneNumber, setPhoneNumber] = useState(defaultPhone);
  const [division, setDivision] = useState('Dhaka');
  const [district, setDistrict] = useState('Dhaka');
  const [upazilaThana, setUpazilaThana] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [label, setLabel] = useState<'Home' | 'Office' | 'Other'>('Home');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFullName(defaultName);
      setPhoneNumber(defaultPhone);
      setDivision('Dhaka');
      setDistrict('Dhaka');
      setUpazilaThana('');
      setStreetAddress('');
      setLandmark('');
      setLabel('Home');
      setError(null);
    }
  }, [open, defaultName, defaultPhone]);

  const districts = useMemo(() => getDistrictsForDivision(division), [division]);

  const handleDivisionChange = (newDiv: string) => {
    setDivision(newDiv);
    const nextDistricts = getDistrictsForDivision(newDiv);
    setDistrict(nextDistricts[0]?.nameEn ?? 'Dhaka');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError(isBangla ? 'প্রাপকের নাম লিখুন' : 'Please enter recipient full name');
      return;
    }
    if (!isValidBdPhone(phoneNumber)) {
      setError(
        isBangla
          ? 'সঠিক বাংলাদেশী নম্বর দিন (01XXXXXXXXX)'
          : 'Enter a valid Bangladesh phone number (01XXXXXXXXX)'
      );
      return;
    }
    if (streetAddress.trim().length < 5) {
      setError(
        isBangla
          ? 'বিস্তারিত বাসা/রোড ঠিকানা লিখুন'
          : 'Please enter complete house/road/area address'
      );
      return;
    }
    setError(null);
    onSave({
      fullName: fullName.trim(),
      phoneNumber: phoneNumber.replace(/[\s-]/g, ''),
      division,
      district,
      upazilaThana: upazilaThana.trim(),
      streetAddress: streetAddress.trim(),
      landmark: landmark.trim() || undefined,
      label,
      isDefault: true,
    });
    onClose();
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      variant="sheet"
      title={isBangla ? 'নতুন ডেলিভারি ঠিকানা' : 'Add New Delivery Address'}
      subtitle={
        isBangla
          ? 'বাংলাদেশের ৮টি বিভাগ ও ৬৪টি জেলা সমর্থিত'
          : 'Supports all 8 Divisions & 64 Districts in Bangladesh'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla ? 'প্রাপকের নাম *' : 'Recipient Name *'}
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={isBangla ? 'আপনার পূর্ণ নাম লিখুন' : 'Enter full name'}
              className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
            </label>
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla ? 'বিভাগ' : 'Division'}
            </label>
            <select
              value={division}
              onChange={(e) => handleDivisionChange(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--surface)] px-3 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
            >
              {BANGLADESH_DIVISIONS.map((div) => (
                <option key={div.nameEn} value={div.nameEn}>
                  {isBangla ? div.nameBn : div.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
              {isBangla ? 'জেলা' : 'District'}
            </label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--surface)] px-3 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
            >
              {districts.map((dist) => (
                <option key={dist.nameEn} value={dist.nameEn}>
                  {isBangla ? dist.nameBn : dist.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
            {isBangla ? 'থানা / উপজেলা' : 'Upazila / Thana'}
          </label>
          <input
            type="text"
            value={upazilaThana}
            onChange={(e) => setUpazilaThana(e.target.value)}
            placeholder={isBangla ? 'আপনার থানা / উপজেলা লিখুন' : 'Enter upazila or thana'}
            className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
            {isBangla ? 'বাসা, রোড ও এলাকা *' : 'House, Road & Area *'}
          </label>
          <input
            type="text"
            value={streetAddress}
            onChange={(e) => setStreetAddress(e.target.value)}
            placeholder={
              isBangla
                ? 'বাসা নং, রোড নং ও এলাকা'
                : 'House no., road & area'
            }
            className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--on-surface-variant)]">
            {isBangla ? 'ল্যান্ডমার্ক (ঐচ্ছিক)' : 'Landmark (Optional)'}
          </label>
          <input
            type="text"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            placeholder={isBangla ? 'যেমন: মসজিদের পাশে' : 'e.g. Opposite City Hospital'}
            className="h-11 w-full rounded-xl border border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#D32F2F]"
          />
        </div>

        {/* Label selector */}
        <div className="flex gap-2 pt-1">
          {(['Home', 'Office', 'Other'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setLabel(item)}
              className={`flex-1 cursor-pointer rounded-xl border py-2 text-xs font-bold transition ${
                label === item
                  ? 'border-[#E8262B] bg-[#E8262B] text-white'
                  : 'border-[var(--glass-item-border)] bg-[var(--glass-item-bg)] text-[var(--on-surface)]'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {error && (
          <p className="text-xs font-semibold text-[#FF5252]">{error}</p>
        )}

        <MilesTechButton type="submit" fullWidth>
          {isBangla ? 'ঠিকানা সংরক্ষণ করুন' : 'Save Address'}
        </MilesTechButton>
      </form>
    </GlassModal>
  );
};
