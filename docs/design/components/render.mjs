import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const ROOT = resolve("/workspace/myosu-wireframes");
const OUT = join(ROOT, "components");
const PORT = 8767;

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
  if (rel === "/") rel = "/components/stage1.html";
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
  args: [
    "--disable-font-subpixel-positioning",
    "--disable-lcd-text",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});

async function waitFonts(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.body && document.body.offsetHeight;
  });
  await page.waitForTimeout(250);
}

async function shot(name) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${PORT}/components/${name}.html`, { waitUntil: "networkidle" });
  await waitFonts(page);
  const size = await page.evaluate(() => {
    const el = document.getElementById("page");
    const r = el.getBoundingClientRect();
    return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
  });
  console.log(name, size);
  await page.setViewportSize({ width: Math.max(size.w, 1400), height: size.h });
  await waitFonts(page);
  if (name === "tab-island-options") {
    await page.evaluate(() => { if (window.enableCloneFrost) window.enableCloneFrost(); });
    await page.waitForTimeout(300);
  }
  const out = join(OUT, `${name}.png`);
  await page.locator("#page").screenshot({ path: out, type: "png" });
  await page.close();
  console.log("wrote", out);
}

await shot("stage1");
await shot("stage2");
await shot("stage3");
await shot("stage4");
await shot("tab-island-options");
await shot("tab-island-gray");

await browser.close();
server.close();
console.log("done");
