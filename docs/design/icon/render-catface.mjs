import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPlaywrightCore } from "../load-playwright.mjs";

const { chromium } = loadPlaywrightCore();

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../..");
const PORT = 8781;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};
mkdirSync(join(HERE, "png"), { recursive: true });

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  let rel = decodeURIComponent(url.pathname);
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
  args: ["--disable-font-subpixel-positioning", "--disable-lcd-text", "--use-gl=angle", "--use-angle=swiftshader"],
});

async function waitFonts(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.body && document.body.offsetHeight;
  });
  await page.waitForTimeout(200);
}

// ---- mockups ----
async function shotScreen(name) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await page.goto(`http://127.0.0.1:${PORT}/docs/design/mockups/${name}.html`, { waitUntil: "networkidle" });
  await waitFonts(page);
  await page.evaluate(() => {
    const el = document.getElementById("screen");
    el.classList.remove("is-tall");
    el.style.height = "844px";
    el.style.overflow = "hidden";
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await waitFonts(page);
  await page.screenshot({ path: join(ROOT, "docs/design/mockups", `${name}-frame.png`), type: "png" });
  await page.evaluate(() => {
    const el = document.getElementById("screen");
    el.classList.add("is-tall");
    el.style.height = "auto";
    el.style.overflow = "visible";
  });
  const height = await page.evaluate(() => Math.ceil(document.getElementById("screen").getBoundingClientRect().height));
  await page.setViewportSize({ width: 390, height: Math.max(844, height) });
  await waitFonts(page);
  await page.screenshot({ path: join(ROOT, "docs/design/mockups", `${name}.png`), type: "png", fullPage: false });
  await page.close();
  console.log("mockup", name, height);
}

for (const name of ["chat", "chat-empty"]) await shotScreen(name);

// ---- stages ----
async function shotStage(name) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(`http://127.0.0.1:${PORT}/docs/design/components/${name}.html`, { waitUntil: "networkidle" });
  await waitFonts(page);
  const size = await page.evaluate(() => {
    const el = document.getElementById("page");
    const r = el.getBoundingClientRect();
    return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
  });
  await page.setViewportSize({ width: Math.max(size.w, 1400), height: size.h });
  await waitFonts(page);
  await page.locator("#page").screenshot({ path: join(ROOT, "docs/design/components", `${name}.png`), type: "png" });
  await page.close();
  console.log("stage", name, size);
}
for (const name of ["stage1", "stage4"]) await shotStage(name);

// ---- static PNGs ----
async function raster(svgRel, px, outName) {
  const p = await browser.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
  await p.setContent(`<!DOCTYPE html><html><head><style>
    html,body{margin:0;padding:0;background:#FFFFFF;width:${px}px;height:${px}px;overflow:hidden}
    img{display:block;width:${px}px;height:${px}px}
  </style></head><body><img src="http://127.0.0.1:${PORT}${svgRel}" width="${px}" height="${px}"></body></html>`, { waitUntil: "networkidle" });
  await p.screenshot({ path: join(HERE, "png", outName), type: "png" });
  await p.close();
}
for (const px of [1024, 180, 120, 60, 40, 32, 24]) {
  await raster("/docs/design/icon/svg/avatar-catface.svg", px, `avatar-catface-${px}.png`);
}
await raster("/docs/design/icon/svg/avatar-catface-circle.svg", 1024, "avatar-catface-circle-1024.png");
await raster("/docs/design/icon/svg/avatar-catface-circle.svg", 40, "avatar-catface-circle-40.png");
await raster("/docs/design/icon/svg/avatar-catface-small.svg", 24, "avatar-catface-small-24.png");
await raster("/docs/design/icon/svg/send-pawprint.svg", 128, "send-pawprint-128.png");
console.log("pngs done");

// ---- review sheet ----
const sheet = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
await sheet.emulateMedia({ colorScheme: "light" });
await sheet.goto(`http://127.0.0.1:${PORT}/docs/design/icon/catface-set.html`, { waitUntil: "networkidle" });
await waitFonts(sheet);
const ssize = await sheet.evaluate(() => {
  const el = document.getElementById("page");
  const r = el.getBoundingClientRect();
  return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
});
console.log("sheet", ssize);
await sheet.setViewportSize({ width: ssize.w, height: ssize.h });
await waitFonts(sheet);
await sheet.locator("#page").screenshot({ path: join(HERE, "catface-set.png"), type: "png" });
await sheet.close();
console.log("wrote catface-set.png");

await browser.close();
server.close();
console.log("render pass 1 done");
