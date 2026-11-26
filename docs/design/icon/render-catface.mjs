import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";

const ROOT = resolve("/workspace/myosu-wireframes");
const PORT = 8781;
const ANIM = join(ROOT, "icon/anim");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};
mkdirSync(ANIM, { recursive: true });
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
  args: ["--disable-font-subpixel-positioning", "--disable-lcd-text", "--use-gl=angle", "--use-angle=swiftshader"],
});

async function waitFonts(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.body && document.body.offsetHeight;
  });
  await page.waitForTimeout(200);
}

function ff(args) {
  execFileSync("ffmpeg", args, { stdio: "pipe" });
}

function encodeMp4Gif(frameDir, fps, outBase, extraVf = "") {
  const pattern = join(frameDir, "frame-%04d.png");
  const mp4 = outBase + ".mp4";
  const gif = outBase + ".gif";
  const vf = extraVf ? extraVf + "," : "";
  ff(["-y", "-framerate", String(fps), "-i", pattern,
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-movflags", "+faststart",
    mp4]);
  ff(["-y", "-i", mp4,
    "-vf", `${vf}fps=12,split[s0][s1];[s0]palettegen=max_colors=96:stats_mode=full[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3`,
    gif]);
  console.log("encoded", mp4, gif);
}

// ---- mockups ----
async function shotScreen(name) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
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
  await page.screenshot({ path: join(ROOT, "mockups", `${name}-frame.png`), type: "png" });
  await page.evaluate(() => {
    const el = document.getElementById("screen");
    el.classList.add("is-tall");
    el.style.height = "auto";
    el.style.overflow = "visible";
  });
  const height = await page.evaluate(() => Math.ceil(document.getElementById("screen").getBoundingClientRect().height));
  await page.setViewportSize({ width: 390, height: Math.max(844, height) });
  await waitFonts(page);
  await page.screenshot({ path: join(ROOT, "mockups", `${name}.png`), type: "png", fullPage: false });
  await page.close();
  console.log("mockup", name, height);
}

for (const name of ["chat", "chat-empty"]) await shotScreen(name);

// ---- stages ----
async function shotStage(name) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(`http://127.0.0.1:${PORT}/components/${name}.html`, { waitUntil: "networkidle" });
  await waitFonts(page);
  const size = await page.evaluate(() => {
    const el = document.getElementById("page");
    const r = el.getBoundingClientRect();
    return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
  });
  await page.setViewportSize({ width: Math.max(size.w, 1400), height: size.h });
  await waitFonts(page);
  await page.locator("#page").screenshot({ path: join(ROOT, "components", `${name}.png`), type: "png" });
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
  await p.screenshot({ path: join(ROOT, "icon/png", outName), type: "png" });
  await p.close();
}
for (const px of [1024, 180, 120, 60, 40, 32, 24]) {
  await raster("/icon/svg/avatar-catface.svg", px, `avatar-catface-${px}.png`);
}
await raster("/icon/svg/avatar-catface-circle.svg", 1024, "avatar-catface-circle-1024.png");
await raster("/icon/svg/avatar-catface-circle.svg", 40, "avatar-catface-circle-40.png");
await raster("/icon/svg/avatar-catface-small.svg", 24, "avatar-catface-small-24.png");
await raster("/icon/svg/send-pawprint.svg", 128, "send-pawprint-128.png");
console.log("pngs done");

// ---- animation stills + videos ----
const animPage = await browser.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 2 });
await animPage.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
await animPage.goto(`http://127.0.0.1:${PORT}/icon/avatar-anim.html`, { waitUntil: "networkidle" });
await waitFonts(animPage);

const stillCss = `
  .cat-stage * { animation: none !important; transition: none !important; }
  #st-idle .eye-blink { transform: scaleY(0.12); }
  #st-thinking .eyes { transform: translate(-16px, 2px); }
  #st-thinking .ear-r .ear-rot { transform: rotate(8deg); }
  #st-thinking .cat-face { transform: translateY(-8px); }
  #st-done .eye { opacity: 0 !important; }
  #st-done .eye-happy { opacity: 1 !important; transform: scale(1) !important; }
  #st-done .ear-l .ear-rot { transform: rotate(-12deg); }
  #st-done .ear-r .ear-rot { transform: rotate(12deg); }
  #st-listening .cat-face { transform: rotate(5deg); }
  #st-listening .eyes { transform: translate(12px, 16px); }
`;

async function stills() {
  await animPage.addStyleTag({ content: stillCss });
  for (const [id, name] of [
    ["st-idle", "still-idle"],
    ["st-thinking", "still-thinking"],
    ["st-done", "still-done"],
    ["st-listening", "still-listening"],
  ]) {
    const card = animPage.locator(`.card:has(#${id})`);
    await card.screenshot({ path: join(ANIM, `${name}.png`), type: "png" });
    console.log("still", name);
  }
  // remove the still css by reload later
}
await stills();

// record each state
async function recordClip(id, outName, seconds, fps = 20) {
  await animPage.reload({ waitUntil: "networkidle" });
  await waitFonts(animPage);
  const dir = join("/tmp/avatar-qa/frames", outName);
  mkdirSync(dir, { recursive: true });
  const loc = animPage.locator(`.card:has(#${id})`);
  const n = Math.round(seconds * fps);
  const step = 1000 / fps;
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const target = t0 + i * step;
    const wait = target - Date.now();
    if (wait > 0) await animPage.waitForTimeout(wait);
    await loc.screenshot({ path: join(dir, `frame-${String(i + 1).padStart(4, "0")}.png`), type: "png", animations: "allow" });
  }
  encodeMp4Gif(dir, fps, join(ANIM, outName));
  rmSync(dir, { recursive: true, force: true });
}

await recordClip("st-idle", "avatar-idle", 5, 12);
await recordClip("st-thinking", "avatar-thinking", 5, 12);
await recordClip("st-done", "avatar-done", 5, 12);
await recordClip("st-listening", "avatar-listening", 4, 12);
await recordClip("st-thinking", "avatar-thinking", 5);
await recordClip("st-done", "avatar-done", 5);
await recordClip("st-listening", "avatar-listening", 4);

// combined 4-up from the finished mp4s (xstack). Need same size — cards should match.
// fallback: record the grid
await animPage.reload({ waitUntil: "networkidle" });
await waitFonts(animPage);
const gridDir = join("/tmp/avatar-qa/frames", "states");
mkdirSync(gridDir, { recursive: true });
const grid = animPage.locator(".grid");
const box = await grid.boundingBox();
const fps = 16;
const n = Math.round(6 * fps);
const step = 1000 / fps;
const t0 = Date.now();
for (let i = 0; i < n; i++) {
  const wait = t0 + i * step - Date.now();
  if (wait > 0) await animPage.waitForTimeout(wait);
  await grid.screenshot({ path: join(gridDir, `frame-${String(i + 1).padStart(4, "0")}.png`), type: "png", animations: "allow" });
}
encodeMp4Gif(gridDir, fps, join(ANIM, "avatar-states"));
rmSync(gridDir, { recursive: true, force: true });
await animPage.close();
console.log("anim clips done");

// ---- chat flow ----
const flow = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await flow.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
await flow.goto(`http://127.0.0.1:${PORT}/icon/chat-flow.html`, { waitUntil: "networkidle" });
await waitFonts(flow);
const flowDir = join("/tmp/avatar-qa/frames", "flow");
mkdirSync(flowDir, { recursive: true });
const flowFps = 20;
const flowSec = 11;
const fn = Math.round(flowSec * flowFps);
const fstep = 1000 / flowFps;
const ft0 = Date.now();
for (let i = 0; i < fn; i++) {
  const wait = ft0 + i * fstep - Date.now();
  if (wait > 0) await flow.waitForTimeout(wait);
  await flow.locator("#screen").screenshot({
    path: join(flowDir, `frame-${String(i + 1).padStart(4, "0")}.png`),
    type: "png",
    animations: "allow",
  });
}
encodeMp4Gif(flowDir, flowFps, join(ANIM, "chat-flow"));
rmSync(flowDir, { recursive: true, force: true });
await flow.close();
console.log("chat-flow done");


// ---- review sheet ----
const sheet = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
await sheet.emulateMedia({ colorScheme: "light" });
await sheet.goto(`http://127.0.0.1:${PORT}/icon/catface-set.html`, { waitUntil: "networkidle" });
await waitFonts(sheet);
const ssize = await sheet.evaluate(() => {
  const el = document.getElementById("page");
  const r = el.getBoundingClientRect();
  return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
});
console.log("sheet", ssize);
await sheet.setViewportSize({ width: ssize.w, height: ssize.h });
await waitFonts(sheet);
await sheet.locator("#page").screenshot({ path: join(ROOT, "icon/catface-set.png"), type: "png" });
await sheet.close();
console.log("wrote catface-set.png");

await browser.close();
server.close();
console.log("render pass 1 done");
