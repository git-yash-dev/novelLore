import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import type { Browser, Page } from 'puppeteer';

const puppeteerExtra = puppeteer as any;
puppeteerExtra.use(StealthPlugin());

// Use headed mode in production (with Xvfb), headless locally
const isProduction = process.env.NODE_ENV === 'production' || !!process.env.PUPPETEER_EXECUTABLE_PATH;

export interface ChapterData {
    text: string;
    title: string;
    nextUrl: string | null;
    prevUrl: string | null;
}

export async function scrapeChapter(chapterUrl: string): Promise<ChapterData> {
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
            ],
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

        console.log(`[scrapeChapter] Fetching: ${chapterUrl}`);
        await page.goto(chapterUrl, { waitUntil: "networkidle2", timeout: 60000 });

        // Wait for potential Cloudflare challenge to resolve
        let retries = 0;
        while (retries < 5) {
            const currentTitle = await page.title();
            // Cloudflare active challenge pages have title "Just a moment..."
            if (!currentTitle.includes('Just a moment')) {
                console.log(`[scrapeChapter] Page title: "${currentTitle}" — challenge passed`);
                break;
            }
            console.log(`[scrapeChapter] Cloudflare challenge active, waiting... (attempt ${retries + 1})`);
            await new Promise(r => setTimeout(r, 5000));
            retries++;
        }

        // Check if still blocked — only the title is reliable; HTML may contain residual challenge scripts
        const pageTitle = await page.title();
        if (pageTitle.includes('Just a moment')) {
            throw new Error('Blocked by Cloudflare protection.');
        }

        await page.waitForSelector("#chr-content", { timeout: 30000 });

        const data = await page.evaluate(() => {
            const content = document.querySelector("#chr-content");

            if (!content) {
                return {
                    text: "",
                    title: "Unknown Chapter",
                    nextUrl: null,
                    prevUrl: null,
                };
            }

            content.querySelectorAll("script, style").forEach((e) => e.remove());

            const titleEl = document.querySelector(".chr-title, .chapter-title, h2, h1");
            const title = titleEl ? (titleEl as HTMLElement).innerText.trim() : "Chapter";

            const nextBtn = document.querySelector("#next_chap");
            const prevBtn = document.querySelector("#prev_chap");

            const nextUrl = nextBtn ? (nextBtn as HTMLAnchorElement).href : null;
            const prevUrl = prevBtn ? (prevBtn as HTMLAnchorElement).href : null;

            const rawText = (content as HTMLElement).innerText;
            const cleanText = rawText
                .replace(/\n{3,}/g, "\n\n")
                .trim();

            return {
                text: cleanText,
                title,
                nextUrl,
                prevUrl,
            };
        });

        console.log(`[scrapeChapter] Got chapter: "${data.title}" (next: ${data.nextUrl ? 'yes' : 'no'}, prev: ${data.prevUrl ? 'yes' : 'no'})`);
        return data;

    } finally {
        if (browser) await browser.close();
    }
}
