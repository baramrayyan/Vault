<div align="center">

<img src="./public/logo.png" alt="Vault logo" width="88" />

# Vault

**A personal finance & money‑tracking PWA — built by vibe coding with AI.**

[![Live App](https://img.shields.io/badge/demo-live-4caf50)](https://baramrayyan.github.io/Vault)
![Status](https://img.shields.io/badge/status-personal%20project-blue)
![Vibe Coded](https://img.shields.io/badge/built%20with-AI%20%2F%20vibe%20coding-ff69b4)

</div>

---

## About

Vault is a mobile‑first, installable web app (PWA) for tracking personal income, expenses, savings goals, debts, and side accounts — with real‑time sync via Firebase. It can also log Apple Pay payments automatically and show your balance on an iOS home‑screen widget.

> **Heads up:** this project was largely **"vibe coded"** — built by iterating with an AI coding assistant rather than a fully hand‑designed architecture. It works and is genuinely useful day‑to‑day, but it hasn't gone through a formal code review, test suite, or security audit. Treat it as a personal/portfolio project rather than production‑grade software.

## Try it

The live app has a demo account so you can look around without signing up. On the login screen, enter `demo` as the email. The demo account skips email verification.

## Features

### Core

- 📊 **Dashboard** — monthly income, expenses, and remaining balance at a glance
- ➕ **Transactions** — add/edit income, expenses, and savings entries with custom categories, plus a day picker for backdating
- 🎯 **Savings goals** — track progress toward a target amount, with goal completion history
- 💳 **Debt manager** — track money owed/owed to you, with a settled/history view
- 🏦 **Side accounts** — separate ledgers for side projects or secondary accounts
- 🧾 **Receipts** — generate a receipt/summary and export it as a PDF (`html2pdf.js`)
- 📈 **Stats** — visual breakdowns of spending and trends
- 💱 **Currency converter** — live rates from exchangerate-api.com, with built‑in fallback rates if the API is unreachable. The result can be applied straight into the transaction form.

### Automation

- 💳 **Apple Pay wallet sync** — an iOS Shortcut sends each Apple Pay tap straight to Firestore's REST API, so no server is needed and GitHub Pages hosting still works. Each user gets a long random wallet code. Anyone with the code can drop items into their inbox, and only the signed‑in owner can read and file them. Cards can be matched to side accounts, and amount parsing handles localized formats (`€12,34`, `1.234,56 €`, `$1,234.56`) and 3‑decimal currencies like JOD.
- 📱 **iOS widgets (Scriptable)** — Settings generates a private widget API link and a ready‑made [Scriptable](https://scriptable.app) script that shows your remaining balance for the month. The widget refreshes every 15 minutes.

### Account & customization

- 🔐 **Auth** — email/password sign‑up, login, and email verification via Firebase Auth. Sensitive actions (like creating a wallet link) ask for your password again.
- 👤 **Profile** — display name, profile picture with crop/resize, password change
- 🌗 **Preferences** — light/dark theme and currency, synced per user
- 🧩 **Customization** — rearrange the dashboard, choose what appears in the bottom tab bar, turn features on or off, and configure categories
- 📱 **PWA** — installable on mobile/desktop with offline app‑shell support (`vite-plugin-pwa`) and an in‑app install prompt

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | React 18 + Vite |
| Routing | React Router v6 |
| Backend / Data | Firebase (Auth + Firestore, real‑time listeners) |
| Icons | lucide-react |
| PDF export | html2pdf.js + canvg |
| Image cropping | react-avatar-editor |
| Sanitization | DOMPurify |
| PWA | vite-plugin-pwa |
| Hosting | GitHub Pages (`gh-pages`) |

## Getting Started

Requires a recent Node.js (18+) and npm.

```bash
# 1. Clone
git clone https://github.com/baramrayyan/Vault.git
cd Vault

# 2. Install dependencies
npm install

# 3. Configure Firebase (only if you want your own backend)
# src/firebase.js currently contains MY Firebase project's web config.
# To use your own, create a Firebase project with Auth (email/password)
# and Firestore enabled, then replace the values in src/firebase.js.

# 4. Run locally
npm run dev
```

`npm run dev` starts Vite with `--host`, so the dev server is reachable from other devices on your network (handy for testing the PWA on a phone).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server (exposed on the local network) |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run deploy` | `git add .`, commit as "Auto-deploy update", push to `main`, then build and publish to GitHub Pages |

> `deploy` commits **everything** in the working tree with a generic message, so check `git status` first. The actual publish step is the script named `test` (`npm run build && gh-pages -d dist`), which `deploy` calls.

## Deploying

The app is served from `https://baramrayyan.github.io/Vault/`, and `vite.config.js` sets the base path to `/Vault/`. If the repo is ever renamed, update the base path (or pass the `BASE_PATH` environment variable) and the `homepage` field in `package.json`, or assets will 404.

First‑time setup: Settings → Pages → deploy from the `gh-pages` branch, `/(root)`.

## Firebase & Security Notes

- The Firebase web config in `src/firebase.js` ships in the client bundle. That's normal for Firebase web apps and is **not** a secret. Real protection comes from **Firestore Security Rules** and Firebase Auth.
- Wallet sync and the widget API work by letting unauthenticated requests hit specific Firestore paths (`walletInbox/{code}/items` and `widgetApi/{uid}/tokens/{code}`). The long random code is the only gate, so the rules for those paths need to be tight: write‑only for the inbox, and reads limited to the signed‑in owner.
- In Firebase Console, add `baramrayyan.github.io` to Authentication → Authorized domains, and restrict the API key to your site's domains in Google Cloud Console.
- The wallet code and widget link are effectively passwords. Regenerate them if they leak.
- If you fork this, use your own Firebase project and rules. Don't point a fork at my project.

## Project Structure

```
src/
├── components/       # Screens & UI (Dashboard, Savings, DebtManager, Stats, WalletSync, etc.)
├── context/          # React context: AuthContext, FinanceContext (Firestore data + actions)
├── lib/
│   ├── walletSync.js         # Apple Pay inbox helpers: wallet codes, amount parsing, card matching
│   └── scriptableWidgets.js  # Generates the Scriptable widget scripts
├── firebase.js       # Firebase app init (Auth + Firestore)
├── App.jsx           # Routes + protected route (email verification gate)
└── main.jsx          # Entry point
```

## Naming note

The app is called **Vault**, but some internals still use the original name **FinVault** (the Firebase project `finvault-project`, the demo account email, and some CSS class prefixes). They're the same project.

## License

All rights reserved.
