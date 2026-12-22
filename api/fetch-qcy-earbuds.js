/**
 * Zero-cost Vercel Serverless Function & Vite Dev Proxy helper for fetching
 * official QCY True Wireless & Open-Ear Earbuds directly from QCY's public
 * Shopify collection JSON endpoints.
 */

const QCY_COLLECTIONS = [
  {
    slug: 'true-wireless-earbuds',
    label: 'True Wireless Earbuds',
    url: 'https://www.qcy.com/collections/true-wireless-earbuds/products.json?limit=250',
  },
  {
    slug: 'open-ear-earbuds',
    label: 'Open-Ear Earbuds',
    url: 'https://www.qcy.com/collections/open-ear-earbuds/products.json?limit=250',
  },
  {
    slug: 'half-in-ear-earbuds',
    label: 'Half-In-Ear Earbuds',
    url: 'https://www.qcy.com/collections/half-in-ear-earbuds/products.json?limit=250',
  },
];

const FETCH_TIMEOUT_MS = 15000;

async function fetchCollectionJson(collection) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(collection.url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (!response.ok) {
      return {
        ok: false,
        slug: collection.slug,
        products: [],
        warning: `${collection.label}: HTTP ${response.status}`,
      };
    }

    const json = await response.json();
    const list = Array.isArray(json?.products) ? json.products : [];
    return {
      ok: true,
      slug: collection.slug,
      products: list.map((item) => ({
        ...item,
        _qcyCollection: collection.slug,
      })),
    };
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    return {
      ok: false,
      slug: collection.slug,
      products: [],
      warning: isTimeout
        ? `${collection.label}: Request timed out after ${FETCH_TIMEOUT_MS / 1000}s`
        : `${collection.label}: ${err instanceof Error ? err.message : 'Network error'}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOfficialQcyEarbuds() {
  const results = await Promise.all(QCY_COLLECTIONS.map(fetchCollectionJson));
  const warnings = results.filter((r) => r.warning).map((r) => r.warning);

  const deduped = new Map();
  for (const res of results) {
    for (const prod of res.products) {
      const key = String(prod?.handle || prod?.id || '').toLowerCase();
      if (!key) continue;
      if (!deduped.has(key)) {
        deduped.set(key, prod);
      }
    }
  }

  const products = Array.from(deduped.values());

  if (products.length === 0) {
    return {
      ok: false,
      status: 502,
      fetchedAt: new Date().toISOString(),
      products: [],
      warnings,
      error:
        warnings.length > 0
          ? `Could not fetch QCY official catalog (${warnings.join(' · ')}).`
          : 'QCY official endpoints returned 0 products.',
    };
  }

  return {
    ok: true,
    status: 200,
    fetchedAt: new Date().toISOString(),
    totalRaw: products.length,
    collections: results.map((r) => ({
      slug: r.slug,
      ok: r.ok,
      count: r.products.length,
    })),
    products,
    warnings,
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const result = await fetchOfficialQcyEarbuds();
  return res.status(result.status || (result.ok ? 200 : 500)).json(result);
}
