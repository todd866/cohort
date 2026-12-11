// The harness serves the same on-disk files as the interactive preview.
import assert from "node:assert/strict";
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import sirv from "sirv";

const root = fileURLToPath(new URL("../", import.meta.url));
const [mode, selection] = process.argv.slice(2);
if (!["check", "verify"].includes(mode) || (mode === "check" && !selection)) {
  throw new Error("Use npm test -- 3.2 for a learner check or npm run verify for all scaffolds.");
}

async function chapterSections(chapter) {
  const folders = await readdir(path.join(root, chapter), { withFileTypes: true });
  return folders.filter(entry => entry.isDirectory() && /^\d+\.\d+-/.test(entry.name))
    .map(entry => ({ id: entry.name.split("-")[0], folder: chapter + "/" + entry.name }));
}

function matchesSelection({ id }) {
  if (!selection) return true;
  return [id, id.split(".")[0]].includes(selection);
}

async function sections() {
  const chapters = (await readdir(root)).filter(name => /^\d\d-/.test(name));
  const topics = (await Promise.all(chapters.map(chapterSections))).flat();
  return topics.filter(matchesSelection).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}

async function checkSection(browser, origin, { id, folder }) {
  const page = await browser.newPage({ viewport: { width: 960, height: 700 } });
  page.setDefaultTimeout(2000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const response = await page.goto(`${origin}/${folder}/web/`);
    assert.equal(response?.status(), 200, "The starter page must load.");
    assert.ok(await page.title(), "Give the page a browser tab title.");
    assert.equal(await page.locator("#work").count(), 1, "The starter needs its work area.");
    const contract = await import(pathToFileURL(path.join(root, folder, "web", "check.mjs")));
    assert.equal(typeof contract.default, "function");
    if (mode === "check" || contract.observe) await contract.default(page, assert);
    assert.deepEqual(errors, [], "Fix the first error in the browser console.");
    console.log(`${id} ${mode === "check" ? "passed" : "scaffold ready"}`);
  } catch (error) {
    console.error(`${id} ${error.message}`);
    process.exitCode = 1;
  } finally {
    await page.close();
  }
}

const topics = await sections();
assert.ok(topics.length, `No section matches ${selection}. Use a chapter or section number.`);
// The listener is in this process. No interpreter discovery, child output or port parsing is needed.
const server = createServer(sirv(root, { dev: true })).listen(0, "127.0.0.1");
await once(server, "listening");
const origin = `http://127.0.0.1:${server.address().port}`;
try {
  const browser = await chromium.launch();
  try {
    // Each section gets a fresh page. Run sequentially to bound memory for a whole course.
    for (const topic of topics) await checkSection(browser, origin, topic);
  } finally {
    await browser.close();
  }
} finally {
  server.close();
}
