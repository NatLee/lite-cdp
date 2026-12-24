English | [繁體中文](README.zh_tw.md)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/cover-dark.svg">
    <img src="docs/images/cover.svg" alt="Lite CDP Signal Console: see how data and identity connect" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/NatLee/lite-cdp/actions/workflows/ci.yml"><img src="https://github.com/NatLee/lite-cdp/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/backend-Rust%20%2B%20axum-b7410e" alt="Rust + axum">
  <img src="https://img.shields.io/badge/frontend-React%20%2B%20Tailwind-596d00" alt="React + Tailwind">
  <img src="https://img.shields.io/badge/docker-nginx%20%2B%20API-2496ed" alt="Docker">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT">
</p>

Web analytics tells you how many people came this month. Marketing and sales usually want to know something else: **who** looked at the pricing page three times without leaving their details, whether the people who bought coffee beans last month have been back, and who put something in the cart and never checked out.

Lite CDP is a small customer data platform you host yourself. Each website has its own collection settings that decide when recording is allowed and what is collected. After a visitor logs in, your site passes a stable `user_id` explicitly, and that browser's anonymous history is attached to the member; identity is never guessed from IP addresses, browser characteristics or an LLM. From there you label people with rules, combine labels and conditions into lists, and export them as CSV for email or ad campaigns.

One Docker Compose file starts an nginx frontend and an internal Rust API, with data stored in SQLite. The data stays on your own machine.

> The interface is in Traditional Chinese. Screenshots show the original labels; this document gives the English meaning wherever you need it to follow along.

## Tour

Signal Console answers three questions: **what was sent in, why two records are considered the same person, and which events actually arrived**. Light mode is light end to end: a white header and navigation, a white journey chart with a deep-olive route and lime highlights, and soft olive tints for the install status bar and the sign-in story. Dark mode keeps the graphite look. The site switcher and navigation stay at the top, leaving the full width for lists, identities and behaviour timelines. Every screen below comes from an isolated, fictional demo (`lite-cdp demo`), and every number is computed by the API. Light, dark and mobile views share one set of colour and spacing tokens.

### Overview: start from a single visit

Four metric cards open the page: total visitors, then visitors, pageviews and recognised members for the last 7 days. The journey chart below them lists the six most recent visitors. Pick one, then pick a visit: the latest 50 events are grouped by the `session_id` that was actually recorded, and pageviews, interactions and identifications are laid out as one event path. Click a node to see its time, page, referrer and properties. Nodes are evenly spaced to show order, not duration, and because data may span several pages the screen says so when a visit may be incomplete.

![Overview (總覽): metric cards, journey chart, daily traffic and current identity distribution](docs/images/screenshot-overview-light.png)

Below the chart are the daily curve and the return grid:

- **Daily signal** (每日訊號): switch between pageviews and daily visitors, then click the chart or drag the date axis to read a single day; it works from the keyboard too. Daily visitors are de-duplicated per day, so the daily figures cannot be summed into a total for the period.
- **Return grid** (回訪座標): identified members and anonymous visitors, split by last visit into within 7 days, 7–30 days and more than 30 days. Each person sits in exactly one cell and percentages use all visitors of the site as the denominator. Click a cell to open the list with the same filters. This is the current distribution, not a conversion rate.

![Journey chart detail: a customer journey grouped by real sessions](docs/images/screenshot-journey-light.png)

### People and individual journeys

The people list (名單) can be filtered by search, identity, label, segment and recent activity, and the result exports straight to CSV. One export holds at most 50,000 people; when more match, the page says so and suggests splitting the list. On phones the secondary columns collapse and labels move under the name, so there is no sideways scrolling.

![People list (名單)](docs/images/screenshot-people-light.png)

A person's page opens with how recently and how often they came. The journey chart switches between visits and event types, with the event-by-event record and "load earlier events" below it; identity, labels, top pages, referrers and devices sit beside it. Administrators can delete a person's entire data from here.

![Individual journey](docs/images/screenshot-person-light.png)

### Pages, labels and segments

Pages (頁面) lists visitors and views for each path, along with the labels a visitor earns by viewing it. You can create a label directly from any row.

![Pages (頁面)](docs/images/screenshot-pages-light.png)

Labels (標籤) use rules to describe "people who did something": viewed pages under a path, a URL or title containing certain words, or a named event, with an optional minimum number of matches. Change a rule and existing data is recalculated.

![Labels (標籤)](docs/images/screenshot-labels-light.png)

Segments (分群) combine labels, referrer, email, recency and page count into a list, organised into three groups: match all, match at least one, and match none. The panel on the right updates the matching count and a sample as you edit; when the audience is "everyone" (所有人) you need at least one condition before it starts counting. A saved segment always shows the current result when you open it.

![Segment list (分群)](docs/images/screenshot-segments-light.png)
![Segment editor with live preview](docs/images/screenshot-segment-light.png)

### Install and settings: look first, then collect

The page (安裝與設定) has one tab per task, and opens on the snippet to paste into your site. HTML, React/Vite, Next.js, Vue/Vite, Nuxt 3/4 and GTM each have an example with lifecycle notes. A form with changes you have not saved is marked 未儲存 (unsaved), keeps them while you switch tabs or save another form, and asks before you leave the page.

![Install and settings (安裝與設定)](docs/images/screenshot-install-light.png)
![Framework installation and the consent/login lifecycle guide](docs/images/signal-install-light.png)

Under 採集政策 (Collection policy) each site configures consent, DNT, automatic pageview/click/scroll capture, SPA mode, query and referrer cleanup, ignored regions, the traits allowlist and identity policy. A minimum-collection preset is one click away; nothing applies until you press save. Administrators also get 網站設定 (Site settings) for the allowed origins, who can see the site, the tracking key and deletion.

The identity simulator under 身分演練 (Identity lab) walks through a return visit, cross-device login, logout, cleared storage, refused consent and a duplicate installation. Change the input on the left, read the outgoing payload in the middle, and see the identity match on the right. Everything stays in the local demonstration; nothing is written to analytics.

![Identity simulator: two browsers merge after explicitly sending the same member ID](docs/images/signal-identity-light.png)

Before collecting for real, you can also create a 15-minute installation test code, load the test snippet on the tracked site, and come back to inspect the collector's receipt. The receipt shows the cleaned event, its origin and the identity-signature status, and **does not create a person or add to view counts**. Steps and troubleshooting are in [installation receipt](docs/tracking.md#real-installation-receipt).

[Illustrated walkthrough and integration guide](docs/tracking.md#illustrated-walkthrough) · [Verification and how to re-capture](docs/signal-console-verification.md)

### Connections and account settings

Connections (連線與存取) links GitHub/Google, creates and revokes API keys, manages OAuth application grants, and reconciles usage against real requests. When the deployment has no provider credentials configured, the link buttons are disabled and say why. Details are in [Account linking, OAuth, API and MCP](#account-linking-oauth-api-and-mcp) below.

![Connections (連線與存取)](docs/images/screenshot-connections-light.png)

Account settings (帳號設定) covers your profile and password; administrators can also add accounts and choose how registration and review work.

![Account settings (帳號設定)](docs/images/screenshot-settings-light.png)

### Sign-in, dark mode and mobile

![Sign-in page](docs/images/screenshot-login-light.png)

Dark mode gives the same tokens dark values: a graphite base, lighter card surfaces and a lime accent. In both themes body and secondary text meet WCAG AA contrast, checked on every screen at 1440 and 390 px.

![Overview in dark mode](docs/images/screenshot-overview-dark.png)
![People list in dark mode](docs/images/screenshot-people-dark.png)
![Journey chart detail in dark mode](docs/images/screenshot-journey-dark.png)

At 390px wide the page never scrolls sideways: navigation folds into a menu, the people, page and label lists turn into stacked rows, and only the journey chart scrolls horizontally inside its own panel.

<p>
  <img src="docs/images/screenshot-mobile.png" alt="Overview on mobile" width="300">
  <img src="docs/images/screenshot-people-mobile.png" alt="People list on mobile" width="300">
</p>

## Features

- **One line to install**: optional automatic pageview, click and scroll-depth capture, with history, hash and manual SPA modes. The tracker sets no cookies and loads no third-party code.
- **Recognise anonymous visitors**: a stable, site-scoped `user_id` connects multiple devices; legacy email-only identify stays compatible and can be turned off. Different member IDs are never merged because they share an email.
- **Journey chart and personal timeline**: which pages, from where, on what device, which events, one section per visit.
- **Labels and segments**: rule-based labels are recalculated retroactively; segments preview their size live and always return the current result.
- **Return grid and daily signal**: see at a glance how active members and anonymous visitors are, and how traffic moves day by day.
- **CSV export**: lists and segments both export, honouring identity, recency, search, label and segment filters. Each row carries the email and the `user_id`.
- **Multiple sites and accounts**: each site has its own tracking key and allowed origins. Members only see the sites assigned to them.
- **Privacy**: visitor IPs are not stored; events can expire after a set number of days; a person can be deleted entirely; the browser's Do Not Track can be respected.
- **Accounts**: whoever opens the page first creates the administrator; there is no default account and no default password. Passwords are hashed with Argon2 and sign-in uses an HttpOnly cookie. Later members are added by an administrator, or apply and get reviewed according to the registration setting.
- **API and MCP**: read reports with scoped keys or OAuth grants; every request is counted and audited.
- Light, dark and follow-system appearance.

## Quick start

```bash
git clone https://github.com/NatLee/lite-cdp.git
cd lite-cdp
docker compose up -d --build
```

Only nginx publishes `8585`. It serves the frontend assets and forwards API, OAuth and MCP traffic to the internal `lite-cdp` service. Data stays in one SQLite volume.

```mermaid
flowchart LR
  Browser[Browser / API / MCP] -->|:8585| Nginx[nginx]
  Nginx --> Static[Frontend static files]
  Nginx --> API[Internal Rust API]
  API --> SQLite[(SQLite volume)]
```

The URL in your browser must match `ACCESS_PUBLIC_URL` exactly; the default is `http://127.0.0.1:8585`. For a real HTTPS domain, the existing URL variables, proxy routing and upgrades, see the [nginx deployment notes](docs/nginx-deployment.md).

Open <http://127.0.0.1:8585>. The first visit asks you to create the administrator account. Then:

1. Add a website under 所有網站 (All sites).
2. The 安裝與設定 (Install and settings) page has a one-line tracking snippet. Paste it into the `<head>` of every page:

   ```html
   <script async src="http://127.0.0.1:8585/t.js" data-key="your-tracking-key"></script>
   ```

3. On the same page, choose what to collect under 採集政策 (Collection policy) and save. Start from the minimum-collection preset and wire up the consent callback below; a site that never saves a policy collects pageviews, clicks and scrolls without asking for consent.
4. Confirm the origin and events with an installation test receipt first. Real pageviews only reach the list once the test code is removed.

To see what it looks like with data, create a sample account, site and visitors in an **empty** database (the password is printed to the terminal):

```bash
docker compose run --rm lite-cdp lite-cdp demo
```

If you forget a password:

```bash
docker compose exec lite-cdp lite-cdp reset-password <username>
```

## Tracking snippet

Install the loader once. After the configuration has loaded, connect your CMP and login system; **the consent decision is stored by your site and supplied again on every page load**.

```js
function send(command, ...args) {
  (window.cdpq = window.cdpq || []).push([command, ...args]);
}

// Call from your own CMP's update callback; while consent is required, no ID is created and no events are buffered.
function onAnalyticsConsent(granted) {
  send("ready", tracker => tracker.consent(granted));
}

// Call after consent, on successful login; user.id must be a stable member ID on this site.
function onLogin(user) {
  send("ready", tracker => tracker.identify({
    user_id: String(user.id), email: user.email, name: user.name, plan: user.plan
  }));
}

function onLogout() {
  send("ready", tracker => tracker.reset());
}

// Call only when the action really happens, never from a function that runs on every render.
send("track", "add_to_cart", { sku: "A-1001", price: 1280 });
```

`user_id` is an explicitly asserted identity, not visitor verification; you can enable server-side HMAC signing of member IDs. The older `identify({ email })` still works, but it never merges people with different `user_id` values. `name` and `account` are base fields; other flat fields are collected according to the traits allowlist. Data boundaries, logout, cross-tab behaviour, signing and every framework example are in the [tracking contract](docs/tracking.md).

| Script attribute | Description |
|---|---|
| `data-key` | Required. The site's public tracking key |
| `data-respect-dnt="true"` | Extra restriction: respect the browser's DNT |
| `data-auto-page="false"` | Disable the initial and automatic route pageviews; call `page()` manually |
| `data-auto-click="false"`, `data-auto-scroll="false"` | Additionally disable automatic click/scroll capture |
| `data-spa-mode="history\|hash\|manual"` | Choose the router lifecycle; in manual mode do not also use automatic routes |
| `data-endpoint="https://…/collect"` | Custom collector; public configuration is still read from the script's origin |
| `data-test-token="…"` | Installation-receipt mode; expired or wrong-site tokens are rejected, never turned into real data |

`data-cdp-ignore` excludes clicks inside a region, and `data-cdp-click="add_to_cart"` names a click. When click text is turned off the server normalises the name to `click`. The `props` of manual events are supplied by your site; URL cleanup does not recursively mask text inside props. Use `cdp.status()` or the `cdp:diagnostic` event to inspect duplicate installations, conflicts, stale identity ordering, transport failures and drop counts. The current tracker protects login order with a cross-tab sequence; identify-only calls from older trackers without mutation metadata are still processed in arrival order. See the tracking contract for details.

### Putting it on the internet

Put a reverse proxy with HTTPS in front (Caddy, nginx, …), then set:

- `CDP_PUBLIC_URL`: the externally visible URL. The snippet on the install page is built from it, and when it is https the session cookie gets `Secure`.
- `ACCESS_TRUSTED_PROXIES`: exactly how many reverse proxies a request passes before it reaches the server. Use `2` with your HTTPS proxy in front of the bundled nginx, or `1` when the proxy talks to the server directly. Sign-in and rate limits count per visitor address: too low and all visitors share one limit, too high and a visitor can fake an address. Every proxy must add its peer to `X-Forwarded-For`.
- Fill in each site's allowed origins with its own URL. The tracking key is in your page source and anyone can read it; once origins are set, another website cannot send data with your key.

## Privacy

Lite CDP stores personal data. Inform visitors and obtain consent as the law where you operate requires. The software itself does the following:

- **No IP storage.** IPs are used only in memory for rate limiting. They are not in the database or in the logs of the bundled nginx and API; a proxy you put in front has its own logs.
- **No cookies or fingerprinting to recognise people.** The tracker stores a cryptographically random ID in first-party `localStorage`, isolated per site ID. A different origin (including subdomains), another device, a private window or cleared storage is never recognised automatically. Only logging in with the same `user_id` connects them within one CDP site. The admin console itself signs in with a separate HttpOnly cookie.
- **Configurable retention.** `CDP_RETENTION_DAYS=365` removes events older than a year every 6 hours; by default nothing is deleted.
- **Delete a person.** An administrator presses delete on that person's page and their data, events and labels go together.
- **Consent and DNT.** Each site can require consent and respect DNT. Withdrawing consent discards the queue and identifiers and notifies open tabs on the same origin. History already received is handled with person deletion.
- **Per-site data reduction.** Queries can be removed or kept by allowlist, referrers can be reduced to the origin, and traits can be restricted to named fields.
- Recognisable crawlers are not recorded.

## Configuration

Everything is an environment variable and everything is optional. With docker compose, put them in a `.env` file in the same folder ([.env.example](.env.example) has a sample).

| Variable | Default | Description |
|---|---|---|
| `CDP_PORT` | `8585` | Port published by docker compose |
| `CDP_PUBLIC_URL` | | Externally visible URL, for example `https://cdp.example.com` |
| `CDP_COOKIE_SECURE` | Follows `CDP_PUBLIC_URL` | `true` / `false`, forces whether the cookie carries `Secure` |
| `ACCESS_TRUSTED_PROXIES` | `0`; Docker Compose `1` | How many trusted reverse proxies stand in front of the server, 0 to 8; `2` when another HTTPS proxy sits in front of the bundled nginx |
| `CDP_RATE_LIMIT` | `600` | Maximum submissions per address per minute (an IPv6 /64 counts as one); `0` disables the limit |
| `CDP_RETENTION_DAYS` | `0` | Days to keep events before automatic deletion; `0` keeps them |
| `CDP_BIND` | `0.0.0.0:8585` | Address the server listens on |
| `CDP_DATA_DIR` | `data` (`/app/data` in the image) | Folder for the SQLite database |
| `CDP_DATABASE_PATH` | `<CDP_DATA_DIR>/lite-cdp.db` | Database file |
| `CDP_STATIC_DIR` | `src/web/dist` (`/app/web` in the image) | Location of the frontend files |
| `CDP_DEMO_PASSWORD` | Randomly generated | Password for the sample account created by the `demo` command |

### Backup

All data lives in one SQLite database inside the `lite-cdp-data` volume. While the server runs, recent writes sit in a separate `lite-cdp.db-wal` file, so copying only `lite-cdp.db` loses them. Stop the API first, then copy the whole folder:

```bash
docker compose stop lite-cdp
docker compose cp lite-cdp:/app/data ./lite-cdp-backup
docker compose start lite-cdp
```

To back up without stopping, run SQLite's own online backup against the database file (this needs the `sqlite3` tool): `sqlite3 lite-cdp.db ".backup 'lite-cdp-backup.db'"`. Never copy the files of a running server directly.

## Good fit, bad fit

Good fit: one or a few websites, a team that wants to know *who* did what and wants to keep its own data. A small machine and one SQLite file are enough.

Bad fit: real-time ad-platform integrations, joining app and offline data, or hundreds of millions of events a day. That is a job for a large CDP.

## Account linking, OAuth, API and MCP

The built-in Connections screen (連線與存取) links GitHub/Google, creates and revokes keys, manages application grants and reconciles real usage. `reports:read` only reads sites and aggregate reports; `people:read` is required for individual events, full event URLs and properties. New keys exclude individual events unless you tick the extra scope. Configuration and protocol details are in the [access guide](docs/access.md); for a real local run, see the [recording](docs/images/access-workflow.webm) and the [audit screenshot](docs/images/access-03-usage.png).


## First sign-in and creating the administrator

On a blank installation, the home page, the sign-in page and every page that requires sign-in redirect to `/first-login`. Enter a username of 3–64 letters, digits or `. _ -`, an optional display name, and a password of 8–200 characters with confirmation, then press 建立管理員 (Create administrator) to enter the workspace as the new administrator. If the passwords differ, no request is sent.

This page exists only to create the first administrator. An installation that already has accounts shows `/login` instead; other members are added by an administrator or apply according to the registration setting. If another administrator finishes setup first, a stale page turns into the sign-in page automatically. A legitimate same-site OAuth authorisation flow resumes after the account is created.

Keep `CDP_PUBLIC_URL` and `ACCESS_PUBLIC_URL` on the same origin for the Docker public URL. Steps and real-browser verification are in the [first sign-in verification record](docs/first-login-verification.md).

![First sign-in page](docs/images/first-login-1440-light.png)

## Member registration and review

`/first-login` only creates the first administrator. Later members reach `/register` from 註冊帳號 (Register) on the sign-in page, which shows the link only while registration is open to applications; new installations have registration closed. Under 設定 → 註冊與審核 (Settings → Registration and review) an administrator chooses closed, approval required, or open. Closing only stops new applications; ones already submitted can still be handled.

Password registration includes a confirmation field. Usernames are 3–64 alphanumerics or `. _ -` and passwords are 8–200 characters (the same rules as first-run setup and administrator-created accounts), and the display name is optional, up to 100 characters. Once Google/GitHub are configured, the registration page shows only the available providers. Third-party registration creates a regular member and never merges into an existing account by email; the existing third-party sign-in entry still only signs in accounts that are already linked.

Pending or rejected accounts cannot enter the workspace or use the API/MCP. Administrators review applications by status tab, approving them or rejecting with a reason; the log below keeps the time and operator of each application, review and registration-setting change. Disabling or enabling an existing account does not replace registration review.

The [registration and review verification record](docs/registration-verification.md) has the test scope and real-browser screenshots.

Real Chrome captures: [registration page, desktop light](docs/images/registration-register-desktop-light.png) · [administrator review, mobile dark](docs/images/registration-review-mobile-dark.png). All eight desktop/mobile, light/dark screenshots are in the verification record. After building, run `python docs/verify-registration.py --binary /path/to/binary` to reproduce the whole flow; it needs Python Playwright and Google Chrome (or `PLAYWRIGHT_CHROMIUM_EXECUTABLE`).

## Development

You need Rust (stable), Node 24 and pnpm. Development always uses `http://127.0.0.1:5173`; the backend's `ACCESS_PUBLIC_URL` must match the frontend. If you also set `CDP_PUBLIC_URL`, it must be the same origin.

```bash
# Backend: http://127.0.0.1:8585
ACCESS_PUBLIC_URL=http://127.0.0.1:5173 cargo run

# Frontend: http://127.0.0.1:5173; /api, /collect, /tracker-config and /t.js are proxied to the backend
cd src/web && pnpm install && pnpm dev --host 127.0.0.1 --port 5173 --strictPort
```

```bash
cargo fmt --all --check && cargo clippy --workspace --all-targets --locked -- -D warnings && cargo test --workspace --locked
cd src/web && pnpm test && pnpm build
bash docs/smoke-test.sh http://127.0.0.1:8585   # one full pass against an empty instance
```

The API and collection formats are in [docs/api.md](docs/api.md).

### Re-capturing the README screenshots

The capture scripts need Python Playwright. They use your installed Google Chrome by default; without it, point `PLAYWRIGHT_CHROMIUM_EXECUTABLE` at any Chromium binary. Build the backend and frontend first, then run against an isolated instance that holds only demo data:

```bash
# Terminal 1: an isolated demo instance
export CDP_DATABASE_PATH=/tmp/lite-cdp-demo.db CDP_BIND=127.0.0.1:8586 \
  CDP_PUBLIC_URL=http://127.0.0.1:8586 ACCESS_PUBLIC_URL=http://127.0.0.1:8586 \
  CDP_DEMO_PASSWORD='a-throwaway-password'
target/debug/lite-cdp demo && target/debug/lite-cdp

# Terminal 2
export DEMO_URL=http://127.0.0.1:8586 DEMO_PASSWORD='a-throwaway-password'
python docs/capture-screenshots.py        # screenshot-*: every main screen, dark and mobile
python docs/verify-signal-console.py      # signal-*: starts its own server, verifies tracking, re-captures install / identity simulator
python docs/verify-registration.py        # registration-*: starts its own blank instance
```

All three scripts check for page errors and horizontal overflow, and apply the [frontend style audit](docs/frontend_style_audit.py) (4px spacing, two font weights, icon sizes).

## Design and verification

[Industry interface design and verification](docs/industry-design.md) covers the purpose-built components and their interaction with real data; [visual insights design and verification](docs/visual-insights.md) covers the distribution definitions and how they were checked; the [original layout record](docs/design.md) covers layout, responsiveness, backend fixes and verification scope. All three describe the design at the time they were written. The cover is an editable SVG in a [light](docs/images/cover.svg) and a [dark](docs/images/cover-dark.svg) version, picked by your colour scheme; application screens are re-captured by the [capture script](docs/capture-screenshots.py) against an isolated demo instance. The shared colour, radius and shadow tokens live in `src/web/src/styles/tokens.css`.

## License

[MIT](LICENSE) © Nat Lee
