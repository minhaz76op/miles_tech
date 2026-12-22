export type ImageHostingProvider = 'cloudinary' | 'imgbb';

export interface ImageUploadConfig {
  provider: ImageHostingProvider | null;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  cloudinaryFolder?: string;
  imgbbApiKey?: string;
}

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export interface ImageUploadResult {
  url: string;
  provider: ImageHostingProvider;
  originalSizeBytes: number;
  uploadedSizeBytes: number;
  wasCompressed: boolean;
}

export const MAX_IMAGE_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const COMPRESS_THRESHOLD_BYTES = 600 * 1024; // Compress files > 600 KB or oversized dimensions
export const MAX_IMAGE_DIMENSION_PX = 1600;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/heic',
  'image/heif',
]);

const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i;

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Resolves the active free-tier image hosting provider from VITE_* env vars.
 * Supports Cloudinary (unsigned preset) and ImgBB (API key) with zero Firebase Blaze dependency.
 */
export function resolveImageUploadConfig(
  env: Record<string, string | undefined> = import.meta.env
): ImageUploadConfig {
  const cloudinaryCloudName = env.VITE_CLOUDINARY_CLOUD_NAME?.trim() || '';
  const cloudinaryUploadPreset = env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim() || '';
  const cloudinaryFolder =
    env.VITE_CLOUDINARY_FOLDER?.trim() || 'milestech/products';
  const imgbbApiKey = env.VITE_IMGBB_API_KEY?.trim() || '';
  const preferred = env.VITE_IMAGE_UPLOAD_PROVIDER?.trim().toLowerCase();

  const hasCloudinary = Boolean(cloudinaryCloudName && cloudinaryUploadPreset);
  const hasImgbb = Boolean(imgbbApiKey);

  let provider: ImageHostingProvider | null = null;
  if (preferred === 'imgbb' && hasImgbb) {
    provider = 'imgbb';
  } else if (preferred === 'cloudinary' && hasCloudinary) {
    provider = 'cloudinary';
  } else if (hasImgbb) {
    provider = 'imgbb';
  } else if (hasCloudinary) {
    provider = 'cloudinary';
  }

  return {
    provider,
    cloudinaryCloudName: cloudinaryCloudName || undefined,
    cloudinaryUploadPreset: cloudinaryUploadPreset || undefined,
    cloudinaryFolder,
    imgbbApiKey: imgbbApiKey || undefined,
  };
}

export function getImageUploadProviderLabel(
  config: ImageUploadConfig = resolveImageUploadConfig()
): string | null {
  if (config.provider === 'imgbb') return 'ImgBB Ready';
  if (config.provider === 'cloudinary') return 'Cloudinary Ready';
  return null;
}

/**
 * Validates file type and size (default max 5 MB).
 * Handles Android WebView gallery picks where `file.type` may occasionally be empty.
 */
export function validateImageFile(
  file: Pick<File, 'name' | 'type' | 'size'>,
  maxBytes: number = MAX_IMAGE_FILE_SIZE_BYTES
): ImageValidationResult {
  const mime = (file.type || '').trim().toLowerCase();
  const hasValidMime =
    ALLOWED_IMAGE_MIME_TYPES.has(mime) || mime.startsWith('image/');
  const hasValidExt = ALLOWED_IMAGE_EXTENSIONS.test(file.name || '');

  if (!hasValidMime && !hasValidExt) {
    return {
      valid: false,
      error: `"${file.name || 'Selected file'}" is not a supported image (use JPG, PNG, WebP, or GIF).`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: `"${file.name || 'Image'}" appears to be empty.`,
    };
  }

  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `"${file.name || 'Image'}" is ${formatFileSize(file.size)}, which exceeds the ${formatFileSize(maxBytes)} limit.`,
    };
  }

  return { valid: true };
}

/**
 * Resizes oversized photos and compresses heavy images in the browser using Canvas
 * before uploading to speed up mobile/WebView uploads and save bandwidth.
 */
export async function compressImageIfNeeded(
  file: File,
  options: {
    maxDimensionPx?: number;
    quality?: number;
    compressThresholdBytes?: number;
  } = {}
): Promise<{ file: File; wasCompressed: boolean }> {
  const maxDim = options.maxDimensionPx ?? MAX_IMAGE_DIMENSION_PX;
  const quality = options.quality ?? 0.84;
  const threshold = options.compressThresholdBytes ?? COMPRESS_THRESHOLD_BYTES;

  // Skip animated GIFs and non-browser/SSR test environments
  if (
    file.type === 'image/gif' ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return { file, wasCompressed: false };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });

    const { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) {
      return { file, wasCompressed: false };
    }

    const needsResize = w > maxDim || h > maxDim;
    const needsCompress = file.size > threshold;
    if (!needsResize && !needsCompress) {
      return { file, wasCompressed: false };
    }

    const scale = needsResize ? Math.min(maxDim / w, maxDim / h) : 1;
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { file, wasCompressed: false };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const exportBlob = (mime: string, q?: number) =>
      new Promise<Blob | null>((resolve) => {
        canvas.toBlob((blob) => resolve(blob), mime, q);
      });

    // Preserve PNG transparency for PNG cutouts; export JPEG for opaque gallery photos
    // so both ImgBB and the Miles TECH Android app (Coil/Glide) decode every image cleanly.
    const isPng = file.type === 'image/png';
    let outMime = isPng ? 'image/png' : 'image/jpeg';
    let outExt = isPng ? 'png' : 'jpg';
    let blob = await exportBlob(outMime, isPng ? undefined : quality);

    // If a huge PNG stays very large even after resize, compress to WebP/JPEG fallback
    if (isPng && blob && blob.size > 1.8 * 1024 * 1024) {
      const webpBlob = await exportBlob('image/webp', quality);
      if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size < blob.size) {
        blob = webpBlob;
        outMime = 'image/webp';
        outExt = 'webp';
      }
    }

    if (!blob) {
      return { file, wasCompressed: false };
    }

    // Keep original if compression made it larger and no resizing was needed
    if (!needsResize && blob.size >= file.size) {
      return { file, wasCompressed: false };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'milestech-product';
    const compressedFile = new File([blob], `${baseName}.${outExt}`, {
      type: outMime,
      lastModified: Date.now(),
    });
    return { file: compressedFile, wasCompressed: true };
  } catch {
    return { file, wasCompressed: false };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function sendMultipartWithProgress(
  endpoint: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<{ status: number; bodyText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);

    const onAbort = () => {
      xhr.abort();
      reject(new Error('Image upload cancelled.'));
    };

    if (signal) {
      if (signal.aborted) {
        reject(new Error('Image upload cancelled.'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.upload.onprogress = (ev) => {
      if (!onProgress) return;
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(99, Math.max(5, Math.round((ev.loaded / ev.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      signal?.removeEventListener('abort', onAbort);
      resolve({ status: xhr.status, bodyText: xhr.responseText });
    };

    xhr.onerror = () => {
      signal?.removeEventListener('abort', onAbort);
      reject(
        new Error('Network error while uploading image. Check your connection.')
      );
    };

    xhr.ontimeout = () => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error('Image upload timed out. Please try again.'));
    };

    xhr.timeout = 45_000;
    xhr.send(formData);
  });
}

function parseHostedImageUrl(
  provider: ImageHostingProvider,
  status: number,
  bodyText: string
): string {
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(bodyText) as Record<string, unknown>;
  } catch {
    throw new Error(
      `Upload failed (HTTP ${status}). Unexpected response from ${provider}.`
    );
  }

  if (provider === 'cloudinary') {
    if (status < 200 || status >= 300) {
      const errObj = json.error as { message?: string } | undefined;
      throw new Error(
        errObj?.message || `Cloudinary upload failed (HTTP ${status}).`
      );
    }
    const secureUrl =
      typeof json.secure_url === 'string'
        ? json.secure_url
        : typeof json.url === 'string'
          ? json.url.replace(/^http:\/\//i, 'https://')
          : '';
    if (!secureUrl) {
      throw new Error('Cloudinary did not return an image URL.');
    }
    return secureUrl;
  }

  // ImgBB response shape: { success: true, data: { display_url, url, image: { url } } }
  const data = json.data as
    | { display_url?: string; url?: string; image?: { url?: string } }
    | undefined;
  const errObj = json.error as { message?: string } | undefined;
  if (status < 200 || status >= 300 || json.success === false) {
    throw new Error(
      errObj?.message || `ImgBB upload failed (HTTP ${status}).`
    );
  }
  const url = data?.display_url || data?.url || data?.image?.url || '';
  if (!url) {
    throw new Error('ImgBB did not return an image URL.');
  }
  return url.replace(/^http:\/\//i, 'https://');
}

/**
 * Validates, compresses (when beneficial), and uploads an image file to Cloudinary or ImgBB.
 * Returns a clean HTTPS URL ready for Cloud Firestore (`imageUrl` / `galleryUrls`).
 */
export async function uploadProductImageFile(
  file: File,
  options: {
    onProgress?: (percent: number) => void;
    onStageChange?: (stage: 'compressing' | 'uploading') => void;
    signal?: AbortSignal;
    config?: ImageUploadConfig;
  } = {}
): Promise<ImageUploadResult> {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid image file.');
  }

  const config = options.config ?? resolveImageUploadConfig();
  if (!config.provider) {
    throw new Error(
      'ImgBB upload is not configured. Add VITE_IMGBB_API_KEY (and VITE_IMAGE_UPLOAD_PROVIDER=imgbb) to your .env or Vercel environment variables.'
    );
  }

  options.onStageChange?.('compressing');
  options.onProgress?.(4);
  const { file: uploadFile, wasCompressed } = await compressImageIfNeeded(file);

  options.onStageChange?.('uploading');
  options.onProgress?.(10);

  const formData = new FormData();
  let endpoint = '';

  if (config.provider === 'cloudinary') {
    endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      config.cloudinaryCloudName!
    )}/image/upload`;
    formData.append('file', uploadFile);
    formData.append('upload_preset', config.cloudinaryUploadPreset!);
    if (config.cloudinaryFolder) {
      formData.append('folder', config.cloudinaryFolder);
    }
  } else {
    endpoint = `https://api.imgbb.com/1/upload?key=${encodeURIComponent(
      config.imgbbApiKey!
    )}`;
    formData.append('image', uploadFile);
    formData.append(
      'name',
      uploadFile.name.replace(/\.[^.]+$/, '').slice(0, 64) || 'milestech-item'
    );
  }

  const { status, bodyText } = await sendMultipartWithProgress(
    endpoint,
    formData,
    options.onProgress,
    options.signal
  );

  const url = parseHostedImageUrl(config.provider, status, bodyText);
  options.onProgress?.(100);

  return {
    url,
    provider: config.provider,
    originalSizeBytes: file.size,
    uploadedSizeBytes: uploadFile.size,
    wasCompressed,
  };
}

/**
 * Re-hosts a remote HTTPS product image URL directly onto ImgBB or Cloudinary
 * without requiring browser CORS download access to the origin CDN.
 */
export async function uploadRemoteImageUrl(
  remoteUrl: string,
  options: {
    name?: string;
    signal?: AbortSignal;
    config?: ImageUploadConfig;
  } = {}
): Promise<{ url: string; provider: ImageHostingProvider }> {
  const cleanUrl = remoteUrl.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('Only HTTP/HTTPS image URLs can be re-hosted.');
  }

  const config = options.config ?? resolveImageUploadConfig();
  if (!config.provider) {
    throw new Error(
      'ImgBB upload is not configured. Add VITE_IMGBB_API_KEY (and VITE_IMAGE_UPLOAD_PROVIDER=imgbb).'
    );
  }

  const formData = new FormData();
  let endpoint = '';

  if (config.provider === 'cloudinary') {
    endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      config.cloudinaryCloudName!
    )}/image/upload`;
    formData.append('file', cleanUrl);
    formData.append('upload_preset', config.cloudinaryUploadPreset!);
    if (config.cloudinaryFolder) {
      formData.append('folder', config.cloudinaryFolder);
    }
  } else {
    endpoint = `https://api.imgbb.com/1/upload?key=${encodeURIComponent(
      config.imgbbApiKey!
    )}`;
    formData.append('image', cleanUrl);
    if (options.name) {
      formData.append('name', options.name.slice(0, 64));
    }
  }

  const { status, bodyText } = await sendMultipartWithProgress(
    endpoint,
    formData,
    undefined,
    options.signal
  );

  const url = parseHostedImageUrl(config.provider, status, bodyText);
  return { url, provider: config.provider };
}
