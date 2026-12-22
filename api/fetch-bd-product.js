/**
 * Zero-Cost BD Store Product Metadata Fetcher (Vercel Serverless Function).
 * Parses public OpenGraph, JSON-LD (schema.org/Product), and clean spec text
 * from Bangladeshi e-commerce product pages with strict SSRF protection.
 * Never attempts to bypass CAPTCHAs or anti-bot gates; reports them cleanly so
 * the admin can paste copied text into Quick Batch Paste instead.
 */

const MAX_HTML_BYTES = 1_500_000;
const FETCH_TIMEOUT_MS = 10_000;

function isPrivateOrBlockedHostname(hostname) {
  const host = String(hostname || '').toLowerCase().trim();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }
  // Block IPv4 private / loopback / link-local ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      return true;
    }
  }
  return false;
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x2F;/gi, '/')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCharCode(n) : '';
    });
}

function extractMetaContent(html, attrName, attrValue) {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]*${attrName}=["']${escaped}["'][^>]*content=["']([^"']+)["'][^>]*>`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]*content=["']([^"']+)["'][^>]*${attrName}=["']${escaped}["'][^>]*>`,
    'i'
  );
  const match = html.match(re1) || html.match(re2);
  return match ? decodeHtmlEntities(match[1]).trim() : '';
}

function extractJsonLdProducts(html) {
  const products = [];
  const scriptRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const raw = (match[1] || '').trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length > 0) {
        const node = queue.shift();
        if (!node || typeof node !== 'object') continue;
        if (Array.isArray(node['@graph'])) {
          queue.push(...node['@graph']);
        }
        const typeVal = node['@type'];
        const isProduct =
          typeVal === 'Product' ||
          (Array.isArray(typeVal) && typeVal.includes('Product'));
        if (isProduct) {
          products.push(node);
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return products;
}

function resolveAbsoluteUrl(maybeUrl, baseUrl) {
  if (!maybeUrl || typeof maybeUrl !== 'string') return '';
  const trimmed = maybeUrl.trim();
  if (!trimmed || trimmed.startsWith('data:')) return '';
  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return '';
  }
}

function parsePriceNumber(val) {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    return Math.round(val);
  }
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }
  return 0;
}

function stripVisibleText(html) {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<\/(tr|li|p|div|h1|h2|h3|h4|dt|dd|br)>/gi, '\n')
      .replace(/<\/(td|th)>/gi, ': ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{2,}/g, '\n')
      .trim()
  ).slice(0, 12_000);
}

export function extractProductMetadataFromHtml(html, pageUrl) {
  // Detect Cloudflare / anti-bot challenge pages honestly (never bypass)
  const lowerHead = html.slice(0, 4000).toLowerCase();
  if (
    lowerHead.includes('cf-browser-verification') ||
    lowerHead.includes('challenges.cloudflare.com') ||
    lowerHead.includes('<title>just a moment...</title>') ||
    lowerHead.includes('attention required! | cloudflare') ||
    lowerHead.includes('verify you are human')
  ) {
    return {
      ok: false,
      blockedByBotProtection: true,
      error:
        'This store presented an anti-bot/Cloudflare check. Copy the product details from your browser and paste them into Quick Batch Paste instead.',
    };
  }

  const ldProducts = extractJsonLdProducts(html);
  const ld = ldProducts[0] || null;

  const ogTitle =
    extractMetaContent(html, 'property', 'og:title') ||
    extractMetaContent(html, 'name', 'twitter:title');
  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleTagMatch
    ? decodeHtmlEntities(titleTagMatch[1]).replace(/\s+/g, ' ').trim()
    : '';
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const h1Text = h1Match
    ? decodeHtmlEntities(h1Match[1].replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim()
    : '';

  const title =
    (typeof ld?.name === 'string' && decodeHtmlEntities(ld.name).trim()) ||
    h1Text ||
    ogTitle ||
    pageTitle;

  const ldBrand =
    typeof ld?.brand === 'string'
      ? ld.brand
      : typeof ld?.brand?.name === 'string'
        ? ld.brand.name
        : '';
  const brand =
    decodeHtmlEntities(ldBrand).trim() ||
    extractMetaContent(html, 'property', 'product:brand') ||
    '';

  const ogDesc =
    extractMetaContent(html, 'property', 'og:description') ||
    extractMetaContent(html, 'name', 'description');
  const description =
    (typeof ld?.description === 'string' &&
      decodeHtmlEntities(ld.description).trim()) ||
    ogDesc ||
    '';

  // Extract BDT price from JSON-LD offers, meta tags, or visible page text
  let bdtPrice = 0;
  if (ld?.offers) {
    const offersList = Array.isArray(ld.offers) ? ld.offers : [ld.offers];
    for (const offer of offersList) {
      const candidate =
        parsePriceNumber(offer?.price) ||
        parsePriceNumber(offer?.lowPrice) ||
        parsePriceNumber(offer?.highPrice);
      if (candidate > 0) {
        bdtPrice = candidate;
        break;
      }
    }
  }
  if (!bdtPrice) {
    bdtPrice =
      parsePriceNumber(
        extractMetaContent(html, 'property', 'product:price:amount')
      ) ||
      parsePriceNumber(
        extractMetaContent(html, 'property', 'og:price:amount')
      );
  }

  // Extract Images from JSON-LD & OpenGraph
  const rawImages = [];
  if (ld?.image) {
    const imgArr = Array.isArray(ld.image) ? ld.image : [ld.image];
    for (const item of imgArr) {
      if (typeof item === 'string') rawImages.push(item);
      else if (item && typeof item.url === 'string') rawImages.push(item.url);
    }
  }
  const ogImg =
    extractMetaContent(html, 'property', 'og:image') ||
    extractMetaContent(html, 'name', 'twitter:image');
  if (ogImg) rawImages.push(ogImg);

  const uniqueImages = Array.from(
    new Set(
      rawImages
        .map((u) => resolveAbsoluteUrl(u, pageUrl))
        .filter((u) => u.startsWith('http://') || u.startsWith('https://'))
    )
  );

  const sku =
    typeof ld?.sku === 'string'
      ? ld.sku.trim()
      : typeof ld?.mpn === 'string'
        ? ld.mpn.trim()
        : '';

  const visibleText = stripVisibleText(html);

  // Fallback price scan from visible text if JSON-LD & meta lacked price
  if (!bdtPrice) {
    const bdtMatch =
      visibleText.match(/(?:৳|BDT|Tk\.?)\s*([1-9]\d{1,2}(?:,\d{3})+|[1-9]\d{2,5})/i) ||
      visibleText.match(/([1-9]\d{1,2}(?:,\d{3})+|[1-9]\d{2,5})\s*(?:৳|BDT|Tk|টাকা)/i);
    if (bdtMatch?.[1]) {
      bdtPrice = parsePriceNumber(bdtMatch[1]);
    }
  }

  return {
    ok: true,
    url: pageUrl,
    title: title.slice(0, 200),
    brand: brand.slice(0, 40),
    bdtPrice,
    sku,
    imageUrl: uniqueImages[0] || '',
    galleryUrls: uniqueImages.slice(1, 6),
    description: description.slice(0, 800),
    rawSpecText: [title, description, visibleText].filter(Boolean).join('\n'),
  };
}

export async function fetchBdProductMetadata(targetUrl) {
  let parsed;
  try {
    parsed = new URL(String(targetUrl || '').trim());
  } catch {
    return { ok: false, status: 400, error: 'Please enter a valid https:// product URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, status: 400, error: 'Only http:// and https:// product URLs are supported.' };
  }
  if (isPrivateOrBlockedHostname(parsed.hostname)) {
    return { ok: false, status: 403, error: 'Private or local network URLs are not allowed.' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,bn;q=0.8',
      },
    });

    if (response.status === 403 || response.status === 429 || response.status === 503) {
      return {
        ok: false,
        status: response.status,
        blockedByBotProtection: true,
        error: `Store returned HTTP ${response.status} (bot/rate protection). Copy the product text from your browser and use Quick Batch Paste instead.`,
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `Unable to load product page (HTTP ${response.status}).`,
      };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('text/html') && !contentType.toLowerCase().includes('application/xhtml')) {
      return {
        ok: false,
        status: 415,
        error: 'The URL did not return an HTML product page.',
      };
    }

    const rawText = await response.text();
    const html = rawText.slice(0, MAX_HTML_BYTES);
    const extracted = extractProductMetadataFromHtml(html, response.url || parsed.toString());
    return { status: extracted.ok ? 200 : 422, ...extracted };
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      error: isTimeout
        ? 'Request timed out while loading the store URL. Try Quick Batch Paste instead.'
        : 'Could not fetch this URL directly. Copy the product text and use Quick Batch Paste.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const targetUrl =
    req.method === 'POST'
      ? (req.body && typeof req.body === 'object' ? req.body.url : '')
      : req.query?.url;

  const result = await fetchBdProductMetadata(targetUrl);
  res.status(result.status || (result.ok ? 200 : 400)).json(result);
}
