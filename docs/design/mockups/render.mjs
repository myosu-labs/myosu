import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const ROOT = resolve("/workspace/myosu-wireframes");
const OUT = join(ROOT, "mockups");
const PORT = 8768;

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
  if (rel === "/") rel = "/mockups/home.html";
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
    document.body && document.body.offsetHeight;
  });
  await page.waitForTimeout(200);
}

async function shotScreen(page, name) {
  await page.goto(`http://127.0.0.1:${PORT}/mockups/${name}.html`, { waitUntil: "networkidle" });
  await waitFonts(page);

  // First-viewport frame: drop is-tall, clip to 844 so the dock sits in view
  await page.evaluate(() => {
    const el = document.getElementById("screen");
    el.classList.remove("is-tall");
    el.style.height = "844px";
    el.style.overflow = "hidden";
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await waitFonts(page);
  await page.screenshot({ path: join(OUT, `${name}-frame.png`), type: "png" });
  console.log(name, "frame 844");

  // Full-scroll
  await page.evaluate(() => {
    const el = document.getElementById("screen");
    el.classList.add("is-tall");
    el.style.height = "auto";
    el.style.overflow = "visible";
  });
  const height = await page.evaluate(() => {
    const el = document.getElementById("screen");
    return Math.ceil(el.getBoundingClientRect().height);
  });
  console.log(name, "height", height);
  await page.setViewportSize({ width: 390, height: Math.max(844, height) });
  await waitFonts(page);
  await page.screenshot({ path: join(OUT, `${name}.png`), type: "png", fullPage: false });
  console.log(name, "full", await page.locator("#screen").boundingBox());
}

const page = await newPage(390, 844);
for (const name of ["home", "explore", "stock-detail", "chat"]) {
  await shotScreen(page, name);
}
const exploreAB = [
  "explore-A",
  "explore-A-assets",
  "explore-A-themes",
  "explore-A-sectors",
  "explore-A-sectors-edit",
  "explore-B-assets",
  "explore-B-themes",
  "explore-B-sectors",
  "explore-search-empty",
  "explore-search-typing",
  "explore-search-result",
  "chat-empty",
  "hypothesis",
  "hypothesis-empty",
  "hypothesis-detail",
  "hypothesis-create",
];
for (const name of exploreAB) {
  await shotScreen(page, name);
}
await page.close();

const ov = await newPage(1398, 1060);
await ov.goto(`http://127.0.0.1:${PORT}/mockups/overview.html`, { waitUntil: "networkidle" });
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

const opt = await newPage(1844, 1200);
await opt.goto(`http://127.0.0.1:${PORT}/mockups/explore-options.html`, { waitUntil: "networkidle" });
await waitFonts(opt);
const optSize = await opt.evaluate(() => ({
  w: document.documentElement.scrollWidth,
  h: document.documentElement.scrollHeight,
}));
console.log("explore-options size", optSize);
await opt.setViewportSize({ width: optSize.w, height: optSize.h });
await waitFonts(opt);
await opt.screenshot({ path: join(OUT, "explore-options.png"), type: "png", fullPage: true });
await opt.close();

await browser.close();
server.close();
console.log("done");
