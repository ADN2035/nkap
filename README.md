<div align="center">

<img src="icons/icon-192.png" width="96" height="96" alt="Nkap icon: six jars, filled to different levels">

# Nkap

**Know before you spend.**

A private budget app for your phone. Every income is split into six jars, everything is encrypted on your device, and a demanding copilot tells you, with numbers, whether you can afford something *before* you buy it.

[**Try it live**](https://adn2035.github.io/nkap/) · [Install on your phone](#install-it-on-your-phone) · [How it works](#how-it-works) · [Français](README.fr.md)

[![Tests](https://github.com/adn2035/nkap/actions/workflows/tests.yml/badge.svg)](https://github.com/adn2035/nkap/actions/workflows/tests.yml)
![No dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![No build step](https://img.shields.io/badge/build-none-brightgreen)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

</div>

<p align="center">
  <img src="docs/screenshots/payday-pouring-en.jpg" width="23%" alt="A $3,000 pay flowing into the six jars, one after the other">
  <img src="docs/screenshots/copilot-en.jpg" width="23%" alt="The copilot answering “I'd skip it.” to a $90 restaurant, with the numbers behind the verdict">
  <img src="docs/screenshots/jars-en.jpg" width="23%" alt="The Jars screen: what is left in each jar">
  <img src="docs/screenshots/today-fr-dark.jpg" width="23%" alt="The Today screen in French, in dark mode">
</p>

---

## Why Nkap

*Nkap* means “money” in Cameroon.

Most budgeting tools fail for the same reasons: they ask for discipline (a weekly review, monthly imports), they ask too many questions before you can start, and they show you what you spent *after* the money is gone. The real decision happens earlier, in the two seconds before you order food or buy a jacket.

Nkap is built around that moment:

- **Two taps to start.** Choose your split (or keep the proposed one), and you are in. No account, no form, no password.
- **One input box**, by text or voice: `$28 DoorDash`, `Got paid $1,500`, `Can I afford a $60 restaurant?`, `I have $1,243 in chequing`. It understands French and English.
- **A copilot that says no.** It judges every purchase against what is actually left in the right jar, after the charges still to come this month. It gives a verdict first, then the numbers, then a concrete alternative.
- **Nothing leaves your device.** No server, no account, no subscription, no tracking. Your budget is encrypted with AES-256 before it is ever written to disk.

### A proof of concept in responsible AI design

Nkap is a proof of concept by **[Alain Didier Noutchegueme](https://adn2035.github.io/Alain-Didier-Noutchegueme/)**, AI Strategic Consultant. It explores a question I often ask clients: *where should AI not be used?*

- **The numbers come from code, never from a model.** Every balance, daily allowance and verdict is computed by deterministic, tested rules (`js/logic/`). A language model can be wrong about arithmetic; a budget cannot.
- **Privacy by architecture, not by promise.** Bank statements are parsed on the device by a hand-written PDF reader. Nothing is uploaded. Only per-category totals are kept, and account numbers and people's names are stripped.
- **AI as an opt-in second opinion.** If you turn it on, Nkap prepares a short summary made only of numbers (no account names, no descriptions, no history). You read it, edit it, and paste it into Claude yourself, with your own subscription. No API key, no extra cost, nothing sent without you.

## Features

| | |
|---|---|
| **Six jars** | Every income is split right away: Necessities 55%, Security 10%, Financial freedom 10%, Education 10%, Fun 10%, Giving 5% (T. Harv Eker's method). Presets (“Build my safety net”, 50/30/20) and fine-tuning. An income can also go entirely to one jar: `Received $300 for my emergency fund`. |
| **The copilot** | Rules-based verdicts on the jar's *available* amount (balance − charges still due − yearly reserves): `Go for it.` / `I'd skip it.` / `Not this time.`, with the daily allowance left, the weight against your monthly savings, the 3rd restaurant of the week, and an alternative. |
| **Payday flow** | The signature moment: the pay visibly flows into the jars, one after the other. |
| **Fixed charges** | Rent, phone, subscriptions are counted automatically on their day, from the right jar. |
| **Yearly expenses** | Christmas, vacation, taxes: one twelfth is set aside every month, so nothing is “unexpected”. |
| **Goals** | Emergency fund, business, home down payment. Progress, estimated date at your pace, milestones at 25, 50, 75 and 100%. |
| **One question at a time** | When you open the app, at most one useful question: has your pay arrived? spent anything today? your Fun budget for the weekend? your real balance? |
| **Balance check** | Give your real balance in one sentence; Nkap shows the gap and turns it into forgotten spending (or income) in one tap. |
| **Bank statement import** | PDF or CSV, read on the device: regular income, recurring charges and subscriptions, monthly habits per category, and advice on your split. |
| **Two languages** | French and English, chosen from the device and switchable at any time. Amounts and dates follow the language (`1 234,56 $` / `$1,234.56`). |
| **Ten currencies** | CAD, EUR, USD, CHF, GBP, XOF, XAF, MAD, TND, HTG, guessed from the time zone. |
| **Works offline** | Installable on the home screen (PWA), with light and dark modes. |
| **Optional sync** | Your encrypted vault in *your own* Google Drive (see [setup](#optional-sync-with-google-drive)), or an encrypted backup file. |

## Install it on your phone

Nkap is a web app you install from the browser: there is no App Store or Play Store listing, and nothing to pay. Open **https://adn2035.github.io/nkap/** (or [your own copy](#host-your-own-copy)), then:

| Device | Steps |
|---|---|
| **iPhone / iPad** | Open the link in **Safari** → tap **Share** (the square with an arrow) → **Add to Home Screen** → **Add**. |
| **Android** | Open the link in **Chrome** → tap **⋮** → **Install app** (or **Add to Home screen**) → **Install**. |
| **Mac** | **Safari** (macOS 14+): **File → Add to Dock**. **Chrome / Edge**: click the install icon at the right of the address bar. |
| **Windows / Linux** | **Chrome / Edge**: click the install icon at the right of the address bar, or **⋮ → Install Nkap**. |

Nkap then opens full screen, like a native app, and works offline.

**Good to know**

- Your budget lives **in that browser, on that device**. Before you clear your browser data or change phones, open **Settings → Protect my budget** (password + recovery key), then **Export an encrypted backup**, or turn on Google Drive.
- To use the same budget on your phone and your computer: protect it, then use Google Drive sync, or export a backup on one device and choose **I already have a budget → Open a backup** on the other.
- **Voice input** uses the browser's dictation: it works in Chrome and Safari on recent phones, after you allow the microphone.

## Host your own copy

Nkap is static files (HTML, CSS, JavaScript). Any static host works; GitHub Pages is free and takes two minutes:

1. **Fork** this repository.
2. In your fork: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)` → **Save**.
3. After a minute, your copy is live at `https://<your-username>.github.io/nkap/`. Install it on your phone as above.

Nkap must be served over **HTTPS** (or from `localhost`): WebCrypto and the service worker are disabled on plain HTTP and on `file://`.

## Run it locally

No install, no build. You need Python 3 (preinstalled on macOS and most Linux) or Node.js.

```bash
git clone https://github.com/adn2035/nkap.git
```

```bash
cd nkap
```

```bash
python3 -m http.server 8790
```

Then open http://localhost:8790. (With Node instead: `npx serve -l 8790`.)

> A phone on the same Wi-Fi cannot use `http://<your-computer-ip>:8790`: browsers only allow encryption on HTTPS or `localhost`. To test on a phone, use your GitHub Pages copy.

### Run the tests

The logic (jars, copilot, parser, statement reader, encryption, languages) is pure JavaScript and runs under Node.js 22 or later, with no dependencies:

```bash
npm test
```

The tests use a fictional bank statement in `tests/fixtures/` (PDF, text and CSV versions). They also run on every push through GitHub Actions.

### Optional: sync with Google Drive

Drive sync is off until you add your own Google OAuth client ID (free, and not a secret):

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and enable the **Google Drive API**.
2. Configure the **OAuth consent screen** (External), with the single scope `https://www.googleapis.com/auth/drive.file`: Nkap only sees the file it creates.
3. Create an **OAuth client ID** of type *Web application*, with your site as an authorized JavaScript origin (`http://localhost:8790` for tests, `https://<your-username>.github.io` for your copy).
4. Paste it in `js/config.js`: `export const GOOGLE_CLIENT_ID = '…apps.googleusercontent.com';`

The vault stored in Drive is encrypted: Google cannot read it. Full guide (in French): [docs/google-drive.md](docs/google-drive.md).

## How it works

```
index.html ── js/main.js
                 │
   ui/      screens: Today, History, Jars, Settings, onboarding, statement import
   logic/   pure functions, tested under Node: budget, copilot, parser, proactive questions, statement
   data/    model, ledger, encrypted vault, Google Drive
   lib/     DOM helpers, formats, languages, IndexedDB, WebCrypto, PDF text extraction
```

- **No framework, no dependency, no build step.** Native ES modules: about 5,600 lines of JavaScript and 2,200 of CSS. The layers only depend downwards; `logic/` never touches the screen or the vault, which is what makes it testable.
- **One state object**, changed only through `vault.update(fn)`, which re-renders the current screen and saves an encrypted copy (writes are queued to keep their order).
- **The jar maths** (`js/logic/budget.js`): a pay period runs from payday to the day before the next one. *Available* = jar balance − fixed charges still due this period − yearly reserves. Income splits are frozen in each transaction, so changing your percentages never rewrites the past.
- **The copilot** (`js/logic/advisor.js`): `no` if the jar is empty, would go negative, or the purchase takes over 50% of what is available; `warn` above 20%, if the daily allowance would fall under 60% of normal, or on the 3rd restaurant, shopping or leisure purchase of the week. Its interface, `advise(state, snapshot, request) → { verdict, title, lines, suggestion }`, can take another advisor later.
- **The input parser** (`js/logic/parser.js`): amounts in every common format (`1 234,56`, `1,234.56`, `$28`, `28 $`), intent (expense, income, question, balance), category from about 440 French and English keywords, and it learns from your corrections.
- **The statement reader** (`js/lib/pdf.js`, `js/logic/statement.js`): a small PDF text extractor written from scratch (Flate streams, object streams, ToUnicode fonts, text positioning) groups text into lines and columns. Dates in French and English, debit or credit found from the running balance, then the column, the sign or keywords. Recurring charges = same merchant, stable amount, every month.
- **Languages** (`js/lib/i18n.js`): every displayed string is written in both languages where it is used, `L('Vas-y.', 'Go for it.')`, so a missing translation is impossible to miss.

### Privacy and security

| | |
|---|---|
| **Encryption** | One AES-GCM 256-bit data key encrypts the whole state. Only the last-modified date is in clear text. |
| **Without a password** (default) | The key is generated *non-extractable* and kept in IndexedDB: the bytes of the key cannot be read, even by the page. Clearing browser data loses the budget, and the app says so. |
| **With a password** | The data key is wrapped twice: by a key derived from your password (PBKDF2-SHA256, 600,000 iterations), and by a 160-bit recovery key (8 groups of 4 Crockford base32 characters) that you keep. Required before Drive sync, a backup or a statement import. |
| **Bank statements** | Read in memory, never uploaded, never stored. Card and account numbers are removed from descriptions; names in Interac e-Transfers are masked. Only per-category monthly totals are kept. |
| **Accounts** | Never an IBAN or account number: an account is a name, a type and a balance. |
| **Network** | A strict Content Security Policy only allows Google's sign-in and Drive endpoints, and only if you configure Drive. |
| **AI** | Off by default. When on, you see, edit and send the summary yourself. |

## Project structure

```
index.html              single page, strict CSP
manifest.webmanifest    home-screen install
sw.js                   offline support (network first, cache as fallback)
css/app.css             all the styles: light and dark, safe areas, reduced motion
icons/                  app icon (SVG + PNG 180/192/512)
js/                     the app (see “How it works”)
tests/                  Node tests and a fictional bank statement
docs/                   vision, editorial line, Google Drive guide (in French), screenshots
CLAUDE.md               architecture notes for AI-assisted development
```

## Design principles

- **One question per screen.** Today: *how much can I spend?* Jars: *where is my money?* History: *where did it go?* The copilot: *should I?*
- **Three taps at most** before you can use the app. Everything else is offered later, never required.
- **The number before the sentence.** Everyday words, short sentences, no guilt and no flattery, no exclamation marks.
- **Discreet signs of life.** Numbers that roll, text that shimmers while the copilot thinks, examples that scroll in the empty input, and one strong moment: the pay flowing into the jars.

The full editorial line (voice, words, proactivity, visual rules, in French and English) is in [docs/editorial.md](docs/editorial.md), and the product vision in [docs/vision.md](docs/vision.md) (both in French).

## Roadmap

- Real notifications, with generic messages only (never amounts).
- Shared couple projects: a common encrypted file, followed by one or both partners.
- Month-to-month comparisons from imported statements.
- More bank statement layouts.

## About

Designed and built by **[Alain Didier Noutchegueme](https://adn2035.github.io/Alain-Didier-Noutchegueme/)**, AI Strategic Consultant, as a proof of concept. Developed with AI pair programming (Claude Code): [CLAUDE.md](CLAUDE.md) is the brief the coding agent works from.

## License

[MIT](LICENSE) © 2026 Alain Didier Noutchegueme
