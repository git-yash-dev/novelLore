import { scrapeChapter, type ChapterData } from "./loadChapter.js";

const cache = new Map<string, ChapterData>();
const pendingFetches = new Map<string, Promise<ChapterData>>();
const MAX_CACHE_SIZE = 15;

/**
 * Get a chapter — returns from cache if available, otherwise scrapes it live.
 */
export async function getChapter(url: string): Promise<ChapterData> {
    // Check cache first
    const cached = cache.get(url);
    if (cached) {
        console.log(`[cache] HIT for: ${url}`);
        return cached;
    }

    // Check if there's already a pending fetch for this URL
    const pending = pendingFetches.get(url);
    if (pending) {
        console.log(`[cache] Waiting on pending fetch for: ${url}`);
        return pending;
    }

    // Scrape it live
    console.log(`[cache] MISS — scraping: ${url}`);
    const data = await scrapeChapter(url);
    storeInCache(url, data);
    return data;
}

/**
 * Pre-fetch a chapter URL in the background. Does not block.
 */
export function prefetchChapter(url: string | null): void {
    if (!url) return;
    if (cache.has(url)) {
        console.log(`[prefetch] Already cached: ${url}`);
        return;
    }
    if (pendingFetches.has(url)) {
        console.log(`[prefetch] Already fetching: ${url}`);
        return;
    }

    console.log(`[prefetch] Starting background fetch: ${url}`);
    const fetchPromise = scrapeChapter(url)
        .then((data) => {
            storeInCache(url, data);
            pendingFetches.delete(url);
            console.log(`[prefetch] ✅ Cached: ${url}`);
            return data;
        })
        .catch((err) => {
            pendingFetches.delete(url);
            console.error(`[prefetch] ❌ Failed: ${url}`, err);
            throw err;
        });

    pendingFetches.set(url, fetchPromise);
}

/**
 * Check if a URL is cached or being fetched.
 */
export function isCached(url: string): boolean {
    return cache.has(url) || pendingFetches.has(url);
}

function storeInCache(url: string, data: ChapterData): void {
    // Evict oldest entries if cache is full
    if (cache.size >= MAX_CACHE_SIZE) {
        const firstKey = cache.keys().next().value;
        if (firstKey) {
            cache.delete(firstKey);
            console.log(`[cache] Evicted oldest entry`);
        }
    }
    cache.set(url, data);
}
