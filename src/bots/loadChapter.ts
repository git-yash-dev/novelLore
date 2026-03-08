import puppeteer from "puppeteer";
import type { Browser, Page } from "puppeteer";

export interface ChapterData {
    text: string;
    title: string;
    nextUrl: string | null;
    prevUrl: string | null;
}

export async function scrapeChapter(chapterUrl: string): Promise<ChapterData> {
    let browser: Browser | undefined;

    try {
        browser = await puppeteer.launch({
            headless: true,
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
            args: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-blink-features=AutomationControlled",
                "--disable-dev-shm-usage",
                "--disable-gpu"
            ],
        });

        const page: Page = await browser.newPage();

        await page.setUserAgent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
        );

        await page.setExtraHTTPHeaders({
            "Accept-Language": "en-US,en;q=0.9",
        });

        console.log(`[scrapeChapter] Fetching: ${chapterUrl}`);
        await page.goto(chapterUrl, { waitUntil: "networkidle2", timeout: 30000 });
        await page.waitForSelector("#chr-content", { timeout: 15000 });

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

            // Remove scripts and styles
            content.querySelectorAll("script, style").forEach((e) => e.remove());

            // Extract chapter title
            const titleEl = document.querySelector(".chr-title, .chapter-title, h2, h1");
            const title = titleEl ? (titleEl as HTMLElement).innerText.trim() : "Chapter";

            // Extract nav links
            const nextBtn = document.querySelector("#next_chap");
            const prevBtn = document.querySelector("#prev_chap");

            const nextUrl = nextBtn ? (nextBtn as HTMLAnchorElement).href : null;
            const prevUrl = prevBtn ? (prevBtn as HTMLAnchorElement).href : null;

            // Clean text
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
