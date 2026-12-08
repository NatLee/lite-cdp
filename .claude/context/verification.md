# Verification

How this repo is checked: the suites and their last counts, the audits, the smoke test, the screenshot and capture workflow with its tooling quirks, and what has not been verified. Read this before running checks or before saying something is verified.

## Suites (last run 2026-12-07/08 on macOS, all passing)

| Check | Command | Last result |
|---|---|---|
| Rust format | `cd src/api && cargo fmt --check` | pass |
| Rust lint | `cd src/api && cargo clippy --all-targets -- -D warnings` | pass |
| Rust tests | `cd src/api && cargo test` | 70 passed, 0 failed (unit and integration binaries) |
| Tracker | `node --test src/api/tests/tracker.test.mjs` | 20 passed |
| Frontend tests | `cd src/web && pnpm test` | 14 files, 64 tests passed |
| Type check and build | `cd src/web && pnpm build` (`tsc -b && vite build`) | pass |
| Style audit | `python3 docs/frontend_style_audit.py` | PASS, 38 source files |
| Smoke test | `bash docs/smoke-test.sh http://127.0.0.1:<port>` on a new, empty instance | `smoke test ok` |

There is no frontend lint script. The access-kit has its own suite, which this repo does not normally run; see `crates/access-kit/README.md`.

CI (`.github/workflows/ci.yml`) has three jobs:

- **api:** fmt, clippy `--locked` and test `--locked`.
- **web:** `pnpm install --frozen-lockfile`, then test and build.
- **docker:** builds the standalone image and runs the smoke test against it.

**GitHub Actions on this account is blocked by a billing limit**, so hosted runs do not start or fail for reasons unrelated to the code. Always verify locally.

## Audits built into the scripts

- **Style audit.** `docs/frontend_style_audit.py` statically checks:
  - spacing in 4px steps;
  - font weights 400 and 600;
  - Lucide icons at 16, 20 or 24 px with stroke 1.5;
  - no `backdrop-filter`, and no Tailwind shadow or blur utilities.

  Its `assert_computed_styles` runs again inside every capture or verify script on the live page, so a style regression fails the capture.
- **Page checks.** Every capture script also asserts no page errors and no horizontal overflow at 1440 and 390 px.
- **Imports.** Run the scripts from the repo root as `python docs/<script>.py`, so that `frontend_style_audit` can be imported.

## Screenshot and capture workflow

The README's "Re-capturing the README screenshots" section gives the commands. This section covers the quirks.

- **Python and browser.**
  - Python Playwright is not vendored; use any virtualenv that has `playwright`. Pillow was not available, so crop on macOS with `sips`.
  - The scripts default to installed Google Chrome (`channel="chrome"`; `PLAYWRIGHT_CHANNEL` overrides this for `capture-screenshots.py` and `capture-workflow.py`).
  - To use another Chromium, such as Playwright's cached Chrome for Testing, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. The capture scripts, `verify-signal-console.py` and `verify-registration.py` honour it. `verify-insights.py` honours only `PLAYWRIGHT_CHANNEL`, which defaults to Chrome.
  - Do not download browsers just for this.
- **`docs/capture-screenshots.py`.** It is read-only against a running demo instance and needs:
  - `DEMO_URL` and `DEMO_PASSWORD` (plus optional `DEMO_USERNAME`, default `demo`);
  - the demo seeded with `lite-cdp demo`, using `CDP_DEMO_PASSWORD`.

  It writes `screenshot-*` for every main screen, the dark variants (overview, journey, people) and the mobile variants (overview, people). Run it last if other scripts have touched the same files.
- **`docs/verify-signal-console.py`.**
  - It starts its own server on a temporary database, plus a separate-origin shop fixture. It strips `CDP_*` and `ACCESS_*` from the child environment.
  - Ports are random unless `SIGNAL_VERIFY_PORT` and `SIGNAL_VERIFY_FIXTURE_PORT` are set.
  - It writes `signal-*`, `cover-preview.png`, several `screenshot-*` files and `docs/signal-console-browser.json`. Use `--no-captures` to verify without rewriting images.
- **`docs/verify-registration.py`.**
  - It starts its own blank instance (`--port`, `--binary`, `--output-dir`) and writes eight `registration-*.png`.
  - Unlike the signal script, **it passes your environment through**: an exported `CDP_DATABASE_PATH` (or `CDP_BIND`, `CDP_PUBLIC_URL`, `ACCESS_PUBLIC_URL`) makes it reuse that database, and then it fails at "建立管理員". Run it with those variables unset.
- **`docs/capture-workflow.py`.**
  - It needs a running demo (same variables as `capture-screenshots.py`).
  - It writes `workflow-01..03.png`, then records `feature-motion.webm`.
  - Video needs the ffmpeg build that matches the installed Playwright package. Here only a mismatched cached build existed; symlinking it under a custom `PLAYWRIGHT_BROWSERS_PATH` did not help (`Video.save_as: ENOENT`).
  - On 2026-12-07 the PNGs were produced by a scratch copy of the script with recording removed. The `.webm` was not refreshed.
  - The owner's notes suggest Homebrew ffmpeg as an alternative; that is untested here.
- **`docs/capture-access.py`.**
  - It needs:
    - `ACCESS_SCREENSHOT_PASSWORD`;
    - `ACCESS_CAPTURE_PROBE`, the path to an official MCP SDK probe binary;
    - for `--mock-providers`, a host built with `--features access-kit/test-support`, with `ACCESS_TEST_MOCK_PROVIDER_URL` pointing at the kit's mock provider example.
  - It records `access-workflow.webm` and writes `docs/access-qa.json`. `ACCESS_CAPTURE_LEGACY_PACING=1` adds quota pauses.
  - **It was not run in 2026-12.** The static `access-*.png` files were re-captured with an ad-hoc script against a fresh demo that had placeholder provider credentials and no mock, so they show the "not linked" state.
- **`first-login-*.png`.** No script produces these. They were captured ad hoc at `/first-login` on an empty instance: 1440×1000 viewport and 390 px full page, light and dark.
- **`docs/smoke-test.sh`.** It needs a fresh, empty instance, plus `curl` and `openssl`. It creates its own random admin password and exercises setup, sites, collection, identity, labels, segments and export.
- **Headless walk.** On 2026-12-07 an uncommitted ad-hoc walk visited every route in light and dark at 1440 and 390 px. It found no console errors, no responses of 400 or above, and no overflow.

## Not verified (be explicit when reporting)

- The Docker Compose / nginx path, `docs/verify-signal-compose.py` and `docs/verify-insights.py` were not re-run after the 2026-12 UI changes.
- GitHub and Google sign-in have never been exercised against the real providers.
- These still reflect the older UI or run:
  - `feature-motion.webm`
  - `access-workflow.webm`
  - `docs/access-qa.json`
- Legal or consent compliance of any real site's integration is out of scope (see the v1.0.0 release notes).

## Housekeeping

- Use only ports and data directories you own. Point `CDP_DATABASE_PATH` at a throwaway file outside the repo, because `*.db` files are ignored but still clutter the tree.
- Stop every server you started.
- Run `cargo clean` when finished; incremental builds are disabled for the same disk reason.
