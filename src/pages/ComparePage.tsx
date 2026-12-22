import React, { useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Compass, GitCompareArrows } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { MAX_COMPARE_ITEMS } from '../utils/compareEngine';
import { AdvancedCompareWorkspace } from '../components/product/AdvancedCompareWorkspace';
import { Button } from '../components/ui/button';

export const ComparePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    isBangla,
    products,
    categories,
    compareProducts,
    setCompareProductIds,
    addToCart,
    showToast,
  } = useStore();

  const urlIdsParam = searchParams.get('ids') ?? '';

  // Hydrate compare queue from shareable ?ids=... query param on mount / URL change
  useEffect(() => {
    if (!urlIdsParam.trim()) return;
    const parsed = urlIdsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, MAX_COMPARE_ITEMS);
    if (parsed.length > 0) {
      setCompareProductIds(parsed);
    }
  }, [urlIdsParam, setCompareProductIds]);

  const selectedIds = useMemo(
    () => compareProducts.map((p) => p.id),
    [compareProducts]
  );

  const handleChangeSelectedIds = (nextIds: string[]) => {
    setCompareProductIds(nextIds);
    const nextParams = new URLSearchParams(searchParams);
    if (nextIds.length > 0) {
      nextParams.set('ids', nextIds.join(','));
    } else {
      nextParams.delete('ids');
    }
    setSearchParams(nextParams, { replace: true });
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
    <div className="min-h-[100dvh] bg-[var(--bg)] pb-28 md:pb-16">
      <div className="mx-auto max-w-7xl px-4 pt-4 md:px-6 md:pt-8">
        {/* Top Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Back"
              onClick={() => navigate(-1)}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#09090B] transition hover:border-[#DC2626] hover:text-[#DC2626] dark:border-white/10 dark:bg-[#0E0E12] dark:text-white dark:hover:border-[#E8262B]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 text-[#DC2626] dark:text-[#E8262B]" />
                <h1 className="text-xl font-extrabold tracking-tight text-[#09090B] sm:text-2xl dark:text-white">
                  {isBangla
                    ? 'অ্যাডভান্সড কম্পোনেন্ট তুলনা'
                    : 'Advanced Component Compare'}
                </h1>
              </div>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-zinc-400">
                {isBangla
                  ? 'অডিও, ANC, ডিসপ্লে, ব্যাটারি, কানেক্টিভিটি ও বিল্ড কোয়ালিটি অনুযায়ী সর্বোচ্চ ৪টি লাইভ গ্যাজেট তুলনা করুন'
                  : 'Inspect every hardware component side by side across up to 4 live Miles TECH gadgets'}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/search')}
            className="h-9 gap-1.5 rounded-full px-4 text-xs font-semibold"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>{isBangla ? 'ক্যাটালগ দেখুন' : 'Browse Catalog'}</span>
          </Button>
        </div>

        <AdvancedCompareWorkspace
          selectedIds={selectedIds}
          allProducts={products}
          categories={categories}
          isBangla={isBangla}
          onChangeSelectedIds={handleChangeSelectedIds}
          onSelectProduct={(id) => navigate(`/product/${id}`)}
          onAddToCart={(product) => addToCart(product)}
          onShareLink={handleShareLink}
        />
      </div>
    </div>
  );
};
