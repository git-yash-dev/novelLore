import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import type { Browser, Page } from 'puppeteer';

const puppeteerExtra = puppeteer as any;
puppeteerExtra.use(StealthPlugin());

export async function getFirstChapterLink(novelTitle: string): Promise<string> {
    let browser: Browser | undefined;

    try {
        browser = await puppeteerExtra.launch({
            headless: true,
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
            args: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-blink-features=AutomationControlled",
                "--disable-dev-shm-usage",
                "--disable-gpu",
                "--disable-extensions",
                "--disable-background-networking",
                "--disable-default-apps",
                "--disable-sync",
                "--no-first-run",
                "--single-process"
            ]
        });

        const page: Page = await browser!.newPage();

        // Set realistic viewport
        await page.setViewport({ width: 1366, height: 768 });

        await page.setUserAgent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
        );

        await page.setExtraHTTPHeaders({
            "Accept-Language": "en-US,en;q=0.9",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
            "Accept-Encoding": "gzip, deflate, br",
            "Sec-Fetch-Dest": "document",
            "Sec-Fetch-Mode": "navigate",
            "Sec-Fetch-Site": "none",
            "Sec-Fetch-User": "?1",
            "Upgrade-Insecure-Requests": "1",
        });

        // Override navigator.webdriver
        await page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', { get: () => false });
            Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
            Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
            (window as any).chrome = { runtime: {} };
        });

        const searchQuery = novelTitle.split(" ").join("-").toLowerCase();
        const novelPage = `https://novelbin.com/b/${searchQuery}`;

        console.log(`[getFirstChapter] Navigating to: ${novelPage}`);
        await page.goto(novelPage, { waitUntil: "networkidle2", timeout: 60000 });

        // Wait for Cloudflare challenge to pass (if any)
        await page.waitForFunction(
            () => !document.querySelector('#challenge-running'),
            { timeout: 30000 }
        ).catch(() => {
            console.log('[getFirstChapter] No Cloudflare challenge detected or timed out');
        });

        // Small delay to let page fully render
        await new Promise(r => setTimeout(r, 2000));

        // Log the page title for debugging
        const pageTitle = await page.title();
        console.log(`[getFirstChapter] Page title: "${pageTitle}"`);

        // Check if we hit a Cloudflare block
        const pageContent = await page.content();
        if (pageContent.includes('challenge-platform') || pageContent.includes('Just a moment')) {
            console.error('[getFirstChapter] Cloudflare challenge detected - page blocked');
            throw new Error('Blocked by Cloudflare protection. Try using the direct chapter link instead.');
        }

        await page.waitForSelector('.btn.btn-danger.btn-read-now', { timeout: 30000 });

        const firstChapter = await page.$eval(
            '.btn.btn-danger.btn-read-now',
            (el) => (el as HTMLAnchorElement).href
        );

        console.log(`[getFirstChapter] Found first chapter: ${firstChapter}`);
        return firstChapter;

    } finally {
        if (browser) await browser.close();
    }
}
