import express from "express";

const router = express.Router();

/**
 * GET /api/proxy?url=https://novelbin.com/...
 * 
 * Transparent proxy that fetches a novelbin.com page and returns the raw HTML.
 * Forwards the client's real IP and browser headers so that the upstream server
 * sees a "real user" making the request rather than a bot.
 */
router.get("/proxy", async (req, res) => {
    const url = req.query.url as string;

    if (!url) {
        res.status(400).json({ error: "Missing 'url' query parameter" });
        return;
    }

    // Whitelist: only allow novelbin.com URLs to prevent open-proxy abuse
    try {
        const parsed = new URL(url);
        if (!parsed.hostname.endsWith("novelbin.com")) {
            res.status(403).json({ error: "Only novelbin.com URLs are allowed" });
            return;
        }
    } catch {
        res.status(400).json({ error: "Invalid URL" });
        return;
    }

    try {
        console.log(`[proxy] Fetching: ${url}`);

        // Forward the actual client IP
        const clientIp =
            (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
            req.socket.remoteAddress ||
            "unknown";

        // Use the client's real User-Agent if available, otherwise fake a realistic one
        const clientUA =
            req.headers["user-agent"] ||
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

        const response = await fetch(url, {
            headers: {
                "User-Agent": clientUA,
                "Accept":
                    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.9",
                "Sec-Fetch-Dest": "document",
                "Sec-Fetch-Mode": "navigate",
                "Sec-Fetch-Site": "none",
                "Sec-Fetch-User": "?1",
                "Upgrade-Insecure-Requests": "1",
                "X-Forwarded-For": clientIp,
                "Referer": "https://novelbin.com/",
            },
            redirect: "follow",
        });

        if (!response.ok) {
            console.error(`[proxy] Upstream returned ${response.status}`);
            res.status(response.status).json({
                error: `Upstream returned ${response.status}`,
            });
            return;
        }

        const html = await response.text();

        // Check if Cloudflare is blocking
        if (
            html.includes("challenge-platform") ||
            html.includes("Just a moment")
        ) {
            console.warn("[proxy] Cloudflare challenge detected in response");
            res.status(503).json({
                error: "Cloudflare challenge detected. Falling back to server-side scraper.",
                cloudflare: true,
            });
            return;
        }

        console.log(`[proxy] Success — ${html.length} bytes`);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.send(html);
    } catch (err: any) {
        console.error("[proxy] Error:", err.message);
        res.status(500).json({ error: "Proxy fetch failed: " + err.message });
    }
});

export default router;
