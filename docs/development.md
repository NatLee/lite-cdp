English | [繁體中文](development.zh_tw.md) · [Back to the README](../README.md)

# Development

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

The API and collection formats are in [docs/api.md](api.md).

## Re-capturing the screenshots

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

All three scripts check for page errors and horizontal overflow, and apply the [frontend style audit](frontend_style_audit.py) (4px spacing, two font weights, icon sizes).

## Design and verification

[Industry interface design and verification](industry-design.md) covers the purpose-built components and their interaction with real data; [visual insights design and verification](visual-insights.md) covers the distribution definitions and how they were checked; the [original layout record](design.md) covers layout, responsiveness, backend fixes and verification scope. All three describe the design at the time they were written. The cover is an editable SVG in a [light](images/cover.svg) and a [dark](images/cover-dark.svg) version, picked by your colour scheme; application screens are re-captured by the [capture script](capture-screenshots.py) against an isolated demo instance. The shared colour, radius and shadow tokens live in `src/web/src/styles/tokens.css`.
