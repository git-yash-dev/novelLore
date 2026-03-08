# Novel Lore — Novel Reader Website

Build a full-stack novel reading website in `c:\Project\novelLore`. Users search for a novel name, the backend scrapes novelbin.com for the first chapter, displays it, and pre-fetches the next chapter in advance for seamless reading.

## Existing Work

You already have working scrapers in `c:\Project\novelread\backend`:
- **`getFirstChapter.ts`** — uses puppeteer-extra + stealth to find the "Read Now" link on `novelbin.com/b/{novel-slug}`
- **`loadchapter.ts`** — uses puppeteer to scrape `#chr-content` text, `#next_chap` / `#prev_chap` links, saves to file
- **`index.html` / `page.html`** — dark gothic themed UI with gold accents (Cinzel + Lora fonts)

All of this will be ported and enhanced into the new `novelLore` project.

## User Review Required

> [!IMPORTANT]
> This project uses Puppeteer to scrape novelbin.com. Each scraping request launches a headless browser, which takes ~3-5 seconds. The pre-fetch strategy mitigates wait time after the first chapter load.

> [!NOTE]
> The project will be built as a single Express + TypeScript server serving both the API and static HTML/CSS/JS frontend (no framework needed). This matches your existing approach.

---

## Proposed Changes

### Backend Core

#### [NEW] [package.json](file:///c:/Project/novelLore/package.json)
- Node.js project with `"type": "module"`
- Dependencies: `express`, `puppeteer`, `puppeteer-extra`, `puppeteer-extra-plugin-stealth`, `cors`
- Dev deps: `@types/express`, `@types/node`, `typescript`, `nodemon`
- Scripts: `build` (tsc), `dev` (nodemon), `start` (node dist/index.js)

#### [NEW] [tsconfig.json](file:///c:/Project/novelLore/tsconfig.json)
- Based on existing config: `module: "nodenext"`, `target: "es2022"`, `rootDir: "./src"`, `outDir: "./dist"`

#### [NEW] [src/index.ts](file:///c:/Project/novelLore/src/index.ts)
- Express server on port `5521`
- Serves static files from `src/public`
- Mounts API routes at `/api`
- CORS enabled

---

### Scraper Bots

#### [NEW] [src/bots/getFirstChapter.ts](file:///c:/Project/novelLore/src/bots/getFirstChapter.ts)
- Ported from existing code
- Takes novel title → constructs URL → scrapes "Read Now" link
- Returns first chapter URL

#### [NEW] [src/bots/loadChapter.ts](file:///c:/Project/novelLore/src/bots/loadChapter.ts)
- Ported from existing code, **refactored** to:
  - Return chapter text, next URL, prev URL, and chapter title (extracted from `<h2>` on page)
  - Save chapter text to `chapters/{novel-slug}/` folder
  - Export a reusable function (no standalone `main()`)

#### [NEW] [src/bots/chapterCache.ts](file:///c:/Project/novelLore/src/bots/chapterCache.ts)
- In-memory cache (`Map<url, chapterData>`) for pre-fetched chapters
- `prefetchChapter(url)` — downloads next chapter in background, stores in cache
- `getCachedChapter(url)` — returns cached data if available
- Auto-cleanup of old entries (keep last ~10 chapters in memory)

---

### API Routes

#### [NEW] [src/routes/api.ts](file:///c:/Project/novelLore/src/routes/api.ts)

Three endpoints:

| Endpoint | Description |
|---|---|
| `GET /api/search?bookname=...` | Calls `getFirstChapterLink()`, returns `{ firstChapterUrl }` |
| `GET /api/chapter?url=...` | Checks cache → falls back to scraping. Returns `{ text, nextUrl, prevUrl, title }`. Triggers background pre-fetch of `nextUrl` |
| `GET /api/prefetch-status?url=...` | Returns whether a chapter is cached (for loading indicators) |

---

### Frontend

#### [NEW] [src/public/index.html](file:///c:/Project/novelLore/src/public/index.html)
- Landing/search page with dark gothic theme (ported from existing, enhanced)
- Form submits via JS `fetch()` to `/api/search` (not a full page navigation)
- Shows loading spinner while searching (Puppeteer scraping takes a few seconds)
- On success, redirects to `reader.html?url={firstChapterUrl}`

#### [NEW] [src/public/reader.html](file:///c:/Project/novelLore/src/public/reader.html)
- Chapter reader page
- On load: reads `url` from query params → calls `/api/chapter?url=...`
- Displays chapter title + text content
- Previous / Next buttons update the page dynamically (no full reload)
- Shows loading skeleton while fetching
- Next button click serves from cache if pre-fetched, otherwise fetches live

#### [NEW] [src/public/style.css](file:///c:/Project/novelLore/src/public/style.css)
- Shared dark gothic design system:
  - Background: near-black with subtle texture/overlay
  - Colors: gold (`#d4af37`), deep red (`#5c0000`), dark charcoal
  - Typography: Cinzel (headings), Lora (body text)
  - Glassmorphism on containers
  - Smooth transitions and micro-animations
  - Loading spinner / skeleton animations
  - Responsive breakpoints

#### [NEW] [src/public/darkCastle.jpg](file:///c:/Project/novelLore/src/public/darkCastle.jpg)
- Copy from existing project for background image

---

## Architecture Flow

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant S as Express Server
    participant C as Chapter Cache
    participant N as novelbin.com

    U->>S: GET /api/search?bookname=Shadow Slave
    S->>N: Puppeteer scrapes novel page
    N-->>S: First chapter URL
    S-->>U: { firstChapterUrl }
    
    U->>S: GET /api/chapter?url=ch1-url
    S->>C: Check cache (miss)
    S->>N: Puppeteer scrapes chapter
    N-->>S: Text + nextUrl + prevUrl
    S-->>U: { text, nextUrl, prevUrl, title }
    S->>C: Background: prefetch nextUrl
    
    U->>S: GET /api/chapter?url=ch2-url
    S->>C: Check cache (HIT!)
    C-->>S: Cached chapter data
    S-->>U: { text, nextUrl, prevUrl, title } (instant!)
    S->>C: Background: prefetch ch3-url
```

---

## Verification Plan

### Browser Testing
1. Start the server with `npm run dev` from `c:\Project\novelLore`
2. Open `http://localhost:5521` in the browser
3. **Search test**: Type a novel name (e.g., "Shadow Slave") and click Enter
   - Expect: Loading spinner → redirect to reader page with chapter content
4. **Chapter display test**: Verify chapter text loads with title, prev/next buttons
5. **Next chapter test**: Click "Next Chapter" → verify new chapter loads
   - Second chapter should load faster (pre-fetched)
6. **Previous chapter test**: Click "Previous Chapter" → verify navigation works
7. **Edge cases**: First chapter should have disabled "Previous" button

### Manual Verification
- Check the `chapters/` folder for saved chapter text files
- Check browser Network tab to confirm `/api/chapter` calls return expected JSON
- Verify pre-fetch happens by checking server console logs
