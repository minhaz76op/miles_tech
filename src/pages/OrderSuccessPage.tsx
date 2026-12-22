import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Copy, CreditCard, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../utils/priceFormatter';
import { OFFICIAL_FACEBOOK_URL } from '../utils/checkoutMath';
import { MilesTechButton } from '../components/ui/MilesTechButton';

export const OrderSuccessPage: React.FC = () => {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { isBangla, getOrderById, showToast } = useStore();

  const order = getOrderById(orderId);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(orderId);
      showToast(
        isBangla ? 'অর্ডার আইডি কপি করা হয়েছে' : 'Order ID copied to clipboard'
      );
    } catch {
      showToast(orderId);
    }
  };

  const paymentLabel =
    order?.paymentMethod === 'BKASH'
      ? 'bKash (Send Money)'
      : order?.paymentMethod === 'NAGAD'
        ? 'Nagad (Send Money)'
        : isBangla
          ? 'ক্যাশ অন ডেলিভারি'
          : 'Cash on Delivery';

  return (
    <div className="flex min-h-[85dvh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md text-center">
        <div className="animate-dialog-in mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[#00C853]/15">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#00C853] text-white shadow-[0_8px_28px_rgba(0,200,83,0.45)]">
            <Check className="h-9 w-9" strokeWidth={3} />
          </div>
        </div>

        <h1 className="mt-6 text-2xl font-extrabold text-[var(--on-bg)]">
          {isBangla
            ? 'অর্ডার সফলভাবে সম্পন্ন হয়েছে!'
            : 'Order Placed Successfully!'}
        </h1>
        <p className="mt-2 text-sm text-[var(--on-surface-variant)]">
          {isBangla
            ? 'মাইলস টেক বেছে নেওয়ার জন্য ধন্যবাদ! আপনার গ্যাজেটটি প্রস্তুত করা হচ্ছে।'
            : 'Thank you for choosing Miles TECH! Your gadget is being prepared.'}
        </p>

        {/* Order ID Card */}
        <div className="mt-6 flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-left">
          <div>
            <span className="block text-xs font-bold tracking-widest text-[var(--on-surface-variant)] uppercase">
              {isBangla ? 'অর্ডার আইডি' : 'ORDER ID'}
            </span>
            <span className="font-mono-tech text-base font-bold text-[#E8262B]">
              {orderId}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--surface-variant)] px-3 py-1.5 text-xs font-bold text-[var(--on-surface)]"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{isBangla ? 'কপি' : 'Copy'}</span>
          </button>
        </div>

        {/* Payment & Delivery Summary */}
        <div className="mt-4 space-y-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
          <div className="flex items-start gap-3">
            <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-[#00C853]" />
            <div>
              <div className="text-sm font-bold text-[var(--on-surface)]">
                {paymentLabel}
                {order ? ` • ${formatPrice(order.totalAmount, isBangla)}` : ''}
              </div>
              <p className="text-xs text-[var(--on-surface-variant)]">
                {order?.transactionId
                  ? `TrxID: ${order.transactionId} (${isBangla ? 'যাচাইকরণ চলছে' : 'Under verification'})`
                  : isBangla
                    ? 'কুরিয়ার প্রতিনিধি পৌঁছালে নগদ টাকা প্রদান করুন।'
                    : 'Please keep the cash ready when the courier arrives.'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#E8262B]" />
            <div>
              <div className="text-sm font-bold text-[var(--on-surface)]">
                {isBangla
                  ? 'সম্ভাব্য ডেলিভারি: ২-৩ কার্যদিবস'
                  : 'Estimated Delivery: 2-3 Business Days'}
              </div>
              <p className="text-xs text-[var(--on-surface-variant)]">
                {isBangla
                  ? 'ডেলিভারির পূর্বে আমাদের প্রতিনিধি আপনার সাথে যোগাযোগ করবেন।'
                  : 'Our representative will contact you before delivery.'}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-7 space-y-2.5">
          <MilesTechButton fullWidth onClick={() => navigate('/')}>
            {isBangla ? 'কেনাকাটা চালিয়ে যান' : 'Continue Shopping'}
          </MilesTechButton>
          <MilesTechButton
            variant="outlined"
            fullWidth
            onClick={() => navigate(`/orders/${orderId}`, { replace: true })}
          >
            {isBangla ? 'অর্ডার ট্র্যাক করুন' : 'Track Order'}
          </MilesTechButton>
          <a
            href={OFFICIAL_FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-[var(--on-surface-variant)] transition hover:text-[#DC2626] dark:hover:text-[#E8262B]"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
              <path
                fill="#1877F2"
                d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
              />
              <path
                fill="#FFFFFF"
                d="M16.671 15.543l.532-3.47h-3.328v-2.25c0-.949.465-1.874 1.956-1.874h1.513V4.996s-1.374-.235-2.686-.235c-2.741 0-4.533 1.662-4.533 4.669v2.643H7.078v3.47h3.047v8.385c.611.096 1.238.146 1.875.146s1.264-.05 1.875-.146v-8.385h2.796z"
              />
            </svg>
            <span>
              {isBangla
                ? 'সহায়তা প্রয়োজন? ফেসবুকে যোগাযোগ করুন'
                : 'Need help? Reach us on Facebook'}
            </span>
          </a>
        </div>
      </div>
    </div>
  );
};
