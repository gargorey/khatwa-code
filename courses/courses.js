/* Khatwa Code course viewer: catalog -> course -> module, with progress saved in localStorage.
   Routes (hash): #/            catalog
                  #/<slug>      course overview
                  #/<slug>/<n>  module n (1-based), or #/<slug>/project            */
(() => {
"use strict";

// ---------- course meta (order = learning path) ----------
const META = {
  "fundamentals":      { acc:"#22d3ee", ar:"أساسيات البرمجة", lang:"Dart",
                         arDesc:"فكّر كمبرمج: الخوارزميات والمتغيرات والشروط والحلقات والدوال حتى أول تطبيق Console كامل بلغة Dart." },
  "fundamentals-java": { acc:"#f97316", ar:"أساسيات البرمجة (نسخة Java)", lang:"Java",
                         arDesc:"نفس محتوى أساسيات البرمجة لكن بلغة Java، لمن يريد البدء بها." },
  "oop":               { acc:"#8b5cf6", ar:"البرمجة كائنية التوجه", lang:"Dart",
                         arDesc:"الكلاسات والكائنات والوراثة وتعدد الأشكال والواجهات ومبادئ SOLID وأنماط التصميم." },
  "oop-java":          { acc:"#eab308", ar:"البرمجة كائنية التوجه (نسخة Java)", lang:"Java",
                         arDesc:"نفس محتوى البرمجة كائنية التوجه لكن بلغة Java، مع مخططات الكلاسات." },
  "flutter-beginner":  { acc:"#3b82f6", ar:"Flutter: المستوى المبتدئ", lang:"Flutter",
                         arDesc:"الويدجت والتخطيط والحالة والنماذج والتنقل بين الشاشات حتى نشر أول تطبيق." },
  "flutter-advanced":  { acc:"#ec4899", ar:"Flutter: المستوى المتقدم", lang:"Flutter",
                         arDesc:"Clean Architecture وإدارة الحالة وAPIs والتخزين المحلي وFirebase والاختبار والنشر." }
};

// ---------- i18n (UI chrome only; lesson content stays in English) ----------
const T = {
  ar: {
    home:"الرئيسية", lessons:"منصة الدروس", catTitle:"منصة دروس خطوة كود",
    catSub:"اختر الدورة وتابع الدروس وحدةً بوحدة. علِّم كل وحدة كمكتملة عند الانتهاء منها، وسيُحفظ تقدّمك تلقائيًا على هذا الجهاز.",
    overall:"إجمالي التقدّم", modulesDone:(a,b)=>`${a} من ${b} وحدات مكتملة`,
    modules:"وحدات", module:"الوحدة", project:"المشروع النهائي", projectShort:"المشروع",
    start:"ابدأ الدورة", cont:"أكمل من حيث توقفت", review:"راجع الدورة", open:"افتح الدورة",
    completed:"مكتملة", about:"عن الدورة", roadmap:"خطة الدورة", progress:"التقدّم",
    reset:"إعادة ضبط التقدّم", resetQ:"هل تريد مسح تقدّم هذه الدورة؟", resetDone:"تمت إعادة ضبط التقدّم",
    markDone:"علِّم الوحدة كمكتملة", markUndo:"إلغاء الإكمال", doneQ:"هل أنهيت هذه الوحدة؟",
    doneMsg:"أحسنت! هذه الوحدة مكتملة.", doneHint:"علّمها كمكتملة ليتم تحديث تقدّم الدورة.",
    prev:"السابق", next:"التالي", toc:"الوحدات", present:"وضع العرض", exitPresent:"إنهاء وضع العرض",
    zoomIn:"تكبير الخط", zoomOut:"تصغير الخط", copy:"نسخ", copied:"تم النسخ",
    toastDone:"تم تعليم الوحدة كمكتملة ✓", courseDone:"مبروك! أكملت الدورة كاملة 🎉",
    keys:"تنقّل بالأسهم ← → واضغط P لوضع العرض", goal:"هدف الوحدة", backCourse:"العودة للدورة",
    notFound:"لم يتم العثور على هذه الصفحة.", loadErr:"تعذّر تحميل الدورة. تحقق من الاتصال ثم أعد المحاولة.",
    session:"جلسة", nextStep:"خطوتك التالية", allCourses:"كل الدورات", foot:"© خطوة كود · Learn • Practice • Build",
    theme:"تبديل الوضع الفاتح والداكن", lessonsLang:"محتوى الدروس باللغة الإنجليزية مع شرح المدرب.",
    lockTitle:"الدروس خاصة بطلاب خطوة كود", lockSub:"أدخل كلمة المرور الخاصة بك التي أرسلها لك المدرب، وستظهر لك الدورات المسجّل فيها.",
    pw:"كلمة المرور", remember:"تذكّرني على هذا الجهاز", unlock:"افتح الدروس", checking:"جارٍ التحقق…",
    wrongPw:"كلمة المرور غير صحيحة. تأكد منها كما وصلتك (مثل K7QM-2XRD-HN4P).", logout:"تسجيل الخروج", noPw:"ليس لديك كلمة مرور؟ تواصل معنا وسجّل في الدورة.",
    revokedPw:"تم إيقاف كلمة المرور هذه. تواصل مع المدرب.", changedPw:"تم تغيير كلمة المرور الخاصة بك. أدخل كلمة المرور الجديدة التي أرسلها لك المدرب.",
    notReady:"الدروس غير متاحة الآن. حاول لاحقًا أو تواصل مع المدرب.", busy:"محاولات كثيرة الآن. انتظر دقيقة ثم حاول مجددًا.",
    netErr:"تعذّر الاتصال. تحقق من الإنترنت ثم حاول مجددًا.", hello:n=>`أهلًا ${n} 👋`, noAccess:"هذه الدورة غير مضافة لحسابك. تواصل مع المدرب إذا كنت مسجّلًا فيها.",
    noCourses:"لا توجد دورات مضافة لحسابك بعد. تواصل مع المدرب.",
    noCrypto:"المتصفح لا يدعم فتح الدروس. استخدم نسخة حديثة من Chrome أو Safari.",
    pdf:"تحميل الدورة PDF", pdfShort:"PDF", pdfWait:"جارٍ تجهيز الملف…", pdfDone:"تم تحميل ملف PDF ✓", pdfMissing:"ملف PDF لهذه الدورة غير جاهز بعد."
  },
  en: {
    home:"Home", lessons:"Lessons", catTitle:"Khatwa Code lessons",
    catSub:"Pick a course and go through it module by module. Mark each module as done when you finish it; your progress is saved on this device.",
    overall:"Overall progress", modulesDone:(a,b)=>`${a} of ${b} modules done`,
    modules:"modules", module:"Module", project:"Final project", projectShort:"Project",
    start:"Start course", cont:"Continue where you left off", review:"Review course", open:"Open course",
    completed:"Completed", about:"About this course", roadmap:"Course roadmap", progress:"Progress",
    reset:"Reset progress", resetQ:"Clear your progress for this course?", resetDone:"Progress reset",
    markDone:"Mark module as done", markUndo:"Mark as not done", doneQ:"Finished this module?",
    doneMsg:"Nice work! This module is done.", doneHint:"Mark it as done to update your course progress.",
    prev:"Previous", next:"Next", toc:"Modules", present:"Presentation mode", exitPresent:"Exit presentation mode",
    zoomIn:"Larger text", zoomOut:"Smaller text", copy:"Copy", copied:"Copied",
    toastDone:"Module marked as done ✓", courseDone:"Congratulations! You finished the whole course 🎉",
    keys:"Use ← → to move between modules, P for presentation mode", goal:"Learning goal", backCourse:"Back to course",
    notFound:"Page not found.", loadErr:"Could not load the course. Check your connection and try again.",
    session:"Session", nextStep:"Your next step", allCourses:"All courses", foot:"© Khatwa Code · Learn • Practice • Build",
    theme:"Toggle light and dark mode", lessonsLang:"Lesson content is in English, explained by the instructor.",
    lockTitle:"Lessons are for Khatwa Code students", lockSub:"Enter your own password from your instructor to see the courses you're enrolled in.",
    pw:"Password", remember:"Remember me on this device", unlock:"Open lessons", checking:"Checking…",
    wrongPw:"Wrong password. Type it exactly as you received it (like K7QM-2XRD-HN4P).", logout:"Sign out", noPw:"No password? Contact us and enrol in a course.",
    revokedPw:"This password has been switched off. Please contact your instructor.", changedPw:"Your password was changed. Enter the new password your instructor sent you.",
    notReady:"The lessons aren't available right now. Try again later or contact your instructor.", busy:"Too many attempts right now. Wait a minute and try again.",
    netErr:"Couldn't connect. Check your internet and try again.", hello:n=>`Hi ${n} 👋`, noAccess:"This course isn't on your account. Contact your instructor if you're enrolled in it.",
    noCourses:"No courses have been added to your account yet. Please contact your instructor.",
    noCrypto:"This browser can't open the lessons. Use a recent Chrome or Safari.",
    pdf:"Download course PDF", pdfShort:"PDF", pdfWait:"Preparing file…", pdfDone:"PDF downloaded ✓", pdfMissing:"The PDF for this course isn't ready yet."
  }
};
let lang = "ar";
try { const s = localStorage.getItem("cp-lang"); if (s === "ar" || s === "en") lang = s; } catch {}
const t = k => T[lang][k];

// ---------- storage ----------
const PKEY = "kc-progress", LKEY = "kc-last";
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let progress = load(PKEY, {});
// 2026-12: an "OOP at a Glance" overview became module 1 of both OOP courses; shift progress saved before that
if (!load("kc-mig-oop-overview", false)) {
  for (const slug of ["oop", "oop-java"]) if (progress[slug]) progress[slug] = progress[slug].map(id => /^\d+$/.test(id) ? String(+id + 1) : id);
  save(PKEY, progress); save("kc-mig-oop-overview", true);
}
// 2026-12-16: "Flowcharts: Symbols & Structures" became module 2 of both Fundamentals courses; shift modules 2+ saved before that
if (!load("kc-mig-flowchart", false)) {
  const shift = id => /^\d+$/.test(id) && +id >= 2 ? String(+id + 1) : id;
  for (const slug of ["fundamentals", "fundamentals-java"]) if (progress[slug]) progress[slug] = progress[slug].map(shift);
  const last = load(LKEY, null);
  if (last && ["fundamentals", "fundamentals-java"].includes(last.slug) && last.id != null) save(LKEY, { ...last, id: shift(String(last.id)) });
  save(PKEY, progress); save("kc-mig-flowchart", true);
}
const doneSet = slug => new Set(progress[slug] || []);
const isDone = (slug, id) => doneSet(slug).has(String(id));
function setDone(slug, id, on) {
  const s = doneSet(slug); on ? s.add(String(id)) : s.delete(String(id));
  progress[slug] = [...s]; save(PKEY, progress);
}
const itemIds = c => [...c.modules.map((_, i) => String(i + 1)), ...(c.project ? ["project"] : [])];
const countDone = c => { const s = doneSet(c.slug); return itemIds(c).filter(id => s.has(id)).length; };
const pct = c => Math.round(100 * countDone(c) / itemIds(c).length);

// ---------- student sign-in: every student has their own password and sees only their courses ----------
// Each course is AES-GCM encrypted with its own key (scripts/encrypt-courses.py). The Apps Script checks the
// student's password and answers with the keys of their courses only, plus a token so this device stays signed in.
const ENDPOINT = "https://script.google.com/macros/s/AKfycbyld-CfvEznOLJD3baEtek_lBwtDEVvu8JE36Q0VzR_4lgi_oLBVUeQ6bobxzbndXCW/exec";   // same as SITE.googleSheetUrl in index.html
const SKEY = "kc-session";
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
try { localStorage.removeItem("kc-key"); sessionStorage.removeItem("kc-key"); } catch {}   // the old shared-password key
let session = (() => { try { return JSON.parse(localStorage.getItem(SKEY) || sessionStorage.getItem(SKEY)) || null; } catch { return null; } })();
if (session && !(session.token && session.keys && Array.isArray(session.courses))) session = null;
let keyCache = {}, lockInfo = null;
const getLock = async () => lockInfo ||= await fetch("lock.json", { cache:"no-cache" }).then(r => { if (!r.ok) throw 0; return r.json(); });
const allowed = slug => !!session && session.courses.includes(slug);
async function keyFor(slug) {
  const k = session?.keys?.[slug];
  if (!k) throw Object.assign(new Error("no access"), { code:"no_access" });
  return keyCache[slug] ||= crypto.subtle.importKey("raw", b64(k), "AES-GCM", false, ["decrypt"]);
}
async function decryptBuf(buf, slug) {
  const u = new Uint8Array(buf);
  return crypto.subtle.decrypt({ name:"AES-GCM", iv:u.slice(0, 12) }, await keyFor(slug), u.slice(12));
}
// Do the keys from the script open this site's files? (No = COURSE_KEY in Apps Script doesn't match the encrypted files.)
async function keysWork() {
  try { const L = await getLock(); return new TextDecoder().decode(await decryptBuf(b64(L.check.catalog), "catalog")) === "khatwa-code-lessons"; }
  catch { return false; }
}
async function callScript(body) {
  const res = await fetch(ENDPOINT, { method:"POST", body:JSON.stringify({ type:"courses", ...body }) });   // text/plain: no CORS preflight
  return res.json();
}
function setSession(out, remember) {
  session = { token:out.token, name:out.name || "", courses:out.courses || [], keys:out.keys || {} };
  keyCache = {}; catalog = null; for (const k in cache) delete cache[k];
  try { localStorage.removeItem(SKEY); sessionStorage.removeItem(SKEY); (remember ? localStorage : sessionStorage).setItem(SKEY, JSON.stringify(session)); } catch {}
}
function signOut() {
  session = null; keyCache = {}; catalog = null; for (const k in cache) delete cache[k];
  try { localStorage.removeItem(SKEY); sessionStorage.removeItem(SKEY); } catch {}
}
async function signIn(password, remember) {
  let out;
  try { out = await callScript({ password }); } catch { return t("netErr"); }
  if (out.result !== "success") return t({ wrong_password:"wrongPw", revoked:"revokedPw", not_configured:"notReady", busy:"busy" }[out.error] || "netErr");
  const keep = session; setSession(out, remember);
  if (!(await keysWork())) { session = keep; signOut(); return t("notReady"); }
  return "";
}
// A device that signed in before: open right away from the saved keys, then ask the script whether the password
// still works (reset, revoked or courses changed in the dashboard). Offline = keep the saved keys.
let recheckMsg = "";
async function recheck() {
  if (!session) return;
  let out;
  try { out = await callScript({ token:session.token }); } catch { return; }
  if (out.result === "success") {
    const before = JSON.stringify(session.courses);
    const remember = (() => { try { return !!localStorage.getItem(SKEY); } catch { return true; } })();
    setSession(out, remember);
    if (JSON.stringify(session.courses) !== before) render();
  } else if (["revoked", "signed_out"].includes(out.error)) {
    signOut(); recheckMsg = t(out.error === "revoked" ? "revokedPw" : "changedPw"); render();
  }
}

// ---------- data ----------
let catalog = null; const cache = {}, imgUrls = {};
const slugOfPath = path => (path.match(/^data\/([\w-]+)\.enc$/) || path.match(/^img\/([\w-]+)\//) || [])[1];
const fetchEnc = path => fetch(path).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => decryptBuf(b, slugOfPath(path)));
const fetchJSON = async path => JSON.parse(new TextDecoder().decode(await fetchEnc(path)));
const getCatalog = async () => catalog ||= (await fetchJSON("data/catalog.enc")).filter(c => allowed(c.slug));
const getCourse = async slug => cache[slug] ||= await fetchJSON(`data/${slug}.enc`);
const encPath = src => src.replace(/\.webp$/, ".enc");
async function imgUrl(src) {
  return imgUrls[src] ||= URL.createObjectURL(new Blob([await fetchEnc(encPath(src))], { type:"image/webp" }));
}
// screenshots are encrypted too: decrypt the ones on screen after each render
function hydrateImages() {
  document.querySelectorAll("img[data-src]").forEach(async img => {
    try { img.src = await imgUrl(img.dataset.src); img.removeAttribute("data-src"); } catch (e) { console.error(e); }
  });
}
// catalog entries only list module titles; give them the same shape helpers expect
const shell = c => ({ slug:c.slug, modules:c.modules, project:c.project });

// ---------- helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const ICON = {
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  target:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  tip:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/></svg>',
  info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  next:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  pdf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  flag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>'
};
ICON.note = ICON.info;
const accOf = slug => (META[slug] || {}).acc || "#22d3ee";
const arTitle = c => (lang === "ar" && META[c.slug]) ? META[c.slug].ar : c.title + (c.slug === "fundamentals-java" ? " (Java)" : "");
const itemTitle = (c, id) => id === "project" ? `${t("project")}: ${c.project}` : c.modules[id - 1].title;
const itemHref = (c, id) => `#/${c.slug}/${id}`;
function nextItem(c) { // first not-done item, else first
  const s = doneSet(c.slug); return itemIds(c).find(id => !s.has(id)) || "1";
}

// ---------- syntax highlighting (small, dependency free) ----------
const KW = {
  dart:"int double num bool abstract as assert async await base break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory false final finally for Function get hide if implements import in interface is late library mixin new null of on operator part required rethrow return sealed set show static super switch sync this throw true try typedef var void when while with yield",
  java:"String abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new null package private protected public return short static super switch synchronized this throw throws transient true false try var void volatile while record",
  bash:"cd ls mkdir echo export sudo if then fi for do done in flutter dart git npm brew pub run create build test analyze doctor"
};
const KWS = Object.fromEntries(Object.entries(KW).map(([k, v]) => [k, new Set(v.split(" "))]));
function highlight(code, langName) {
  const L = langName === "java" ? "java" : langName === "bash" || langName === "shell" ? "bash" : langName === "dart" || langName === "yaml" ? "dart" : null;
  if (!L) return esc(code);
  const re = L === "bash"
    ? /(#.*$)|("(?:\\.|[^"\\])*"|'[^']*')|(\$\w+)|(\b\d+(?:\.\d+)?\b)|(--?[\w-]+)|(\b[A-Za-z_][\w-]*\b)/gm
    : /(\/\/.*$|\/\*[\s\S]*?\*\/)|('''[\s\S]*?'''|"""[\s\S]*?"""|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")|(@\w+)|(\b0x[\da-fA-F]+\b|\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_$][\w$]*\b)/gm;
  let out = "", last = 0, m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index)); last = re.lastIndex;
    const [tok, c, s, a, n, w, w2] = m;
    if (c) out += `<span class="tk-c">${esc(tok)}</span>`;
    else if (s) out += `<span class="tk-s">${L === "dart" ? interp(s) : esc(s)}</span>`;
    else if (L === "bash") {
      if (a) out += `<span class="tk-i">${esc(tok)}</span>`;
      else if (n) out += `<span class="tk-n">${esc(tok)}</span>`;
      else if (w) out += `<span class="tk-a">${esc(tok)}</span>`;
      else if (KWS.bash.has(tok)) out += `<span class="tk-k">${esc(tok)}</span>`;
      else out += esc(tok);
    }
    else if (a) out += `<span class="tk-a">${esc(tok)}</span>`;
    else if (n) out += `<span class="tk-n">${esc(tok)}</span>`;
    else {
      const after = code.slice(last).match(/^\s*(\(|<)/);
      if (KWS[L].has(tok)) out += `<span class="tk-k">${tok}</span>`;
      else if (/^[A-Z]/.test(tok)) out += `<span class="tk-t">${esc(tok)}</span>`;
      else if (after && after[1] === "(") out += `<span class="tk-f">${esc(tok)}</span>`;
      else out += esc(tok);
    }
  }
  return out + esc(code.slice(last));
}
// Dart string interpolation: $name and ${expr}
function interp(s) {
  return esc(s).replace(/(\$\{[^}]*\}|\$[A-Za-z_]\w*)/g, '<span class="tk-i">$1</span>');
}

// ---------- block rendering ----------
function renderBlocks(blocks, course) {
  const out = []; let i = 0;
  while (i < blocks.length) {
    const b = blocks[i];
    // group a "Practice" heading with its list into a highlighted box
    if (b.t === "h4" && /^practice/i.test(b.text) && blocks[i + 1]?.t === "list") {
      out.push(`<div class="practice"><h4>${esc(b.text)}</h4>${listHTML(blocks[i + 1])}</div>`); i += 2; continue;
    }
    if (b.t === "roadmap") { // course intro: the roadmap paragraph is shown with the timeline instead
      if (blocks[i + 1]?.t === "p") i++;
      i++; continue;
    }
    out.push(blockHTML(b, course)); i++;
  }
  return out.join("");
}
function listHTML(b) { return `<${b.kind}>${b.items.map(x => `<li>${x}</li>`).join("")}</${b.kind}>`; }
const PILLAR_IC = {
  encapsulation:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  inheritance:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="5" rx="1.2"/><rect x="3" y="16" width="6" height="5" rx="1.2"/><rect x="15" y="16" width="6" height="5" rx="1.2"/><path d="M12 8v4M6 16v-4h12v4"/></svg>',
  polymorphism:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="17" r="3"/><rect x="14" y="14" width="6" height="6" rx="1"/><path d="M12 3l3.5 6h-7z"/></svg>',
  abstraction:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>'
};
function blockHTML(b, course) {
  switch (b.t) {
    case "p": return `<p>${b.html}</p>`;
    case "h2": return `<h2>${esc(b.text)}</h2>`;
    case "h3": return `<h3>${esc(b.text)}</h3>`;
    case "h4": return `<h4>${esc(b.text)}</h4>`;
    case "list": return listHTML(b);
    case "terms": return `<dl class="terms">${b.items.map(x => `<div class="term"><dt>${x.k}</dt><dd>${x.v}</dd></div>`).join("")}</dl>`;
    case "table": return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${b.head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    case "callout": {
      const label = { tip:"PRO TIP", info:"GOOD TO KNOW", next:"YOUR NEXT STEP", goal:"LEARNING GOAL" }[b.kind] || "";
      return `<div class="callout ${b.kind}">${ICON[b.kind] || ICON.info}<div><small>${label}</small>${b.html}</div></div>`;
    }
    case "pillars": return `<div class="pillars">${b.items.map(x => `<div class="pillar ${x.k}"><div class="p-top"><span class="p-ic">${PILLAR_IC[x.k] || ""}</span><div><b>${esc(x.name)}</b><small>${esc(x.tag)}</small></div></div><p>${x.text}</p><p class="p-eg"><span>e.g.</span> ${esc(x.eg)}</p>${course && x.mod ? `<a class="p-link" href="#/${course.slug}/${+x.mod}">Module ${esc(x.mod)} →</a>` : ""}</div>`).join("")}</div>`;
    case "note": return `<div class="callout note">${ICON.info}<div>${b.html}</div></div>`;
    case "cards": return `<div class="cards2">${b.cards.map(c => `<div class="panel"><h4>${esc(c.title)}</h4><ul>${c.items.map(x => `<li>${x}</li>`).join("")}</ul></div>`).join("")}</div>`;
    case "code": {
      const plain = !["dart", "java", "bash", "shell", "yaml"].includes(b.lang);
      const lines = highlight(b.code, b.lang).split("\n").map(l => `<span class="ln">${l}</span>`).join("");
      return `<div class="code${plain ? " plain" : ""}"><div class="code-head"><span class="dots"><i></i><i></i><i></i></span><span class="file">${esc(b.title || "")}</span><span class="lang">${esc(b.lang)}</span><button class="copy" type="button" data-copy>${ICON.copy}<span>${t("copy")}</span></button></div><pre><code>${lines}</code></pre><textarea hidden>${esc(b.code)}</textarea></div>`;
    }
    case "img": {
      const cap = b.cap ? b.cap.replace(/<\/?em>/g, "") : "";
      return `<figure class="fig"><button type="button" data-zoom="${esc(b.src)}" aria-label="${esc(cap.replace(/<[^>]+>/g, "") || "image")}" style="width:min(100%,${Math.round(b.w / 1.6)}px)"><img data-src="${esc(b.src)}" width="${b.w}" height="${b.h}" alt="${esc(cap.replace(/<[^>]+>/g, ""))}" loading="lazy" decoding="async"></button>${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>`;
    }
    default: return "";
  }
}

// ---------- views ----------
const app = () => $("#app");
function setCrumbs(parts) {
  $("#crumbs").innerHTML = parts.map((p, i) => i === parts.length - 1
    ? `<span class="cur${p.en ? " en" : ""}" ${p.en ? 'dir="ltr"' : ""}>${esc(p.label)}</span>`
    : `<a href="${p.href}" class="${i === 0 ? "" : "hide-sm"}">${esc(p.label)}</a><span class="sep${i === 0 ? "" : " hide-sm"}">/</span>`).join("");
}
const ringHTML = (p, acc, cls = "ring") => `<div class="${cls}" style="--p:${p};--acc:${acc}"><span>${p}%</span></div>`;

async function viewCatalog() {
  const cat = await getCatalog();
  setCrumbs([{ label:t("home"), href:"/" }, { label:t("lessons") }]);
  document.title = `${t("lessons")} | Khatwa Code`;
  if (!cat.length) { app().innerHTML = `<div class="wrap empty"><p>${esc(t("noCourses"))}</p></div>`; return; }
  const total = cat.reduce((a, c) => a + itemIds(shell(c)).length, 0);
  const done = cat.reduce((a, c) => a + countDone(shell(c)), 0);
  const last = load(LKEY, null);
  const lastC = last && cat.find(c => c.slug === last.slug);
  app().innerHTML = `<div class="view wrap">
    <section class="cat-hero">
      <span class="eyebrow">Learn • Practice • Build</span>
      <h1>${esc(t("catTitle"))}</h1>
      <p>${session?.name ? `<b>${esc(t("hello")(session.name.split(/\s+/)[0]))}</b> ` : ""}${esc(t("catSub"))}</p>
      <div class="overall">
        <div><small>${esc(t("overall"))}</small><br><b>${Math.round(100 * done / total)}%</b></div>
        <div class="bar"><i style="width:${100 * done / total}%"></i></div>
        ${lastC ? `<a class="btn btn-primary btn-sm" href="${itemHref(shell(lastC), last.id)}">${esc(t("cont"))}</a>` : ""}
      </div>
    </section>
    <div class="cat-grid">${cat.map((c, idx) => {
      const sh = shell(c), p = pct(sh), m = META[c.slug] || {}, n = countDone(sh), all = itemIds(sh).length;
      return `<a class="ccard" href="#/${c.slug}" style="--acc:${accOf(c.slug)}">
        <div class="top"><div><span class="num">COURSE ${String(idx + 1).padStart(2, "0")} · ${esc(m.lang || "")}</span>
          <h2>${esc(arTitle(c))}</h2>${lang === "ar" ? `<div class="en">${esc(c.title)}</div>` : ""}</div>${ringHTML(p, accOf(c.slug))}</div>
        <div class="desc">${esc(lang === "ar" && m.arDesc ? m.arDesc : c.subtitle)}</div>
        <div class="foot">
          <div class="tags">${(c.stats || []).filter(s => s[0] !== "FORMAT").map(s => `<span class="tag" dir="ltr">${esc(s[1])}</span>`).join("")}<span class="tag acc">${c.modules.length} ${esc(t("modules"))} + ${esc(t("projectShort"))}</span></div>
          <div class="bar"><i style="width:${p}%;background:${accOf(c.slug)}"></i></div>
          <div class="row"><span>${p === 100 ? `<span class="done-badge">${ICON.check.replace("<svg", '<svg width="16" height="16"')} ${esc(t("completed"))}</span>` : esc(t("modulesDone")(n, all))}</span><span class="go">${esc(n ? (p === 100 ? t("review") : t("cont")) : t("open"))} ←</span></div>
        </div></a>`;
    }).join("")}</div></div>`;
  fixArrows();
}

async function viewCourse(slug) {
  const c = await getCourse(slug);
  const acc = accOf(slug), p = pct(c), s = doneSet(slug), n = countDone(c);
  setCrumbs([{ label:t("home"), href:"/" }, { label:t("lessons"), href:"#/" }, { label:arTitle(c) }]);
  document.title = `${c.title} | Khatwa Code`;
  const nx = nextItem(c);
  const tl = itemIds(c).map(id => {
    const isP = id === "project", m = isP ? null : c.modules[id - 1];
    return `<li class="tl${s.has(id) ? " done" : ""}${isP ? " project" : ""}"><a href="${itemHref(c, id)}" style="--acc:${acc}">
      <span class="dot">${ICON.check}<span>${isP ? ICON.flag.replace("<svg", '<svg style="display:block;width:18px;height:18px"') : esc(m.num)}</span></span>
      <span class="t"><b dir="ltr">${esc(isP ? c.project.title : m.title)}</b><small dir="ltr">${esc(isP ? t("project") : m.summary || "")}</small></span>
      <span class="sess">${isP ? "" : esc(`${t("session")} ${m.session || ""}`)}</span></a></li>`;
  }).join("");
  app().innerHTML = `<div class="view wrap">
    <section class="c-hero" style="--acc:${acc}">
      <div class="grid"><div>
        <span class="eyebrow">${esc(c.levelLabel || "")}</span>
        <h1 dir="ltr" style="text-align:start">${esc(c.title)}${slug === "fundamentals-java" ? " <span style='color:var(--muted)'>(Java)</span>" : ""}</h1>
        ${lang === "ar" && META[slug] ? `<p class="sub">${esc(META[slug].ar)} · ${esc(META[slug].arDesc)}</p>` : `<p class="sub">${esc(c.subtitle)}</p>`}
        <div class="stats">${(c.stats || []).map(x => `<div class="stat"><small>${esc(x[0])}</small><b dir="ltr">${esc(x[1])}</b></div>`).join("")}</div>
        <div class="actions">
          <a class="btn btn-primary" href="${itemHref(c, nx)}">${esc(n === 0 ? t("start") : p === 100 ? t("review") : t("cont"))}</a>
          <button class="btn btn-ghost" type="button" id="pdfBtn">${ICON.pdf}<span>${esc(t("pdf"))}</span></button>
          ${n ? `<button class="btn btn-ghost" type="button" id="resetBtn">${esc(t("reset"))}</button>` : ""}
        </div>
      </div>
      <div class="big-ring" style="--p:${p};--acc:${acc}"><div><div><b>${p}%</b><br><small>${esc(t("modulesDone")(n, itemIds(c).length))}</small></div></div></div></div>
    </section>
    <div class="c-body">
      <div>
        <div class="panel"><h2 class="panel-title">${esc(t("roadmap"))}</h2><ol class="timeline">${tl}</ol></div>
      </div>
      <aside class="side-sticky">
        <div class="panel"><h2 class="panel-title">${esc(t("about"))}</h2>
          <div class="article prose" style="margin-top:0;font-size:15.5px">${renderBlocks(c.intro, c)}</div>
          ${c.edition ? `<p dir="ltr" style="margin-top:14px;color:var(--dim);font-size:13px">${esc(c.edition)}</p>` : ""}
          <p style="margin-top:10px;color:var(--dim);font-size:13px">${esc(t("lessonsLang"))}</p>
        </div>
      </aside>
    </div></div>`;
  $("#pdfBtn").addEventListener("click", e => downloadPdf(c, e.currentTarget));
  $("#resetBtn")?.addEventListener("click", () => {
    if (!confirm(t("resetQ"))) return;
    delete progress[slug]; save(PKEY, progress); toast(t("resetDone")); render();
  });
}

async function viewModule(slug, id) {
  const c = await getCourse(slug);
  const ids = itemIds(c);
  if (!ids.includes(id)) return notFound();
  const acc = accOf(slug), isP = id === "project", m = isP ? null : c.modules[id - 1];
  const idx = ids.indexOf(id), prev = ids[idx - 1], next = ids[idx + 1];
  save(LKEY, { slug, id });
  const title = isP ? c.project.title : m.title;
  setCrumbs([{ label:t("lessons"), href:"#/" }, { label:arTitle(c), href:`#/${slug}` }, { label:isP ? t("project") : `${t("module")} ${m.num}` }]);
  document.title = `${title} · ${c.title} | Khatwa Code`;
  const s = doneSet(slug);
  const sb = ids.map(x => {
    const xp = x === "project", xm = xp ? null : c.modules[x - 1];
    return `<li class="${s.has(x) ? "done" : ""}"><a href="${itemHref(c, x)}" ${x === id ? 'aria-current="page"' : ""}><span class="st">${s.has(x) ? ICON.check : xp ? "★" : esc(xm.num)}</span><span class="en">${esc(xp ? c.project.title : xm.title)}</span></a></li>`;
  }).join("");
  const blocks = isP ? c.project.blocks : m.blocks;
  const extra = isP && c.next ? blockHTML({ t:"callout", kind:"next", html:c.next }) : "";
  const pg = (x, cls, lbl) => x ? `<a class="${cls}" href="${itemHref(c, x)}"><small>${esc(lbl)}</small><b class="en">${esc(x === "project" ? `${t("project")}: ${c.project.title}` : `${c.modules[x - 1].num} · ${c.modules[x - 1].title}`)}</b></a>` : `<span></span>`;
  app().innerHTML = `<div class="view wrap reader" style="--acc:${acc}">
    <nav class="sidebar" id="sidebar" aria-label="${esc(t("toc"))}">
      <div class="sb-head"><a href="#/${slug}" dir="ltr">${esc(c.title)}${slug === "fundamentals-java" ? " (Java)" : ""}</a>
        <div class="bar"><i style="width:${pct(c)}%;background:${acc}"></i></div>
        <div class="row"><span>${esc(t("progress"))}</span><span>${esc(t("modulesDone")(countDone(c), ids.length))}</span></div>
        <button class="sb-pdf" type="button" id="pdfBtn">${ICON.pdf}<span>${esc(t("pdf"))}</span></button></div>
      <ol class="mlist">${sb}</ol>
    </nav>
    <article class="article" id="article">
      <header class="m-head" style="--acc:${acc}">
        <span class="bignum">${isP ? "★" : esc(m.num)}</span>
        <div class="kicker"><span>${isP ? "FINAL PROJECT" : `MODULE ${esc(m.num)}`}</span>${!isP && m.meta ? `<span style="color:var(--muted)">· ${esc(m.meta.replace(/\s+/g, " "))}</span>` : ""}</div>
        <h1>${esc(title)}</h1>
        ${!isP && m.summary ? `<p class="sum">${esc(m.summary)}</p>` : ""}
        ${!isP && m.goal ? `<div class="goal">${ICON.target}<div><small>LEARNING GOAL</small>${m.goal}</div></div>` : ""}
      </header>
      <div class="prose">${renderBlocks(blocks, c)}${extra}</div>
      <footer class="m-foot" dir="${lang === "ar" ? "rtl" : "ltr"}" style="font-family:var(--font)">
        <div class="done-card" id="doneCard"></div>
        <div class="pager">${pg(prev, "pv", (lang === "ar" ? "→ " : "← ") + t("prev"))}${pg(next, "nx", t("next") + (lang === "ar" ? " ←" : " →"))}</div>
        <p class="kbd-hint">${esc(t("keys"))}</p>
      </footer>
    </article></div>`;
  fixArrows();
  const paintDone = () => {
    const d = isDone(slug, id), card = $("#doneCard");
    card.className = "done-card" + (d ? " is-done" : "");
    card.innerHTML = d
      ? `<div><b>${esc(t("doneMsg"))}</b><p>${esc(t("modulesDone")(countDone(c), ids.length))}</p></div><div style="display:flex;gap:10px;flex-wrap:wrap">${next ? `<a class="btn btn-primary" href="${itemHref(c, next)}">${esc(t("next"))}</a>` : ""}<button class="btn btn-undo" type="button" id="toggleDone">${esc(t("markUndo"))}</button></div>`
      : `<div><b>${esc(t("doneQ"))}</b><p>${esc(t("doneHint"))}</p></div><button class="btn btn-done" type="button" id="toggleDone">${ICON.check} ${esc(t("markDone"))}</button>`;
    $("#toggleDone").onclick = () => {
      const on = !isDone(slug, id); setDone(slug, id, on);
      if (on) { pct(c) === 100 ? (confetti(), toast(t("courseDone"))) : toast(t("toastDone")); }
      refreshSidebar(c, id); paintDone();
    };
  };
  paintDone();
  $("#pdfBtn").addEventListener("click", e => downloadPdf(c, e.currentTarget));
  closeToc();
}
// ---------- printable book: #/<slug>/book renders the whole course on one page for the PDF ----------
// scripts/build-pdfs.mjs opens this view in a headless browser and saves it as courses/pdf/<slug>.enc
async function viewBook(slug) {
  const c = await getCourse(slug), acc = accOf(slug), m0 = META[slug] || {};
  document.title = `${c.title} | Khatwa Code`;
  const items = itemIds(c);
  const toc = items.map(id => {
    const isP = id === "project", m = isP ? null : c.modules[id - 1];
    return `<li${isP ? ' class="project"' : ""}><a href="#book-${id}"><span class="n">${isP ? "★" : esc(m.num)}</span><span class="t"><b>${esc(isP ? c.project.title : m.title)}</b><small>${esc(isP ? "Final project" : m.summary || "")}</small></span>${!isP && m.session ? `<span class="s">Session ${esc(m.session)}</span>` : ""}</a></li>`;
  }).join("");
  const chapter = id => {
    const isP = id === "project", m = isP ? null : c.modules[id - 1];
    const blocks = isP ? c.project.blocks : m.blocks;
    const extra = isP && c.next ? blockHTML({ t:"callout", kind:"next", html:c.next }) : "";
    return `<section class="chapter" id="book-${id}">
      <header class="m-head" style="--acc:${acc}">
        <span class="bignum">${isP ? "★" : esc(m.num)}</span>
        <div class="kicker"><span>${isP ? "FINAL PROJECT" : `MODULE ${esc(m.num)}`}</span>${!isP && m.meta ? `<span style="color:var(--muted)">· ${esc(m.meta.replace(/\s+/g, " "))}</span>` : ""}</div>
        <h1>${esc(isP ? c.project.title : m.title)}</h1>
        ${!isP && m.summary ? `<p class="sum">${esc(m.summary)}</p>` : ""}
        ${!isP && m.goal ? `<div class="goal">${ICON.target}<div><small>LEARNING GOAL</small>${m.goal}</div></div>` : ""}
      </header>
      <div class="prose">${renderBlocks(blocks, c)}${extra}</div></section>`;
  };
  const logo = $(".brand svg").outerHTML.replace(/id="lg"/, 'id="lgb"').replace(/url\(#lg\)/g, "url(#lgb)");   // the header (and its gradient) is hidden here
  app().innerHTML = `<div class="book" dir="ltr" lang="en" style="--acc:${acc}">
    <section class="cover">
      <div class="cv-top">${logo}<span><b>Khatwa Code</b><small dir="rtl" lang="ar">خطوة كود</small></span></div>
      <div class="cv-mid">
        <span class="eyebrow">${esc(c.levelLabel || "")}</span>
        <h1>${esc(c.title)}${slug.endsWith("-java") && !/java/i.test(c.title) ? " <span>(Java)</span>" : ""}</h1>
        ${m0.ar ? `<p class="cv-ar" dir="rtl" lang="ar">${esc(m0.ar)}</p>` : ""}
        <p class="cv-sub">${esc(c.subtitle || "")}</p>
        <div class="stats">${(c.stats || []).map(x => `<div class="stat"><small>${esc(x[0])}</small><b>${esc(x[1])}</b></div>`).join("")}</div>
      </div>
      <div class="cv-bot"><span>${esc(c.modules.length)} modules + final project${c.edition ? ` · ${esc(c.edition)}` : ""}</span><span>khatwacode.com</span></div>
    </section>
    <section class="book-toc">
      <h2 class="panel-title">Contents</h2>
      <ol>${toc}</ol>
      <div class="panel about"><h2 class="panel-title">About this course</h2><div class="prose">${renderBlocks(c.intro, c)}</div></div>
    </section>
    ${items.map(chapter).join("")}
  </div>`;
  // links between modules point inside the PDF
  app().querySelectorAll(`a[href^="#/${slug}/"]`).forEach(a => a.setAttribute("href", "#book-" + a.getAttribute("href").split("/").pop()));
  app().querySelectorAll(".copy").forEach(b => b.remove());
  app().querySelectorAll("img[loading]").forEach(i => i.removeAttribute("loading"));
}
// Download button: the PDF is encrypted with the course key like the lessons, so only students of the course can open it.
async function downloadPdf(c, btn) {
  if (btn.disabled) return;
  const label = btn.innerHTML; btn.disabled = true; btn.querySelector("span").textContent = t("pdfWait");
  try {
    const res = await fetch(`pdf/${c.slug}.enc`, { cache:"no-cache" });
    if (!res.ok) throw Object.assign(new Error("missing"), { code:res.status });
    const u = new Uint8Array(await res.arrayBuffer());
    const data = await crypto.subtle.decrypt({ name:"AES-GCM", iv:u.slice(0, 12) }, await keyFor(c.slug), u.slice(12));
    const url = URL.createObjectURL(new Blob([data], { type:"application/pdf" }));
    const a = document.createElement("a");
    a.href = url; a.download = `Khatwa Code - ${c.title}${c.slug.endsWith("-java") && !/java/i.test(c.title) ? " (Java)" : ""}.pdf`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast(t("pdfDone"));
  } catch (e) { console.error(e); toast(e.code === 404 ? t("pdfMissing") : t("netErr")); }
  btn.disabled = false; btn.innerHTML = label;
}
function refreshSidebar(c, id) {
  const s = doneSet(c.slug), ids = itemIds(c);
  document.querySelectorAll(".mlist li").forEach((li, i) => {
    const x = ids[i], d = s.has(x); li.className = d ? "done" : "";
    li.querySelector(".st").innerHTML = d ? ICON.check : x === "project" ? "★" : esc(c.modules[x - 1].num);
  });
  $(".sb-head .bar i").style.width = pct(c) + "%";
  $(".sb-head .row span:last-child").textContent = t("modulesDone")(countDone(c), ids.length);
}
function viewLock(err) {
  setCrumbs([{ label:t("home"), href:"/" }, { label:t("lessons") }]);
  document.title = `${t("lessons")} | Khatwa Code`;
  app().innerHTML = `<div class="view wrap lock-wrap"><form class="lock-card" id="lockForm" autocomplete="on">
    <div class="lock-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></div>
    <h1>${esc(t("lockTitle"))}</h1><p>${esc(t("lockSub"))}</p>
    <input type="text" name="username" value="Khatwa Code" autocomplete="username" hidden>
    <label class="pw"><span>${esc(t("pw"))}</span><input id="pwInput" type="password" name="password" autocomplete="current-password" required dir="ltr" placeholder="XXXX-XXXX-XXXX" autocapitalize="off" spellcheck="false"></label>
    <label class="rem"><input type="checkbox" id="remember" checked> ${esc(t("remember"))}</label>
    <p class="lock-err" id="lockErr" role="alert">${err ? esc(err) : ""}</p>
    <button class="btn btn-primary" type="submit" id="unlockBtn">${esc(t("unlock"))}</button>
    <p class="lock-foot"><a href="/#contact">${esc(t("noPw"))}</a></p></form></div>`;
  const f = $("#lockForm");
  setTimeout(() => $("#pwInput").focus(), 50);
  f.addEventListener("submit", async e => {
    e.preventDefault();
    if (!window.crypto?.subtle) { $("#lockErr").textContent = t("noCrypto"); return; }
    const btn = $("#unlockBtn"); btn.disabled = true; btn.textContent = t("checking");
    let msg;
    try { msg = await signIn($("#pwInput").value, $("#remember").checked); } catch (er) { console.error(er); msg = t("netErr"); }
    if (!msg) { render(); return; }
    btn.disabled = false; btn.textContent = t("unlock");
    $("#lockErr").textContent = msg; $("#pwInput").select();
  });
}
function noAccess() {
  $("#presentBtn").hidden = $("#tocBtn").hidden = true; document.body.classList.remove("in-module");
  app().innerHTML = `<div class="wrap empty"><p>${esc(t("noAccess"))}</p><p><a class="btn btn-ghost btn-sm" href="#/">${esc(t("allCourses"))}</a></p></div>`;
}
function notFound() { app().innerHTML = `<div class="wrap empty"><p>${esc(t("notFound"))}</p><p><a class="btn btn-ghost btn-sm" href="#/">${esc(t("allCourses"))}</a></p></div>`; }
// arrow glyphs in labels point the reading direction
function fixArrows() { if (lang === "en") document.querySelectorAll(".ccard .go").forEach(g => g.textContent = g.textContent.replace("←", "→")); }

// ---------- router ----------
let route = [];
async function render() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  route = parts;
  const book = parts[1] === "book";
  document.body.classList.toggle("book-mode", book);
  if (book) parts.length = 1;
  document.body.classList.toggle("in-module", parts.length === 2);
  $("#presentBtn").hidden = parts.length !== 2;
  $("#tocBtn").hidden = parts.length !== 2;
  if (parts.length !== 2) setPresent(false);
  if (!session || !window.crypto?.subtle) {
    $("#presentBtn").hidden = $("#tocBtn").hidden = $("#lockBtn").hidden = true;
    viewLock(recheckMsg); recheckMsg = ""; window.scrollTo(0, 0); onScroll(); return;
  }
  $("#lockBtn").hidden = false;
  try {
    if (!parts.length) await viewCatalog();
    else if (!META[parts[0]]) notFound();
    else if (!allowed(parts[0])) noAccess();
    else if (book) await viewBook(parts[0]);
    else if (parts.length === 1) await viewCourse(parts[0]);
    else await viewModule(parts[0], parts[1]);
  } catch (e) {
    console.error(e);
    app().innerHTML = `<div class="wrap empty"><p>${esc(t("loadErr"))}</p></div>`;
  }
  hydrateImages();
  window.scrollTo(0, 0); onScroll();
}
window.addEventListener("hashchange", render);
$("#lockBtn").addEventListener("click", () => { signOut(); if (location.hash.length > 2) location.hash = "#/"; else render(); });

// ---------- chrome: theme, language, present, toc, zoom ----------
function applyLang() {
  const h = document.documentElement;
  h.lang = lang; h.dir = lang === "ar" ? "rtl" : "ltr";
  $("#langLabel").textContent = lang === "ar" ? "EN" : "ع";
  $("#langBtn").setAttribute("aria-label", lang === "ar" ? "Switch to English" : "التبديل إلى العربية");
  $("#themeBtn").setAttribute("aria-label", t("theme"));
  $("#tocBtn").setAttribute("aria-label", t("toc"));
  $("#lockBtn").setAttribute("aria-label", t("logout")); $("#lockBtn").title = t("logout");
  $("#footText").textContent = t("foot");
  $("#homeLink").textContent = t("home");
  setPresent(document.body.classList.contains("present"));
}
$("#langBtn").addEventListener("click", () => {
  lang = lang === "ar" ? "en" : "ar"; try { localStorage.setItem("cp-lang", lang); } catch {}
  applyLang(); render();
});
$("#themeBtn").addEventListener("click", () => {
  const h = document.documentElement;
  const cur = h.dataset.theme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const nx = cur === "light" ? "dark" : "light"; h.dataset.theme = nx;
  try { localStorage.setItem("cp-theme", nx); } catch {}
});
let zoom = load("kc-zoom", 1);
function setZoom(z) { zoom = Math.min(1.8, Math.max(.85, Math.round(z * 100) / 100)); document.body.style.setProperty("--zoom", zoom); save("kc-zoom", zoom); }
function setPresent(on) {
  document.body.classList.toggle("present", on);
  const b = $("#presentBtn"); b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", on ? t("exitPresent") : t("present")); b.title = b.getAttribute("aria-label");
  document.body.style.setProperty("--zoom", on ? zoom : 1);
  $("#zoomIn").setAttribute("aria-label", t("zoomIn")); $("#zoomOut").setAttribute("aria-label", t("zoomOut"));
}
$("#presentBtn").addEventListener("click", () => setPresent(!document.body.classList.contains("present")));
$("#zoomIn").addEventListener("click", () => setZoom(zoom + .1));
$("#zoomOut").addEventListener("click", () => setZoom(zoom - .1));
const closeToc = () => document.body.classList.remove("toc-open");
$("#tocBtn").addEventListener("click", () => document.body.classList.toggle("toc-open"));
document.addEventListener("click", e => {
  if (document.body.classList.contains("toc-open") && !e.target.closest("#sidebar,#tocBtn")) closeToc();
  const cp = e.target.closest("[data-copy]");
  if (cp) {
    const txt = cp.closest(".code").querySelector("textarea").value;
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).catch(() => {
      const ta = document.createElement("textarea"); ta.value = txt; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }).finally(() => { cp.classList.add("ok"); cp.querySelector("span").textContent = t("copied"); setTimeout(() => { cp.classList.remove("ok"); cp.querySelector("span").textContent = t("copy"); }, 1600); });
  }
  const z = e.target.closest("[data-zoom]");
  if (z) {
    const lb = document.createElement("div"); lb.className = "lightbox"; lb.innerHTML = `<img src="${esc(imgUrls[z.dataset.zoom] || "")}" alt="">`;
    lb.onclick = () => lb.remove(); document.body.append(lb);
  }
});
document.addEventListener("keydown", e => {
  if (e.target.closest("input,textarea,select,[contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Escape") { document.querySelector(".lightbox")?.remove(); closeToc(); setPresent(false); return; }
  if (route.length !== 2) return;
  if (e.key === "p" || e.key === "P") { setPresent(!document.body.classList.contains("present")); return; }
  if (document.body.classList.contains("present") && (e.key === "+" || e.key === "=")) return setZoom(zoom + .1);
  if (document.body.classList.contains("present") && (e.key === "-" || e.key === "_")) return setZoom(zoom - .1);
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    // "forward" follows the reading direction of the page chrome
    const fwd = (e.key === "ArrowRight") === (lang !== "ar");
    const a = document.querySelector(fwd ? ".pager a.nx" : ".pager a.pv");
    if (a) location.hash = a.getAttribute("href");
  }
});

// reading progress bar
function onScroll() {
  const h = document.documentElement, max = h.scrollHeight - h.clientHeight;
  $("#topProgress").style.width = (route.length === 2 && max > 0 ? 100 * h.scrollTop / max : 0) + "%";
}
window.addEventListener("scroll", onScroll, { passive:true });

// feedback
let toastTimer;
function toast(msg) {
  const el = $("#toast"); el.innerHTML = `${ICON.check}<span>${esc(msg)}</span>`; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}
function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = document.createElement("div"); box.className = "confetti";
  const colors = ["#22d3ee", "#3b82f6", "#8b5cf6", "#34d399", "#fbbf24", "#ec4899"];
  for (let i = 0; i < 90; i++) {
    const p = document.createElement("i");
    p.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * .6}s;animation-duration:${1.4 + Math.random()}s`;
    box.append(p);
  }
  document.body.append(box); setTimeout(() => box.remove(), 3200);
}

applyLang();
render().then(recheck);
})();
