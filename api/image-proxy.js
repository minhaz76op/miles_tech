/**
 * Allowlisted CORS Image Proxy (Vercel Serverless Function & Vite Dev Helper).
 * Enables same-origin HTML5 Canvas pixel readback for remote product photos whose
 * origin omits `Access-Control-Allow-Origin` (e.g. StarTech BD, Gadget & Gear, Lazada CDN),
 * with strict hostname allowlisting, SSRF blocking, image-only Content-Type checks,
 * transient retry handling, and aggressive Vercel Edge CDN caching.
 */

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const FETCH_TIMEOUT_MS = 10_000;

const ALLOWED_IMAGE_HOST_PATTERNS = [
  /^(?:[a-z0-9-]+\.)?startech\.com\.bd$/i,
  /^(?:[a-z0-9-]+\.)?shopify\.com$/i,
  /^(?:[a-z0-9-]+\.)?ugreen\.com$/i,
  /^(?:[a-z0-9-]+\.)?mibrofit\.com$/i,
  /^(?:[a-z0-9-]+\.)?kieslect\.com$/i,
  /^(?:[a-z0-9-]+\.)?qcy\.com$/i,
  /^(?:[a-z0-9-]+\.)?baseus\.com$/i,
  /^(?:[a-z0-9-]+\.)?soundcore\.com$/i,
  /^(?:[a-z0-9-]+\.)?soundpeats\.com$/i,
  /^(?:[a-z0-9-]+\.)?haylou\.com$/i,
  /^(?:[a-z0-9-]+\.)?edifier\.com$/i,
  /^(?:[a-z0-9-]+\.)?anker\.com$/i,
  /^(?:[a-z0-9-]+\.)?amazfit\.com$/i,
  /^(?:[a-z0-9-]+\.)?cmf\.tech$/i,
  /^(?:[a-z0-9-]+\.)?nothing\.tech$/i,
  /^(?:[a-z0-9-]+\.)?gadgetandgear\.com$/i,
  /^(?:[a-z0-9-]+\.)?lazcdn\.com$/i,
  /^(?:[a-z0-9-]+\.)?daraz\.com\.bd$/i,
  /^(?:[a-z0-9-]+\.)?alicdn\.com$/i,
  /^i\d*\.wp\.com$/i,
  /^i0\d\.appmifile\.com$/i,
  /^(?:[a-z0-9-]+\.)?huawei\.com$/i,
  /^(?:[a-z0-9-]+\.)?ibb\.co(?:\.com)?$/i,
  /^(?:[a-z0-9-]+\.)?cloudinary\.com$/i,
  /^firebasestorage\.googleapis\.com$/i,
  /^(?:[a-z0-9-]+\.)?googleusercontent\.com$/i,
  /^(?:[a-z0-9-]+\.)?media-amazon\.com$/i,
  /^(?:[a-z0-9-]+\.)?techlandbd\.com$/i,
  /^(?:[a-z0-9-]+\.)?ryans\.com$/i,
  /^(?:[a-z0-9-]+\.)?applegadgetsbd\.com$/i,
  /^(?:[a-z0-9-]+\.)?sumashtech\.com$/i,
  /^(?:[a-z0-9-]+\.)?dazzle\.com\.bd$/i,
  /^(?:[a-z0-9-]+\.)?motionview\.com\.bd$/i,
  /^(?:[a-z0-9-]+\.)?pickaboo\.com$/i,
  /^(?:[a-z0-9-]+\.)?vibegaming\.com\.bd$/i,
  /^(?:[a-z0-9-]+\.)?kryinternational\.com$/i,
  /^(?:[a-z0-9-]+\.)?salextra\.com\.bd$/i,
  /^(?:[a-z0-9-]+\.)?gearupbd\.com$/i,
  /^(?:[a-z0-9-]+\.)?colmi\.com$/i,
  /^(?:[a-z0-9-]+\.)?romoss\.com$/i,
  /^(?:[a-z0-9-]+\.)?cuktech\.com$/i,
  /^(?:[a-z0-9-]+\.)?rayneo\.com$/i,
  /^(?:[a-z0-9-]+\.)?lenovo\.com$/i,
  /^(?:[a-z0-9-]+\.)?xiaomi\.com$/i,
  /^(?:[a-z0-9-]+\.)?mi\.com$/i,
  /^(?:[a-z0-9-]+\.)?fbcdn\.net$/i,
  /^(?:[a-z0-9-]+\.)?susercontent\.com$/i,
  /^(?:[a-z0-9-]+\.)?ssl-images-amazon\.com$/i,
  /^(?:[a-z0-9-]+\.)?imgbb\.com$/i,
  /^(?:[a-z0-9-]+\.)?wsrv\.nl$/i,
];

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

export function isAllowedProductImageHost(hostname) {
  if (isPrivateOrBlockedHostname(hostname)) return false;
  return ALLOWED_IMAGE_HOST_PATTERNS.some((re) => re.test(hostname));
}

async function fetchOnce(parsed) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'image/webp,image/avif,image/png,image/jpeg,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Sec-Fetch-Dest': 'image',
        'Sec-Fetch-Mode': 'no-cors',
        Referer: `${parsed.origin}/`,
      },
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchProxiedProductImage(rawUrl) {
  const cleaned = String(rawUrl || '').trim();
  if (!cleaned) {
    return { ok: false, status: 400, error: 'Missing image url parameter.' };
  }

  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    return { ok: false, status: 400, error: 'Invalid image URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, status: 400, error: 'Only HTTPS image URLs are allowed.' };
  }

  if (!isAllowedProductImageHost(parsed.hostname)) {
    return { ok: false, status: 403, error: 'Image host is not in the Miles TECH allowlist.' };
  }

  try {
    let response = await fetchOnce(parsed);

    // Retry once on transient upstream throttling/server hiccup
    if (
      response.status === 429 ||
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504
    ) {
      await new Promise((r) => setTimeout(r, 320));
      response = await fetchOnce(parsed);
    }

    // Fallback via wsrv.nl global image CDN if an allowlisted retailer WAF blocks serverless IPs (e.g. 403/503)
    if (!response.ok && parsed.hostname !== 'wsrv.nl') {
      const wsrvUrl = new URL(
        `https://wsrv.nl/?url=${encodeURIComponent(parsed.toString())}&output=png&n=-1`
      );
      const fallbackRes = await fetchOnce(wsrvUrl);
      if (fallbackRes.ok) {
        response = fallbackRes;
      }
    }

    if (!response.ok) {
      return { ok: false, status: response.status, error: 'Upstream image fetch failed.' };
    }

    // Re-validate final redirect destination host
    if (response.url) {
      const finalParsed = new URL(response.url);
      if (
        finalParsed.protocol !== 'https:' ||
        !isAllowedProductImageHost(finalParsed.hostname)
      ) {
        return { ok: false, status: 403, error: 'Redirected host not allowed.' };
      }
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      return { ok: false, status: 415, error: 'Upstream response is not an image.' };
    }

    const contentLength = Number(response.headers.get('content-length') || '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
      return { ok: false, status: 413, error: 'Image exceeds maximum allowed size.' };
    }

    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength > MAX_IMAGE_BYTES) {
      return { ok: false, status: 413, error: 'Image exceeds maximum allowed size.' };
    }

    return {
      ok: true,
      status: 200,
      contentType: contentType.split(';')[0] || 'image/webp',
      buffer: Buffer.from(arrayBuf),
    };
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      error: isTimeout ? 'Image proxy timed out.' : 'Failed to fetch upstream image.',
    };
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const targetUrl = Array.isArray(req.query?.url)
    ? req.query.url[0]
    : req.query?.url;

  const result = await fetchProxiedProductImage(targetUrl);
  if (!result.ok || !result.buffer) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.status || 400).json({ ok: false, error: result.error });
    return;
  }

  res.setHeader('Content-Type', result.contentType);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Cache-Control',
    'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'
  );
  res.status(200).send(result.buffer);
}
