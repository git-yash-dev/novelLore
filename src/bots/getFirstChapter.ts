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
                "--disable-gpu"
            ]
        });

        const page: Page = await browser!.newPage();

        await page.setUserAgent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
        );

        const searchQuery = novelTitle.split(" ").join("-").toLowerCase();
        const novelPage = `https://novelbin.com/b/${searchQuery}`;

        console.log(`[getFirstChapter] Navigating to: ${novelPage}`);
        await page.goto(novelPage, { waitUntil: "networkidle2", timeout: 30000 });

        await page.waitForSelector('.btn.btn-danger.btn-read-now', { timeout: 15000 });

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
