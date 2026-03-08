import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import type { Browser, Page } from 'puppeteer';

const puppeteerExtra = puppeteer as any;
puppeteerExtra.use(StealthPlugin());

// Use headed mode in production (with Xvfb), headless locally
const isProduction = process.env.NODE_ENV === 'production' || !!process.env.PUPPETEER_EXECUTABLE_PATH;

export async function getFirstChapterLink(novelTitle: string): Promise<string> {
    let browser: Browser | undefined;

    try {
        browser = await puppeteerExtra.launch({
            headless: isProduction ? false : true,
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
                "--window-size=1366,768",
                ...(isProduction ? ["--single-process"] : [])
            ]
        });

        const page: Page = await browser!.newPage();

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

        // Wait for potential Cloudflare challenge to resolve
        console.log(`[getFirstChapter] Waiting for Cloudflare challenge...`);
        let retries = 0;
        while (retries < 5) {
            const currentTitle = await page.title();
            // Cloudflare active challenge pages have title "Just a moment..."
            if (!currentTitle.includes('Just a moment')) {
                console.log(`[getFirstChapter] Page title: "${currentTitle}" — challenge passed`);
                break;
            }
            console.log(`[getFirstChapter] Cloudflare challenge active, waiting... (attempt ${retries + 1})`);
            await new Promise(r => setTimeout(r, 5000));
            retries++;
        }

        const pageTitle = await page.title();
        console.log(`[getFirstChapter] Page title after challenge: "${pageTitle}"`);

        // Check if still blocked — only the title is reliable; HTML may contain residual challenge scripts
        if (pageTitle.includes('Just a moment')) {
            console.error('[getFirstChapter] Still blocked by Cloudflare after retries');
            throw new Error('Blocked by Cloudflare. Try using the direct chapter link instead.');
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
