import { mkdir } from "node:fs/promises";
import path from "node:path";

const modulePath = process.env.PLAYWRIGHT_MODULE ?? "playwright";
const { chromium } = await import(modulePath);

const root = process.cwd();
const outputDir = path.join(root, "validation");
await mkdir(outputDir, { recursive: true });

const launchOptions = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};
const browser = await chromium.launch(launchOptions);
const page = await browser.newPage({ viewport: { width: 1440, height: 920 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});

await page.goto("http://127.0.0.1:8123/", { waitUntil: "networkidle" });
await page.waitForSelector("#campus-canvas");
await page.waitForTimeout(1800);

const desktopStats = await readCanvasStats(page);
await page.screenshot({ path: path.join(outputDir, "desktop.png"), fullPage: true });

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(700);
const mobileStats = await readCanvasStats(page);
await page.screenshot({ path: path.join(outputDir, "mobile.png"), fullPage: true });

await browser.close();

const failed = [];
for (const [name, stats] of [
  ["desktop", desktopStats],
  ["mobile", mobileStats],
]) {
  if (stats.width < 300 || stats.height < 300) failed.push(`${name}: canvas too small`);
  if (stats.uniqueColors < 24) failed.push(`${name}: canvas appears blank`);
  if (stats.averageAlpha < 250) failed.push(`${name}: canvas alpha unexpectedly low`);
}
if (errors.length) failed.push(...errors.map((error) => `browser error: ${error}`));

console.log(JSON.stringify({ desktopStats, mobileStats, screenshots: outputDir, failed }, null, 2));
if (failed.length) process.exit(1);

async function readCanvasStats(page) {
  return page.locator("#campus-canvas").evaluate((canvas) => {
    const bounds = canvas.getBoundingClientRect();
    const sampler = document.createElement("canvas");
    sampler.width = 80;
    sampler.height = 80;
    const context = sampler.getContext("2d", { willReadFrequently: true });
    context.drawImage(canvas, 0, 0, sampler.width, sampler.height);
    const pixels = context.getImageData(0, 0, sampler.width, sampler.height).data;
    const colors = new Set();
    let alpha = 0;
    for (let i = 0; i < pixels.length; i += 16) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      alpha += pixels[i + 3];
      colors.add(`${r >> 4},${g >> 4},${b >> 4}`);
    }
    return {
      width: Math.round(bounds.width),
      height: Math.round(bounds.height),
      uniqueColors: colors.size,
      averageAlpha: Math.round(alpha / (pixels.length / 16)),
    };
  });
}
