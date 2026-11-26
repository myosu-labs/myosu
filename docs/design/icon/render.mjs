import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const ROOT = resolve("/workspace/myosu-wireframes");
const OUT = join(ROOT, "icon");
const PNG = join(OUT, "png");
const PORT = 8772;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".json": "application/json",
};

mkdirSync(PNG, { recursive: true });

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

// Comparison sheet at 2x
const sheet = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
await sheet.goto(`http://127.0.0.1:${PORT}/icon/icon-options.html`, { waitUntil: "networkidle" });
await waitFonts(sheet);
const size = await sheet.evaluate(() => {
  const el = document.getElementById("page");
  const r = el.getBoundingClientRect();
  return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
});
console.log("sheet page", size);
await sheet.setViewportSize({ width: size.w, height: size.h });
await waitFonts(sheet);
await sheet.locator("#page").screenshot({ path: join(OUT, "icon-options.png"), type: "png" });
await sheet.close();
console.log("wrote icon-options.png");

const assets = [
  "option-a", "option-b", "option-c", "option-d", "option-e", "option-f",
  "avatar-mitten-on-teal", "avatar-beans-on-teal",
  "avatar-mitten-on-muted", "avatar-beans-on-muted",
  "avatar-mitten-on-white", "avatar-beans-on-white",
  "avatar-mitten", "avatar-beans",
];

async function renderAsset(name, px, suffix) {
  const page = await browser.newPage({
    viewport: { width: px, height: px },
    deviceScaleFactor: 1,
  });
  const html = `<!DOCTYPE html><html><head><style>
    html,body{margin:0;padding:0;background:transparent;width:${px}px;height:${px}px;overflow:hidden}
    img{display:block;width:${px}px;height:${px}px}
  </style></head><body>
    <img src="http://127.0.0.1:${PORT}/icon/svg/${name}.svg" width="${px}" height="${px}" alt="" />
  </body></html>`;
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.waitForTimeout(80);
  const file = suffix ? `${name}-${suffix}.png` : `${name}-${px}.png`;
  await page.screenshot({
    path: join(PNG, file),
    type: "png",
    omitBackground: true,
    clip: { x: 0, y: 0, width: px, height: px },
  });
  await page.close();
  console.log("wrote", file);
}

for (const name of ["option-a", "option-b", "option-c", "option-d", "option-e", "option-f"]) {
  for (const px of [1024, 60, 40, 29]) {
    await renderAsset(name, px);
  }
}

for (const name of [
  "avatar-mitten-on-teal", "avatar-beans-on-teal",
  "avatar-mitten-on-muted", "avatar-beans-on-muted",
  "avatar-mitten-on-white", "avatar-beans-on-white",
  "avatar-mitten", "avatar-beans",
]) {
  await renderAsset(name, 256);
  await renderAsset(name, 40);
}

await browser.close();
server.close();
console.log("done");
