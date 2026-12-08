# Decisions

Dated decisions, their reasons, and what the owner has asked for or rejected. Read this before revisiting design, naming, UI tokens, deployment shape or documentation conventions. Each entry names its source:

- `CHANGELOG.md`
- `docs/superpowers/specs/*` (in this repo)
- the release notes for v1.0.0
- the owner's instructions in the 2026-12 rounds

## Product and naming

- **Names.** The product is **Lite CDP**. The UI identity is **Signal Console**, with the tagline "Know the signal. Understand the person." The Rust crate and binary are `lite-cdp`. Environment variables use the prefix `CDP_`, except the access-kit ones, which use `ACCESS_`. The session cookie is `cdp_session`. These names are fixed.
- **Positioning.** A small, self-hosted CDP for one or a few sites, backed by a single SQLite file. It is explicitly not for real-time ad-platform sync, app or offline joins, or very high event volumes (README "Good fit, bad fit").
- **Licence and audience.** MIT © Nat Lee. The repo is meant to become open source, so no company, customer or legacy repository names appear in it. The UI copy is Traditional Chinese.

## Identity and collection (2026-11-28; `docs/superpowers/specs/2026-11-28-signal-console-design.md`)

- **Explicit identity.** Identity is explicit and site-scoped:
  - the browser id is random and first-party; it is not a fingerprint;
  - `identify.user_id` is the preferred subject;
  - distinct non-empty `user_id`s never merge by email;
  - signed (HMAC) member IDs are optional.
- **Why.** The earlier internal system keyed people on fingerprints, names and emails (see [legacy-origin.md](legacy-origin.md)). The rewrite drops every inferred identity.
- **Existing sites.** A site that predates collection policies keeps the legacy collection profile. The recommended minimal profile takes effect only after an explicit save, so upgrades never change behaviour silently.
- **Installation receipts.** Receipts exist to prove an installation; they never create analytics rows.

## Accounts and access

- **2026-11-27, access** (`docs/superpowers/specs/2026-11-27-access-design.md`).
  - The owner confirmed GitHub and Google account linking and sign-in, plus OAuth for MCP and API.
  - The shared protocol comes from the vendored `crates/access-kit` snapshot. It is not to be forked; the app keeps its own adapter and frontend.
  - Domain operations are read-only. `reports:read` and `people:read` are separate scopes, and person-level data requires `people:read`.
  - MCP has no tools for notifications, account management, imports or key rotation.
  - An API key is shown once and never stored in `localStorage`.
  - When provider credentials are missing, the UI explains why instead of failing.
- **2026-11-27, first login** (`…/2026-11-27-first-login-design.md`). There is a dedicated `/first-login` route. An inline login variant and a broad onboarding wizard were both rejected.
- **2026-11-27, registration** (`…/2026-11-27-registration-design.md`).
  - Later accounts come through password or Google/GitHub registration, with administrator review.
  - Registration is **closed by default**. This was the implementer's decision, announced to the owner.
  - Every applicant becomes a member. There is no merging by email; third-party identity is provider plus subject.

## Deployment

- **2026-11-28** (`…/2026-11-28-nginx-compose-design.md`). The owner asked for nginx in front and one Compose file.
  - nginx is the only published service, and it serves the SPA itself; a separate static container adds no useful boundary.
  - The standalone image stays for direct runs and CI.
  - The SQLite volume name and the port, 8585, are preserved.
- **2026-11-29.** v1.0.0 was tagged as the first baseline (`CHANGELOG.md`).

## Visual design

- **2026-11-27, themed motion** (`…/2026-11-27-themed-motion-design.md`). These constraints cover the eight sibling rewrites:
  - one accent family; warm or cool neutrals;
  - no purple-blue marketing gradients, glows or glass;
  - font weights 400 and 600;
  - spacing in 4px tokens;
  - Lucide icons at 16, 20 or 24 px with stroke 1.5;
  - ordinary surfaces with 0, 4 or 8px radii and thin borders;
  - no persistent heavy shadows.

  `docs/frontend_style_audit.py` enforces spacing, weights, icons and blur. It does not check radius.
- **2026-11-28, Signal Console palette** (`…/signal-console-design.md`). Graphite `#101211`, chalk `#F4F5EF`, olive `#596D00` and lime `#C7E45B`. Neutral surfaces stay neutral and borders stay visible.
- **2026-11-27, cover and story** (`…/2026-11-27-cover-workflows-design.md`).
  - The README keeps an editable SVG brand cover plus a real operation story: pick a visitor and a visit, read an event, open the same person's timeline.
  - Sessions are grouped only by a real `session_id`. Events without ids are never stitched into an invented journey.
- **2026-12-07, UI polish round.** The owner asked: "check whether the rewritten content has any problems, then optimise the interface so it looks better; finally, when revising the README, illustrate it with screenshots." The constraints were to keep the identity and every feature, and to add no heavy dependencies.
  - **A final override layer** (`src/web/src/polish.css`) instead of rewriting the older CSS. This was lower risk with no new dependencies. Consolidation is still pending.
  - **Tokens.**
    - The light theme uses a warm off-white background with white cards, soft olive-grey rules and an olive accent.
    - The dark theme uses a graphite background with a lime accent.
    - The journey chart (the "instrument") stays dark in both themes.
  - **Cards.**
    - Cards are now **12px radius with a 1px, 5%-alpha shadow**, and controls are 8px. This knowingly departs from the 0/4/8px rule above, to meet the owner's request for a more polished look.
    - If the owner prefers the stricter rule, change `--ui-radius` in `polish.css`.
  - **Type.**
    - The minimum text size is 12px.
    - Small eyebrow labels are sans-serif and no longer wide-tracked monospace, for Chinese legibility.
    - Page titles are 28px and stat numbers 32px.
  - **Mobile.** The people list hides secondary columns and shows labels under the name instead of scrolling sideways.
  - **Lint.** The frontend has no ESLint/Prettier, and none was added. The checks are `tsc -b`, vitest and the style audit; Rust uses `cargo fmt` and `clippy -D warnings`.
- **Light-theme caution.** On 2026-12-08, for a sibling repo, the owner disliked dark sidebars and large dark panels inside a light theme. Here the light theme still has a graphite header and the always-dark journey chart. The owner has not raised this for this repo; ask before adding more dark surfaces to light mode.

## Documentation

- **2026-12-07.** The README leads with an illustrated tour of each main screen, before setup. Screenshots come only from the isolated synthetic demo, regenerated by the scripts in `docs/`.
- **2026-12-08, owner request.** The README is bilingual:
  - `README.md` is English and `README.zh_tw.md` is Traditional Chinese, each with a language switch at the top.
  - Both have the same sections, screenshots and commands.
  - The English reads as native technical writing. UI labels stay in Chinese with an English gloss.
- **2026-12-08, owner rule.** Rust incremental compilation is off across the repo (`.cargo/config.toml`), because incremental caches filled the disk. Run `cargo clean` after each work session.
- **2026-12-08.** Project context for Claude Code lives in `.claude/CLAUDE.md` and `.claude/context/`. Local-only Claude files stay ignored.
