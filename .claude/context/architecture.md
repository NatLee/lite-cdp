# Architecture

How the rewrite works: request flow, storage, auth and access, background work, configuration and the invariants a change must not break. Read this before touching the API, ingestion, the data model, auth or config. The full HTTP contract is in `docs/api.md`, and the tracker and identity contract is in `docs/tracking.md`.

## Request flow

- **Compose deployment.** nginx is the only published service (port 8585). It serves the built SPA and proxies `/api`, `/oauth`, `/.well-known`, `/mcp`, `/collect`, `/tracker-config/` and `/t.js` to the internal `lite-cdp` container (`deploy/nginx.conf`).
- **Standalone or dev.** The Rust binary serves everything itself. A path it does not know falls back to `index.html` so the React router can handle it (`src/api/src/routes/mod.rs`).
- **Router.** `/api/*` runs behind `origin_guard`, a same-origin check. The collection routes (`/collect`, `/t.js`, `/tracker-config/{key}`) are added after that guard because tracked sites call them cross-origin. Security headers (`nosniff`, `DENY` framing, `same-origin` referrer) apply to every response.
- **Access-kit routes.** `lib.rs::app` merges the access-kit router: OAuth, `/.well-known/*`, `/mcp` and `/api/v1/<operation>`.

## Storage (SQLite, migrations in `src/api/migrations/`)

- **Accounts.**
  - `users` has role `admin` or `member`. Since migration 0004 it also has `account_status` and `password_login_enabled`.
  - `sessions` stores the SHA-256 of each session token.
- **Sites.**
  - `sites` holds the tracking key, allowed origins, `collection_policy` (JSON, 0005) and `identity_secret` (0005, used for optional HMAC-signed `user_id`s).
  - `site_members` assigns members to sites.
- **People and events.**
  - `people` is one row per person per site, with `user_id`, email and name, `identity_verified`, and first and last seen.
  - `devices` holds random, site-scoped browser ids and an identity high-water mark (`identity_revision`, `identity_mutation_id`, `identity_at_ms`, added in 0006).
  - `events` covers pageviews, clicks, scroll depth, custom events and identify. It carries `event_id` for idempotency, plus `happened_at` and `received_at`.
- **Labels and segments.**
  - `labels` (name unique per site, `min_hits`), `label_rules` (`path_prefix`, `url_contains`, `title_contains`, `event`) and `person_labels` (hit counts).
  - `segments` stores kind plus rules JSON and is evaluated on every read.
- **Installation tests.** `installation_tests` holds short-lived installation-receipt tokens. Receipts never create people or analytics rows.
- **access-kit tables** (`access_*`). Identities, credentials, OAuth clients, consents, codes, grants, tokens, provider flows, audit events and daily usage, plus the registration policy, applications and log. The kit's SQL is applied byte-for-byte through this app's numbered migrations: 0002, 0003 and 0004.

## Auth and access

- **Passwords and sessions.** Passwords are hashed with Argon2. The session cookie `cdp_session` is HttpOnly and `SameSite=Lax`, and gets `Secure` when `CDP_PUBLIC_URL` is https or `CDP_COOKIE_SECURE` says so. Sessions last 30 days. After five failed logins for one username, further attempts get 429 for 5 minutes; the counter lives in memory (`src/api/src/auth.rs`).
- **First administrator.** `POST /api/auth/setup` works only on an empty install. The insert is atomic, and a later call gets 409. The UI route for this is `/first-login`.
- **Registration.** `/register` follows the policy `closed` (the default), `approval` or `open`. Pending or rejected accounts cannot use the UI, API or MCP.
- **Sites and members.** Admins see every site. Members see only sites listed in `site_members`; every site-scoped handler checks this.
- **API keys and OAuth (access-kit).**
  - Personal API keys are shown once and never stored in the browser.
  - GitHub and Google account linking is optional and needs `ACCESS_*` credentials.
  - OAuth authorisation-code flow with S256 PKCE.
  - Every REST/MCP call re-reads the active user and site membership, and is audited (`access_events`, `access_daily`).
- **Domain operations** (`src/api/src/access_registry.rs`):
  - `list_sites`, `get_site_overview`, `list_pages` and `list_segments` need `reports:read`;
  - `get_person_events` needs `people:read`.
  - Projections strip collection keys, members, segment rules and identified-person lists from `reports:read` results.

## Ingestion (`src/api/src/ingest.rs`, `policy.rs`, `routes/collect.rs`, `tracker.js`)

- **The tracker.**
  - `/t.js` loads the site's effective policy from `/tracker-config/{key}`.
  - It keeps a random id in first-party `localStorage`, namespaced per site, and sets no cookies.
  - It batches events to `/collect`.
  - Identity changes carry a mutation id and revision, ordered across tabs. Later batches carry that pair plus the subject (`identity_context`).
  - It counts a page restored from the back/forward cache as a pageview.
- **The collector.** It enforces:
  - the site key and allowed origins;
  - a rate limit per client address (in memory only, `CDP_RATE_LIMIT` per fixed one-minute window, an IPv6 /64 counts as one; at most 10,000 addresses, a full table forgets expired then oldest ones);
  - bot filtering;
  - the policy: consent, DNT, query stripping or allowlist, origin-only referrer and the traits allowlist;
  - idempotency by `event_id`;
  - identity ordering.

  An invalid event or identity field is refused on its own and reported in a `200` body; only envelope errors reject the batch.

  It then stores the events and adds label hits (`labels::matching`) in the same transaction.
- **Identity resolution.**
  - The same `user_id` on the same site merges anonymous history into that member.
  - Different non-empty `user_id`s never merge.
  - An envelope older than the device's latest identity is accepted only when its subject is the device's current person (a second tab, a restored page). Otherwise it is `stale` and its events are dropped, so a previous person's events never reach the next one on a shared device.
  - Legacy email-only identify matches only email-only people, and can be turned off with the policy's `legacy_email`.

## Background work

- **Retention** (`src/api/src/retention.rs`). When `CDP_RETENTION_DAYS` is above 0, a task runs every 6 hours. It deletes older events site by site in batches of 500, each in its own short transaction with a pause in between, and subtracts the deleted rows from `people.pageviews` and `person_labels.hits` in the same transaction (using `labels::matching`, the same matcher as ingestion). Never turn this into one long transaction: SQLite has a single write lock and `/collect` fails while it is held.
- **Labels** (`labels::recompute`). Saving a label's rules recomputes that label over all stored events.

- **Shutdown** (`main.rs`, `db::close`). On SIGTERM or SIGINT the server closes the pool and checkpoints the WAL, so a stopped instance leaves one complete database file.

## Frontend (`src/web/src`)

- **Entry and routing.** `main.tsx` mounts `App.tsx`, which holds the routes:
  - `/s/:siteId/{overview,people,people/:personId,pages,labels,segments,segments/:segmentId,install}`
  - `/sites`, `/settings` and `/connections`
  - `/login`, `/first-login`, `/register` and `/access/authorize`
- **Loading.** `Install`, `SegmentEditor`, `Person`, `Settings`, `Connections`, `Register` and `Authorize` are `lazy()` routes inside `components/LoadBoundary.tsx`, which shows a reload button when a chunk is missing. The web font CSS is imported dynamically in `main.tsx` so it does not block the first paint.
- **Install page.** Tabs `?tab=policy|identity|settings` (the default is the snippet). Every panel stays mounted and the drafts live in the page, so switching tabs or saving one form keeps the others. Forms send only the changed fields.
- **Code by area.**
  - Domain pages live in `pages/`.
  - The installation workbench and identity simulator are in `installation/`.
  - Connections and consent are in `access/`.
  - Registration is in `registration/`.
- **Themes.** Light, dark or follow-system, stored in `localStorage` key `cdp.theme`. Dark mode sets the `dark` class on `<html>`.
- **Colour tokens.** All colours come from theme-aware tokens in `src/web/src/styles/tokens.css`: `:root` holds the light values and `html.dark` the dark ones. `index.css` imports them, then `styles/{components,shell,overview,journey,auth}.css`, `installation/install.css`, `access/access.css` and `registration/registration.css`, all in `@layer components`. Light mode is light end to end, with no dark header, journey panel, hero, code block or sign-in panel (see [decisions.md](decisions.md)). The journey SVG uses the classes `journey-lane-line`, `journey-route` and `journey-node`, not inline colours.

## Configuration

These are environment variables, all optional; names only are listed here.

| Name | Meaning |
|---|---|
| `CDP_BIND` | Listen address (default port 8585). |
| `CDP_DATA_DIR` | Directory for the SQLite file. |
| `CDP_DATABASE_PATH` | SQLite file; overrides the default under `CDP_DATA_DIR`. |
| `CDP_STATIC_DIR` | Location of the built SPA. |
| `CDP_PUBLIC_URL` | External URL. It is used for the tracking snippet and implies a `Secure` cookie when it is https. |
| `ACCESS_PUBLIC_URL` | Canonical browser origin for access-kit and OAuth. It must share an origin with `CDP_PUBLIC_URL`. |
| `CDP_COOKIE_SECURE` | Forces the cookie's `Secure` flag on or off. |
| `ACCESS_TRUSTED_PROXIES` | Exact number of trusted reverse proxies, 0 to 8 (default 0; Compose 1 for the bundled nginx). The client address is that entry from the right of `X-Forwarded-For`; it is used only for limits and never stored or logged. |
| `CDP_RATE_LIMIT` | Collector requests per client address per minute (0 means unlimited). |
| `CDP_RETENTION_DAYS` | Event retention in days (0 keeps events forever). |
| `CDP_DEMO_PASSWORD` | Password for the account the `demo` command creates; random if unset. |
| `ACCESS_GITHUB_CLIENT_ID`, `ACCESS_GITHUB_CLIENT_SECRET`, `ACCESS_GOOGLE_CLIENT_ID`, `ACCESS_GOOGLE_CLIENT_SECRET` | Optional sign-in providers. |
| `ACCESS_DYNAMIC_CLIENT_REGISTRATION` | Allow public OAuth client registration. |
| `CDP_PORT` | Compose only: the published port. |

## Invariants: do not break

1. **Identity.** No IP is stored, in the database or in the logs of the bundled nginx and API, there is no fingerprinting, and no model inference is used. Distinct `user_id`s are never merged by email, and identity stays scoped to a site.
2. **Receipts.** Installation-test receipts never create people and never count views.
3. **Legacy collection defaults.** A site or API call without `collection_policy` keeps the legacy defaults. Minimal-collection settings apply only after an explicit save.
4. **Origin guard.** `/api` keeps the same-origin guard; the collection routes stay outside it.
5. **Site membership.** It is enforced in every site-scoped handler and in every REST/MCP operation. `reports:read` never exposes person-level data.
6. **access-kit.** Its code and SQL are not edited. Hosts must filter `rmcp*` tracing targets; `src/api/src/logging.rs` does this.
7. **Segments.** A segment of kind `all` needs at least one condition; the API returns 400 "至少要有一個條件" otherwise. The editor must not request a preview in that state.
8. **Public origins.** `CDP_PUBLIC_URL` and `ACCESS_PUBLIC_URL` must share an origin, and the dev frontend runs at exactly `http://127.0.0.1:5173`.
