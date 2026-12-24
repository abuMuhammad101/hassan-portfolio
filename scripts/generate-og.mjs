/* Share pictures for the case studies: public/og/<slug>.jpg, 1200x630, drawn in
   the same ruled frame as public/og.png. Run after adding a case study or
   changing a name or a line in work-index.ts: npm run og */
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { execSync } from "node:child_process";

const ROOT = ".vercel/output/static";
const PORT = 4324;
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2", ".webp": "image/webp", ".svg": "image/svg+xml" };
execSync("npx astro build", { stdio: "inherit" });
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split("?")[0]);
  try {
    const file = join(ROOT, path.endsWith("/") ? path + "index.html" : path);
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(PORT, done));
await mkdir("public/og", { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce", colorScheme: "light" });
// The one-line pitch is the one on the home page card.
await page.goto(`http://localhost:${PORT}/`);
const lines = await page.evaluate(() =>
  Object.fromEntries([...document.querySelectorAll("[data-cards] .card[href]")].map((c) => [c.getAttribute("href"), c.querySelector(".card-angle").textContent.trim()])),
);
for (const file of readdirSync("src/content/cases")) {
  const slug = file.replace(/\.yaml$/, "");
  await page.goto(`http://localhost:${PORT}/work/${slug}/`);
  // The page's own words, in its own fonts, set as a card.
  await page.evaluate((angle) => {
    const text = (s) => document.querySelector(s)?.textContent.trim() ?? "";
    const [lead, rest] = [text(".hero .lead"), text(".hero .rest")];
    const el = (tag, css, content = "") => Object.assign(document.createElement(tag), { style: css, textContent: content });
    const line = "position:absolute;background:#d9d6cc;";
    const card = el("div", "position:fixed;inset:0;z-index:9999;background:#faf9f7;color:#1a1a18;");
    card.append(
      el("i", line + "left:88px;top:90px;bottom:120px;width:1px"), el("i", line + "right:88px;top:90px;bottom:120px;width:1px"),
      el("i", line + "top:150px;left:0;right:0;height:1px"), el("i", line + "bottom:191px;left:0;right:0;height:1px"),
    );
    for (const at of ["left:84px;top:146px", "right:84px;top:146px", "left:84px;bottom:187px", "right:84px;bottom:187px"])
      card.append(el("i", `position:absolute;width:9px;height:9px;box-sizing:border-box;border:1px solid #8c8a81;background:#faf9f7;${at}`));
    const h = el("div", "position:absolute;left:108px;right:108px;top:176px;font:400 76px/1.06 var(--font-display);letter-spacing:-.025em;text-wrap:balance");
    h.append(el("span", "", lead + " "), el("span", "color:#7c7a71", rest));
    const foot = el("div", "position:absolute;left:104px;right:104px;bottom:70px;display:flex;align-items:center;gap:14px;font:400 25px/1 var(--font-sans)");
    const mark = document.createElement("span");
    mark.innerHTML = '<svg width="46" height="46" viewBox="0 0 100 100" style="display:block"><circle cx="35" cy="50" r="28" fill="#1a1a18"/><circle cx="68" cy="50" r="28" fill="#1a1a18" opacity=".55"/></svg>';
    foot.append(mark, el("b", "font-weight:600", "Hassan Khan"), el("span", "color:#6b6960", "Case study"), el("span", "margin-left:auto;font-weight:500", "hassank.space"));
    card.append(h, el("div", "position:absolute;left:108px;width:860px;bottom:212px;font:400 32px/1.25 var(--font-editorial);color:#55534c;text-wrap:balance", angle), foot);
    document.body.append(card);
  }, lines[`/work/${slug}/`] ?? "");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `public/og/${slug}.jpg`, type: "jpeg", quality: 88 });
  console.log("public/og/" + slug + ".jpg");
}
await browser.close();
server.close();
