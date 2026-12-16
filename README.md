# Khatwa Code (خطوة كود) website

Formerly "CodePath Academy". Renamed in November 2026 to avoid confusion with the US nonprofit CodePath (codepath.org). The repository name and GitHub Pages URL still say `codepath-academy`; rename the repository later if you want the URL to match.

A static, bilingual (Arabic RTL / English LTR) single-page website. The globe button in the header switches language and remembers the choice. No build step and no framework: one `index.html` file with inline CSS and JavaScript, plus `og-image.png` for social sharing.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole site: header, hero, instructor, courses, learning path, why us, student projects, FAQ, contact form, footer. |
| `brand/` | Logo and app icon (SVG and PNG, dark, light and transparent versions). |
| `og-image.png` | 1200×630 image shown when the link is shared on WhatsApp, X, LinkedIn, etc. |
| `admin.html` | Password-protected dashboard to read and manage registrations, visitors and reviews from the Google Sheet. |
| `google-apps-script.gs` | The Google Apps Script behind the form and the dashboard. |

## Editing content

Open `index.html` and scroll to the `<script>` block near the bottom. Everything editable is at the top of it:

- **`SITE`**: WhatsApp number, email, social links, instructor photo, form endpoint. Empty values are hidden automatically.
- **Language**: every text in the data below has `ar` and `en` versions. English for the fixed page text is in the `EN` object; the Arabic lives in the HTML itself. `SITE.defaultLang` sets the starting language.
- **`EXPERIENCE`, `APPS`, `SKILLS`**: the instructor's work history, published apps and skills, taken from the CV.
- **`COURSES`**: the four courses. Each has `duration`, `price`, `startDate` and `availability` fields. Leave them `""` to show "يُحدَّد لاحقاً", or fill them in (for example `duration: "8 أسابيع"`).
- **`PROJECTS`**: the student project gallery. These are currently clearly labelled illustrative examples. Replace them with real student work when available, and remove the yellow notice in the `#projects` section.
- **`FAQ`**: question and answer pairs.

The instructor text is in the `#about` section of the HTML. Keep it to verified facts only.

### Add the instructor photo and logo

1. Put the photo next to `index.html`, for example `assets/instructor.jpg` (around 800×1000 px, compressed JPG or WebP).
2. Set `instructorPhoto: "assets/instructor.jpg"` in `SITE`.
3. The logo mark is an inline SVG in the header and footer. To use the official logo instead, replace the two `<svg>` blocks inside `.brand` with `<img src="assets/logo.svg" alt="" width="40" height="40">`, and update the favicon `<link rel="icon">` in the `<head>`.

## Connecting the enquiry form to Google Sheets

Without a URL the form runs in **demo mode**: it validates the fields, says clearly that nothing was sent, and offers a WhatsApp button with the enquiry already written out.

To save every enquiry as a row in a Google Sheet:

1. Create a new Google Sheet (for example "Khatwa Code – Enquiries").
2. In the sheet, open **Extensions → Apps Script**.
3. Delete what is in `Code.gs`, paste the contents of [`google-apps-script.gs`](google-apps-script.gs), and click **Save**.
4. Click **Deploy → New deployment**, choose type **Web app**, set *Execute as* = **Me** and *Who has access* = **Anyone**, then **Deploy**. Approve the permissions Google asks for.
5. Copy the **Web app URL** (it ends in `/exec`) and set it in `index.html`:
   `googleSheetUrl: "https://script.google.com/macros/s/…/exec",`
6. Commit and push. The "Demo form" badge disappears and enquiries land in the **Enquiries** tab, with a timestamp.

**Email alerts:** the script emails the sheet owner for every new enquiry (set `NOTIFY_EMAIL` in the script to use another address). In Apps Script → Project Settings, tick *Show "appsscript.json"*, replace that file with [`appsscript.json`](appsscript.json) from this repo, then run `testNotify` once from the editor to approve the permissions.

If you change the script later, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.

## Registrations dashboard (`admin.html`)

A private page for reading and managing the registrations in the Google Sheet: totals, new-this-week, a by-course breakdown, a 30-day chart, search and filters, a detail panel with WhatsApp / call / email buttons, a status for each student (New, Contacted, Enrolled, Waitlist, Not interested), private notes, delete, and CSV export.

The page itself holds no data. It asks the Apps Script for the rows, and the script only answers when the admin password is right (20 wrong tries lock it for 15 minutes). The page is marked `noindex`.

**Set it up once:**

1. In the sheet, open **Extensions → Apps Script**, replace `Code.gs` with the new [`google-apps-script.gs`](google-apps-script.gs), and click **Save**.
2. **Project Settings (⚙️) → Script Properties → Add script property**: Property `ADMIN_PASSWORD`, Value a long password only you know (at least 12 characters). Save.
3. **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy.** The URL stays the same, so the website form keeps working.
4. Open `https://<your-site>/admin.html` (https://khatwacode.com/admin.html) and sign in with that password.

To change the password later, edit the script property; no redeploy needed. To point the dashboard at another Apps Script deployment, use the **Script link** button in its header: it tests the link before saving it. The dashboard also warns you when the website form (`googleSheetUrl` in index.html) sends to a different link than the dashboard reads from. The sheet gets the extra columns **Status**, **Notes** and **Payment plan** the first time the new script runs. Older rows show as *New*. Open `admin.html?demo` to try the dashboard with sample data.

## Prices and installments

`PRICES` in `index.html` (and `PRICE` in `admin.html`) hold the prices in US dollars: $30 per course and $100 for the Full Diploma. The form asks how the student wants to pay: in full, or in installments. Installment requests are saved in the sheet's **Payment plan** column, flagged in the dashboard, and mean you contact the student to agree the payment schedule.

### Website visitors

`index.html` tells the Apps Script each time someone opens the site, and the dashboard shows visitors today, this week, this month and all time, a 30-day chart, where visitors came from, phone vs computer, and how many registered. Each device gets a random id; no name, IP address or cookie is stored. A device is counted at most once every 30 minutes. The visits go to a **Visits** tab in the same sheet, created automatically.

Signing in to the dashboard stops counting your own visits on that device (you can switch it back on in the visitors panel). To see where visitors come from, add `?utm_source=instagram` (or `whatsapp`, `tiktok`, …) to links you share.

Needs the latest `google-apps-script.gs` deployed as a New version.

## Student projects section

Hidden for now. Set `showStudentProjects: true` in `SITE` to show it again once you have real student work.

## Deploying

Any static host works. The quickest options:

- **Netlify Drop**: drag the folder onto https://app.netlify.com/drop.
- **GitHub Pages**: push the folder to a repository, then Settings → Pages → deploy from the `main` branch.
- **Vercel / Cloudflare Pages**: import the repository; no build command, output directory is the root.

The site lives at **https://khatwacode.com** (domain registered at Namecheap). DNS: four A records for `@` to 185.199.108.153, .109.153, .110.153 and .111.153, and a CNAME for `www` to `gargorey.github.io`. The custom domain is set in the repository under Settings → Pages; the `CNAME` file records it.

After deploying, change `og:image` in the `<head>` to the full URL (for example `https://your-domain.com/og-image.png`), because social networks need an absolute link.

## Checked before delivery

- Desktop (1366px) and phone (390px) layouts, no horizontal scrolling
- RTL alignment with mixed Arabic and English terms
- Mobile menu, section navigation, course detail windows (`#course-<id>` links can be shared)
- Form validation errors and the demo-mode WhatsApp hand-off
- WhatsApp links point to https://wa.me/966531104828

## Ratings & reviews

Visitors can rate Khatwa Code from 1 to 5 stars and write a short review in the **آراء طلابنا / Reviews** section of `index.html`. Reviews are **moderated**: each new one is saved to a **Reviews** tab in the same sheet as *Pending*, you get an email, and it only appears on the website after you approve it.

- **Approve, hide or delete** reviews in the dashboard (`admin.html`), in the *Ratings & reviews* panel. Pending ones show first. You can also change the *Status* cell in the sheet to `Approved`, `Hidden` or `Pending`.
- The website shows the average rating, the number of reviews, a 5→1 star breakdown and the approved reviews (newest first, 6 at a time). It is updated within 5 minutes of a change (approving or hiding clears the cache straight away).
- Spam protection: moderation, a hidden "website" field that bots fill in (those reviews are silently dropped), length limits, and at most 20 new reviews a minute.
- Turn off the review emails with `NOTIFY_REVIEWS = false` at the top of the script.
- The section stays hidden until the Apps Script with reviews support is deployed, so nothing breaks before that. **After updating `google-apps-script.gs`, deploy a New version** (Deploy → Manage deployments → ✏️ Edit → New version → Deploy).

Open `admin.html?demo` to try the moderation panel with sample reviews. Don't add made-up reviews to the sheet: the site only shows what real students send.

## Payments and transfer receipts

Payments are recorded by the admin only, in `admin.html` (there is no payment form on the public site):

- **Record payment** (in the Payments panel, or in a student's registration drawer, which pre-fills name, phone, courses and the next installment): student, one or more courses (the total is shown; all four courses = diploma price), paid in full or installment 1 of 2 / 2 of 2 (installments are two equal halves), amount and currency, date, status (Confirmed or Pending check), notes, and an optional receipt photo or PDF (up to 8 MB; large photos are shrunk first).
- The Apps Script (`addPayment`, admin password required) checks the file really is a JPEG/PNG/WebP/HEIC/PDF, saves it **privately** in the Drive folder "Khatwa Code – Payment receipts", and adds a row to the **Payments** tab.
- The Payments panel lists payments (Pending / Confirmed / Rejected), shows receipts inline, lets you confirm, reject, add notes, delete, and message the student on WhatsApp. For USD payments it shows how much of the course price is paid and what's left; the registration drawer shows each student's total.
- After updating the script: paste `google-apps-script.gs`, run **setupPayments** once and allow Google Drive access, then Deploy → Manage deployments → ✏️ Edit → New version.

## Course lessons (`/courses/`)

`https://khatwacode.com/courses/` is the lesson viewer: pick a course, read it module by module, and mark each module (and the final project) as done. Progress is saved in the browser (`localStorage` key `kc-progress`), so it is per device.

- `courses/index.html`, `courses/courses.css`, `courses/courses.js`: the viewer (AR/EN interface, light/dark, presentation mode with `P` and larger text, `←`/`→` to move between modules).
- **One password per student:** in `admin.html` → **Course access**, give an *Enrolled* student a lessons password (generated, shown once, stored only as a hash in the sheet's **Course access** tab) and tick which courses they can open (filled in from their registration, Java edition when they chose Java). From there you can change their courses, make a new password, revoke/restore, or delete. Moving a registration out of *Enrolled* switches its password off automatically.
- **Admin / teacher:** signing in on `/courses/` with the dashboard's admin password (`ADMIN_PASSWORD`) opens every course. Wrong admin guesses count towards the dashboard's lock-out (20 tries, 15 minutes). Changing `ADMIN_PASSWORD` signs those devices out.
- **How the restriction works:** every course is committed only in encrypted form (`courses/data/*.enc`, `courses/img/**/*.enc`, AES-256-GCM) with **its own key**, derived from the `COURSE_KEY` script property (`HMAC-SHA256(COURSE_KEY, "khatwa-course:" + slug)`). The student signs in on `/courses/`; Apps Script checks the password and answers with the keys of that student's courses only, plus a token so the device stays signed in. Each visit re-checks the token, so a revoked or reset password, or a changed course list, takes effect on the student's next visit. `courses/lock.json` holds a check value per key so the page can tell a wrong `COURSE_KEY` apart from a wrong password.
- **Updating content:** keep the plain content outside the repo. Run `scripts/convert-courses.py PLAIN_DIR ...` on the .docx files, then `COURSE_KEY='…' python3 scripts/encrypt-courses.py PLAIN_DIR courses` with the same value as the script property, and commit `courses/`. Never commit `COURSE_KEY`.
- **Course PDFs ("Download course PDF" button):** after encrypting, run `npm i --no-save playwright pdf-lib` once, then `COURSE_KEY='…' node scripts/build-pdfs.js [slug ...]`. It prints the viewer's `#/<slug>/book` page to A4 with headless Chromium, adds page numbers and writes `courses/pdf/<slug>.enc`, encrypted with the course key, so only students given that course can download it. Rebuild a course's PDF whenever its content changes.
- Arabic course names and descriptions shown on the cards are in `META` at the top of `courses/courses.js`.
- After changing `courses.js` or `courses.css`, bump the `?v=` number on both in `courses/index.html`, so browsers don't keep the old file from their cache.
