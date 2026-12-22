# Verification

How this repo is checked: the suites and their last counts, the audits, the smoke test, the screenshot and capture workflow with its tooling quirks, and what has not been verified. Read this before running checks or before saying something is verified.

## Suites (last run 2026-12-09 on macOS, all passing)

| Check | Command | Last result |
|---|---|---|
| Rust format | `cd src/api && cargo fmt --check` | pass |
| Rust lint | `cd src/api && cargo clippy --all-targets --locked -- -D warnings` | pass |
| Rust tests | `cd src/api && cargo test --locked` | 71 passed, 0 failed (unit and integration binaries) |
| access-kit tests | `cargo test --all-features` on a byte-identical scratch copy of `crates/access-kit` (the crate has no `Cargo.lock`, so `--locked` cannot run in place; a copy keeps the vendored folder free of a lockfile and `target/`) | 33 passed, 0 failed |
| Tracker | `node --test src/api/tests/tracker.test.mjs` | 20 passed |
| Frontend tests | `cd src/web && pnpm test` | 14 files, 65 tests passed |
| Type check and build | `cd src/web && pnpm build` (`tsc -b && vite build`) | pass |
| Style audit | `python3 docs/frontend_style_audit.py` | PASS, 38 source files |
| Smoke test | `bash docs/smoke-test.sh http://127.0.0.1:<port>` on a new, empty instance | `smoke test ok` (2026-12-07) |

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
- **Theme audit (light end to end, 2026-12-09).** Not a committed script. A scratch Playwright pass opened every route plus sign-in, registration and first-login in light and dark at 1440 and 390 px (56 combinations). For each page it listed:
  - in light mode, any element with a near-black background (relative luminance below 0.06) larger than 6,000 px², excluding images and buttons;
  - in both themes, any text below WCAG AA (4.5:1, or 3:1 for 24px and 18.66px-bold text) against its composited background; colours were resolved through a canvas so `oklch()` values count;
  - horizontal overflow.

  Result: 0 dark slabs, 0 contrast failures, 0 overflow. Before the change the same pass found the header, navigation, journey instrument, install hero, code blocks and sign-in story as dark slabs, plus 25 contrast failures. Repeat it after any colour change.

## Screenshot and capture workflow

The "Re-capturing the screenshots" section of `docs/development.md` gives the commands. This section covers the quirks.

- **README gallery.** The README shows 1200x750 WebP crops from `docs/images/gallery/`, each linking to its full-size PNG. After re-capturing a screenshot, redo its crop, for example `magick screenshot-people-light.png -crop 1440x900+0+0 +repage -resize 1200x750 -quality 82 gallery/people.webp` (`identity.webp` is `1360x850+0+0` of `signal-identity-light.png`).

- **Python and browser.**
  - Python Playwright is not vendored; use any virtualenv that has `playwright`. Pillow was not available; crop with Homebrew `ffmpeg -i in.png -vf crop=W:H:X:Y out.png` (`sips --cropOffset` did not crop from the top-left reliably).
  - The scripts default to installed Google Chrome (`channel="chrome"`; `PLAYWRIGHT_CHANNEL` overrides this for `capture-screenshots.py` and `capture-workflow.py`).
  - To use another Chromium, such as Playwright's cached Chrome for Testing, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. The capture scripts, `verify-signal-console.py` and `verify-registration.py` honour it. `verify-insights.py` honours only `PLAYWRIGHT_CHANNEL`, which defaults to Chrome.
  - Do not download browsers just for this.
  - **Video (Playwright `record_video_dir`) needs Playwright's own ffmpeg build, which is not installed.** The working shim (2026-12-08):
    - make a scratch directory outside the repo;
    - symlink the cached Chromium folder (e.g. `chromium-1217`) into it;
    - add `ffmpeg-<rev>/ffmpeg-mac` as a symlink to Homebrew's `/opt/homebrew/bin/ffmpeg`. The revision is the one Playwright's error names; it is 1013 for the installed Python package.
    - Run the script with `PLAYWRIGHT_BROWSERS_PATH` pointing at that directory.

    Never modify the real Playwright cache. Pointing `ffmpeg-1013` at the older cached `ffmpeg-1011` build does not work (`Video.save_as: ENOENT`). The recordings come out as 1440-wide VP9 WebM; check them by extracting frames with `ffmpeg -ss <t> -i clip.webm -frames:v 1 out.png`.
- **`docs/capture-screenshots.py`.** It is read-only against a running demo instance and needs:
  - `DEMO_URL` and `DEMO_PASSWORD` (plus optional `DEMO_USERNAME`, default `demo`);
  - the demo seeded with `lite-cdp demo`, using `CDP_DEMO_PASSWORD`.

  It writes `screenshot-*` for every main screen, the dark variants (overview, journey, people) and the mobile variants (overview, people). Run it last if other scripts have touched the same files.
- **`docs/verify-signal-console.py`.**
  - It starts its own server on a temporary database, plus a separate-origin shop fixture. It strips `CDP_*` and `ACCESS_*` from the child environment.
  - Ports are random unless `SIGNAL_VERIFY_PORT` and `SIGNAL_VERIFY_FIXTURE_PORT` are set.
  - It writes `signal-*`, `cover-preview.png`, several `screenshot-*` files and `docs/signal-console-browser.json`. Use `--no-captures` to verify without rewriting images.
- **`docs/verify-registration.py`.**
  - It starts its own blank instance (`--port`, `--binary`, `--output-dir`) and writes eight `registration-*.png`. Since 2026-12-09 it checks the 8–200 password rule: 5 and 201 characters are refused without a request, and a 200-character password works end to end (check `password200`).
  - Unlike the signal script, **it passes your environment through**: an exported `CDP_DATABASE_PATH` (or `CDP_BIND`, `CDP_PUBLIC_URL`, `ACCESS_PUBLIC_URL`) makes it reuse that database, and then it fails at "建立管理員". Run it with those variables unset.
- **`docs/capture-workflow.py`.**
  - It needs a running demo (same variables as `capture-screenshots.py`).
  - It writes `workflow-01..03.png`, then records `feature-motion.webm` (needs the ffmpeg shim above).
  - Last run 2026-12-09 with the shim: PASS. The demo data is deterministic, so it picks the same visitor, session and event every time.
- **`docs/capture-access.py`.**
  - It needs:
    - `ACCESS_SCREENSHOT_PASSWORD`;
    - `ACCESS_CAPTURE_PROBE`, the path to an official MCP SDK probe binary;
    - for `--mock-providers`, a host built with `--features access-kit/test-support`, with `ACCESS_TEST_MOCK_PROVIDER_URL` pointing at the kit's mock provider example;
    - optionally `ACCESS_CAPTURE_CALLBACK_PORT`, to pin the OAuth callback fixture to a port you own (random by default).
  - It writes `access-01-login.png`, `access-02-credentials.png`, `access-consent.png`, `access-03-usage.png`, `access-mobile-{light,dark}.png`, records `access-workflow.webm` (needs the ffmpeg shim) and writes `docs/access-qa.json`. `ACCESS_CAPTURE_LEGACY_PACING=1` adds quota pauses.
  - **How it was run on 2026-12-08 and again on 2026-12-09** (PASS, 7 mock checks, 4 themed views):
    1. Build in `src/api` with `CARGO_PROFILE_DEV_DEBUG=0 cargo build --features access-kit/test-support --bin lite-cdp --example access_probe`. The probe is `target/debug/examples/access_probe`.
    2. Build the kit's `mock_provider` example with `--features test-support`. Building inside `crates/access-kit` would leave an untracked `Cargo.lock` and `target/` there, so it was built from a scratch copy, with `CARGO_TARGET_DIR` outside the repo and `CARGO_INCREMENTAL=0`.
    3. Start `mock_provider 127.0.0.1:<port>`.
    4. Seed a fresh database with `lite-cdp demo` and start the host. Set `ACCESS_TEST_MOCK_PROVIDER_URL` to the mock origin, and `CDP_PUBLIC_URL` and `ACCESS_PUBLIC_URL` to the host origin.
    5. Run the script with `--url <host origin> --mock-providers`. Set `ACCESS_SCREENSHOT_PASSWORD` to the demo password and `ACCESS_CAPTURE_PROBE` to the probe.
- **`access-login-unconfigured.png`.** No script produces it. It was captured ad hoc (last on 2026-12-09) from the login page of a plain demo instance with no provider credentials, which shows the same screen as the production image's defaults: 1440×1080 viewport, light.
- **`first-login-*.png`.** No script produces these. They were captured ad hoc (last on 2026-12-09) at `/first-login` on an empty instance, reached through `/settings`: 1440×1000 viewport and 390 px full page, light and dark.
- **Order used on 2026-12-09.** Every documentation image and both recordings were re-captured from a freshly seeded demo, in this order:
  1. `verify-signal-console.py`;
  2. `capture-screenshots.py`, which runs after the signal script so that it writes the shared `screenshot-*` files last;
  3. `verify-registration.py`;
  4. `capture-workflow.py`;
  5. `capture-access.py --mock-providers`;
  6. the ad hoc first-login and unconfigured-login shots.

  `cover.svg` / `cover-dark.svg` are hand-made SVGs (light and dark, redrawn on 2026-12-09). `cover-preview.png` is the light one rendered at 1440 × 720 the same way `verify-signal-console.py` does: `set_content` of the SVG, `svg{display:block;width:1440px;height:720px}`, screenshot. `docs/frontend_style_audit.py` only scans `src/web/src`, so it does not cover the covers.
- **`docs/smoke-test.sh`.** It needs a fresh, empty instance, plus `curl` and `openssl`. It creates its own random admin password and exercises setup, sites, collection, identity, labels, segments and export.
- **Headless walk.** An uncommitted ad-hoc walk visits every route in light and dark at 1440 and 390 px. On 2026-12-07 and 2026-12-09 it found no console errors, no responses of 400 or above, no text under 12px and no overflow.

## Not verified (be explicit when reporting)

- The Docker Compose / nginx path, `docs/verify-signal-compose.py` and `docs/verify-insights.py` were not re-run after the 2026-12 UI changes.
- GitHub and Google sign-in have never been exercised against the real providers; only the feature-gated loopback mock (last run 2026-12-09).
- Legal or consent compliance of any real site's integration is out of scope (see the v1.0.0 release notes).

## Housekeeping

- Use only ports and data directories you own. Point `CDP_DATABASE_PATH` at a throwaway file outside the repo, because `*.db` files are ignored but still clutter the tree.
- Stop every server you started.
- Run `cargo clean` when finished; incremental builds are disabled for the same disk reason.
