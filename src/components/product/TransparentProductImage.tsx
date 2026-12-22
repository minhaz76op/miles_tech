import React, { useEffect, useState } from 'react';
import {
  getCachedTransparentImage,
  processTransparentProductImage,
  type TransparentImageStatus,
} from '../../utils/transparentProductImage';

export interface TransparentImageHookState {
  resolvedSrc: string;
  status: TransparentImageStatus;
}

/**
 * React hook that renders `src` immediately (zero blank flash / zero LCP delay)
 * and seamlessly swaps in the edge-connected transparent PNG once HTML5 Canvas
 * processing completes (cached in memory across cards & pages).
 */
export function useTransparentProductImage(
  src?: string | null
): TransparentImageHookState {
  const cleanSrc = src?.trim() || '/assets/placeholder.png';

  const [state, setState] = useState<TransparentImageHookState>(() => {
    const cached = getCachedTransparentImage(cleanSrc);
    if (cached) {
      return { resolvedSrc: cached.src, status: cached.status };
    }
    return { resolvedSrc: cleanSrc, status: 'fallback' };
  });

  useEffect(() => {
    const cached = getCachedTransparentImage(cleanSrc);
    if (cached) {
      setState({ resolvedSrc: cached.src, status: cached.status });
      return;
    }

    // Immediately show the incoming src so switching variants/colors is instant
    setState({ resolvedSrc: cleanSrc, status: 'fallback' });

    let cancelled = false;
    void processTransparentProductImage(cleanSrc).then((res) => {
      if (!cancelled) {
        setState({ resolvedSrc: res.src, status: res.status });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [cleanSrc]);

  return state;
}

interface TransparentProductImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
}

/**
 * Drop-in product `<img>` that strips near-white / light studio backdrops to
 * transparent alpha on the client (where CORS allows) and gracefully falls back
 * when a remote host blocks canvas readback.
 */
export const TransparentProductImage: React.FC<TransparentProductImageProps> = ({
  src,
  className = '',
  alt = '',
  ...rest
}) => {
  const { resolvedSrc, status } = useTransparentProductImage(src);

  return (
    <img
      {...rest}
      src={resolvedSrc}
      alt={alt}
      data-transparent-status={status}
      className={`product-image-media ${className}`}
    />
  );
};
