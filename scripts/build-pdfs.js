/* Build the downloadable PDF of each course for /courses/ (the "Download course PDF" button).

The PDF is the course viewer's own #/<slug>/book page (same styles, code blocks and screenshots as the site),
printed by headless Chromium, given page numbers, then AES-GCM encrypted with the course key exactly like the
lessons, so only students who were given that course can open it:

  npm i --no-save playwright pdf-lib        # once (or use a machine where Playwright's Chromium is installed)
  COURSE_KEY="$(cat course-key.txt)" node scripts/build-pdfs.js [slug ...] [--plain DIR]

Run it from the repo root AFTER scripts/encrypt-courses.py (it reads the encrypted courses/ folder), and again
whenever a course's content changes. Writes courses/pdf/<slug>.enc. --plain DIR also saves the unencrypted PDFs
there for checking; never commit those.
*/
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const { chromium } = require("playwright");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const ROOT = path.resolve(__dirname, "..");
const SLUGS = ["fundamentals", "fundamentals-java", "oop", "oop-java", "flutter-beginner", "flutter-advanced"];
const COLORS = { "fundamentals":"#22d3ee", "fundamentals-java":"#f97316", "oop":"#8b5cf6", "oop-java":"#eab308", "flutter-beginner":"#3b82f6", "flutter-advanced":"#ec4899" };

const args = process.argv.slice(2);
const plainAt = args.indexOf("--plain");
const plainDir = plainAt >= 0 ? args.splice(plainAt, 2)[1] : null;
const wanted = args.length ? args : SLUGS;
for (const s of wanted) if (!SLUGS.includes(s)) throw new Error(`unknown course ${s}`);
const SECRET = process.env.COURSE_KEY || "";
if (SECRET.length < 32) throw new Error("set COURSE_KEY (the same value as the Apps Script property)");

const courseKey = slug => crypto.createHmac("sha256", SECRET).update("khatwa-course:" + slug).digest();
function encrypt(slug, data) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", courseKey(slug), iv);
  return Buffer.concat([iv, c.update(data), c.final(), c.getAuthTag()]);
}

// serve the repo folder so the viewer runs exactly as on khatwacode.com/courses/
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png" };
function serve() {
  const srv = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
    const f = p.endsWith(path.sep) ? path.join(p, "index.html") : p;
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "content-type":TYPES[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f));
  });
  return new Promise(r => srv.listen(0, "127.0.0.1", () => r(srv)));
}

const hex = h => rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
// page footer on every page but the cover: brand, course, page x / y
async function finish(pdfBytes, slug, title) {
  const doc = await PDFDocument.load(pdfBytes);
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages(), n = pages.length, grey = rgb(0.40, 0.45, 0.55);
  pages.forEach((pg, i) => {
    if (i === 0) return;
    const { width } = pg.getSize(), y = 26, x0 = 40, x1 = width - 40;
    pg.drawRectangle({ x:x0, y:y + 14, width:x1 - x0, height:0.6, color:rgb(0.85, 0.88, 0.94) });
    pg.drawRectangle({ x:x0, y:y + 13.6, width:36, height:1.6, color:hex(COLORS[slug]) });
    pg.drawText("Khatwa Code", { x:x0, y, size:8.5, font:bold, color:rgb(0.05, 0.08, 0.19) });
    pg.drawText("  ·  " + title, { x:x0 + bold.widthOfTextAtSize("Khatwa Code", 8.5), y, size:8.5, font, color:grey });
    const num = `${i + 1} / ${n}`;
    pg.drawText(num, { x:x1 - font.widthOfTextAtSize(num, 8.5), y, size:8.5, font, color:grey });
  });
  doc.setTitle(`${title} | Khatwa Code`); doc.setAuthor("Khatwa Code"); doc.setSubject("khatwacode.com");
  doc.setCreator("Khatwa Code"); doc.setProducer("Khatwa Code");
  return doc.save();
}

(async () => {
  const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`;
  const keys = Object.fromEntries([...SLUGS, "catalog"].map(s => [s, courseKey(s).toString("base64")]));
  const session = { token:"build", name:"", courses:SLUGS, keys };
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport:{ width:794, height:1122 }, colorScheme:"light" });
  await ctx.addInitScript(s => {
    localStorage.setItem("kc-session", s); localStorage.setItem("cp-theme", "light"); localStorage.setItem("cp-lang", "en");
  }, JSON.stringify(session));
  // the viewer re-checks the session with Apps Script; answer locally instead
  await ctx.route(/script\.google\.com/, r => r.fulfill({ contentType:"application/json", body:JSON.stringify({ result:"success", ...session }) }));
  fs.mkdirSync(path.join(ROOT, "courses", "pdf"), { recursive:true });
  if (plainDir) fs.mkdirSync(plainDir, { recursive:true });
  for (const slug of wanted) {
    const page = await ctx.newPage();
    page.on("pageerror", e => console.error(slug, e));
    await page.goto(`${base}/courses/#/${slug}/book`);
    await page.waitForSelector(".book .chapter");
    await page.waitForFunction(() => !document.querySelector("img[data-src]") && [...document.images].every(i => i.complete && i.naturalWidth));
    await page.evaluate(() => document.fonts.ready);
    const title = await page.evaluate(() => document.querySelector(".cover h1").textContent.trim());
    const raw = await page.pdf({ preferCSSPageSize:true, printBackground:true, outline:true, tagged:true });
    const pdf = Buffer.from(await finish(raw, slug, title));
    fs.writeFileSync(path.join(ROOT, "courses", "pdf", `${slug}.enc`), encrypt(slug, pdf));
    if (plainDir) fs.writeFileSync(path.join(plainDir, `${slug}.pdf`), pdf);
    console.log(`${slug}: ${(pdf.length / 1048576).toFixed(1)} MB`);
    await page.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
