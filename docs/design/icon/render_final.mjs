import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const ROOT = resolve("/workspace/myosu-wireframes");
const OUT = join(ROOT, "icon");
const PNG = join(OUT, "png");
const PORT = 8782;
mkdirSync(PNG, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const file = join(ROOT, decodeURIComponent(url.pathname));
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

async function shotSvg(rel, px, outName) {
  const page = await browser.newPage({
    viewport: { width: px, height: px },
    deviceScaleFactor: 1,
  });
  const html = `<!DOCTYPE html><html><head><style>
    html,body{margin:0;padding:0;background:transparent;width:${px}px;height:${px}px;overflow:hidden}
    img{display:block;width:${px}px;height:${px}px}
  </style></head><body>
    <img src="http://127.0.0.1:${PORT}${rel}" width="${px}" height="${px}" alt="" />
  </body></html>`;
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.waitForTimeout(60);
  await page.screenshot({
    path: join(PNG, outName),
    type: "png",
    omitBackground: true,
    clip: { x: 0, y: 0, width: px, height: px },
  });
  await page.close();
  console.log("wrote", outName);
}

const SIZES = [1024, 180, 120, 60, 40, 29];
// 29 and 40 use the thickened stroke variants for the icons
const jobs = [];
for (const px of SIZES) {
  jobs.push(["/icon/svg/final-paw.svg", px, `final-paw-${px}.png`]);
  const icon = px <= 40 ? "/icon/svg/app-icon-small.svg" : "/icon/svg/app-icon.svg";
  const alt = px <= 40 ? "/icon/svg/app-icon-alt-small.svg" : "/icon/svg/app-icon-alt.svg";
  jobs.push([icon, px, `app-icon-${px}.png`]);
  jobs.push([alt, px, `app-icon-alt-${px}.png`]);
  jobs.push(["/icon/svg/avatar-paw.svg", px, `avatar-paw-${px}.png`]);
}
// also export the regular (unthickened) 29/40 for comparison if needed? skip.

for (const [rel, px, name] of jobs) {
  await shotSvg(rel, px, name);
}

// Review sheet at 2x
const sheet = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
await sheet.goto(`http://127.0.0.1:${PORT}/icon/icon-final.html`, { waitUntil: "networkidle" });
await waitFonts(sheet);
const size = await sheet.evaluate(() => {
  const el = document.getElementById("page");
  const r = el.getBoundingClientRect();
  return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
});
console.log("sheet page", size);
await sheet.setViewportSize({ width: size.w, height: size.h });
await waitFonts(sheet);
await sheet.locator("#page").screenshot({ path: join(OUT, "icon-final.png"), type: "png" });
await sheet.close();
console.log("wrote icon-final.png");

await browser.close();
server.close();
console.log("done");
