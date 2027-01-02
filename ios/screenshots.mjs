// Capture actual offline screens. These are Chromium previews, not device tests.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
mkdirSync("previews", { recursive: true });
try {
  for (const [device, width, height, scale] of [
    ["phone", 440, 956, 3],
    ["tablet", 1032, 1376, 2],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: scale,
      hasTouch: true,
      isMobile: true,
    });
    page.setDefaultTimeout(9000);
    await page.addInitScript(() => {
      window.webkit = { messageHandlers: { arena: { postMessage() {} } } };
      const timer = window.setTimeout.bind(window);
      window.setTimeout = (callback, t, ...args) =>
        timer(callback, [300, 460, 930].includes(t) ? 60 : t, ...args);
    });
    const tap = (label) => page.getByText(label, { exact: true }).first().tap();
    const shot = async (name) => {
      await page.waitForTimeout(950);
      await page.screenshot({
        path: "previews/" + device + "-" + name + ".jpg",
        quality: 94,
      });
    };
    await page.goto(pathToFileURL(resolve("Game/index.html")).href);
    await page.waitForSelector(".keyart");
    await shot("campaign");
    await tap("Starter deck · Edit");
    await tap("Catalog");
    await page.locator(".dk-view").first().tap();
    await shot("card");
    await page.reload();
    await page.waitForSelector(".keyart");
    await page.evaluate(() => {
      const rand = Math.random;
      const values = [(4293890 - 0.5) / 2147483646, 0.25];
      Math.random = () => (values.length ? values.shift() : rand());
    });
    await tap("Fight ATLAS");
    for (let i = 0; i < 80; i++) {
      await page.getByText("Hint", { exact: true }).waitFor();
      if ((await page.locator(".zone .mini").count()) >= 6) break;
      await tap("Hint");
      await tap("Play move");
    }
    await shot("duel");
    await page.close();
  }
} finally {
  await browser.close();
}
