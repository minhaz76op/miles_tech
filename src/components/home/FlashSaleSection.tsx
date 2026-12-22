import React, { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import type { FlashSale, Product } from '../../types/models';
import { toBanglaNumerals } from '../../utils/priceFormatter';
import { ProductCard } from '../product/ProductCard';

const CountdownTimerBadge: React.FC<{
  endTimestamp: number;
  isBangla: boolean;
}> = ({ endTimestamp, isBangla }) => {
  const calc = () => Math.max(0, Math.floor((endTimestamp - Date.now()) / 1000));
  const [remaining, setRemaining] = useState(calc);

  useEffect(() => {
    setRemaining(calc());
    const id = window.setInterval(() => {
      setRemaining(calc());
    }, 1000);
    return () => window.clearInterval(id);
  }, [endTimestamp]);

  const hours = String(Math.floor(remaining / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((remaining % 3600) / 60)).padStart(2, '0');
  const seconds = String(remaining % 60).padStart(2, '0');

  const fmt = (v: string) => (isBangla ? toBanglaNumerals(v) : v);

  return (
    <div className="flex items-center gap-1">
      {[hours, minutes, seconds].map((part, idx) => (
        <React.Fragment key={idx}>
          <span className="font-mono-tech rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-xs font-bold text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-white">
            {fmt(part)}
          </span>
          {idx < 2 && (
            <span className="text-xs font-bold text-[#b91c1c] dark:text-[#ef4444]">
              :
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

interface FlashSaleSectionProps {
  flashSale: FlashSale;
  products: Product[];
  wishlistedIds: Set<string>;
  isBangla: boolean;
  viewAllLabel: string;
  onProductClick: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
  onViewAll: () => void;
}

export const FlashSaleSection: React.FC<FlashSaleSectionProps> = ({
  flashSale,
  products,
  wishlistedIds,
  isBangla,
  viewAllLabel,
  onProductClick,
  onAddToCart,
  onToggleWishlist,
  onViewAll,
}) => {
  if (products.length === 0) return null;

  const title = isBangla && flashSale.titleBn ? flashSale.titleBn : flashSale.title;

  return (
    <section className="py-2.5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#b91c1c] text-white">
            <Zap className="h-4 w-4 fill-white" />
          </div>
          <h2 className="text-base font-extrabold tracking-tight text-[var(--on-bg)]">
            {title}
          </h2>
          <CountdownTimerBadge
            endTimestamp={flashSale.endTimestamp}
            isBangla={isBangla}
          />
          {flashSale.discountDescription && (
            <span className="hidden rounded-full border border-[#991b1b] bg-[#b91c1c] px-2.5 py-0.5 text-xs font-bold text-white sm:inline-block">
              {flashSale.discountDescription}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold text-[#DC2626] transition-colors hover:bg-[#F1F5F9] dark:text-[#E8262B] dark:hover:bg-white/[0.06]"
        >
          {viewAllLabel}
        </button>
      </div>

      <div className="no-scrollbar flex gap-3.5 overflow-x-auto pb-1">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            isWishlisted={wishlistedIds.has(product.id)}
            isBangla={isBangla}
            onClick={() => onProductClick(product.id)}
            onAddToCart={onAddToCart}
            onToggleWishlist={onToggleWishlist}
            className="w-[178px] shrink-0 sm:w-[230px]"
          />
        ))}
      </div>
    </section>
  );
};
