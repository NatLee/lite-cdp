# Lite CDP: working notes for Claude Code

Read this file at the start of every session. Background that is only sometimes needed lives in `.claude/context/` (see the end of this file); open those files when the task calls for them.

## What this is

Lite CDP, shown in the UI as **Signal Console**, is a small self-hosted customer data platform. A website installs one tracking script. The console then shows each visitor's journey and recognises a member only when the site sends an explicit, site-scoped `user_id`. People are labelled by rules and gathered into saved segments that export to CSV. The users are a site owner's marketing, sales and analytics staff. The repository is meant to become open source (MIT © Nat Lee).

## Layout

| Path | Contents |
|---|---|
| `src/api/` | Rust server binary `lite-cdp` (axum 0.8, SQLx, SQLite). It serves the admin API under `/api`, the collector `/collect`, the tracker `/t.js` (source `src/api/src/tracker.js`) and `/tracker-config/{key}`, plus the SPA fallback. Migrations are in `src/api/migrations/`; CLI subcommands are `demo` and `reset-password <user>`. |
| `src/api/tests/` | Rust integration tests, plus `tracker.test.mjs` for the browser tracker and `tracker-server.test.mjs` for the tracker against the real server (Node test runner). |
| `crates/access-kit/` | Vendored shared access core: account linking, API keys, OAuth, MCP at `/mcp`, REST at `/api/v1`, usage audit. **Do not edit it.** It is a checksummed snapshot (`SNAPSHOT.json`). This app's adapter is `src/api/src/access.rs` plus `access_registry.rs`. |
| `src/web/` | Vite 7, React 19, react-router 7, Tailwind 4, lucide-react and vitest. `index.css` is the only CSS entry: it imports `styles/tokens.css` (all colours) and then the shared and per-area files into `@layer components`, so Tailwind utilities in the TSX win. |
| `deploy/`, `Dockerfile`, `docker-compose.yml` | nginx config for Compose. Dockerfile targets are `runtime` (internal API), `frontend` (nginx + SPA) and `standalone`. Compose publishes only nginx, on port 8585. |
| `docs/` | Bilingual pages behind the README (`tour.md`, `configuration.md`, `accounts.md`, `development.md`, each with a `.zh_tw.md` twin), API reference (`api.md`), tracking contract (`tracking.md`), access, deployment and verification records, capture and verify scripts (`*.py`), `smoke-test.sh` and `images/`. `docs/superpowers/` holds the earlier specs and plans. |

## Commands

```bash
# Backend (one Cargo workspace: run at the repo root; build output is ./target)
cargo fmt --all --check && cargo clippy --workspace --all-targets --locked -- -D warnings && cargo test --workspace --locked
cargo clippy --workspace --locked -- -D clippy::panic -D clippy::unwrap_used -D clippy::expect_used   # production panic paths
cargo test -p access-kit --all-features --locked       # the vendored kit's full suite
ACCESS_PUBLIC_URL=http://127.0.0.1:5173 cargo run      # API on :8585 for frontend dev
cargo run -- demo                                      # seeds an EMPTY database with synthetic data
cargo run -- reset-password <username>

# Tracker tests (run at the repo root; the *-server test needs target/debug/lite-cdp)
node --test src/api/tests/*.test.mjs

# Frontend (run in src/web); there is no lint script, `build` is `tsc -b && vite build`
pnpm install && pnpm test && pnpm build
pnpm dev --host 127.0.0.1 --port 5173 --strictPort

# Style audit and smoke test (run at the repo root)
python3 docs/frontend_style_audit.py
bash docs/smoke-test.sh http://127.0.0.1:<port>        # needs a fresh, EMPTY instance

# Whole stack
docker compose up -d --build
```

Server configuration is entirely environment variables. They use the prefix `CDP_`, except the access-kit ones, which use `ACCESS_`; the list is in [architecture.md](context/architecture.md#configuration).

To re-capture the README screenshots, follow the section "Re-capturing the screenshots" in `docs/development.md` and the quirks in [verification.md](context/verification.md). These environment variables matter, listed by name only:

- `DEMO_URL`, `DEMO_PASSWORD` and `DEMO_USERNAME`
- `CDP_DEMO_PASSWORD`
- `PLAYWRIGHT_CHROMIUM_EXECUTABLE` and `PLAYWRIGHT_CHANNEL`
- `SIGNAL_VERIFY_PORT` and `SIGNAL_VERIFY_FIXTURE_PORT`
- `ACCESS_SCREENSHOT_PASSWORD`, `ACCESS_CAPTURE_PROBE`, `ACCESS_CAPTURE_CALLBACK_PORT` and `ACCESS_TEST_MOCK_PROVIDER_URL`
- `PLAYWRIGHT_BROWSERS_PATH`, only for the ffmpeg shim that video recording needs (see verification.md)

## Rules for this repo

- **Language.** Reply to the owner (Nat Lee) in Traditional Chinese. UI copy is Traditional Chinese.
- **Identity.** Keep the product names "Lite CDP" and "Signal Console", and the warm-white, olive and lime identity (graphite in dark mode).
- **Light mode is light end to end (owner rule, 2026-12-09).** No near-black header, navigation, chart panel, hero, code block or sign-in panel in light mode; only the logo tile, small accents and toasts may be dark. Deep olive `--ui-accent` for text and lines on white, lime only as a fill. See [decisions.md](context/decisions.md).
- **No secrets or real data.** No secrets, real customer names or real customer data anywhere: code, tests, fixtures, screenshots or docs. Demo data (`src/api/src/demo.rs`) is synthetic and stays that way. Take screenshots only from an isolated demo instance.
- **Origin stays out of the repo.** Do not name where this project came from (company, customers, earlier internal repos) in committed files. [legacy-origin.md](context/legacy-origin.md) is deliberately neutral; keep it that way.
- **README is bilingual.** `README.md` is English and `README.zh_tw.md` is Traditional Chinese. They share the same sections, screenshots and commands, so update both together, and check that every image and link path exists. UI labels quoted in the English pages stay in Chinese with an English gloss. The README is a short introduction; details belong in the bilingual pages under `docs/`.
- **CHANGELOG.** A user-visible change gets an entry under `## [Unreleased]` in `CHANGELOG.md` (Keep a Changelog, in English).
- **Tests.** Never weaken or delete a test to make it pass. If a test encodes the wrong contract, correct it to the real one and say so.
- **Frontend style.** `docs/frontend_style_audit.py` enforces these rules, and the capture scripts check them again at runtime:
  - padding, margin and gap in 4px steps;
  - font weights 400 and 600 only;
  - lucide icons at 16, 20 or 24 px with stroke 1.5;
  - no `backdrop-filter`, and no Tailwind shadow or blur utilities.

  Body text is 13px or larger, chart and meta text 12px or larger. Use the theme-aware `--ui-*` tokens in `src/web/src/styles/tokens.css` (`--ui-chrome-*`, `--ui-panel-*`, `--ui-story-*`, `--ui-code-*` and the base `--ui-*` set) instead of new colours, and never hard-code a dark surface. Keep accessible names and roles stable, because the tests and capture scripts select elements by them.
- **access-kit.** Do not hand-edit `crates/access-kit/`. There is one kit lineage: change the canonical copy, then replace the whole folder in every host and run `python3 -B crates/access-kit/scripts/snapshot.py --check` (last replaced on 2026-12-25). Password hashing, the sign-in attempt limit (`LoginGuard`) and the client address (`ClientResolver`, `ACCESS_TRUSTED_PROXIES`) come from the kit; do not add a second version in the host.
- **Passwords are 8–200 characters everywhere (owner decision, 2026-12-09).** That covers first-run setup, password changes, administrator dialogs and self-registration. The frontend reads the rule from `src/web/src/lib/passwordRules.ts`; the API enforces it in `auth::validate_password` and in the access-kit registration.
- **Usernames are 3–64 characters `[A-Za-z0-9_.-]`, display names 1–100.** The frontend reads both from `src/web/src/lib/accountRules.ts`; the API enforces them in `auth::validate_username` and `auth::clean_display_name`, and access-kit in its registration.
- **One of each in the frontend.** One fetch wrapper (`request` in `src/web/src/api.ts`, also used by `access/` and `registration/`), one `Dialog` and one `useConfirm` (`components/ui.tsx`) for every destructive action, one `copyText` (`lib/clipboard.ts`), one form-draft hook (`useDraft` in `lib/hooks.ts`). Extend these instead of adding a second version.
- **Rust incremental builds stay off.** `.cargo/config.toml` at the repo root sets `[build] incremental = false` for every package here. Incremental caches filled the disk on the owner's machine. Do not re-enable it, and do not set `CARGO_INCREMENTAL=1`. **Run `cargo clean` (in `src/api`, and in `crates/access-kit` if you built there) when you finish a work session.**
- **CI.** GitHub Actions on this account is blocked by a billing limit. A red or never-started CI run is not evidence that the code is broken, so verify locally with the commands above.
- **Git.** Commit, push or open PRs only when the owner asks.
- **Defaults to remember.**
  - Default port: 8585.
  - Session cookie: `cdp_session`.
  - Theme key in `localStorage`: `cdp.theme`.
  - Dev origin: exactly `http://127.0.0.1:5173`.
  - `CDP_PUBLIC_URL` and `ACCESS_PUBLIC_URL` must share an origin.

## Known gaps (as of 2026-12-25)

- The 2026-12 work (the UI polish, the bilingual README, the refreshed screenshots and this context) shipped on 2026-12-08 in one squash-merged pull request.
- Real GitHub and Google sign-in has never been exercised against the real providers; only the feature-gated loopback mock provider has been used (last run 2026-12-25, for the access screenshots and recording).
- No committed script produces `first-login-*.png` or `access-login-unconfigured.png`; both sets were captured ad hoc (last on 2026-12-25, see verification.md). Every other documentation image and both recordings come from the scripts in `docs/` and were re-captured on 2026-12-25.
- The theme audit that proves "no dark slabs in light mode, WCAG AA text in both themes" is a scratch script, not committed (method in verification.md).
- The README cover is a light/dark pair: `docs/images/cover.svg` (light) and `cover-dark.svg` (dark), switched with `<picture>`. Edit both together and keep the light one light end to end. `cover-preview.png` is the light cover rendered at 1440 × 720 (the same steps as `docs/verify-signal-console.py`).
- The unsaved-changes guard (`lib/unsaved.tsx`, `useBlocker`) covers links, the site switcher, Back and closing the tab. Signing out does not ask.
- 2026-12-08: names of the private sibling projects were removed from the current tree: the design specs `docs/superpowers/specs/2026-11-27-themed-motion-design.md` and `2026-11-27-access-design.md` (now labelled 「私有儀表板 A／B／C」, private dashboards A/B/C), `docs/registration-verification.md`, `docs/verify-registration.py` (the admin page now comes from `--admin-path`, default `/settings`), unused fixture fields in `src/web/src/registration/ProfileName.test.tsx`, and the vendored `crates/access-kit` `INTERFACES.md` / `VERIFICATION.md` (`SNAPSHOT.json` regenerated; the four public copies are identical). Older git history still contains the names; it was deliberately not rewritten. Do not add such names back. A case-insensitive name scan also matches one romanised given name in the synthetic name table of `src/api/src/demo.rs`; it is an ordinary personal name and was left as it is.
- The 12px card radius (`--ui-radius`) departs from the 0/4/8px rule in `docs/superpowers/specs/2026-11-27-themed-motion-design.md` (see [decisions.md](context/decisions.md)).
- The journey chart scrolls horizontally when there are many events; that is by design.

## Context records

- [context/legacy-origin.md](context/legacy-origin.md): what the earlier internal system did and how it maps to this rewrite. Read it before changing label, segment, identity or tenant semantics, or when asked how the old system behaved.
- [context/architecture.md](context/architecture.md): request flow, data model, auth and access, background jobs, configuration and invariants. Read it before touching the API, ingestion, storage or config.
- [context/decisions.md](context/decisions.md): dated decisions and owner preferences. Read it before revisiting design, naming, UI tokens or deployment shape.
- [context/verification.md](context/verification.md): test suites and last counts, audits, smoke test, the capture workflow and its tooling quirks, and what is unverified. Read it before running checks or claiming something is verified.
