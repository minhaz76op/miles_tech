import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BannerItem } from '../../types/models';

interface BannerCarouselProps {
  banners: BannerItem[];
  isBangla: boolean;
  onBannerClick: (banner: BannerItem) => void;
}

export const BannerCarousel: React.FC<BannerCarouselProps> = ({
  banners,
  isBangla,
  onBannerClick,
}) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (banners.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [banners.length, paused]);

  if (banners.length === 0) return null;

  return (
    <section
      aria-label="Promotional Banners"
      className="relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-variant)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {banners.map((banner, i) => {
          const title = isBangla && banner.titleBn ? banner.titleBn : banner.title;
          const subtitle =
            isBangla && banner.subtitleBn ? banner.subtitleBn : banner.subtitle;
          return (
            <button
              key={banner.id}
              type="button"
              onClick={() => onBannerClick(banner)}
              className="relative aspect-[16/8.5] w-full shrink-0 cursor-pointer overflow-hidden text-left md:aspect-[21/8]"
            >
              <img
                src={banner.imageUrl}
                alt={title}
                fetchPriority={i === 0 ? 'high' : 'low'}
                loading={i === 0 ? 'eager' : 'lazy'}
                className="h-full w-full object-cover"
              />
              {/* Depth gradient overlay */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <div className="pointer-events-none absolute inset-x-4 bottom-8 md:inset-x-8 md:bottom-10">
                <p className="line-clamp-1 text-sm font-bold text-white drop-shadow md:text-2xl">
                  {title}
                </p>
                {subtitle && (
                  <p className="mt-0.5 text-xs font-medium text-white/80 md:text-sm">
                    {subtitle}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop prev/next controls */}
      {banners.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous banner"
            onClick={() =>
              setIndex((prev) => (prev - 1 + banners.length) % banners.length)
            }
            className="absolute top-1/2 left-3 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/70 md:flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Next banner"
            onClick={() => setIndex((prev) => (prev + 1) % banners.length)}
            className="absolute top-1/2 right-3 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/70 md:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* Isolated Pill Indicator */}
          <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 backdrop-blur-md">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 ${
                  i === index ? 'w-4 bg-[#E8262B]' : 'w-1.5 bg-white/45'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};
