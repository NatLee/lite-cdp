# Changelog

Notable changes to Lite CDP are documented here using [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Security

- Count sign-in attempts per client address and account (5 failures in 5 minutes) and per client address (30 in 5 minutes), before the password is checked. Nobody can lock a known account out for its owner any more, and parallel guesses share one budget. Changing the password limits guesses of the current password the same way. At most four passwords are hashed at a time.
- Limit failed and anonymous API, MCP and OAuth requests per client before any database work, and bound the audit rows they write.
- Keep the collector's rate-limit table bounded. A flood of addresses no longer grows it without limit; a full table forgets expired entries first, then the oldest.

### Added

- `ACCESS_TRUSTED_PROXIES`: exactly how many trusted reverse proxies stand in front of the server (default 0; Docker Compose sets 1 for the bundled nginx, use 2 with another HTTPS proxy in front of it). Sign-in, OAuth and collection limits use the client address those proxies report.
- The consent page shows the site the authorization returns to, warns when an application registered itself, and marks permissions that can change data.
- Administrators can delete an OAuth application together with every grant it holds.

### Removed

- `CDP_TRUST_PROXY`. Replace `true` with the exact number in `ACCESS_TRUSTED_PROXIES`; the bundled Compose file already sets it.

### Changed

- Turn the README into a short introduction with a screenshot gallery; the tour, tracking snippet, configuration, account and development sections moved to `docs/`, in both languages.
- Split the install and settings page into tabs, one task each: the snippet comes first, then collection policy, the identity lab and the site settings. The large banner is gone; a slim bar says whether data has arrived.
- Open the overview with the four metric cards, then the journey chart, daily traffic and the return grid, and drop the section numbers that were out of order.
- Lay the person page out around the visit: a summary row under the name, the timeline first, and identity, labels, pages and devices beside it. Days in the timeline no longer scroll inside their own box.
- Put accounts above registration on the account settings page, show accounts as stacked rows on phones, and show every time in the viewer's own time zone (the UTC value is in the tooltip; daily usage totals stay in UTC).
- Ask before changing a role, disabling an account, revoking a key or grant, unlinking a provider, and discarding a dialog or page with unsaved changes. Every such question names the object and says what happens.
- Allow usernames of 3 to 64 characters everywhere; first-run setup and administrator-created accounts stopped at 32. Display names may be 100 characters on first-run setup too.
- Say on the people list when more people match than one CSV export can hold (50,000), and add `export_limit` to `GET /api/meta`.
- Return to the last viewed site from the logo and the home page, instead of the first site by name.
- Keep the search and period of the page list in the address, as the people list does, and say when only the 200 most viewed pages are listed.
- Offer registration on the sign-in page only while it is open to applications.
- Load the larger pages on demand and the web font without blocking: the CSS that holds up the first paint drops from 64 KB to 15 KB (gzip). If a page file is missing after an upgrade, the app offers a reload instead of a blank screen.
- Consolidate the stylesheets: one token file, no override layer, and shared styles in a cascade layer so utilities work again. Inputs show one focus ring instead of two, and checkboxes and sliders use the olive accent everywhere.
- Add a `user_id` column at the end of the people CSV export.
- Rotate the container logs in Docker Compose (three files of 10 MB per service).
- Make the overview faster on busy sites: a wider index on event time (migration `0008`) and one pass over the people instead of six.
- Build the API and the vendored `crates/access-kit` as one Cargo workspace: one `Cargo.lock` and one `target/` at the repository root, and CI lints and tests every crate (including the kit's full feature set) with `--workspace --locked`. Run cargo from the repository root.
- Compress responses (gzip) and set a cache policy for the web app in both deployments: hashed files under `/assets/` are cached for a year, `index.html` is revalidated on every visit so an upgrade never leaves a browser on a stale page, and a missing asset now returns 404 instead of the page shell.
- Cache Rust dependencies between Docker builds with BuildKit cache mounts, in a cache of this project's own; its own crates are always recompiled.
- Stop writing colour escape codes to logs when the output is not a terminal (for example `docker logs`).
- Redraw the README cover light end to end in the light Signal Console style, add a dark counterpart (`docs/images/cover-dark.svg`), and let both READMEs pick one with `<picture>` and `prefers-color-scheme`.
- Use one password rule everywhere: 8 to 200 characters (counted as characters, not bytes) for first-run setup, password changes, administrator-created accounts and self-registration, which previously required 12 to 256. The vendored `crates/access-kit` registration check and its boundary tests were updated with the shared patch (snapshot regenerated), and the web app reads the rule and its hint from `src/web/src/lib/passwordRules.ts`.
- Make the light theme light end to end: a white header and navigation with a quiet olive active state, a white journey chart with a deep-olive route and lime selection, soft olive tints for the install hero and the sign-in story, and light code samples. The formerly always-dark colours are now theme-aware tokens in `src/web/src/styles/tokens.css`, and dark mode keeps its graphite look.
- Show the label and page lists as stacked rows on narrow screens instead of squeezed table columns.
- Re-capture every documentation screenshot and both recordings with the light-end-to-end theme.
- Remove the names of private sibling projects from the current design specs, verification notes and the vendored `crates/access-kit` documentation (snapshot hashes regenerated); `docs/verify-registration.py` now takes the admin page from `--admin-path` (default `/settings`), and a registration test drops fixture fields it never used. Older git history is unchanged.
- Refine the Signal Console interface with a shared set of surface, border, radius and type tokens (`src/web/src/styles/tokens.css`): calmer cards and tables, one clear primary action per screen, pill navigation and matching light and dark themes.
- Raise the smallest interface text to 12px and use regular sans-serif labels instead of wide-tracked monospace eyebrows for better Chinese readability.
- Show labels under each name in the people list on narrow screens instead of scrolling the table sideways.
- Make the README bilingual: `README.md` is now English and `README.zh_tw.md` carries the Traditional Chinese text, with the same sections, screenshots and commands and a language switch at the top of each.
- Restructure the README around an illustrated tour of every main screen, and regenerate the screenshots from the current interface; the capture script now also records pages, segment list, connections, settings, dark people and mobile people views.
- Let `verify-signal-console.py` and `verify-registration.py` use `PLAYWRIGHT_CHROMIUM_EXECUTABLE`, and let the former take fixed ports from `SIGNAL_VERIFY_PORT` / `SIGNAL_VERIFY_FIXTURE_PORT`.
- Re-record `feature-motion.webm` and `access-workflow.webm` with the current interface, and re-capture the access screenshots with the loopback mock provider, so they show the linked-account flow the access docs describe; `docs/capture-access.py` can pin its OAuth callback port with `ACCESS_CAPTURE_CALLBACK_PORT`.
- Add project context for Claude Code (`.claude/CLAUDE.md` and `.claude/context/`) and turn off Rust incremental compilation for the whole repository (`.cargo/config.toml`).

### Fixed

- Keep disabled accounts in a site's member list when the site settings are saved. They used to be removed silently and lost access after being enabled again. The form also sends only the fields that changed.
- Keep unsaved edits on the install page when another form there is saved, and mark the tabs that hold them. Leaving the page by a link, the site switcher or the Back button asks first.
- Keep keyboard focus inside open dialogs, return it to the button that opened them, and submit dialog forms with Enter.
- Show a readable message for gateway errors and lost connections, and return to sign-in when the session has expired, on the connections and registration screens too.
- Count registration, provider sign-in and OAuth token limits per visitor behind the bundled nginx; everyone used to share one.
- Copy the snippet and API keys on plain-HTTP addresses, or select the text and say so when the browser refuses.
- Dim a list and say it is updating while a new filter loads, so old numbers are not read as the new result, and go to the last page when the address asks for one past the end.
- Let number fields in labels and segments be cleared and retyped, and keep them within the limits of the server.
- Disable saving a segment for everyone without conditions, which the server refuses, and update its title after saving.
- Describe members as people who sent a member ID or an email, not only an email.
- Follow the system theme when it changes while the page is open.
- Keep recording a member who has the site open in two tabs, or who returns with the browser's Back button. The older page's events were dropped as stale as soon as the same member was identified again elsewhere. Events of a previous person are still never credited to the next one on a shared device. `identity_context` now carries the subject (`user_id`, or `email` for legacy claims).
- Accept the valid events of a batch when one event or identity field is invalid. The collector answers `200` and lists what it refused in `rejected`; previously one bad field lost up to 50 events. The tracker counts and reports the refused ones.
- Record visitors whose device clock is wrong: the tracker sends `sent_at` and the collector corrects the event times.
- Count a page restored from the back/forward cache as a pageview, and record the title a router sets after navigating instead of the previous page's title.
- Name a click on an element without readable text after the element instead of sending an empty name.
- Stop writing visitor IP addresses to the logs of the bundled nginx, as the README promises.
- Delete expired events in small batches, so collection continues while retention runs.
- Merge the SQLite write-ahead log into the database file on shutdown, and correct the backup instructions.
- Save a new or edited site together with its members: an unknown member no longer leaves a half-created site behind.
- Stop simultaneous page-report requests from exhausting the database connections.
- Stop overlapping `/collect` requests from failing with HTTP 500: the collection transaction now takes the write lock up front.
- Make the identity and duplicate-event lookups use their indexes, and add an index on `events(device_id)` (migration `0007`), so collection cost no longer grows with the number of people or events on a site and deleting a person or site no longer scans every event.
- Open dialogs with the first field focused instead of the close button.
- Keep a person's timeline in step with the selected event type when responses arrive out of order.

- Raise contrast that fell below WCAG AA: the visitor index numbers in the journey list, the anonymous visitor avatar and the danger button in dark mode.
- Keep the journey's lane labels and event count on one line on narrow screens.
- Stop the segment editor from requesting a preview that the API rejects when the audience is "everyone" and no condition has been added; it now explains that a condition is needed.
- Translate the "provider credentials are not configured" notice on the login and connections screens.
- Keep chip and button icons at their declared size on narrow screens.

## [1.0.0] - 2026-11-29

First tagged baseline, collecting the previously untagged customer workspace and Signal Console.

### Added

- Multi-site visitor timelines, recorded-session journeys, rule-based labels, live segments, engagement drilldowns and filtered CSV exports.
- A Signal Console with explicit collection settings, identity simulation and HTML, React, Next.js, Vue, Nuxt and GTM installation guidance.
- Consent/DNT controls, SPA modes, URL/referrer cleanup, trait allowlists and isolated installation receipts that do not write analytics.
- Site-scoped stable member IDs, optional signed identity claims, logout/reset behavior and cross-tab identity ordering.
- Event replay detection and ordered identity mutation/context handling for current trackers and custom clients.
- Account connections, scoped REST/MCP access, OAuth consent, usage records and controlled registration.

### Changed

- Serve the frontend through nginx with an internal Rust API and persistent SQLite volume.
- Preserve existing collection defaults and legacy email-only identity explicitly; minimum-collection settings take effect only after saving.
- Keep identity site-scoped: distinct member IDs are not merged because an email matches, and no IP, fingerprint or model inference joins users.

### Fixed

- Prevent repeated tracker installation from creating duplicate listeners or pageviews.
- Keep delayed identity requests and stale retries from assigning events to a newer account.
- Serialize first-admin setup and enforce current account/site access at API/MCP boundaries.

### Security

- Keep identity signing secrets out of public tracker configuration and browser integration snippets.
- Check collection policy at the collector as well as the tracker; stop future tracking on revoked consent without claiming to delete already received history.

Upgrade guidance: [deployment](docs/nginx-deployment.md) and [tracking compatibility, migrations and identity ordering](docs/tracking.md). Additive migrations preserve existing people, events and site keys. Older metadata-free clients retain documented ordering limitations; use the current tracker for replay/order guarantees. Delivery remains bounded and best-effort, not exactly once.

[Unreleased]: https://github.com/NatLee/lite-cdp/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/NatLee/lite-cdp/releases/tag/v1.0.0

