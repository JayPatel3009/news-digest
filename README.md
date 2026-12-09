# 📰 The Daily Digest

> **AI-powered news briefing — built entirely with structured vibe coding using Gemini CLI agents.**

The Daily Digest fetches live headlines from the Currents news API, summarises and ranks them using Google's Gemini API, and delivers a personalised daily briefing tailored to your selected topics. The live app is at [compilednews.vercel.app](https://compilednews.vercel.app). API keys stay on the server. The briefing opens only after you sign in. Saved stories and reader choices are stored on the account in Postgres.

This project was built in a single afternoon as a live demo for a presentation on effective AI use in software development. Every agent session, architecture decision, bug, and honest moment is documented in [`BUILD_DIARY.md`](./BUILD_DIARY.md).

---

## 📸 What It Looks Like

```
┌─────────────────────────────────────────────────────┐
│  Daily Digest          Monday, 10 May 2026          │
│                                                     │
│  Topics:  [Technology ×]  [AI ×]                    │
│                                         [Refresh]   │
├─────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────┐    │
│  │  Executive Summary                          │    │
│  │  AI is reshaping software development       │    │
│  │  faster than expected, with major releases  │    │
│  │  from Google, OpenAI and Anthropic...       │    │
│  └─────────────────────────────────────────────┘    │
│                                                     │
│  AI reshapes software development         90%       │
│  ████████████████████░░░░  BBC News · 2h ago        │
│  AI Insight: Signals a fundamental shift...         │
│                                                     │
│  Google releases Gemini 2.5 Flash         85%       │
│  ████████████████░░░░░░░░  TechCrunch · 3h ago      │
│  AI Insight: The most capable model yet...          │
└─────────────────────────────────────────────────────┘
```

---

## ✨ Features

- **Built-in topics** — Technology, AI, Finance, Science, Health, Space, Climate, Politics, Culture, and Design. Click a chip to turn it on or off. At least one topic stays selected, so the last active chip cannot be turned off. Which of these ten are on is saved on the account and comes back at the next sign-in
- **Sign in** — opening the app goes to `/sign-in`. **Create account** is at `/sign-up`. The briefing at `/` and the profile at `/user-profile` stay closed until the session cookie is valid. A visit to any other address follows the same rule. Refreshing `/sign-in`, `/sign-up`, or `/user-profile` still loads the app
- **Profile** — the **Profile** link at the top of the briefing opens `/user-profile`. The page keeps the same newspaper frame and grows with the screen: one column on a phone, wider fields on a tablet, and two columns on a wide screen. **Back to briefing** returns to `/`
- **Account shelf** — which built-in topics are on, custom topics, saved stories, layout, appearance, time window, language, country, hidden publishers, audio speed, audio scope, and the previous page-1 URLs are saved to the account and come back on another browser. The speech voice stays on this computer, because that voice may not exist elsewhere. The first successful sign-in copies this browser's older local shelf once
- **Add Topic** — under **Your Focus**, click **+ Add Topic**, type a subject such as Robotics or Crypto, and press **Add**. The new chip is selected immediately. The next compile searches Currents for that label. Click the ✕ on a custom chip to remove it. Built-in topics cannot be deleted. You can keep up to 20 custom topics, each up to 80 characters
- **Time window** — **Today**, **3 days**, or **7 days**. The choice applies the next time you compile, and it is saved on the account
- **Language and country** — English, Spanish, French, German, Hindi, Portuguese, Japanese, or Chinese, and an optional country (United States, United Kingdom, Australia, New Zealand, Canada, India, or any country). These also apply on the next compile
- **AI curation** — Gemini reads, ranks, and summarises every article with a 0–100 relevance score and a one-sentence explanation of why it matters today
- **Executive briefing** — a short summary of the biggest stories, written by Gemini
- **Live headlines** — one Currents search per selected topic, in parallel. Each page shows up to 10 stories, and each headline links out to the publisher
- **What changed** — after a fresh compile of page 1, stories that were not in the previous page-1 briefing are marked **New**. The comparison is saved on the account
- **Search this briefing** — filters the stories on screen, including the saved shelf, without another news request. It matches the title, description, source, and AI insight
- **Saved stories** — **Save** on a card keeps that story on the account. **Saved Stories** then opens the full list, including stories from earlier pages and earlier briefings, not only the page you are looking at. Up to 100 bookmarks. Search filters that shelf too
- **Hide source** — on each card, **Hide source** removes every story from that publisher. A **Show {publisher}** chip then appears with the window, language, and country controls. Click that chip to bring the publisher back. Clicking it again hides the publisher once more. At most three stories from one publisher appear on a page. The hidden list is saved on the account
- **Related coverage** — stories that share a subject stay next to each other. Each card has its own **Deep Dive**
- **Deep dives** — **Explain simply**, **Counter-arguments**, or **Strategic impact**. The answer stays on the card until you close it
- **Audio briefing** — **Listen to Brief** reads the summary through the browser's Web Speech API. Switch between **Top 5** and **Full page**, pick **1x**, **1.25x**, or **1.5x**, and choose a voice the browser offers. Pause, resume, and stop are on the same control
- **Copy, share, email, and print** — **Copy Brief** puts Markdown on the clipboard, **Share** opens the browser share sheet, **Email** copies a plain-text version, and **Print** uses the browser print dialog with the controls hidden
- **Layouts** — **Classic** and **Newsprint** are on **Profile**, under Appearance. Classic is the stacked list. Newsprint is the wider newspaper layout. The choice is saved on the account
- **Shared actions** — Sign in, Create account, Profile, Sign out, Compile My Digest, Refresh Briefing, and Previous/Next use one pill button. The fill is gray, the hover is amber, and the cursor is a pointer. A busy action shows the amber spinner and ignores another click
- **Pages** — **Previous** and **Next** move through up to five pages. A page you already opened in this tab is reused from the session cache
- **Refresh** — **Refresh Briefing** compiles again for the topics, window, language, and country you have selected
- **Session caching** — the last generated digest is persisted to `sessionStorage`, so a page refresh restores the briefing without calling the APIs again
- **Loading and error states** — a status banner covers fetching, summarising, and failures. The loading sentence stays dark on the cream bar in both light and dark mode. A busy Gemini response says the AI is busy and is not retried in a loop. An error boundary catches a render crash
- **Accounts** — email and password, with the session kept in an HttpOnly cookie. Passwords are at least 8 characters. On **Profile** you can change the display name, switch **Light**, **Dark**, or **Match system**, change the password with the current one, or delete the account. Deleting the account also deletes the saved shelf. There is no email verification and no password-reset mail. API keys stay on the server and are never stored on the account
- **One local process** — `npm run dev` or `npm run preview` runs the UI and the API routes together. Production uses the same handlers as Vercel functions

---

## 🛠️ Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| Frontend | React 19 + TypeScript | Strict mode, verbatimModuleSyntax enabled |
| Build tool | Vite | Dev server on localhost:5173. `vite-api-plugin.ts` serves `/api/*` locally |
| Hosting | Vercel | Production UI plus the same `/api` routes as serverless functions. Live at [compilednews.vercel.app](https://compilednews.vercel.app) |
| Styling | Tailwind CSS v4 | `@tailwindcss/vite` plugin — no config file needed |
| AI | Google Generative AI SDK | Model: `gemini-2.5-flash-lite`, called on the server |
| News data | Currents | Free tier — 250 req/day, production use allowed with attribution |
| Routing | React Router | `/` is the briefing. `/sign-in` and `/sign-up` are the account pages. `/user-profile` holds the reader preferences |
| Auth | Better Auth | Email and password. The session is an HttpOnly cookie |
| Database | Neon Postgres | Accounts and the saved shelf. Connected through the Vercel Marketplace free plan |
| State | Zustand | Digest, topics, and the account shelf while you are signed in |
| Testing | Vitest + React Testing Library | Colocated test files |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v22 or higher — check with `node --version`
- **Currents API key** — free account at [currentsapi.services](https://currentsapi.services/en/docs/). The free tier allows 250 requests per day and can be used in a production app. Show attribution and link each story back to the publisher
- **Gemini API key** — free at [aistudio.google.com/apikey](https://aistudio.google.com/apikey). When creating the key, select **Create a new project** to ensure the free tier quota is active. If you use an existing Google Cloud project with billing restrictions, you may receive a `limit: 0` quota error

> **⚠️ Region note:** If you are in New Zealand or Australia, the Gemini API free tier may require billing to be enabled on your Google Cloud project even for zero-cost usage. Linking a credit card unblocks the quota — you will not be charged within free tier limits.

> **⚠️ Currents and AI summaries:** Currents allows displaying a title, a short description, and a link to the original article. Their terms say customer-facing AI summaries are not included by default and may need separate permission. This app summarises those short snippets and always links out to the publisher.

---

### 1. Clone and install

```bash
git clone https://github.com/JayPatel3009/news-digest.git
cd news-digest
npm install
```

---

### 2. Set up environment variables

Copy the example file and fill in your real keys:

```bash
cp .env.example .env.local
```

Open `.env.local` and set these names:

```env
CURRENTS_API_KEY=your_currents_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
DATABASE_URL=postgres://user:password@host/neondb?sslmode=require
BETTER_AUTH_SECRET=replace-with-a-long-random-string
```

`CURRENTS_API_KEY` and `GEMINI_API_KEY` are required for the briefing. `DATABASE_URL` is the Neon connection string, and `BETTER_AUTH_SECRET` signs the session cookie. A `VITE_` prefix is not used. `VITE_CURRENTS_API_KEY`, `VITE_GEMINI_API_KEY`, and `VITE_NEWS_API_KEY` are ignored, and `npm run dev` will not start while the Currents and Gemini names are missing. If an older file still has the `VITE_` prefix, drop it from the Currents and Gemini lines and delete the news line.

Create the account tables once the database URL is set:

```bash
npm run migrate
```

A `VERCEL_OIDC_TOKEN` left by the Vercel CLI can stay. The app does not read it.

`npm run dev` and `npm run preview` refuse to start when either news key is missing. `npm run build` still runs, so a hosted build can inject the keys afterwards. On Vercel, set `CURRENTS_API_KEY`, `GEMINI_API_KEY`, `DATABASE_URL`, and `BETTER_AUTH_SECRET` for Production, Preview, and Development. Without `DATABASE_URL`, the briefing routes still run and the account pages say that accounts are unavailable.

`npm run dev` and `npm run preview` trust certificates in the operating-system store, so a corporate proxy whose root is already installed in Windows or macOS works without extra setup. Set `ALLOW_INSECURE_TLS=true` only when those checks still fail. Leave it unset everywhere else.

> Never commit `.env.local` — it is already in `.gitignore`.

---

### 3. Start the development server

```bash
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173) in your browser. The address moves to `/sign-in`. Create an account at `/sign-up`, or sign in. The password needs at least 8 characters.

After sign-in you land on `/`. Select one or more topics. To follow something that is not in the built-in list, click **+ Add Topic**, type the subject, and press **Add**. Then click **Compile My Digest**. **Profile** at the top opens `/user-profile`, where you can change your name, appearance, topics, and password, or sign out. While sign-in, sign-up, a profile save, or sign-out is working, the button shows the amber spinner.

---

### 4. Run tests

```bash
npm run test
```

---

### 5. Build for production

```bash
npm run build
npm run preview
```

`npm run preview` serves the built app and the same `/api` routes, so keys stay on the server. Uploading the `dist/` folder to a static host by itself will not serve those routes. The production app is deployed on Vercel, which runs the UI and the API functions together. `npm run build` writes `api/news.js`, `api/summarise.js`, `api/deep-dive.js`, `api/health.js`, `api/shelf.js`, and `api/auth/[...all].js`, and those files are committed so Vercel can route `/api`. On Vercel, set `CURRENTS_API_KEY`, `GEMINI_API_KEY`, `DATABASE_URL`, and `BETTER_AUTH_SECRET`. Names that start with `VITE_` are ignored. `vercel.json` rewrites page addresses such as `/sign-in` to `index.html` and leaves `/api` alone.

> See [Known Limitations](#-known-limitations) before deploying.

---

## 🧠 How It Works

### Flow overview

```
Open the app
       │
       ▼
/sign-in or /sign-up            ← Better Auth, session cookie
       │
       ▼
Load the account shelf          ← POST /api/shelf copies this browser once
       │
       ▼
User selects topics, window, language, and country
       │
       ▼
NewsAdapter.fetchArticles()     ← one call per topic, in parallel
       │                         ← browser calls GET /api/news
       ▼
Server API                      ← Vite plugin locally, Vercel functions in production
       │
       ▼
Deduplicate by URL              ← browser-side, before any AI call
       │
       ▼
GeminiAdapter.summarise()       ← POST /api/summarise (Gemini on the server)
       │
       ▼
Build Digest object             ← typed, scored, sorted by relevance
       │
       ▼
Local view                      ← hide sources, cap three per publisher,
       │                         ← search, mark New
       ▼
Render + persist                ← sessionStorage keeps the open briefing
       │                         ← the shelf is saved back to the account
```

Articles start in **relevance score** order, highest first. Currents supplies a pool for the window you picked (today, 3 days, or 7 days). Gemini scores that pool from 0 to 100. **Hide source** removes that publisher from the page without changing the stored scores. Click **Show {publisher}** above the briefing to put those stories back. A newer story does not jump ahead of a more important one.

### Key architectural decisions

**API keys stay on the server** — the browser calls `/api/news`, `/api/summarise`, `/api/deep-dive`, `/api/shelf`, and `/api/auth`. Locally, `vite-api-plugin.ts` handles those routes during `npm run dev` and `npm run preview`. In production, Vercel runs the same handlers from `server/routes/` as functions. See [ADR-008](./DECISIONS.md) and [ADR-010](./DECISIONS.md).

**The shelf follows the account** — bookmarks, the selected built-in topics, custom topics, layout, appearance, and the other reader choices are one row in Postgres, scoped to the signed-in user. The open briefing stays in `sessionStorage`. The speech voice stays in `localStorage`. Appearance is **Light**, **Dark**, or **Match system**.

**Domain types first** — `src/domain/index.ts` was the first file written. All adapters, hooks, and components import from it. TypeScript enforces correctness across every layer — four agent mistakes were caught at compile time rather than runtime because of this.

**Deduplication before Gemini** — multiple topics can return the same article. Filtering duplicates by URL in `useDigest.ts` before the Gemini call saves tokens, improves summary coherence, and keeps costs down.

**JSON fence stripping** — Gemini sometimes wraps JSON responses in backtick code fences. The server handler in `src/server/digestApi.ts` strips these before parsing. This was a real bug discovered during the build — see [BUILD_DIARY.md](./BUILD_DIARY.md) for the full entry.

---

## 📁 Project Structure

```
news-digest/
│
├── GEMINI.md               # Agent memory — tech stack, domain model, coding rules
├── AGENTS.md               # Role definitions and folder ownership per agent
├── TASKS.md                # Sprint board with completion status
├── DECISIONS.md            # Architecture decision records with rationale
├── BUILD_DIARY.md          # Real-time build log — what happened, what broke, final stats
│
├── .env.example            # Environment variable template
├── .env.local              # Your real keys — never committed
├── vite.config.ts          # Vite config (no test config — see vitest.config.ts)
├── vite-api-plugin.ts      # Local server routes for news, summaries, auth, and the shelf
├── vercel.json             # Vite build, security headers, and the sign-in page rewrite
├── scripts/bundle-api.mjs  # Bundles server/routes into api/*.js, which are committed for Vercel
├── scripts/migrate-auth.mjs # Creates the Better Auth tables and the reader shelf
├── server/                 # Auth, Neon shelf, and the Vercel route sources
├── server/routes/          # /api/news, /api/summarise, /api/deep-dive, /api/shelf, /api/auth
├── vitest.config.ts        # Vitest config (separate from Vite in this setup)
├── tsconfig.json
│
└── src/
    ├── domain/
    │   └── index.ts        # ← All TypeScript interfaces live here. Read this first.
    │
    ├── adapters/
    │   ├── NewsAdapter.ts          # Calls GET /api/news, maps response to Article[]
    │   ├── NewsAdapter.test.ts
    │   ├── GeminiAdapter.ts        # Calls /api/summarise and /api/deep-dive
    │   └── GeminiAdapter.test.ts
    │
    ├── auth-client.ts              # Same-origin Better Auth client
    ├── hooks/
    │   ├── useTopics.ts            # Topic toggle, Add Topic, and last-active guard
    │   ├── useDigest.ts            # Orchestrates the full fetch → summarise flow
    │   ├── useAccountSync.ts       # Loads the shelf after sign-in and saves changes
    │   ├── useDeepDive.ts          # On-demand ELI5, counter, and impact answers
    │   ├── useAudioBriefing.ts     # Web Speech playback, speed, and voice
    │   └── useNewsprintColumns.ts  # Column count for the newsprint layout
    │
    ├── store/
    │   └── digestStore.ts          # Zustand store — topics, digest, bookmarks, preferences
    │
    ├── components/
    │   ├── AuthGate/               # /sign-in and /sign-up
    │   ├── AccountBar/             # Signed-in email and the Profile link
    │   ├── ProfilePage/            # /user-profile
    │   ├── AccountPanel/           # Name, appearance, topics, password, and sign out
    │   ├── Button/                 # Shared pill button and busy spinner
    │   ├── Spinner/                # Amber loading mark
    │   ├── TopicSelector/          # Built-in chips and the + Add Topic control
    │   ├── BriefingControls/       # Window, language, country, search, hidden sources
    │   ├── DigestHeader/           # Date, audio, copy/share/email/print, saved shelf, refresh
    │   ├── SavedShelf/             # Bookmarks from any page, not only the current one
    │   ├── ExecutiveSummary/       # Amber blockquote with skeleton loading state
    │   ├── ArticleCard/            # Score, New badge, source controls, bookmark, deep dive
    │   ├── LayoutToggle/           # Classic and Newsprint
    │   ├── Pagination/             # Previous and next, up to five pages
    │   ├── StatusBanner/           # Loading and error message display
    │   └── ScoreBar/               # Relevance score bar (0–100)
    │
    ├── server/
    │   ├── digestApi.ts            # Shared Currents and Gemini handlers
    │   ├── functionHttp.ts         # Request helpers for the Vercel functions
    │   └── requestLimits.ts        # Input caps, per-IP limits, and the news cache
    │
    ├── utils/
    │   ├── hashUrl.ts              # Generates stable Article.id from URL
    │   ├── relativeTime.ts         # "2 hours ago" formatting
    │   ├── sanitizeUrl.ts          # Allows only http(s) article links
    │   ├── exportBriefing.ts       # Markdown, plain-text email, and share
    │   ├── mapCurrentsNews.ts      # Maps Currents search results to Article fields
    │   ├── presentStories.ts       # Search, source cap, local ranking, story clusters
    │   ├── readerPreferences.ts    # Window, language, theme, topics, audio, previous URLs
    │   ├── builtinTopics.ts        # Built-in topic catalogue and the saved selection
    │   ├── applyTheme.ts           # Paints light, dark, or the system setting
    │   ├── accountProfile.ts       # Display name and password length checks
    │   ├── accountShelf.ts         # Account shelf shape and the one-time local copy
    │   ├── geminiModel.ts          # Pinned model name and outbound timeouts
    │   └── relevanceScore.ts       # Clamps a model score to 0–100
    │
    ├── ErrorBoundary.tsx
    ├── App.tsx
    ├── main.tsx                    # Browser router around the app
    └── index.css                   # Tailwind plus the pointer cursor on buttons
```

---

## 🗂️ Workspace Files

This project was built using **structured vibe coding** — an approach where AI agents are given scoped responsibilities, persistent context via workspace files, and clear boundaries between roles.

| File | Purpose |
|---|---|
| [`GEMINI.md`](./GEMINI.md) | The agent's brain — read automatically by Gemini CLI on every session |
| [`AGENTS.md`](./AGENTS.md) | Defines 4 specialist agents: Architect, Data Layer, Frontend, QA |
| [`TASKS.md`](./TASKS.md) | Sprint board — every task tracked as `[ ]` or `[x]` |
| [`DECISIONS.md`](./DECISIONS.md) | Architecture decision log — every major choice with its reason |
| [`BUILD_DIARY.md`](./BUILD_DIARY.md) | Honest real-time build log written by the developer, not the agents |

These files are not documentation added after the fact. They were written **before any code**, and every agent session read them before producing output. This is the core technique that makes multi-session AI coding coherent.

---

## 🤖 Agent Sessions

The application was built across 6 sequential Gemini CLI sessions:

| Session | Agent | Tasks completed |
|---|---|---|
| 1 | Architect | Domain types, .env.example, scaffold verification |
| 2 | Data Layer | NewsAdapter, GeminiAdapter, hashUrl, relativeTime |
| 3 | Frontend | Zustand store, useTopics, useDigest |
| 4 | Frontend | All UI components, App shell, ErrorBoundary |
| 5 | QA | Type audit, JSDoc audit, adapter tests, manual checklist |
| 6 | Frontend | Demo polish, animation, end-to-end verification |

Each session was followed by a commit tagged `[gemini-cli]`. The full prompt used for each session is documented in [`TASKS.md`](./TASKS.md).

---

## ⚠️ Known Limitations

### The API runs on the server, not in the browser

`CURRENTS_API_KEY` and `GEMINI_API_KEY` are read by the server. They are not bundled into client JavaScript. Names that start with `VITE_` are ignored, because Vite can inline any `VITE_` value that client code references.

A static host that only serves `dist/` has no `/api` routes. Use `npm run preview`, or deploy to Vercel with the bundled files in `api/` so `/api/news`, `/api/summarise`, `/api/deep-dive`, `/api/health`, `/api/shelf`, and `/api/auth` are served with the UI. The live deployment is [compilednews.vercel.app](https://compilednews.vercel.app). `/sign-in`, `/sign-up`, and `/user-profile` need the rewrite in `vercel.json`, or a refresh of those addresses will 404.

`GET /api/health` returns `{ "status": "ok" }` when both keys are present and `{ "status": "not_configured" }` when they are not. It does not call Currents or Gemini, and it does not name the missing key.

### Rate limits

The three briefing routes are an open proxy to paid quotas. Each server instance keeps a short per-IP limit and a five-minute cache of Currents pages. That cache does not survive a new instance.

On Vercel, add a firewall rate limit as well. `vercel.json` can deny or challenge traffic, but a `rate_limit` action is staged with the CLI. From the linked project:

```bash
vercel firewall rules add "Throttle digest API" \
  --condition '{"type":"path","op":"pre","value":"/api"}' \
  --action rate_limit \
  --rate-limit-window 60 \
  --rate-limit-requests 60 \
  --rate-limit-keys ip \
  --rate-limit-action rate_limit \
  --yes
vercel firewall publish
```

Start with `--rate-limit-action log` if you want to watch real traffic before returning 429s. Publish only after you have reviewed the staged rule. Do not add `Access-Control-Allow-Origin` to these routes.

Each API response is a one-line JSON log with the route, status, latency, and counts. The log does not include the query, the article text, or the keys.

### Currents free tier

The free plan allows 250 requests per day, 20 results per request, and a 7-day search window. This app asks for up to 10 articles per topic. **Today**, **3 days**, and **7 days** all stay inside that window. Language and country are sent with the news request. Exceeding the daily cap returns HTTP 429.

Currents requires attribution and a link to the original publisher. Do not store a permanent archive of article text. Customer-facing AI summaries may need separate permission from Currents.

### Gemini free tier by region

The Gemini API free tier is not uniformly available in all regions. If you receive a `limit: 0` quota error, link a billing account to your Google Cloud project — you will not be charged within free tier usage limits, but the billing link is required to unlock the quota in some regions.

### What is remembered

The open briefing is stored in `sessionStorage` and clears when the tab closes. After sign-in, the account keeps:

- which built-in topics are selected
- custom topics from **+ Add Topic**
- saved stories
- the Classic or Newsprint layout, chosen on Profile
- appearance: **Light**, **Dark**, or **Match system**
- the time window, language, country, and hidden publishers
- audio speed and Top 5 or Full page
- the URLs from the previous page-1 briefing, used for the **New** marker

The speech voice stays in `localStorage` on this computer. An older local shelf is copied into the account on the first sign-in from that browser, and later sign-ins do not overwrite the account with it.

Changing the window, language, or country does not reload the briefing by itself. Compile or refresh to apply them. Search, hide source, and the saved shelf change only what is on screen.

### Accounts

Sign-in and sign-up need `DATABASE_URL` and `BETTER_AUTH_SECRET`, and `npm run migrate` must have created the tables. The session cookie is HttpOnly and stays on this site. Email addresses are not verified, and there is no mailed password reset. A password change on **Profile** needs the current password. Deleting the account asks for that password again and removes the shelf with the user. Sign-up, sign-in, password changes, account deletion, and shelf saves are limited per minute on the server.

---

## 🏗️ How This Was Built

This application was built using **Gemini CLI** as the coding agent and a structured multi-agent workflow documented in the workspace files above.

**Build stats:**

- Total build time: 3 hours 37 minutes (including 38 minutes of environment setup)
- Lines written by agents: ~1,250
- Lines written personally: 47
- TypeScript errors caught at compile time: 4
- Agent sessions: 6

The complete story — including every bug, every fix, and every moment that went wrong — is in [`BUILD_DIARY.md`](./BUILD_DIARY.md).

---

## 📄 License

MIT — see [`LICENSE`](./LICENSE) for details.

---

## 🙏 Built With

- [Gemini CLI](https://github.com/google-gemini/gemini-cli) — open source AI coding agent (Apache 2.0)
- [Currents](https://currentsapi.services/) — real-time news headlines
- [Google Gemini](https://ai.google.dev) — AI summarisation
- [React](https://react.dev) + [TypeScript](https://typescriptlang.org) + [Vite](https://vitejs.dev)
- [Tailwind CSS v4](https://tailwindcss.com) + [Zustand](https://zustand-demo.pmnd.rs)
- [Better Auth](https://www.better-auth.com) + [Neon](https://neon.tech) on Vercel
- [React Router](https://reactrouter.com)
