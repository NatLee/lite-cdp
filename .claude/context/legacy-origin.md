# Legacy origin

What the earlier internal system was, and how Lite CDP maps to it. Read this before changing label, segment, identity or tenant semantics, or when someone asks how the old system behaved.

Lite CDP is a clean-room rewrite: no legacy code, git history or data was carried over. This record summarises behaviour from a read-only review of the legacy sources on 2026-12-08. Anything marked *(inferred)* is a reading of the code, not something it states. The origin is described neutrally on purpose; do not add company, customer or internal repository names here or anywhere else in the repo.

## What it was

It was an internal web-tracking CDP split across two Python services. Two more pieces sat outside both repositories.

1. **Authentication gateway.** Django 4 with Django REST Framework and simple-JWT. It used SQLite in debug mode and MariaDB otherwise, and was started with Django's development server inside Docker Compose.
   - Operators signed in for a JWT pair: a 60-hour access token and a 1-day refresh token, both kept in browser `localStorage`.
   - Each operator's profile carried exactly one tenant id: the tracked site or customer.
   - A generic `/proxy/<path>` endpoint forwarded every call to the data API and always overwrote two fields: the tenant id and the operator's username (as `created_by`).
   - Other fields on the profile (real name, phone, privilege level, an "online / payment account" flag, activation and expiry dates and an active flag) were mostly unused. The expiry dates and the active flag were never enforced at login.
   - There was a sign-up page without approval, a demo dashboard page, Django admin and Swagger pages.
2. **Tracking-data API.** FastAPI 0.75 on an Elasticsearch 6 cluster, configured through prefixed environment variables. **It had no authentication of its own** and relied on the gateway and on network placement *(inferred)*.
3. **Outside both repositories *(inferred from the data the API read)*:**
   - a tracking script and collector that wrote raw events into Elasticsearch;
   - a scheduled job that precomputed daily per-customer summaries.

## Main data and features

- **Raw events** (one Elasticsearch index), with these fields:
  - tenant id;
  - an anonymous device `uuid`;
  - a browser fingerprint id;
  - a per-tab window id;
  - an action such as scroll depth;
  - time;
  - page URL, standardised URL and title;
  - identity captured from the site's login (name, email, avatar);
  - clicked-element content.
- **Visitors.** Known visitors were grouped by (name, email) and keyed by a SHA-256 of tenant id, name and email. The list showed the last time each visitor was seen.
- **URL list.** Page titles with up to 10 standardised URLs each. Empty titles and local-development URLs were skipped.
- **Visitor history.** The events of one device `uuid` over an inclusive day range, oldest first, capped at 9,999.
- **Custom labels.** Label definitions per tenant, keyed by a SHA-256 of tenant, creator and label name. That kept them unique per creator, but meant a label could never be renamed. An `is_pack` flag of unclear meaning also existed.
- **Label → data map.** Attached a label to a data item, typically a page URL, keyed by a SHA-256 of the item and the label id. Duplicates were rejected.
- **Saved filters (audiences).** A name, a filter type (members or anonymous) and `must` / `must_not` / `should` lists over referrer, tags, email and device uuid.
- **Customer summaries.** Precomputed daily summaries: per email for known customers and per device uuid for anonymous visitors. Each held referrer counts, tag (label) counts and the list of device uuids. They were queried one day at a time and replayed saved filters *(inferred)*.

## Vocabulary, old → new

| Old term | Meaning | Lite CDP term |
|---|---|---|
| tenant / customer id | the tracked site | **site** (`sites`), with members assigned through `site_members` |
| created_by | operator username | user id on the record (`segments.created_by`) |
| uuid | anonymous browser/device id | `devices` row with a random, first-party, site-scoped id |
| account / non-account summary | known vs anonymous visitor | person with an identity (`user_id` or email) vs anonymous (`kind` = `member` / `anonymous`) |
| label / tag | custom label | **label** (`labels`, `label_rules`, `person_labels`) |
| naming / filter | saved audience | **segment** (`segments`) |
| referrer | traffic source | referrer host (origin-only option per site) |

## Feature mapping, old → new

| Legacy | Lite CDP |
|---|---|
| JWT pair stored in `localStorage` | Argon2 password, HttpOnly `cdp_session` cookie (30 days, stored as SHA-256), same-origin guard on `/api`, login attempt limit per client address (access-kit `LoginGuard`) |
| Superuser created at container start; Django admin | `/first-login` creates the only first admin atomically; **Settings** (帳號設定) manages accounts; CLI `lite-cdp reset-password` |
| Sign-up page without review | Registration modes closed (default), approval and open, with an audit log (access-kit plus `0004_registration.sql`) |
| One tenant per operator, injected by the proxy | Many sites. Admins see all sites; members see only their assigned sites. Membership is checked on every route and REST/MCP operation |
| External collector and script | Own tracker `/t.js`, collector `/collect` and per-site collection policy (`/tracker-config/{key}`) |
| Visitors list | **People** (名單) at `GET /api/sites/{id}/people`, paginated (`per_page` 1–100), with CSV export |
| Visitor history (day range, max 9,999) | Person page with events paged 50 at a time by a `before` cursor; the journey chart groups by real `session_id` |
| URL list | **Pages** (頁面) at `GET /api/sites/{id}/pages`: visitors and views per path, plus the labels each page earns |
| Custom labels plus the label → URL map | Site-scoped labels (unique name per site, renamable) whose rules are `path_prefix`, `url_contains`, `title_contains` or `event`, with `min_hits`. Matched at ingest and recomputed when rules change (`src/api/src/labels.rs`) |
| Saved filters | Segments of kind `all`, `member` or `anonymous` with `must` / `should` / `must_not` conditions on label, referrer, email, seen-within, first-seen-within and minimum pageviews (`src/api/src/segments.rs`). The three-group shape mirrors the old filters *(inferred: deliberate)* |
| Precomputed daily summaries | **Overview** (總覽) computed at request time from SQLite: journey chart, metric cards, daily traffic in the browser's timezone, return grid, top pages, referrers and labels. There are no summary tables |
| Health, echo, Swagger, Redoc | `GET /api/health`, `GET /api/meta`; the API is documented in `docs/api.md` |

## Legacy rules and edge cases, and what happened to them

- **Tenant isolation.** The old data API did not enforce it: list endpoints returned every tenant, deletes did not check ownership, and one route took the tenant id from the path where the gateway could not overwrite it *(inferred: spoofable)*. **Fixed deliberately:** every handler checks site membership.
- **Identity.** The old system kept a browser fingerprint and keyed people on name plus email. **Dropped deliberately:**
  - there is no fingerprinting and no IP-based identity;
  - identity comes only from an explicit `identify({ user_id, … })`;
  - distinct `user_id`s never merge, even when their email matches;
  - email-only identify survives only as a compatibility path that can be switched off per site.
- **Label keys from names.** A label's key came from its name, so labels could not be renamed. **Changed:** labels have integer ids and can be renamed.
- **Error responses.** Errors were sent as HTTP 200 with a numeric code envelope. **Changed:** real HTTP status codes with `{"error": "…"}`.
- **Pagination.** There was none; results were capped at 9,999. **Changed:** lists and events are paginated.
- **Saved filters were tied to a creation day**, and summaries matched a single day. **Changed:** segments always evaluate the current data.
- **Local-development URLs** were filtered out of the URL list. **Changed:** each site has allowed origins and its own collection policy; bots are dropped at ingest.
- **The legacy sources held hard-coded connection details and credentials.** None were carried over; the rewrite takes all configuration from environment variables.

## Not carried over

- Elasticsearch, MariaDB, the generic authenticated proxy, the JWT endpoints, Django admin and the Swagger/Redoc pages.
- The browser fingerprint id, the per-tab window id and clicked-element content. Click capture now uses `data-cdp-click` names, and click text is optional.
- Precomputed daily summaries and the external summary job.
- The label "pack" flag.
- The unused profile fields (real name, phone, privilege level, payment-account flag, activation and expiry dates).
- The legacy file logger, which kept 7 days of files and overwrote them at 10 MB.
- The legacy tests. They hit a live cluster and only checked for HTTP 200; the rewrite's tests use isolated SQLite databases.
