import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { OrderStatus } from '../types/models';
import {
  formatDateTime,
  formatNumberLocalized,
  formatPrice,
  formatShortDateTime,
} from '../utils/priceFormatter';
import { OFFICIAL_FACEBOOK_URL } from '../utils/checkoutMath';
import { OrderStatusBadge } from './OrderHistoryPage';
import { MilesTechButton } from '../components/ui/MilesTechButton';
import { GlassModal } from '../components/ui/GlassDialog';
import { TransparentProductImage } from '../components/product/TransparentProductImage';

const STATUS_INDEX: Record<OrderStatus, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  SHIPPED: 2,
  DELIVERED: 3,
  CANCELLED: -1,
};

export const OrderDetailsPage: React.FC = () => {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const {
    isBangla,
    getOrderById,
    cancelOrder,
    reorder,
    storeConfig,
    showToast,
  } = useStore();
  const [cancelOpen, setCancelOpen] = useState(false);

  const order = getOrderById(orderId);

  if (!order) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
        <p className="text-base font-semibold text-[var(--on-surface-variant)]">
          {isBangla ? 'অর্ডার পাওয়া যায়নি' : 'Order not found'}
        </p>
        <MilesTechButton className="mt-4" onClick={() => navigate('/orders')}>
          {isBangla ? 'অর্ডার তালিকায় যান' : 'View My Orders'}
        </MilesTechButton>
      </div>
    );
  }

  const currentIdx = STATUS_INDEX[order.status];
  const milestones: { status: OrderStatus; title: string; subtitle: string }[] = [
    {
      status: 'PENDING',
      title: isBangla ? 'অর্ডার গ্রহণ করা হয়েছে' : 'Order Placed',
      subtitle: isBangla
        ? 'আপনার অর্ডারটি গ্রহণ করা হয়েছে'
        : 'Your order was received',
    },
    {
      status: 'CONFIRMED',
      title: isBangla ? 'নিশ্চিত ও প্রক্রিয়াধীন' : 'Confirmed & Processing',
      subtitle: isBangla
        ? 'পণ্য যাচাই ও প্যাকেজিং চলছে'
        : 'Items verified and packed',
    },
    {
      status: 'SHIPPED',
      title: isBangla
        ? 'কুরিয়ারে হস্তান্তর করা হয়েছে'
        : 'Shipped with Courier',
      subtitle: isBangla
        ? 'স্টিডফাস্ট/পাঠাও কুরিয়ারের মাধ্যমে পাঠানো হচ্ছে'
        : 'On the way via Steadfast/Pathao',
    },
    {
      status: 'DELIVERED',
      title: isBangla ? 'বিতরণ সম্পন্ন' : 'Delivered',
      subtitle: isBangla
        ? 'গ্রাহকের কাছে পার্সেল হস্তান্তর করা হয়েছে'
        : 'Parcel handed over to customer',
    },
  ];

  const paymentMethodLabel =
    order.paymentMethod === 'BKASH'
      ? 'bKash (Send Money)'
      : order.paymentMethod === 'NAGAD'
        ? 'Nagad (Send Money)'
        : isBangla
          ? 'ক্যাশ অন ডেলিভারি (সিওডি)'
          : 'Cash on Delivery (COD)';

  return (
    <div className="min-h-[100dvh] pb-16">
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-[var(--border)] bg-[var(--bg)]/94 px-3 py-2.5 backdrop-blur-xl safe-top md:top-16">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-2">
          <button
            type="button"
            aria-label="Back"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--on-bg)] hover:bg-[var(--surface-variant)]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-lg font-bold text-[var(--on-bg)]">
            {isBangla ? 'অর্ডারের বিবরণ' : 'Order Details'}
          </h1>
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-4 px-4 pt-4">
        {/* Order Header */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="block text-xs font-bold tracking-widest text-[var(--on-surface-variant)] uppercase">
                {isBangla ? 'অর্ডার আইডি' : 'ORDER ID'}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(order.orderId);
                  showToast(
                    isBangla
                      ? `কপি করা হয়েছে: ${order.orderId}`
                      : `Copied: ${order.orderId}`
                  );
                }}
                className="mt-0.5 inline-flex cursor-pointer items-center gap-1.5 text-base font-bold text-[var(--on-surface)]"
              >
                <span className="font-mono-tech">{order.orderId}</span>
                <Copy className="h-4 w-4 text-[var(--on-surface-variant)]" />
              </button>
            </div>
            <OrderStatusBadge status={order.status} isBangla={isBangla} />
          </div>
          <p className="mt-1.5 text-xs text-[var(--on-surface-variant)]">
            {isBangla ? 'অর্ডারের তারিখ: ' : 'Placed on '}
            {formatDateTime(order.createdAtMillis)}
          </p>
        </section>

        {/* Order Tracking Timeline */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="mb-4 text-base font-bold text-[var(--on-surface)]">
            {isBangla ? 'ট্র্যাকিং অগ্রগতি' : 'Tracking Progress'}
          </h2>

          {order.status === 'CANCELLED' ? (
            <div className="rounded-xl bg-[#E8262B]/14 p-3.5 text-sm font-bold text-[#E8262B]">
              {isBangla
                ? 'এই অর্ডারটি বাতিল করা হয়েছে।'
                : 'This order has been cancelled.'}
              {order.cancellationReason && (
                <p className="mt-1 text-xs font-normal text-[var(--on-surface-variant)]">
                  {order.cancellationReason}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-0">
              {milestones.map((m, idx) => {
                const completed = idx <= currentIdx;
                const isCurrent = idx === currentIdx;
                const isLast = idx === milestones.length - 1;
                const entry = order.timeline.find((t) => t.status === m.status);

                return (
                  <div key={m.status} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                          isCurrent
                            ? 'bg-[#E8262B] text-white shadow-[0_0_12px_rgba(232,38,43,0.5)]'
                            : completed
                              ? 'bg-[#00C853] text-white'
                              : 'bg-[var(--border)] text-[var(--on-surface-variant)]'
                        }`}
                      >
                        {completed ? (
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-current opacity-50" />
                        )}
                      </div>
                      {!isLast && (
                        <div
                          className={`my-0.5 h-10 w-0.5 ${
                            idx < currentIdx ? 'bg-[#00C853]' : 'bg-[var(--border)]'
                          }`}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pb-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-sm ${
                            completed
                              ? 'font-bold text-[var(--on-surface)]'
                              : 'font-medium text-[var(--on-surface-variant)]'
                          }`}
                        >
                          {m.title}
                        </span>
                        {entry && (
                          <span className="text-xs text-[var(--on-surface-variant)]">
                            {formatShortDateTime(entry.timestampMillis)}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--on-surface-variant)]">
                        {entry?.note ?? m.subtitle}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Address + Payment Breakdown Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="mb-2.5 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#E8262B]" />
              <h2 className="text-sm font-bold text-[var(--on-surface)]">
                {isBangla ? 'ডেলিভারির ঠিকানা' : 'Delivery Address'}
              </h2>
            </div>
            <p className="text-sm font-bold text-[var(--on-surface)]">
              {order.shippingAddress.fullName}
            </p>
            <p className="text-xs text-[var(--on-surface-variant)]">
              {order.shippingAddress.phoneNumber}
            </p>
            <p className="mt-1 text-xs text-[var(--on-surface-variant)]">
              {order.shippingAddress.streetAddress},{' '}
              {order.shippingAddress.district}, {order.shippingAddress.division}
            </p>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="mb-2.5 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#E8262B]" />
              <h2 className="text-sm font-bold text-[var(--on-surface)]">
                {isBangla ? 'পেমেন্টের বিবরণ' : 'Payment Breakdown'}
              </h2>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--on-surface-variant)]">Method</span>
                <span className="font-semibold text-[var(--on-surface)]">
                  {paymentMethodLabel}
                </span>
              </div>
              {order.senderNumber && (
                <div className="flex justify-between">
                  <span className="text-[var(--on-surface-variant)]">Sender</span>
                  <span className="font-mono-tech font-semibold text-[var(--on-surface)]">
                    {order.senderNumber}
                  </span>
                </div>
              )}
              {order.transactionId && (
                <div className="flex justify-between">
                  <span className="text-[var(--on-surface-variant)]">TrxID</span>
                  <span className="font-mono-tech font-bold text-[#E8262B]">
                    {order.transactionId}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1">
                <span className="text-[var(--on-surface-variant)]">Subtotal</span>
                <span className="font-semibold">
                  {formatPrice(order.subtotal, isBangla)}
                </span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--on-surface-variant)]">
                    Discount
                  </span>
                  <span className="font-semibold text-[#00C853]">
                    -{formatPrice(order.discountAmount, isBangla)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[var(--on-surface-variant)]">
                  Delivery Fee
                </span>
                <span className="font-semibold">
                  {order.deliveryFee === 0
                    ? 'FREE'
                    : formatPrice(order.deliveryFee, isBangla)}
                </span>
              </div>
              {order.cashoutCharge > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--on-surface-variant)]">
                    {order.cashoutProvider} Cashout Charge
                  </span>
                  <span
                    style={{
                      color:
                        order.cashoutProvider === 'bKash'
                          ? '#E2136E'
                          : '#F7941D',
                    }}
                    className="font-bold"
                  >
                    {formatPrice(order.cashoutCharge, isBangla)}
                  </span>
                </div>
              )}
              <div className="mt-2 flex justify-between border-t border-[var(--border)] pt-2 text-sm font-extrabold">
                <span>Total</span>
                <span className="text-[#E8262B]">
                  {formatPrice(order.totalAmount, isBangla)}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Ordered Items */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--on-bg)]">
            {isBangla ? 'এই অর্ডারের পণ্যসমূহ' : 'Items in this order'}
          </h2>
          {order.items.map((item) => (
            <div
              key={`${item.productId}_${item.variantId}`}
              className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3"
            >
              <div className="product-image-well flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl p-1.5">
                <TransparentProductImage
                  src={item.imageUrl || '/assets/placeholder.png'}
                  alt={item.title}
                  className="h-full w-full rounded-md object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-[var(--on-surface)]">
                  {item.title}
                </div>
                {item.variantName && (
                  <div className="text-xs text-[var(--on-surface-variant)]">
                    {item.variantName}
                  </div>
                )}
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-[var(--on-surface-variant)]">
                    {formatPrice(item.unitPrice, isBangla)} ×{' '}
                    {formatNumberLocalized(item.quantity, isBangla)}
                  </span>
                  <span className="font-bold text-[#E8262B]">
                    {formatPrice(item.unitPrice * item.quantity, isBangla)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* Actions */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <MilesTechButton
            fullWidth
            onClick={() => {
              reorder(order.orderId);
              navigate('/cart');
            }}
          >
            <RotateCcw className="h-4 w-4" />
            <span>
              {isBangla
                ? 'পুনরায় কিনুন (কার্টে যোগ করুন)'
                : 'Buy Again (Add to Cart)'}
            </span>
          </MilesTechButton>
          <MilesTechButton
            variant="secondary"
            fullWidth
            onClick={() =>
              window.open(
                `https://api.whatsapp.com/send?phone=${storeConfig.supportWhatsAppNumber}&text=${encodeURIComponent(`Hi Miles TECH, I need assistance with my Order ID: ${order.orderId}`)}`,
                '_blank',
                'noopener,noreferrer'
              )
            }
          >
            {isBangla ? 'হোয়াটসঅ্যাপ সাপোর্ট' : 'WhatsApp Support'}
          </MilesTechButton>
          <a
            href={OFFICIAL_FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 text-xs font-semibold text-[var(--on-surface-variant)] transition hover:border-[#DC2626] hover:text-[#DC2626] dark:hover:border-[#E8262B] dark:hover:text-[#E8262B]"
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
          {order.status === 'PENDING' && (
            <MilesTechButton
              variant="outlined"
              fullWidth
              onClick={() => setCancelOpen(true)}
            >
              {isBangla ? 'অর্ডার বাতিল করুন' : 'Cancel Order'}
            </MilesTechButton>
          )}
        </div>
      </div>

      <GlassModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        variant="dialog"
        title={isBangla ? 'অর্ডার বাতিল করুন' : 'Cancel Order'}
      >
        <p className="text-sm text-[var(--on-surface-variant)]">
          {isBangla
            ? 'আপনি কি নিশ্চিত যে এই অর্ডারটি বাতিল করতে চান?'
            : 'Are you sure you want to cancel this order? This action cannot be undone.'}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <MilesTechButton variant="ghost" onClick={() => setCancelOpen(false)}>
            {isBangla ? 'ফিরে যান' : 'Go Back'}
          </MilesTechButton>
          <MilesTechButton
            onClick={() => {
              cancelOrder(order.orderId);
              setCancelOpen(false);
            }}
          >
            {isBangla ? 'বাতিল নিশ্চিত করুন' : 'Confirm Cancellation'}
          </MilesTechButton>
        </div>
      </GlassModal>
    </div>
  );
};
