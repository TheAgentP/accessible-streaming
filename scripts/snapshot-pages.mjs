/*
 * Saves every page of the app as its own static HTML file, in static-pages/.
 *
 *   npm run snapshot
 *
 * It builds the app, serves the build, opens each page in Microsoft Edge
 * (headless, 1920x1080) and saves the page exactly as rendered. Each file
 * links the same bundled CSS, and the images / posters / videos are copied
 * next to them, so the folder can be opened or hosted on its own.
 *
 * These are snapshots: they look like the app, but nothing is interactive
 * (the JavaScript is left out, so buttons, video and pop-ups don't work).
 * Links between pages point at the other snapshot files.
 */
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { preview } from "vite";
import { chromium } from "playwright-core";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const OUT = join(ROOT, "static-pages");

/** Each page: the address to open, and the file to save it as. */
const PAGES = [
    { route: "/", file: "index.html" },
    { route: "/genres", file: "genres.html" },
    { route: "/discover", file: "discovery.html" },
    { route: "/search?q=despicable", file: "search.html" },
    { route: "/search?q=zzzz", file: "no-results.html" },
    { route: "/watch/despicable-me", file: "watch.html" },
];

/** App addresses → snapshot files, for links between pages. */
function snapshotFor(href) {
    const path = href.split(/[?#]/)[0];
    if (path === "/") return "index.html";
    if (path === "/genres") return "genres.html";
    if (path === "/discover") return "discovery.html";
    if (path === "/search") return "search.html";
    if (path.startsWith("/watch/")) return "watch.html";
    return null;
}

/** Make a saved page work from a folder: no JS, relative paths. */
function makeStatic(html) {
    return (
        html
            // the app's script would re-render (and need a server): leave it out
            .replace(/<script\b[^>]*type="module"[^>]*>\s*<\/script>/g, "")
            // `crossorigin` on our own CSS: browsers refuse it for files
            // opened straight from disk (file://), so the page loads unstyled
            .replace(/(<link\b[^>]*?)\s+crossorigin(="[^"]*")?(?=[\s>])/g, "$1")
            // links to other pages → their snapshot files
            .replace(/<a\b([^>]*?)href="(\/[^"]*)"/g, (match, before, href) => {
                const file = snapshotFor(href);
                return file ? `<a${before}href="./${file}"` : match;
            })
            // site-absolute files (/assets, /posters, /videos …) → relative
            .replace(/\b(src|href|poster)="\/(?!\/)/g, '$1="./')
            .replace(/url\((["']?)\/(?!\/)/g, "url($1./")
    );
}

if (!existsSync(join(DIST, "index.html"))) {
    console.error("No build found: run `npm run build` first (or use `npm run snapshot`).");
    process.exit(1);
}

// Fresh output folder with everything the build serves (CSS, images,
// posters, videos, subtitles), minus the app's own page and script
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(DIST, OUT, {
    recursive: true,
    filter: (src) => !src.endsWith(".js") && src !== join(DIST, "index.html"),
});

const server = await preview({ logLevel: "silent", preview: { port: 4173 } });
const base = server.resolvedUrls.local[0].replace(/\/$/, "");

const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    for (const { route, file } of PAGES) {
        await page.goto(base + route, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(500); // let layout settle (measured rows, etc.)
        writeFileSync(join(OUT, file), makeStatic(await page.content()));
        console.log(`saved ${file}  (${route})`);
    }
} finally {
    await browser.close();
    await new Promise((done) => server.httpServer.close(done));
}

console.log(`\nDone: ${OUT}`);
