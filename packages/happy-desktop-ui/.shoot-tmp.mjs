import { chromium } from "playwright";
const out = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto("http://127.0.0.1:47613/#happy-cloud-policies-flow", { waitUntil: "load", timeout: 180000 });
await page.waitForSelector("[data-screen]", { timeout: 180000 }); await page.waitForTimeout(3000);
const screens = await page.$$eval("[data-screen]", (els) => els.map((e) => e.getAttribute("data-screen")));
console.log(screens.join("\n"));
const seen = new Set();
for (const s of screens) {
  const base = s.replace(/-\d+x\d+$/, "");
  if (seen.has(base)) continue; seen.add(base);
  const el = page.locator(`[data-screen="${s}"]`);
  await el.scrollIntoViewIfNeeded();
  await el.screenshot({ path: `${out}/${base}.png` });
}
// specimens 10/11 (marks, section): screenshot by label text
for (const [label, name] of [["Policy marks", "10-marks"], ["Policies section", "11-section"]]) {
  const el = page.locator(".specimen, section, article").filter({ hasText: label }).last();
  try { await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: `${out}/${name}.png` }); } catch (e) { console.log("miss", label, String(e).slice(0,100)); }
}
console.log("errors", errors);
await browser.close();
