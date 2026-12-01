import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPlaywrightCore } from "../load-playwright.mjs";

const { chromium } = loadPlaywrightCore();

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../..");
const OUT = HERE;
const PORT = 8766;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".json": "application/json",
};

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/docs/design/tokens/preview.html";
  const file = join(ROOT, rel);
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404); res.end("not found"); return;
  }
  res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
});

await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--disable-font-subpixel-positioning", "--disable-lcd-text"],
});

async function waitFonts(page) {
  await page.evaluate(async () => { await document.fonts.ready; document.body && document.body.offsetHeight; });
  await page.waitForTimeout(250);
}

// Preview — measure full page, capture at 2x
const preview = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
await preview.goto(`http://127.0.0.1:${PORT}/docs/design/tokens/preview.html`, { waitUntil: "networkidle" });
await waitFonts(preview);
const size = await preview.evaluate(() => {
  const el = document.getElementById("page");
  const r = el.getBoundingClientRect();
  return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
});
console.log("preview page", size);
await preview.setViewportSize({ width: size.w, height: size.h });
await waitFonts(preview);
await preview.locator("#page").screenshot({ path: join(OUT, "preview.png"), type: "png" });
await preview.close();

async function shotDetail(theme, filename) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${PORT}/docs/design/tokens/stock-detail-themed.html`, { waitUntil: "networkidle" });
  await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
  await waitFonts(page);
  await page.screenshot({ path: join(OUT, filename), type: "png" });
  await page.close();
  console.log("wrote", filename);
}

await shotDetail("light", "stock-detail-light.png");

await browser.close();
server.close();
console.log("done");
