import express from "express";
import { getFirstChapterLink } from "../bots/getFirstChapter.js";
import { getChapter, prefetchChapter, isCached } from "../bots/chapterCache.js";

const router = express.Router();

/**
 * GET /api/search?bookname=Shadow Slave
 * → Finds the first chapter URL from novelbin.com
 */
router.get("/search", async (req, res) => {
    const bookname = req.query.bookname as string;

    if (!bookname || bookname.trim() === "") {
        res.status(400).json({ error: "Missing 'bookname' query parameter" });
        return;
    }

    try {
        console.log(`\n📚 Searching for novel: "${bookname}"`);
        const firstChapterUrl = await getFirstChapterLink(bookname.trim());
        res.json({ firstChapterUrl });
    } catch (err: any) {
        console.error("[search] Error:", err.message);
        const msg = err.message?.includes('Cloudflare')
            ? err.message
            : "Could not find the novel. Check the name and try again, or use the direct chapter link.";
        res.status(500).json({ error: msg });
    }
});

/**
 * GET /api/chapter?url=https://novelbin.com/b/shadow-slave/chapter-1
 * → Returns chapter text, title, and nav links. Triggers background pre-fetch of next chapter.
 */
router.get("/chapter", async (req, res) => {
    const url = req.query.url as string;

    if (!url) {
        res.status(400).json({ error: "Missing 'url' query parameter" });
        return;
    }

    try {
        console.log(`\n📖 Loading chapter: ${url}`);
        const chapter = await getChapter(url);

        // Trigger background pre-fetch of the next chapter
        if (chapter.nextUrl) {
            prefetchChapter(chapter.nextUrl);
        }

        res.json({
            text: chapter.text,
            title: chapter.title,
            nextUrl: chapter.nextUrl,
            prevUrl: chapter.prevUrl,
        });
    } catch (err: any) {
        console.error("[chapter] Error:", err.message);
        res.status(500).json({ error: "Failed to load chapter. Please try again." });
    }
});

/**
 * GET /api/prefetch-status?url=...
 * → Returns whether a chapter URL is cached
 */
router.get("/prefetch-status", (req, res) => {
    const url = req.query.url as string;
    if (!url) {
        res.status(400).json({ error: "Missing 'url' query parameter" });
        return;
    }
    res.json({ cached: isCached(url) });
});

export default router;
