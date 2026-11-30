/**
 * Khatwa Code (خطوة كود) – enquiry form → Google Sheet
 *
 * Setup (once):
 * 1. Create a Google Sheet, then Extensions → Apps Script.
 * 2. Replace everything in Code.gs with this file and click Save.
 * 3. Deploy → New deployment → type "Web app".
 *      Execute as: Me
 *      Who has access: Anyone
 *    Click Deploy, approve the permissions, and copy the Web app URL (ends in /exec).
 * 4. Paste that URL into SITE.googleSheetUrl in index.html.
 *
 * Updating this script later: Deploy → Manage deployments → ✏️ Edit →
 * Version: "New version" → Deploy. The URL stays the same.
 *
 * Admin dashboard (admin.html):
 *   Project Settings (⚙️) → Script Properties → Add script property
 *     Property: ADMIN_PASSWORD    Value: a long password only you know (12+ characters)
 *   Without it, the dashboard endpoints stay switched off and nothing can be read.
 *
 * Ratings & reviews: visitors post a 1–5 star rating and a short review from index.html.
 * New reviews are saved to the "Reviews" tab as Pending and only appear on the website
 * after you approve them in admin.html (or set the Status cell to Approved in the sheet).
 *
 * Payments: students send their bank-transfer receipt (photo or PDF) from the "Payment" section of index.html
 * (khatwacode.com/#pay). The file is saved, private, in the Google Drive folder "Khatwa Code – Payment receipts"
 * and a row is added to the "Payments" tab as Pending. Confirm or reject it in admin.html.
 * After pasting this version, run "setupPayments" once from the editor (select it → Run) and allow Google Drive access.
 */
const SHEET_NAME = 'Enquiries';

// Where new-enquiry emails go. Leave empty to use the Google account that owns this script.
// Several addresses: 'a@example.com,b@example.com'
const NOTIFY_EMAIL = '';
const HEADERS = ['Timestamp', 'Name', 'Phone / WhatsApp', 'Email', 'Course', 'Level', 'Message', 'Language', 'Page', 'Status', 'Notes', 'Payment plan'];
const STATUSES = ['New', 'Contacted', 'Enrolled', 'Waitlist', 'Not interested'];
const COL = { status: 10, notes: 11, plan: 12 };

// Website visits (one row per visitor session, sent by index.html). No IP address or personal data is stored.
const VISITS_SHEET = 'Visits';
const VISIT_HEADERS = ['Timestamp', 'Visitor', 'Page', 'Source', 'Language', 'Device'];

// Ratings & reviews (moderated: nothing is shown on the website until it is Approved).
const REVIEWS_SHEET = 'Reviews';
const REVIEW_HEADERS = ['Timestamp', 'Name', 'Rating', 'Course', 'Review', 'Language', 'Status'];
const REVIEW_STATUSES = ['Pending', 'Approved', 'Hidden'];
const REVIEW_COL = { status: 7 };
const NOTIFY_REVIEWS = true;   // email the owner when a new review is waiting for approval

// Payments (students upload a transfer receipt; you confirm it in the dashboard).
const PAYMENTS_SHEET = 'Payments';
const PAYMENT_HEADERS = ['Timestamp', 'Name', 'Phone / WhatsApp', 'Email', 'Course', 'Payment type', 'Installment', 'Amount', 'Currency',
                         'Transfer date', 'Receipt', 'Receipt file ID', 'Student note', 'Status', 'Admin notes', 'Language'];
const PAYMENT_STATUSES = ['Pending', 'Confirmed', 'Rejected'];
const PAYMENT_COL = { status: 14, notes: 15 };
const PAYMENT_CURRENCIES = ['USD', 'SDG', 'SAR'];
const RECEIPTS_FOLDER = 'Khatwa Code – Payment receipts';
const RECEIPT_MAX_BYTES = 8 * 1024 * 1024;   // 8 MB
const RECEIPT_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf' };
const NOTIFY_PAYMENTS = true;  // email the owner when a student sends a receipt

const clean = v => String(v == null ? '' : v).slice(0, 2000).replace(/^[=+\-@]/, "'$&"); // stop formula injection

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  const width = sheet.getLastRow() === 0 ? 0 : sheet.getLastColumn();
  if (width < HEADERS.length) {   // new sheet, or an older sheet without the Status / Notes / Payment plan columns
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json({ result: 'error', error: 'Bad request' }); }
  if (d && d.action) return admin(d);
  if (d && d.type === 'review') return saveReview(d);
  if (d && d.type === 'payment') return savePayment(d);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet();
    sheet.appendRow([new Date(), clean(d.name), clean(d.phone), clean(d.email), clean(d.course),
                     clean(d.level), clean(d.message), clean(d.lang), clean(d.page), 'New', '', clean(d.plan)]);
    notify(d, sheet.getParent());
    return json({ result: 'success' });
  } catch (err) {
    return json({ result: 'error', error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Admin dashboard API (password protected) ---------- */

function admin(d) {
  const auth = checkPassword(d.password);
  if (auth) return json({ result: 'error', error: auth });
  try {
    if (d.action === 'login') return json({ result: 'success' });
    if (d.action === 'list') return json({ result: 'success', statuses: STATUSES, rows: listRows() });
    if (d.action === 'visits') return json({ result: 'success', visits: visitStats() });
    if (d.action === 'reviews') return json({ result: 'success', statuses: REVIEW_STATUSES, reviews: listReviews(false) });
    if (d.action === 'review') return moderateReview(d);
    if (d.action === 'payments') return json({ result: 'success', statuses: PAYMENT_STATUSES, payments: listPayments() });
    if (d.action === 'payment') return updatePayment(d);
    if (d.action === 'receipt') return receiptFile(d);
    if (d.action === 'update' || d.action === 'delete') {
      const lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        const sheet = getSheet();
        const row = findRow(sheet, d.row, d.ts);
        if (!row) return json({ result: 'error', error: 'not_found' });
        if (d.action === 'delete') {
          sheet.deleteRow(row);
        } else {
          if (d.status != null) {
            if (STATUSES.indexOf(d.status) < 0) return json({ result: 'error', error: 'Unknown status' });
            sheet.getRange(row, COL.status).setValue(d.status);
          }
          if (d.notes != null) sheet.getRange(row, COL.notes).setValue(clean(d.notes));
        }
        return json({ result: 'success' });
      } finally {
        lock.releaseLock();
      }
    }
    return json({ result: 'error', error: 'Unknown action' });
  } catch (err) {
    return json({ result: 'error', error: String(err) });
  }
}

// Returns '' when the password is right, otherwise the reason. Slows down and then blocks repeated wrong guesses.
function checkPassword(given) {
  const expected = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD') || '';
  if (expected.length < 12) return 'not_configured';
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('adminFails') || 0);
  if (fails >= 20) return 'locked';
  const digest = v => Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(v || ''), Utilities.Charset.UTF_8));
  if (digest(given) === digest(expected)) return '';
  cache.put('adminFails', String(fails + 1), 900);   // 20 wrong tries locks the dashboard for 15 minutes
  Utilities.sleep(1500);
  return 'wrong_password';
}

function listRows() {
  const sheet = getSheet();
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const values = sheet.getRange(2, 1, last - 1, HEADERS.length).getValues();
  const str = v => v instanceof Date ? v.toISOString() : String(v == null ? '' : v);
  return values.map((r, i) => ({
    row: i + 2,
    ts: r[0] instanceof Date ? r[0].getTime() : 0,
    name: str(r[1]), phone: str(r[2]), email: str(r[3]), course: str(r[4]), level: str(r[5]),
    message: str(r[6]), lang: str(r[7]), page: str(r[8]),
    status: str(r[9]) || 'New', notes: str(r[10]), plan: str(r[11])
  })).filter(x => x.ts || x.name || x.email || x.phone);
}

// Finds the row the dashboard means, even if rows moved (sorted or deleted in the sheet) since it loaded.
function findRow(sheet, row, ts) {
  const last = sheet.getLastRow();
  ts = Number(ts);
  if (!ts) return 0;
  const at = r => { const v = sheet.getRange(r, 1).getValue(); return v instanceof Date ? v.getTime() : 0; };
  row = Number(row);
  if (row >= 2 && row <= last && at(row) === ts) return row;
  if (last < 2) return 0;
  const col = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < col.length; i++) {
    if (col[i][0] instanceof Date && col[i][0].getTime() === ts) return i + 2;
  }
  return 0;
}

function notify(d, ss) {
  try {
    const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
    if (!to) return;
    const rows = [
      ['الاسم / Name', d.name],
      ['الجوال / Phone', d.phone],
      ['البريد / Email', d.email],
      ['الدورة / Course', d.course],
      ['المستوى / Level', d.level],
      ['الدفع / Payment', d.plan || '—'],
      ['الرسالة / Message', d.message || '—'],
      ['اللغة / Language', d.lang]
    ];
    const esc = v => String(v || '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const wa = 'https://wa.me/' + String(d.phone || '').replace(/[^0-9]/g, '');
    const html =
      '<div style="font-family:Arial,sans-serif;font-size:14px;color:#111">' +
      '<h2 style="margin:0 0 12px">طلب جديد من موقع خطوة كود (Khatwa Code)</h2>' +
      '<table cellpadding="6" style="border-collapse:collapse">' +
      rows.map(r => '<tr><td style="color:#666;white-space:nowrap">' + r[0] + '</td><td><b>' + esc(r[1]) + '</b></td></tr>').join('') +
      '</table>' +
      '<p><a href="' + wa + '">Reply on WhatsApp</a> · <a href="' + ss.getUrl() + '">Open the sheet</a></p></div>';
    const plain = rows.map(r => r[0] + ': ' + (r[1] || '')).join('\n') + '\n\nWhatsApp: ' + wa + '\nSheet: ' + ss.getUrl();
    const options = { htmlBody: html, name: 'Khatwa Code' };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || '')) options.replyTo = d.email;
    MailApp.sendEmail(to, 'طلب جديد: ' + (d.name || '') + ' – ' + (d.course || ''), plain, options);
  } catch (err) {
    console.error('Email notification failed: ' + err);   // the row is still saved
  }
}

// Run this once from the editor (select "testNotify" → Run) to approve email permission and receive a sample email.
function testNotify() {
  notify({ name: 'Test', phone: '+966500000000', email: '', course: 'Test course', level: 'Test', plan: 'بالتقسيط | Installments', message: 'Sample notification', lang: 'ar' },
         SpreadsheetApp.getActiveSpreadsheet());
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.reviews) return json(publicReviews());
  if (p.visit) logVisit(p);
  return json({ result: 'success', info: 'Khatwa Code form endpoint is running.', dashboard: 6, reviews: true, payments: true });
}

/* ---------- Website visits ---------- */

// Called by index.html with ?visit=1&vid=…&page=…&src=…&lang=…&dev=…
// Counts a visitor at most once every 30 minutes, so reloads and page hops don't inflate the numbers.
function logVisit(p) {
  try {
    const vid = String(p.vid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
    if (vid.length < 8) return;
    const cache = CacheService.getScriptCache();
    if (cache.get('v_' + vid)) return;
    const minute = 'vm_' + Math.floor(Date.now() / 60000);   // flood guard: at most 300 new visits a minute
    const perMinute = Number(cache.get(minute) || 0);
    if (perMinute >= 300) return;
    cache.put(minute, String(perMinute + 1), 120);
    cache.put('v_' + vid, '1', 1800);
    const pick = (v, allowed) => allowed.indexOf(v) >= 0 ? v : '';
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) return;
    try {
      const sheet = getVisitsSheet();
      sheet.appendRow([new Date(), vid, clean(String(p.page || '/').slice(0, 200)), clean(String(p.src || '').toLowerCase().slice(0, 100)),
                       pick(p.lang, ['ar', 'en']), pick(p.dev, ['mobile', 'desktop'])]);
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    console.error('Visit not logged: ' + err);
  }
}

function getVisitsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(VISITS_SHEET);
  if (!sheet) sheet = ss.insertSheet(VISITS_SHEET);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, VISIT_HEADERS.length).setValues([VISIT_HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Totals and a 30-day series for the dashboard, with days in the script's time zone.
function visitStats() {
  const tz = Session.getScriptTimeZone();
  const day = d => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const now = new Date();
  const daysBack = n => day(new Date(now.getTime() - n * 864e5));
  const today = day(now), from7 = daysBack(6), from30 = daysBack(29);
  const out = { tz: tz, today: { v: 0, u: 0 }, d7: { v: 0, u: 0 }, d30: { v: 0, u: 0 }, all: { v: 0, u: 0 },
                daily: [], sources: [], devices: {}, langs: {}, first: '' };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(VISITS_SHEET);
  const byDay = {};
  for (let i = 29; i >= 0; i--) byDay[daysBack(i)] = { v: 0, u: {} };
  if (sheet && sheet.getLastRow() >= 2) {
    const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, VISIT_HEADERS.length).getValues();
    const sets = { today: {}, d7: {}, d30: {}, all: {} }, sources = {};
    values.forEach(r => {
      if (!(r[0] instanceof Date)) return;
      const d = day(r[0]), vid = String(r[1]);
      if (!out.first || d < out.first) out.first = d;
      const add = k => { out[k].v++; sets[k][vid] = 1; };
      add('all');
      if (d >= from30) {
        add('d30');
        if (byDay[d]) { byDay[d].v++; byDay[d].u[vid] = 1; }
        const src = String(r[3] || '') || 'direct';
        sources[src] = (sources[src] || 0) + 1;
        if (r[5]) out.devices[r[5]] = (out.devices[r[5]] || 0) + 1;
        if (r[4]) out.langs[r[4]] = (out.langs[r[4]] || 0) + 1;
      }
      if (d >= from7) add('d7');
      if (d === today) add('today');
    });
    Object.keys(sets).forEach(k => out[k].u = Object.keys(sets[k]).length);
    out.sources = Object.keys(sources).map(k => [k, sources[k]]).sort((a, b) => b[1] - a[1]).slice(0, 10);
  }
  out.daily = Object.keys(byDay).map(d => ({ d: d, v: byDay[d].v, u: Object.keys(byDay[d].u).length }));
  return out;
}

/* ---------- Ratings & reviews ---------- */

function getReviewsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(REVIEWS_SHEET);
  if (!sheet) sheet = ss.insertSheet(REVIEWS_SHEET);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, REVIEW_HEADERS.length).setValues([REVIEW_HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Called by index.html with { type: 'review', name, rating, course, text, lang, website }.
// "website" is a hidden field that people never fill in, so a value there means a bot.
function saveReview(d) {
  if (d.website) return json({ result: 'success' });   // pretend it worked, store nothing
  const name = String(d.name || '').trim().slice(0, 60);
  const text = String(d.text || '').trim().slice(0, 1000);
  const rating = Math.round(Number(d.rating));
  if (name.length < 2 || text.length < 10 || !(rating >= 1 && rating <= 5)) return json({ result: 'error', error: 'invalid' });
  const cache = CacheService.getScriptCache();
  const minute = 'rm_' + Math.floor(Date.now() / 60000);   // flood guard: at most 20 new reviews a minute
  const perMinute = Number(cache.get(minute) || 0);
  if (perMinute >= 20) return json({ result: 'error', error: 'busy' });
  cache.put(minute, String(perMinute + 1), 120);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    getReviewsSheet().appendRow([new Date(), clean(name), rating, clean(String(d.course || '').slice(0, 150)), clean(text),
                                 d.lang === 'en' ? 'en' : 'ar', 'Pending']);
  } finally {
    lock.releaseLock();
  }
  if (NOTIFY_REVIEWS) notifyReview(name, rating, text);
  return json({ result: 'success' });
}

function listReviews(approvedOnly) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(REVIEWS_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, REVIEW_HEADERS.length).getValues();
  const str = v => String(v == null ? '' : v);
  return values.map((r, i) => ({
    row: i + 2,
    ts: r[0] instanceof Date ? r[0].getTime() : 0,
    name: str(r[1]), rating: Math.max(0, Math.min(5, Math.round(Number(r[2]) || 0))), course: str(r[3]), text: str(r[4]),
    lang: str(r[5]), status: REVIEW_STATUSES.indexOf(str(r[6])) >= 0 ? str(r[6]) : 'Pending'
  })).filter(x => x.ts && x.rating && (!approvedOnly || x.status === 'Approved'))
     .sort((a, b) => b.ts - a.ts);
}

// What the website shows: approved reviews only, without row numbers. Cached for 5 minutes; moderation clears the cache.
function publicReviews() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('reviews_pub');
  if (hit) { try { return JSON.parse(hit); } catch (err) {} }
  const all = listReviews(true);
  const dist = [0, 0, 0, 0, 0];
  all.forEach(r => dist[r.rating - 1]++);
  const avg = all.length ? Math.round(all.reduce((a, r) => a + r.rating, 0) / all.length * 10) / 10 : 0;
  const out = { result: 'success', count: all.length, average: avg, distribution: dist,
                reviews: all.slice(0, 60).map(r => ({ id: r.ts, name: r.name, rating: r.rating, course: r.course, text: r.text, ts: r.ts })) };
  try { cache.put('reviews_pub', JSON.stringify(out), 300); } catch (err) {}   // too big for the cache: just skip caching
  return out;
}

// Dashboard: { action: 'review', row, ts, status } changes the status, { ..., remove: true } deletes the review.
function moderateReview(d) {
  if (!d.remove && REVIEW_STATUSES.indexOf(d.status) < 0) return json({ result: 'error', error: 'Unknown status' });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getReviewsSheet();
    const row = findRow(sheet, d.row, d.ts);
    if (!row) return json({ result: 'error', error: 'not_found' });
    if (d.remove) sheet.deleteRow(row);
    else sheet.getRange(row, REVIEW_COL.status).setValue(d.status);
    CacheService.getScriptCache().remove('reviews_pub');
    return json({ result: 'success' });
  } finally {
    lock.releaseLock();
  }
}

function notifyReview(name, rating, text) {
  try {
    const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
    if (!to) return;
    const stars = '★★★★★'.slice(0, rating) + '☆☆☆☆☆'.slice(0, 5 - rating);
    const body = 'تقييم جديد بانتظار موافقتك | New review waiting for approval\n\n' +
                 name + '  ' + stars + '\n\n' + text + '\n\nApprove or hide it in the dashboard: https://khatwacode.com/admin.html';
    MailApp.sendEmail(to, 'تقييم جديد ' + stars + ' – ' + name, body, { name: 'Khatwa Code' });
  } catch (err) {
    console.error('Review email failed: ' + err);   // the review is still saved
  }
}

/* ---------- Payments & receipts ---------- */

// Run this once from the editor (select "setupPayments" → Run). It asks for Google Drive permission
// and creates the private receipts folder and the Payments tab, then logs the folder link.
function setupPayments() {
  const folder = getReceiptsFolder();
  getPaymentsSheet();
  console.log('Receipts folder: ' + folder.getUrl());
}

function getPaymentsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(PAYMENTS_SHEET);
  if (!sheet) sheet = ss.insertSheet(PAYMENTS_SHEET);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, PAYMENT_HEADERS.length).setValues([PAYMENT_HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// The folder is created in the Drive of the account that deployed the script and is not shared with anyone.
function getReceiptsFolder() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('RECEIPTS_FOLDER_ID');
  if (id) {
    try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (err) {}
  }
  const folder = DriveApp.createFolder(RECEIPTS_FOLDER);
  props.setProperty('RECEIPTS_FOLDER_ID', folder.getId());
  return folder;
}

// Checks the first bytes, so a file only counts as a JPEG/PNG/WebP/HEIC/PDF if it really is one.
function sniffType(bytes) {
  const b = i => (bytes[i] + 256) % 256;
  const ascii = (from, n) => String.fromCharCode.apply(null, bytes.slice(from, from + n).map((x, i) => b(from + i)));
  if (bytes.length < 12) return '';
  if (b(0) === 0xFF && b(1) === 0xD8 && b(2) === 0xFF) return 'image/jpeg';
  if (b(0) === 0x89 && ascii(1, 3) === 'PNG') return 'image/png';
  if (ascii(0, 4) === '%PDF') return 'application/pdf';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image/webp';
  if (ascii(4, 4) === 'ftyp') return /^(heic|heix|hevc|hevx|heim|heis)$/.test(ascii(8, 4)) ? 'image/heic' : (/^(mif1|msf1)$/.test(ascii(8, 4)) ? 'image/heif' : '');
  return '';
}

// Called by index.html with { type: 'payment', name, phone, email, course, plan: 'full'|'installment', installment,
//   amount, currency, date: 'yyyy-mm-dd', note, lang, website, file: { name, type, data: <base64> } }.
function savePayment(d) {
  if (d.website) return json({ result: 'success' });   // hidden bot trap
  const name = String(d.name || '').trim().slice(0, 100);
  const phone = String(d.phone || '').trim().slice(0, 30);
  const course = String(d.course || '').trim().slice(0, 150);
  const plan = d.plan === 'installment' ? 'installment' : d.plan === 'full' ? 'full' : '';
  const inst = plan === 'installment' ? Math.round(Number(d.installment)) : 0;
  const amount = Math.round(Number(d.amount) * 100) / 100;
  const currency = PAYMENT_CURRENCIES.indexOf(d.currency) >= 0 ? d.currency : '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(d.date || '')) ? String(d.date) : '';
  if (name.length < 3 || !/^\+?[0-9\s-]{8,20}$/.test(phone) || !course || !plan || (plan === 'installment' && !(inst >= 1 && inst <= 12)) ||
      !(amount > 0 && amount < 10000000) || !currency || !date) return json({ result: 'error', error: 'invalid' });
  const f = d.file || {};
  let bytes;
  try { bytes = Utilities.base64Decode(String(f.data || '')); } catch (err) { return json({ result: 'error', error: 'bad_file' }); }
  if (!bytes.length) return json({ result: 'error', error: 'bad_file' });
  if (bytes.length > RECEIPT_MAX_BYTES) return json({ result: 'error', error: 'too_big' });
  const mime = sniffType(bytes);
  if (!mime) return json({ result: 'error', error: 'bad_file' });

  const cache = CacheService.getScriptCache();
  const minute = 'pm_' + Math.floor(Date.now() / 60000);   // flood guard: at most 15 receipts a minute
  const perMinute = Number(cache.get(minute) || 0);
  if (perMinute >= 15) return json({ result: 'error', error: 'busy' });
  cache.put(minute, String(perMinute + 1), 120);

  const now = new Date();
  const stamp = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd HHmm');
  const safe = v => String(v).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  const label = plan === 'installment' ? 'Installment ' + inst : 'Full';
  const fileName = stamp + ' – ' + safe(name) + ' – ' + safe(course.split(' | ').pop()) + ' – ' + label + '.' + RECEIPT_TYPES[mime];
  const file = getReceiptsFolder().createFile(Utilities.newBlob(bytes, mime, fileName));
  file.setDescription('Payment receipt sent from khatwacode.com by ' + name + ' (' + phone + ')');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    getPaymentsSheet().appendRow([now, clean(name), clean(phone), clean(String(d.email || '').trim().slice(0, 120)), clean(course),
      plan === 'installment' ? 'بالتقسيط | Installment' : 'كامل المبلغ | Paid in full', inst || '', amount, currency, date,
      file.getUrl(), file.getId(), clean(String(d.note || '').trim().slice(0, 1000)), 'Pending', '', d.lang === 'en' ? 'en' : 'ar']);
  } finally {
    lock.releaseLock();
  }
  if (NOTIFY_PAYMENTS) notifyPayment({ name: name, phone: phone, course: course, label: label, amount: amount, currency: currency, date: date, url: file.getUrl() });
  return json({ result: 'success' });
}

function listPayments() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PAYMENTS_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, PAYMENT_HEADERS.length).getValues();
  const tz = Session.getScriptTimeZone();
  const str = v => v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v == null ? '' : v);
  return values.map((r, i) => ({
    row: i + 2,
    ts: r[0] instanceof Date ? r[0].getTime() : 0,
    name: str(r[1]), phone: str(r[2]), email: str(r[3]), course: str(r[4]),
    plan: /Installment|تقسيط/.test(str(r[5])) ? 'installment' : 'full', installment: Number(r[6]) || 0,
    amount: Number(r[7]) || 0, currency: str(r[8]), date: str(r[9]), url: str(r[10]), hasFile: !!str(r[11]),
    note: str(r[12]), status: PAYMENT_STATUSES.indexOf(str(r[13])) >= 0 ? str(r[13]) : 'Pending', adminNotes: str(r[14]), lang: str(r[15])
  })).filter(x => x.ts).sort((a, b) => b.ts - a.ts);
}

// Dashboard: { action: 'payment', row, ts, status?, notes? } updates; { ..., remove: true } deletes the row and moves the receipt to the Drive bin.
function updatePayment(d) {
  if (d.status != null && PAYMENT_STATUSES.indexOf(d.status) < 0) return json({ result: 'error', error: 'Unknown status' });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getPaymentsSheet();
    const row = findRow(sheet, d.row, d.ts);
    if (!row) return json({ result: 'error', error: 'not_found' });
    if (d.remove) {
      const fileId = String(sheet.getRange(row, 12).getValue() || '');
      if (fileId) { try { DriveApp.getFileById(fileId).setTrashed(true); } catch (err) {} }
      sheet.deleteRow(row);
    } else {
      if (d.status != null) sheet.getRange(row, PAYMENT_COL.status).setValue(d.status);
      if (d.notes != null) sheet.getRange(row, PAYMENT_COL.notes).setValue(clean(d.notes));
    }
    return json({ result: 'success' });
  } finally {
    lock.releaseLock();
  }
}

// Dashboard: { action: 'receipt', row, ts } → the receipt file itself, so it can be shown without opening Drive.
function receiptFile(d) {
  const sheet = getPaymentsSheet();
  const row = findRow(sheet, d.row, d.ts);
  if (!row) return json({ result: 'error', error: 'not_found' });
  const fileId = String(sheet.getRange(row, 12).getValue() || '');
  if (!fileId) return json({ result: 'error', error: 'no_file' });
  let file;
  try { file = DriveApp.getFileById(fileId); } catch (err) { return json({ result: 'error', error: 'no_file' }); }
  const blob = file.getBlob();
  return json({ result: 'success', name: file.getName(), type: blob.getContentType(), url: file.getUrl(), data: Utilities.base64Encode(blob.getBytes()) });
}

function notifyPayment(p) {
  try {
    const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
    if (!to) return;
    const body = 'إيصال دفع جديد بانتظار التأكيد | New payment receipt to check\n\n' +
                 'Name: ' + p.name + '\nPhone: ' + p.phone + '\nCourse: ' + p.course + '\nPayment: ' + p.label +
                 '\nAmount: ' + p.amount + ' ' + p.currency + '\nTransfer date: ' + p.date +
                 '\n\nReceipt: ' + p.url + '\nConfirm it in the dashboard: https://khatwacode.com/admin.html';
    MailApp.sendEmail(to, 'إيصال دفع: ' + p.name + ' – ' + p.amount + ' ' + p.currency, body, { name: 'Khatwa Code' });
  } catch (err) {
    console.error('Payment email failed: ' + err);   // the payment is still saved
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
