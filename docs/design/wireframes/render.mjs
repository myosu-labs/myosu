import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPlaywrightCore } from "../load-playwright.mjs";

const { chromium } = loadPlaywrightCore();

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../..");
const OUT = HERE;
const PORT = 8765;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/docs/design/wireframes/home.html";
  const file = join(ROOT, rel);
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
});

await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--disable-font-subpixel-positioning", "--disable-lcd-text"],
});

async function newPage(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
  });
  await page.emulateMedia({ colorScheme: "light" });
  return page;
}

async function waitFonts(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    // force layout after face load
    document.body && document.body.offsetHeight;
  });
  await page.waitForTimeout(200);
}

const page = await newPage(390, 844);
await page.goto(`http://127.0.0.1:${PORT}/docs/design/wireframes/home.html`, { waitUntil: "networkidle" });
await waitFonts(page);
await page.screenshot({ path: join(OUT, "home.png"), type: "png" });
const homeBox = await page.locator("#screen").boundingBox();
console.log("home screen box", homeBox);

await page.goto(`http://127.0.0.1:${PORT}/docs/design/wireframes/stock-detail.html`, { waitUntil: "networkidle" });
await waitFonts(page);
await page.screenshot({ path: join(OUT, "stock-detail.png"), type: "png" });
const detailBox = await page.locator("#screen").boundingBox();
console.log("detail screen box", detailBox);

// Chat: first capture the 844 viewport (island visible) for overview, then the full scroll
await page.goto(`http://127.0.0.1:${PORT}/docs/design/wireframes/chat.html`, { waitUntil: "networkidle" });
await waitFonts(page);
await page.setViewportSize({ width: 390, height: 844 });
await waitFonts(page);
await page.screenshot({ path: join(OUT, "chat-frame.png"), type: "png" });
console.log("chat frame 844 captured");

const chatHeight = await page.evaluate(() => {
  const el = document.getElementById("screen");
  return Math.ceil(el.getBoundingClientRect().height);
});
console.log("chat height", chatHeight);
await page.setViewportSize({ width: 390, height: Math.max(844, chatHeight) });
await waitFonts(page);
await page.screenshot({ path: join(OUT, "chat.png"), type: "png", fullPage: false });
const chatBox = await page.locator("#screen").boundingBox();
console.log("chat screen box", chatBox);
await page.close();

// Overview uses the rendered PNGs
const ov = await newPage(1398, 1060);
await ov.goto(`http://127.0.0.1:${PORT}/docs/design/wireframes/overview.html`, { waitUntil: "networkidle" });
await waitFonts(ov);
const ovSize = await ov.evaluate(() => ({
  w: document.documentElement.scrollWidth,
  h: document.documentElement.scrollHeight,
}));
console.log("overview size", ovSize);
await ov.setViewportSize({ width: ovSize.w, height: ovSize.h });
await waitFonts(ov);
await ov.screenshot({ path: join(OUT, "overview.png"), type: "png", fullPage: true });
await ov.close();

await browser.close();
server.close();
console.log("done");
