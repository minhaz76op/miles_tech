import React, { useEffect, useState } from 'react';
import {
  getCachedTransparentImage,
  processTransparentProductImage,
  type TransparentImageStatus,
} from '../../utils/transparentProductImage';

export interface TransparentImageHookState {
  resolvedSrc: string;
  status: TransparentImageStatus;
  isProcessing: boolean;
}

/**
 * React hook that processes product images to transparent PNG via HTML5 Canvas
 * (cached in memory across cards & pages) while avoiding harsh white-box flashes
 * in dark mode during the brief matting pass.
 */
export function useTransparentProductImage(
  src?: string | null
): TransparentImageHookState {
  const cleanSrc = src?.trim() || '/assets/placeholder.png';

  const [state, setState] = useState<TransparentImageHookState>(() => {
    const cached = getCachedTransparentImage(cleanSrc);
    if (cached) {
      return {
        resolvedSrc: cached.src,
        status: cached.status,
        isProcessing: false,
      };
    }
    return {
      resolvedSrc: cleanSrc,
      status: 'fallback',
      isProcessing: !cleanSrc.startsWith('blob:') && !cleanSrc.endsWith('.svg'),
    };
  });

  useEffect(() => {
    const cached = getCachedTransparentImage(cleanSrc);
    if (cached) {
      setState({
        resolvedSrc: cached.src,
        status: cached.status,
        isProcessing: false,
      });
      return;
    }

    const needsProcessing =
      !cleanSrc.startsWith('blob:') && !cleanSrc.endsWith('.svg');
    setState({
      resolvedSrc: cleanSrc,
      status: 'fallback',
      isProcessing: needsProcessing,
    });

    if (!needsProcessing) return;

    let cancelled = false;
    void processTransparentProductImage(cleanSrc).then((res) => {
      if (!cancelled) {
        setState({
          resolvedSrc: res.src,
          status: res.status,
          isProcessing: false,
        });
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
 * transparent alpha on the client (where CORS/proxy allows) and gracefully
 * applies dark-matched framing when a remote host blocks canvas readback.
 */
export const TransparentProductImage: React.FC<TransparentProductImageProps> = ({
  src,
  className = '',
  alt = '',
  ...rest
}) => {
  const { resolvedSrc, status, isProcessing } = useTransparentProductImage(src);

  return (
    <img
      {...rest}
      src={resolvedSrc}
      alt={alt}
      data-transparent-status={status}
      data-image-processing={isProcessing ? 'true' : 'false'}
      className={`product-image-media ${className}`}
    />
  );
};
