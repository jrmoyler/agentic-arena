// Exercise the bundled file origin with a stand-in for WKScriptMessageHandler.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({executablePath:process.env.CHROMIUM});
try {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", e => { if (e.type() === "error") errors.push(e.text()); });
  page.on("requestfailed", r => errors.push(r.url()));
  page.on("request", r => { if (!/^(file|data|blob):/.test(r.url())) errors.push(r.url()); });
  page.setDefaultTimeout(6000);
  await page.addInitScript(() => {
    window.messages = [];
    window.webkit = {messageHandlers:{arena:{postMessage(msg){window.messages.push(msg);}}}};
  });
  await page.goto(pathToFileURL(resolve("Game/index.html")).href);
  await page.waitForFunction(() => window.messages.includes("ready"));
  const tap = text => page.getByRole("button", {name:text,exact:true}).first().tap();
  await tap("Settings");
  await tap("Haptics on");
  await tap("Close");
  await tap("Fight ATLAS");
  await page.waitForSelector(".duel");
  await page.evaluate(() => window.arenaNative.pause());
  await page.waitForSelector("dialog[aria-label='Duel menu']");
  const saved = await page.evaluate(() => Object.fromEntries(window.messages
    .filter(x => x.key).map(x => [x.key, x.value])));
  assert.equal(saved["arena-haptics"], "off");
  assert(JSON.parse(saved["arena-journey-v1"]).saves.campaign);
  await page.addInitScript(data => {window.arenaSaved = data;}, saved);
  await page.reload();
  await tap("Settings");
  await tap("Haptics off");
  await tap("Close");
  await page.getByRole("button", {name:/Resume · Turn/}).tap();
  await tap("Menu");
  await tap("Surrender");
  await tap("Confirm surrender");
  await tap("Share result");
  assert(await page.evaluate(() => window.messages.includes("loss") && window.messages.includes("share")));
  assert.deepEqual(errors, []);
  console.log("Offline file launch, settings, duel pause, save/restore, result bridge passed.");
} finally { await browser.close(); }
