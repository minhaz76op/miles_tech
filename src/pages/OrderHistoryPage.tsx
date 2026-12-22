import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronRight,
  Copy,
  ReceiptText,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Order, OrderStatus } from '../types/models';
import {
  formatDateTime,
  formatNumberLocalized,
  formatPrice,
} from '../utils/priceFormatter';
import { MilesTechButton } from '../components/ui/MilesTechButton';
import { GlassModal } from '../components/ui/GlassDialog';
import { TransparentProductImage } from '../components/product/TransparentProductImage';

type TabFilter = 'ALL' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED';

export const OrderStatusBadge: React.FC<{
  status: OrderStatus;
  isBangla: boolean;
}> = ({ status, isBangla }) => {
  const cfg: Record<
    OrderStatus,
    { bg: string; color: string; en: string; bn: string }
  > = {
    PENDING: {
      bg: 'rgba(255,160,0,0.16)',
      color: '#FFA000',
      en: 'Pending',
      bn: 'অপেক্ষমান',
    },
    CONFIRMED: {
      bg: 'rgba(59,130,246,0.16)',
      color: '#3B82F6',
      en: 'Confirmed',
      bn: 'নিশ্চিত',
    },
    SHIPPED: {
      bg: 'rgba(139,92,246,0.16)',
      color: '#8B5CF6',
      en: 'Shipped',
      bn: 'পাঠানো হয়েছে',
    },
    DELIVERED: {
      bg: 'rgba(0,200,83,0.16)',
      color: '#00C853',
      en: 'Delivered',
      bn: 'বিতরণকৃত',
    },
    CANCELLED: {
      bg: 'rgba(232,38,43,0.16)',
      color: '#E8262B',
      en: 'Cancelled',
      bn: 'বাতিল',
    },
  };
  const c = cfg[status];
  return (
    <span
      style={{ backgroundColor: c.bg, color: c.color }}
      className="inline-flex rounded-md px-2 py-0.5 text-xs font-bold"
    >
      {isBangla ? c.bn : c.en}
    </span>
  );
};

export const OrderHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    isBangla,
    userOrders,
    cancelOrder,
    reorder,
    storeConfig,
    showToast,
  } = useStore();

  const [selectedTab, setSelectedTab] = useState<TabFilter>('ALL');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [orderToCancel, setOrderToCancel] = useState<Order | null>(null);

  const counts = useMemo(() => {
    const active = userOrders.filter(
      (o) =>
        o.status === 'PENDING' ||
        o.status === 'CONFIRMED' ||
        o.status === 'SHIPPED'
    ).length;
    const delivered = userOrders.filter((o) => o.status === 'DELIVERED').length;
    const cancelled = userOrders.filter((o) => o.status === 'CANCELLED').length;
    return {
      ALL: userOrders.length,
      ACTIVE: active,
      DELIVERED: delivered,
      CANCELLED: cancelled,
    };
  }, [userOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return userOrders.filter((o) => {
      const tabMatch =
        selectedTab === 'ALL' ||
        (selectedTab === 'ACTIVE' &&
          (o.status === 'PENDING' ||
            o.status === 'CONFIRMED' ||
            o.status === 'SHIPPED')) ||
        (selectedTab === 'DELIVERED' && o.status === 'DELIVERED') ||
        (selectedTab === 'CANCELLED' && o.status === 'CANCELLED');

      const queryMatch =
        !q ||
        o.orderId.toLowerCase().includes(q) ||
        o.items.some((i) => i.title.toLowerCase().includes(q));

      return tabMatch && queryMatch;
    });
  }, [userOrders, selectedTab, searchQuery]);

  const tabs: { key: TabFilter; label: string }[] = [
    { key: 'ALL', label: isBangla ? 'সকল' : 'All' },
    { key: 'ACTIVE', label: isBangla ? 'চলমান' : 'Active' },
    { key: 'DELIVERED', label: isBangla ? 'বিতরণকৃত' : 'Delivered' },
    { key: 'CANCELLED', label: isBangla ? 'বাতিল' : 'Cancelled' },
  ];

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      showToast(
        isBangla ? `অর্ডার আইডি কপি করা হয়েছে: ${id}` : `Order ID copied: ${id}`
      );
    } catch {
      showToast(id);
    }
  };

  return (
    <div className="min-h-[100dvh] pb-16">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/94 backdrop-blur-xl safe-top md:top-16">
        <div className="mx-auto max-w-4xl px-4 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Back"
                onClick={() => navigate(-1)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--on-bg)] hover:bg-[var(--surface-variant)]"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-lg font-bold text-[var(--on-bg)]">
                {isBangla ? 'আমার অর্ডারসমূহ' : 'My Orders'}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl ${
                searchOpen
                  ? 'bg-[#E8262B]/15 text-[#E8262B]'
                  : 'bg-[var(--surface-variant)] text-[var(--on-surface)]'
              }`}
            >
              {searchOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Search className="h-4 w-4" />
              )}
            </button>
          </div>

          {searchOpen && (
            <div className="mt-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isBangla
                    ? 'অর্ডার আইডি বা পণ্যের নাম দিয়ে খুঁজুন...'
                    : 'Search by Order ID or item title...'
                }
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--on-surface)] outline-none focus:border-[#E8262B]"
              />
            </div>
          )}

          <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto pb-1">
            {tabs.map((tab) => {
              const active = selectedTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedTab(tab.key)}
                  className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-[#E8262B] bg-[#E8262B] text-white'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--on-surface)]'
                  }`}
                >
                  {tab.label} ({formatNumberLocalized(counts[tab.key], isBangla)})
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 pt-4">
        {filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-variant)] text-[#E8262B]">
              <ReceiptText className="h-9 w-9" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[var(--on-bg)]">
              {isBangla ? 'কোনো অর্ডার পাওয়া যায়নি' : 'No orders found'}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-[var(--on-surface-variant)]">
              {isBangla
                ? 'আপনার অর্ডারের ইতিহাস এখানে প্রদর্শিত হবে। এখনই কেনাকাটা শুরু করুন!'
                : 'Your orders will appear here once you make a purchase at Miles TECH!'}
            </p>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <MilesTechButton onClick={() => navigate('/')}>
                {isBangla ? 'কেনাকাটা শুরু করুন' : 'Start Shopping'}
              </MilesTechButton>
              <MilesTechButton
                variant="secondary"
                onClick={() =>
                  window.open(
                    `https://api.whatsapp.com/send?phone=${storeConfig.supportWhatsAppNumber}&text=${encodeURIComponent('Hi Miles TECH! I would like to inquire about my orders.')}`,
                    '_blank',
                    'noopener,noreferrer'
                  )
                }
              >
                {isBangla ? 'হোয়াটসঅ্যাপ সাপোর্ট' : 'WhatsApp Support'}
              </MilesTechButton>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => (
              <div
                key={order.orderId}
                onClick={() => navigate(`/orders/${order.orderId}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate(`/orders/${order.orderId}`);
                }}
                className="cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[#E8262B]/45"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyId(order.orderId);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg py-0.5 text-sm font-bold text-[var(--on-surface)] hover:text-[#E8262B]"
                  >
                    <span className="font-mono-tech">{order.orderId}</span>
                    <Copy className="h-3.5 w-3.5 text-[var(--on-surface-variant)]" />
                  </button>
                  <OrderStatusBadge status={order.status} isBangla={isBangla} />
                </div>

                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-[var(--on-surface-variant)]">
                    {formatDateTime(order.createdAtMillis)}
                  </span>
                  <span
                    style={{
                      color:
                        order.paymentMethod === 'BKASH'
                          ? '#E2136E'
                          : order.paymentMethod === 'NAGAD'
                            ? '#F7941D'
                            : 'var(--on-surface-variant)',
                    }}
                    className="font-semibold"
                  >
                    {order.paymentMethod === 'BKASH'
                      ? 'bKash'
                      : order.paymentMethod === 'NAGAD'
                        ? 'Nagad'
                        : isBangla
                          ? 'ক্যাশ অন ডেলিভারি'
                          : 'COD'}
                  </span>
                </div>

                <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto border-y border-[var(--border)]/60 py-3">
                  {order.items.map((item) => (
                    <div
                      key={`${item.productId}_${item.variantId}`}
                      className="flex shrink-0 items-center gap-2 rounded-xl border border-[var(--border)]/60 bg-[var(--surface-variant)]/50 p-2"
                    >
                      <div className="product-image-well flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg p-1.5">
                        <TransparentProductImage
                          src={item.imageUrl || '/assets/placeholder.png'}
                          alt={item.title}
                          className="h-full w-full rounded object-contain"
                        />
                      </div>
                      <div className="max-w-[160px]">
                        <div className="truncate text-xs font-semibold text-[var(--on-surface)]">
                          {item.title}
                        </div>
                        <div className="text-xs text-[var(--on-surface-variant)]">
                          Qty: {formatNumberLocalized(item.quantity, isBangla)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="block text-xs text-[var(--on-surface-variant)]">
                      {formatNumberLocalized(order.items.length, isBangla)}{' '}
                      {isBangla ? 'টি পণ্য' : 'item(s)'}
                    </span>
                    <span className="text-base font-extrabold text-[#E8262B]">
                      {formatPrice(order.totalAmount, isBangla)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        reorder(order.orderId);
                        showToast(
                          isBangla
                            ? 'পণ্যগুলো কার্টে যোগ করা হয়েছে'
                            : 'Items added to cart',
                          isBangla ? 'কার্ট দেখুন' : 'View Cart',
                          () => navigate('/cart')
                        );
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-variant)] px-3 py-2 text-xs font-semibold text-[var(--on-surface)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{isBangla ? 'পুনরায় কিনুন' : 'Buy Again'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/orders/${order.orderId}`);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#E8262B] px-3 py-2 text-xs font-bold text-white"
                    >
                      <span>{isBangla ? 'ট্র্যাক' : 'Track'}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {order.status === 'PENDING' && (
                  <div className="mt-3">
                    <MilesTechButton
                      variant="outlined"
                      size="sm"
                      fullWidth
                      onClick={(e) => {
                        e.stopPropagation();
                        setOrderToCancel(order);
                      }}
                    >
                      {isBangla ? 'অর্ডার বাতিল করুন' : 'Cancel Order'}
                    </MilesTechButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <GlassModal
        open={Boolean(orderToCancel)}
        onClose={() => setOrderToCancel(null)}
        variant="dialog"
        title={isBangla ? 'অর্ডার বাতিল করবেন?' : 'Cancel Order?'}
      >
        <p className="text-sm text-[var(--on-surface-variant)]">
          {isBangla
            ? `অর্ডার #${orderToCancel?.orderId} বাতিল করতে চান? এটি পরবর্তীতে পরিবর্তন করা যাবে না।`
            : `Are you sure you want to cancel order #${orderToCancel?.orderId}? This cannot be undone.`}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <MilesTechButton
            variant="ghost"
            onClick={() => setOrderToCancel(null)}
          >
            {isBangla ? 'না, রাখুন' : 'Keep Order'}
          </MilesTechButton>
          <MilesTechButton
            onClick={() => {
              if (orderToCancel) cancelOrder(orderToCancel.orderId);
              setOrderToCancel(null);
            }}
          >
            {isBangla ? 'হ্যাঁ, বাতিল করুন' : 'Yes, Cancel'}
          </MilesTechButton>
        </div>
      </GlassModal>
    </div>
  );
};
