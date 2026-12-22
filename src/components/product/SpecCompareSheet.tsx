import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Product } from '../../types/models';
import { useStore } from '../../context/StoreContext';
import { MAX_COMPARE_ITEMS } from '../../utils/compareEngine';
import { GlassModal } from '../ui/GlassDialog';
import { AdvancedCompareWorkspace } from './AdvancedCompareWorkspace';

interface SpecCompareSheetProps {
  open: boolean;
  baseProduct: Product;
  sameCategoryProducts: Product[];
  isBangla: boolean;
  onClose: () => void;
  onSelectProduct: (productId: string) => void;
  onAddToCart: (product: Product) => void;
}

/**
 * Advanced Component-by-Component Spec Comparison Sheet (up to 4 live Firestore gadgets).
 * Strictly derived from live Cloud Firestore products — ZERO fake comparison entries.
 */
export const SpecCompareSheet: React.FC<SpecCompareSheetProps> = ({
  open,
  baseProduct,
  sameCategoryProducts,
  isBangla,
  onClose,
  onSelectProduct,
  onAddToCart,
}) => {
  const navigate = useNavigate();
  const { products, categories, compareProducts, setCompareProductIds, showToast } =
    useStore();

  const [selectedIds, setSelectedIds] = useState<string[]>([baseProduct.id]);

  // Seed compare selection with baseProduct + any queued same-category items (or top peer)
  useEffect(() => {
    if (!open) return;
    const initial: string[] = [baseProduct.id];

    // Include any already-queued items from the global compare bar first
    for (const queued of compareProducts) {
      if (queued.id !== baseProduct.id && initial.length < MAX_COMPARE_ITEMS) {
        initial.push(queued.id);
      }
    }

    // If only baseProduct is present, auto-pair with the first live same-category peer
    if (initial.length === 1) {
      const firstPeer = sameCategoryProducts.find((p) => p.id !== baseProduct.id);
      if (firstPeer) initial.push(firstPeer.id);
    }

    setSelectedIds(initial);
  }, [open, baseProduct.id, sameCategoryProducts, compareProducts]);

  const handleOpenFullPage = (ids: string[]) => {
    setCompareProductIds(ids);
    onClose();
    const qs = ids.length > 0 ? `?ids=${encodeURIComponent(ids.join(','))}` : '';
    navigate(`/compare${qs}`);
  };

  const handleShareLink = async (ids: string[]) => {
    const url = `${window.location.origin}/compare?ids=${encodeURIComponent(ids.join(','))}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(
        isBangla ? 'তুলনার লিংক কপি করা হয়েছে' : 'Compare link copied to clipboard'
      );
    } catch {
      showToast(url);
    }
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      variant="sheet"
      extraWide
      title={
        isBangla
          ? 'অ্যাডভান্সড কম্পোনেন্ট তুলনা'
          : 'Advanced Component-by-Component Compare'
      }
      subtitle={
        isBangla
          ? `${baseProduct.categoryName} ও অন্যান্য লাইভ গ্যাজেটের প্রতিটি কম্পোনেন্ট তুলনা করুন (সর্বোচ্চ ৪টি)`
          : `Compare up to 4 live gadgets across every hardware component`
      }
    >
      <AdvancedCompareWorkspace
        selectedIds={selectedIds}
        allProducts={products.length > 0 ? products : [baseProduct, ...sameCategoryProducts]}
        categories={categories}
        isBangla={isBangla}
        lockedBaseId={baseProduct.id}
        compact
        onChangeSelectedIds={setSelectedIds}
        onSelectProduct={(id) => {
          onClose();
          onSelectProduct(id);
        }}
        onAddToCart={onAddToCart}
        onOpenFullPage={handleOpenFullPage}
        onShareLink={handleShareLink}
      />
    </GlassModal>
  );
};
