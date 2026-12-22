import type { ProductVariant } from '../types/models';

const INVALID_VARIANT_NAME_RE =
  /^(?:null|undefined|n\/a|na|none|unknown|unavailable|discontinued|sold\s*out|-+)$/i;

const COLOR_IMAGE_TOKENS = [
  'black',
  'white',
  'silver',
  'gold',
  'blue',
  'green',
  'red',
  'pink',
  'purple',
  'gray',
  'grey',
  'beige',
  'cream',
  'ivory',
  'orange',
  'titanium',
  'midnight',
  'starlight',
  'snow',
  'navy',
  'khaki',
  'oat',
] as const;

interface DisallowedModelColorRule {
  modelPattern: RegExp;
  disallowedColors: RegExp;
}

interface VerifiedModelColorImages {
  modelPattern: RegExp;
  colors: {
    colorPattern: RegExp;
    imageUrl: string;
  }[];
}

const CUSTOM_ADMIN_IMAGE_HOST_RE =
  /i\.ibb\.co|firebasestorage\.googleapis\.com|res\.cloudinary\.com/i;

const PRESET_CDN_HOST_RE = /startech\.com\.bd|cdn\.shopify\.com/i;

/**
 * Guardrails for known mismatched/unavailable color options that were previously
 * present in older catalog imports or Firestore product documents without a real photo.
 */
const DISALLOWED_MODEL_COLOR_RULES: DisallowedModelColorRule[] = [
  {
    modelPattern: /\bbaseus\b.*\b(?:bowie\s*)?ez10\b/i,
    disallowedColors:
      /^(?:blue|navy\s*blue|sky\s*blue|powder\s*blue|moon\s*white|white)$/i,
  },
  {
    modelPattern: /\bbaseus\b.*\b(?:bowie\s*)?ma10\b/i,
    disallowedColors: /^(?:titanium\s*gr[ae]y|blue|white)$/i,
  },
  {
    modelPattern: /\bkieslect\b.*\bkr\s*2\b/i,
    disallowedColors: /^(?:silver\s*steel|silver)$/i,
  },
  {
    modelPattern: /\blenovo\b.*\blecoo\s*c8\b/i,
    disallowedColors: /^(?:blue\s*mirror\s*polarized|blue)$/i,
  },
  {
    modelPattern: /\bedifier\s*neobuds\s*pro\s*2\b/i,
    disallowedColors: /^(?:ivory|white)$/i,
  },
  {
    modelPattern: /\bcmf\b.*\bbuds\s*pro\s*2\b/i,
    disallowedColors: /^(?:light\s*gr[ae]y|white|silver)$/i,
  },
  {
    modelPattern: /\bhaylou\s*solar\s*pro\b/i,
    disallowedColors: /^(?:silver\s*gr[ae]y|silver)$/i,
  },
  {
    modelPattern: /\bhaylou\s*watch\s*r8\b/i,
    disallowedColors: /^(?:silver)$/i,
  },
  {
    modelPattern: /\bcolmi\s*p71\b/i,
    disallowedColors: /^(?:blue)$/i,
  },
  {
    modelPattern: /\bbaseus\s*magnetic\s*mini\b/i,
    disallowedColors: /^(?:baby\s*pink|pink|moon\s*white|white)$/i,
  },
  {
    modelPattern: /\banker\s*zolo\b/i,
    disallowedColors: /^(?:white|powder\s*blue|blue)$/i,
  },
  {
    modelPattern: /\bmijia\s*smart\s*audio\s*glasses\s*enjoy\b/i,
    disallowedColors: /^(?:square\s*half-frame|square)$/i,
  },
];

/**
 * Verified official/retailer per-color source image URLs for multi-color Miles TECH models.
 * Ensures both freshly imported drafts AND already-stored Cloud Firestore documents resolve
 * accurate per-color images when switching variants (e.g. Velvet Black, Clear White, Snow White).
 */
const VERIFIED_MODEL_COLOR_IMAGES: VerifiedModelColorImages[] = [
  {
    modelPattern: /\bliberty\s*4\s*nc\b/i,
    colors: [
      {
        colorPattern: /navy|blue/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-liberty-4-nc/soundcore-liberty-4-nc-navy-blue-500x500.webp',
      },
      {
        colorPattern: /black|velvet/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-liberty-4-nc/soundcore-liberty-4-nc-black-500x500.webp',
      },
      {
        colorPattern: /white|clear/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-liberty-4-nc/soundcore-liberty-4-nc-white-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\br50i\s*nc\b/i,
    colors: [
      {
        colorPattern: /black/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-black-01-500x500.webp',
      },
      {
        colorPattern: /white/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-white-01-500x500.webp',
      },
      {
        colorPattern: /navy|blue/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-r50i-nc/soundcore-r50i-nc-blue-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bsoundcore\s*p40i\b/i,
    colors: [
      {
        colorPattern: /black|obsidian/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-p40i/soundcore-p40i-black-500x500.webp',
      },
      {
        colorPattern: /white|oat/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-p40i/soundcore-p40i-01-500x500.webp',
      },
      {
        colorPattern: /navy|blue/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/anker/soundcore-p40i/soundcore-p40i-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bsoundpeats\s*t3\s*pro\b/i,
    colors: [
      {
        colorPattern: /black|obsidian/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/t3-pro/t3-pro-01-500x500.webp',
      },
      {
        colorPattern: /white|arctic/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/t3-pro/t3-pro-white-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bsoundpeats\s*air\s*4\s*pro\b/i,
    colors: [
      {
        colorPattern: /black|obsidian/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/air4-pro/air4-pro-black-500x500.webp',
      },
      {
        colorPattern: /white|pearl/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/soundpeats/air4-pro/air4-pro-white-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bqcy\b.*\bcrossky\s*c30\b/i,
    colors: [
      {
        colorPattern: /white|cream/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/QT33_-1_ce02fcee-fba9-470f-8a58-c375228f3683.png?v=1779672781',
      },
      {
        colorPattern: /black|obsidian/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/QT33_-1_364fd31a-b70a-4ad5-9777-9d8a5dfdda62.png?v=1779672793',
      },
      {
        colorPattern: /purple/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/QT33_-1_7bb8261f-fcfd-4c2b-93a5-63cfbc5bc635.png?v=1779672805',
      },
    ],
  },
  {
    modelPattern: /\bqcy\b.*\b(melobuds\s*pro|ht08)\b/i,
    colors: [
      {
        colorPattern: /black/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_aca60518-7636-48a3-adf8-a2df012c997b.png?v=1779672921',
      },
      {
        colorPattern: /white/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_5100e3f6-1bb0-46d6-9f74-4b28d274fc1f.png?v=1779672930',
      },
      {
        colorPattern: /gold/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/HT08_-1_e67771a6-ff24-4132-94b9-0e574872825c.png?v=1779672941',
      },
    ],
  },
  {
    modelPattern: /\bqcy\b.*\bht05\b/i,
    colors: [
      {
        colorPattern: /black/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_09f4dab1-7b63-4bd9-b59b-576a2c561cac.png?v=1782211835',
      },
      {
        colorPattern: /white/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_1a23569e-6f57-4a3c-8370-81e8a23ed2c0.png?v=1782211852',
      },
    ],
  },
  {
    modelPattern: /\bqcy\b.*\b(ailybuds\s*pro|ht15)\b/i,
    colors: [
      {
        colorPattern: /black|obsidian/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-black-500x500.webp',
      },
      {
        colorPattern: /white|arctic/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/qcy/buds-anc-ht15/buds-anc-ht15-01-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bqcy\b.*\bt13\s*anc\b/i,
    colors: [
      {
        colorPattern: /black/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_e1a505d9-3849-4a73-9b6f-8a3a1730d6f3.png?v=1782211889',
      },
      {
        colorPattern: /white/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0639/3492/2809/files/01_0b87180c-ae67-4191-93e9-ab403599df1a.png?v=1782211898',
      },
    ],
  },
  {
    modelPattern: /\bcmf\b.*\bbuds\s*pro\s*2\b/i,
    colors: [
      {
        colorPattern: /dark\s*gr[ae]y|black/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-01-500x500.webp',
      },
      {
        colorPattern: /orange/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-02-500x500.webp',
      },
      {
        colorPattern: /blue/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/cmf/buds-pro-2/buds-pro-2-03-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bedifier\s*x5\s*pro\b/i,
    colors: [
      {
        colorPattern: /black/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/x5-pro/x5-pro-black-02-500x500.webp',
      },
      {
        colorPattern: /ivory|white/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/x5-pro/x5-pro-01-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bedifier\s*neobuds\s*pro\s*2\b/i,
    colors: [
      {
        colorPattern: /black/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/earbuds/edifier/neobuds-pro-2/neobuds-pro-2-01-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bmoondrop\s*space\s*travel\b/i,
    colors: [
      {
        colorPattern: /white|orange/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0013/3896/6076/files/1_ca4e1832-fd30-4d5c-9fd2-4db562996c08.png?v=1751448278',
      },
      {
        colorPattern: /black|stealth/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0013/3896/6076/files/x2_cd813e55-517a-4ce9-8550-388b831d417f.png?v=1752032131',
      },
    ],
  },
  {
    modelPattern: /\bhaylou\s*mori\s*pro\b/i,
    colors: [
      {
        colorPattern: /black|midnight/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0685/8322/7676/files/2_d51faad5-b5aa-443c-bce4-9409047567d8.jpg?v=1774337121',
      },
      {
        colorPattern: /white|snow/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0685/8322/7676/files/2_3b57e61c-abf3-4f33-a1e9-0db4e520b5fd.jpg?v=1774337121',
      },
    ],
  },
  {
    modelPattern: /\bamazfit\s*bip\s*max\b/i,
    colors: [
      {
        colorPattern: /black|midnight|carbon|gr[ae]y/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0406/4500/1379/files/b9123944a91f0151652d36cc4e13d9ae.png?v=1786434323',
      },
      {
        colorPattern: /silver|white/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0406/4500/1379/files/c04ee96481311d515427274983b0f3e7.png?v=1786434323',
      },
    ],
  },
  {
    modelPattern: /\bamazfit\s*bip\s*5\s*unity\b/i,
    colors: [
      {
        colorPattern: /charcoal|gr[ae]y|black/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smartwatch/amazfit/bip-5-unity/bip-5-unity-04-500x500.webp',
      },
      {
        colorPattern: /pink/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smartwatch/amazfit/bip-5-unity/bip-5-unity-01-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bhaylou\s*solar\s*pro\b/i,
    colors: [
      {
        colorPattern: /black|obsidian/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/xiaomi/solar-pro/solar-pro-01-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bhaylou\s*watch\s*r8\b/i,
    colors: [
      {
        colorPattern: /black|tactical/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/haylou/watch-r8/r8-2-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bcolmi\s*p71\b/i,
    colors: [
      {
        colorPattern: /black|matte/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/colmi/p71/p71-01-500x500.webp',
      },
      {
        colorPattern: /gold/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/colmi/p71/p71-02-500x500.webp',
      },
      {
        colorPattern: /purple|lavender/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/colmi/p71/p71-03-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bredmi\s*watch\s*5\s*active\b/i,
    colors: [
      {
        colorPattern: /black|midnight/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/xiaomi/redmi-watch-5-active/redmi-watch-5-active-midnight-black-01-500x500.webp',
      },
      {
        colorPattern: /silver|matte/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/smart-watch/xiaomi/redmi-watch-5-active/redmi-watch-5-active-matte-silver-01-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bbaseus\s*bipow\s*pro\b/i,
    colors: [
      {
        colorPattern: /black|overseas/i,
        imageUrl:
          'https://cdn.shopify.com/s/files/1/0555/8432/5709/files/Baseus_EnerFill_FC51_Bipow2_Pro_Power_Bank_10000mAh_22.5W_1.jpg?v=1750233949',
      },
      {
        colorPattern: /white|starlight/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/power-bank/baseus/bipow-15w-white/bipow-15w-white-01-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\bbaseus\s*magnetic\s*mini\b/i,
    colors: [
      {
        colorPattern: /black|cosmic/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/power-bank/baseus/magnetic-mini-air/magnetic-mini-air-01-500x500.webp',
      },
    ],
  },
  {
    modelPattern: /\banker\s*zolo\b/i,
    colors: [
      {
        colorPattern: /black/i,
        imageUrl:
          'https://www.startech.com.bd/image/cache/catalog/power-bank/anker/zolo-10k/zolo-10k-500x500.webp',
      },
    ],
  },
];

/**
 * Looks up a verified official/retailer color image URL for a known Miles TECH model + color.
 */
export function lookupVerifiedColorImageUrl(
  productTitleOrKey: string,
  colorName: string
): string | undefined {
  const title = productTitleOrKey.trim();
  const color = colorName.trim();
  if (!title || !color) return undefined;

  for (const entry of VERIFIED_MODEL_COLOR_IMAGES) {
    if (!entry.modelPattern.test(title)) continue;
    const match = entry.colors.find((c) => c.colorPattern.test(color));
    if (match) return match.imageUrl;
  }
  return undefined;
}

function extractColorTokens(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) =>
      (COLOR_IMAGE_TOKENS as readonly string[]).includes(token)
    );
}

function hasConflictingColorKeyword(
  variantName: string,
  imageUrl: string
): boolean {
  const variantTokens = extractColorTokens(variantName);
  if (variantTokens.length === 0) return false;
  // Inspect only filename/path tail to avoid matching brand/domain tokens
  const pathPart = imageUrl.toLowerCase().split('?')[0].split('/').slice(-2).join('/');
  const urlTokens = extractColorTokens(pathPart);
  if (urlTokens.length === 0) return false;
  return !variantTokens.some((t) => urlTokens.includes(t));
}

function isColorVariant(v: ProductVariant): boolean {
  return v.variantType !== 'Edition' && v.variantType !== 'Storage';
}

/**
 * Sanitizes product variants across catalog presets, importers, and live Cloud Firestore
 * documents so ONLY colors with a genuinely available, distinct photo remain, stale or
 * mismatched color URLs are healed, and the default `selectedColor` is always valid.
 */
export function sanitizeProductVariants(
  productTitleOrKey: string,
  variants: ProductVariant[],
  primaryImageUrl?: string,
  galleryImages?: string[]
): ProductVariant[] {
  if (!Array.isArray(variants) || variants.length === 0) {
    return [];
  }

  const normalizedProduct = productTitleOrKey.trim();
  const matchingRules = DISALLOWED_MODEL_COLOR_RULES.filter((rule) =>
    rule.modelPattern.test(normalizedProduct)
  );

  // 1. Deduplicate by normalized variant name & drop blank/invalid/disallowed entries
  const seenNames = new Set<string>();
  const cleaned: ProductVariant[] = [];

  for (const variant of variants) {
    const cleanName = String(variant.name ?? '').trim();
    if (!cleanName || INVALID_VARIANT_NAME_RE.test(cleanName)) {
      continue;
    }

    const normName = cleanName.toLowerCase();
    if (seenNames.has(normName)) {
      continue;
    }

    const existingUrl = variant.imageUrl?.trim();
    const isCustomAdminUpload =
      Boolean(existingUrl) && CUSTOM_ADMIN_IMAGE_HOST_RE.test(existingUrl!);

    if (
      isColorVariant(variant) &&
      matchingRules.length > 0 &&
      !isCustomAdminUpload &&
      matchingRules.some((rule) => rule.disallowedColors.test(cleanName))
    ) {
      continue;
    }

    seenNames.add(normName);
    cleaned.push({
      ...variant,
      name: cleanName,
      imageUrl: existingUrl || undefined,
    });
  }

  const baseResult =
    cleaned.length > 0
      ? cleaned
      : variants.slice(0, 1).map((v) => ({
          ...v,
          name: String(v.name ?? 'Standard').trim() || 'Standard',
          imageUrl: v.imageUrl?.trim() || undefined,
        }));

  const cleanPrimary = primaryImageUrl?.trim() || undefined;
  const allGallery = Array.from(
    new Set(
      [cleanPrimary, ...(galleryImages ?? [])]
        .map((u) => u?.trim())
        .filter((u): u is string => Boolean(u))
    )
  );

  const colorEntries = baseResult
    .map((v, idx) => ({ v, idx }))
    .filter(({ v }) => isColorVariant(v));

  if (colorEntries.length === 0) {
    return baseResult.map((v) => ({
      ...v,
      imageUrl: v.imageUrl?.trim() || cleanPrimary || allGallery[0] || undefined,
    }));
  }

  const isRealPhotoUrl = (u?: string): boolean => {
    const clean = u?.trim() ?? '';
    return Boolean(clean) && !/\/assets\/placeholder\.png$/i.test(clean);
  };

  const hasAnyProductPhoto =
    allGallery.some(isRealPhotoUrl) ||
    colorEntries.some(({ v }) => isRealPhotoUrl(v.imageUrl));

  // When parsing photo-less plain-text drafts before images are attached, keep valid
  // non-disallowed colors (enriching with verified color photos if known).
  if (!hasAnyProductPhoto) {
    return baseResult.map((v) => {
      const verifiedUrl = isColorVariant(v)
        ? lookupVerifiedColorImageUrl(normalizedProduct, v.name)
        : undefined;
      return {
        ...v,
        imageUrl: v.imageUrl || verifiedUrl || undefined,
      };
    });
  }

  // Detect whether legacy color variants all copied the single primary image or omitted imageUrl
  const distinctColorImgs = new Set(
    colorEntries.map(({ v }) => v.imageUrl?.trim()).filter(Boolean)
  );
  const allColorsShareSingleOrEmptyImage =
    distinctColorImgs.size === 0 ||
    (distinctColorImgs.size === 1 &&
      Boolean(cleanPrimary) &&
      distinctColorImgs.has(cleanPrimary!));

  // 2. Resolve photo per Color variant and keep ONLY colors backed by a real, distinct photo
  const usedColorPhotoUrls = new Set<string>();
  const resolvedByBaseIdx = new Map<number, ProductVariant>();

  colorEntries.forEach(({ v, idx }, colorIdx) => {
    const existingImg = v.imageUrl?.trim();
    const isCustomAdminUpload =
      Boolean(existingImg) && CUSTOM_ADMIN_IMAGE_HOST_RE.test(existingImg!);
    const verifiedUrl = lookupVerifiedColorImageUrl(normalizedProduct, v.name);

    let chosenUrl: string | undefined;

    // Priority A: Custom admin-uploaded distinct image always wins
    if (
      isCustomAdminUpload &&
      existingImg &&
      (!allColorsShareSingleOrEmptyImage || colorIdx === 0) &&
      !usedColorPhotoUrls.has(existingImg)
    ) {
      chosenUrl = existingImg;
    }

    // Priority B: Color-keyword match within product's own gallery URLs (respects custom/admin gallery)
    if (!chosenUrl) {
      const keywordIdx = findColorKeywordImageIndex(v.name, allGallery);
      if (keywordIdx >= 0 && !usedColorPhotoUrls.has(allGallery[keywordIdx])) {
        chosenUrl = allGallery[keywordIdx];
      }
    }

    // Priority C: Verified official/retailer per-color source image (also heals stale/swapped CDN URLs)
    if (
      !chosenUrl &&
      verifiedUrl &&
      (!existingImg ||
        existingImg === cleanPrimary ||
        PRESET_CDN_HOST_RE.test(existingImg)) &&
      !usedColorPhotoUrls.has(verifiedUrl)
    ) {
      chosenUrl = verifiedUrl;
    }

    // Priority D: Explicit distinct variant.imageUrl (when not mass-copied from primary & not contradictory)
    if (
      !chosenUrl &&
      existingImg &&
      !allColorsShareSingleOrEmptyImage &&
      !hasConflictingColorKeyword(v.name, existingImg) &&
      !usedColorPhotoUrls.has(existingImg)
    ) {
      chosenUrl = existingImg;
    }

    // Priority E: Positional gallery match ONLY when gallery count matches color count and no color conflicts
    if (
      !chosenUrl &&
      colorEntries.length >= 2 &&
      allGallery.length === colorEntries.length &&
      colorIdx < allGallery.length &&
      !hasConflictingColorKeyword(v.name, allGallery[colorIdx]) &&
      !usedColorPhotoUrls.has(allGallery[colorIdx])
    ) {
      chosenUrl = allGallery[colorIdx];
    }

    if (chosenUrl) {
      usedColorPhotoUrls.add(chosenUrl);
      resolvedByBaseIdx.set(idx, { ...v, imageUrl: chosenUrl });
    }
  });

  // Safety guarantee: if a single-photo product has opaque filenames with no color keywords,
  // retain ONLY the primary (first) color variant tied to the available photo.
  if (resolvedByBaseIdx.size === 0 && colorEntries.length > 0) {
    const first = colorEntries[0];
    resolvedByBaseIdx.set(first.idx, {
      ...first.v,
      imageUrl: first.v.imageUrl || cleanPrimary || allGallery[0] || undefined,
    });
  }

  // 3. Reassemble in original order: kept photo-backed Color variants + all non-Color variants
  const finalVariants: ProductVariant[] = [];
  baseResult.forEach((v, idx) => {
    if (!isColorVariant(v)) {
      finalVariants.push({
        ...v,
        imageUrl: v.imageUrl || cleanPrimary || allGallery[0] || undefined,
      });
      return;
    }
    const kept = resolvedByBaseIdx.get(idx);
    if (kept) {
      finalVariants.push(kept);
    }
  });

  return finalVariants;
}

/**
 * Extracts known color keywords from a variant name and attempts to match a gallery URL.
 */
export function findColorKeywordImageIndex(
  variantName: string,
  galleryImages: string[]
): number {
  const colorTokens = variantName
    .toLowerCase()
    .split(/[\s/_-]+/)
    .filter((token) =>
      (COLOR_IMAGE_TOKENS as readonly string[]).includes(token)
    );

  if (colorTokens.length === 0) return -1;

  return galleryImages.findIndex((url) => {
    const lowerUrl = url.toLowerCase();
    return colorTokens.some((token) => lowerUrl.includes(token));
  });
}

/**
 * Resolves which gallery image index should be displayed when a user selects a color variant:
 * 1. Exact `variant.imageUrl` when the variant carries a distinct/valid image.
 * 2. Color-keyword match in `galleryImages` (e.g. `white`, `black`, `gold`, `navy`).
 * 3. Positional match when gallery image count cleanly matches color count and legacy variants share one image.
 * 4. Clean fallback to primary gallery image (`0`).
 */
export function resolveVariantGalleryIndex(
  variant: ProductVariant | undefined,
  variantIndex: number,
  allVariants: ProductVariant[],
  galleryImages: string[]
): number {
  if (!variant || galleryImages.length <= 1) {
    return 0;
  }

  const distinctVariantImgs = new Set(
    allVariants.map((v) => v.imageUrl?.trim()).filter(Boolean)
  );
  const directUrl = variant.imageUrl?.trim();

  if (directUrl) {
    const directIdx = galleryImages.indexOf(directUrl);
    if (
      directIdx >= 0 &&
      (distinctVariantImgs.size > 1 || variantIndex === 0 || directIdx > 0)
    ) {
      return directIdx;
    }
  }

  const keywordIdx = findColorKeywordImageIndex(variant.name, galleryImages);
  if (keywordIdx >= 0) {
    return keywordIdx;
  }

  if (
    distinctVariantImgs.size <= 1 &&
    allVariants.length >= 2 &&
    galleryImages.length === allVariants.length &&
    variantIndex >= 0 &&
    variantIndex < galleryImages.length
  ) {
    return variantIndex;
  }

  return 0;
}
