# Changelog

Notable changes to Lite CDP are documented here using [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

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

