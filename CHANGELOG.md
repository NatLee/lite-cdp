# Changelog

Notable changes to Lite CDP are documented here using [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- Turn the README into a short introduction with a screenshot gallery; the tour, tracking snippet, configuration, account and development sections moved to `docs/`, in both languages.
- Redraw the README cover light end to end in the light Signal Console style, add a dark counterpart (`docs/images/cover-dark.svg`), and let both READMEs pick one with `<picture>` and `prefers-color-scheme`.
- Use one password rule everywhere: 8 to 200 characters (counted as characters, not bytes) for first-run setup, password changes, administrator-created accounts and self-registration, which previously required 12 to 256. The vendored `crates/access-kit` registration check and its boundary tests were updated with the shared patch (snapshot regenerated), and the web app reads the rule and its hint from `src/web/src/lib/passwordRules.ts`.
- Make the light theme light end to end: a white header and navigation with a quiet olive active state, a white journey chart with a deep-olive route and lime selection, soft olive tints for the install hero and the sign-in story, and light code samples. The formerly always-dark colours are now theme-aware tokens in `src/web/src/polish.css`, and dark mode keeps its graphite look.
- Show the label and page lists as stacked rows on narrow screens instead of squeezed table columns.
- Re-capture every documentation screenshot and both recordings with the light-end-to-end theme.
- Remove the names of private sibling projects from the current design specs, verification notes and the vendored `crates/access-kit` documentation (snapshot hashes regenerated); `docs/verify-registration.py` now takes the admin page from `--admin-path` (default `/settings`), and a registration test drops fixture fields it never used. Older git history is unchanged.
- Refine the Signal Console interface with a shared set of surface, border, radius and type tokens (`src/web/src/polish.css`): calmer cards and tables, one clear primary action per screen, pill navigation and matching light and dark themes.
- Raise the smallest interface text to 12px and use regular sans-serif labels instead of wide-tracked monospace eyebrows for better Chinese readability.
- Show labels under each name in the people list on narrow screens instead of scrolling the table sideways.
- Make the README bilingual: `README.md` is now English and `README.zh_tw.md` carries the Traditional Chinese text, with the same sections, screenshots and commands and a language switch at the top of each.
- Restructure the README around an illustrated tour of every main screen, and regenerate the screenshots from the current interface; the capture script now also records pages, segment list, connections, settings, dark people and mobile people views.
- Let `verify-signal-console.py` and `verify-registration.py` use `PLAYWRIGHT_CHROMIUM_EXECUTABLE`, and let the former take fixed ports from `SIGNAL_VERIFY_PORT` / `SIGNAL_VERIFY_FIXTURE_PORT`.
- Re-record `feature-motion.webm` and `access-workflow.webm` with the current interface, and re-capture the access screenshots with the loopback mock provider, so they show the linked-account flow the access docs describe; `docs/capture-access.py` can pin its OAuth callback port with `ACCESS_CAPTURE_CALLBACK_PORT`.
- Add project context for Claude Code (`.claude/CLAUDE.md` and `.claude/context/`) and turn off Rust incremental compilation for the whole repository (`.cargo/config.toml`).

### Fixed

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

