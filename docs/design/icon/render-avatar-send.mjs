import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const ROOT = resolve("/workspace/myosu-wireframes");
const PORT = 8779;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

mkdirSync(join(ROOT, "icon/png"), { recursive: true });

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
  args: ["--disable-font-subpixel-positioning", "--disable-lcd-text"],
});

async function waitFonts(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.body && document.body.offsetHeight;
  });
  await page.waitForTimeout(250);
}

async function shotScreen(page, name) {
  const OUT = join(ROOT, "mockups");
  await page.goto(`http://127.0.0.1:${PORT}/mockups/${name}.html`, { waitUntil: "networkidle" });
  await waitFonts(page);
  await page.evaluate(() => {
    const el = document.getElementById("screen");
    el.classList.remove("is-tall");
    el.style.height = "844px";
    el.style.overflow = "hidden";
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await waitFonts(page);
  await page.screenshot({ path: join(OUT, `${name}-frame.png`), type: "png" });
  console.log(name, "frame");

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
  await page.setViewportSize({ width: 390, height: Math.max(844, height) });
  await waitFonts(page);
  await page.screenshot({ path: join(OUT, `${name}.png`), type: "png", fullPage: false });
  console.log(name, "full", height);
}

const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.emulateMedia({ colorScheme: "light" });
for (const name of ["chat", "chat-empty"]) {
  await shotScreen(page, name);
}
await page.close();

// Avatar PNGs (1x, white bg)
async function raster(svgRel, px, outName) {
  const p = await browser.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
  const html = `<!DOCTYPE html><html><head><style>
    html,body{margin:0;padding:0;background:#FFFFFF;width:${px}px;height:${px}px;overflow:hidden}
    img,svg{display:block;width:${px}px;height:${px}px}
  </style></head><body>
    <img src="http://127.0.0.1:${PORT}${svgRel}" width="${px}" height="${px}">
  </body></html>`;
  await p.setContent(html, { waitUntil: "networkidle" });
  await p.waitForTimeout(80);
  await p.screenshot({ path: join(ROOT, "icon/png", outName), type: "png" });
  await p.close();
  console.log("png", outName);
}

for (const px of [1024, 180, 120, 60, 40, 32, 29, 24]) {
  await raster("/icon/svg/avatar-whiskers.svg", px, `avatar-whiskers-${px}.png`);
}
await raster("/icon/svg/avatar-whiskers-small.svg", 40, "avatar-whiskers-small-40.png");
await raster("/icon/svg/avatar-whiskers-small.svg", 32, "avatar-whiskers-small-32.png");
await raster("/icon/svg/avatar-whiskers-24.svg", 24, "avatar-whiskers-24-24.png");
await raster("/icon/svg/avatar-whiskers-teal-nose.svg", 1024, "avatar-whiskers-teal-nose-1024.png");

// Review sheet
const sheet = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
await sheet.emulateMedia({ colorScheme: "light" });
await sheet.goto(`http://127.0.0.1:${PORT}/icon/avatar-send.html`, { waitUntil: "networkidle" });
await waitFonts(sheet);
const size = await sheet.evaluate(() => {
  const el = document.getElementById("page");
  const r = el.getBoundingClientRect();
  return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
});
console.log("sheet page", size);
await sheet.setViewportSize({ width: size.w, height: size.h });
await waitFonts(sheet);
await sheet.locator("#page").screenshot({ path: join(ROOT, "icon/avatar-send.png"), type: "png" });
await sheet.close();
console.log("wrote icon/avatar-send.png");

await browser.close();
server.close();
console.log("done");
