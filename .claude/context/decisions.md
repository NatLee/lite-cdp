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

- **2026-12-09, owner decision: one password rule.** Every password is 8–200 characters, counted as characters rather than bytes: first-run setup, password changes, administrator-created or reset accounts, and self-registration, which had required 12–256.
  - **access-kit.** The vendored kit changed only through the shared patch applied identically to the four public repos (`src/registration.rs`, boundary tests in `tests/registration.rs`, `INTERFACES.md`). `SNAPSHOT.json` was regenerated; only those three files' hashes and the source hash changed, so the snapshot had not drifted.
  - **Host.** `auth::validate_password` uses the same range and one message, 「密碼需為 8 到 200 個字元」.
  - **Web.** The web app reads the rule, its hint 「8 到 200 個字元。」 and its message from `src/web/src/lib/passwordRules.ts` in registration, first-run setup, account settings and the admin account dialog.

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
  - **A final override layer** (`src/web/src/polish.css`) instead of rewriting the older CSS. This was lower risk with no new dependencies. It was consolidated away on 2026-12-25 (see below).
  - **Tokens.**
    - The light theme uses a warm off-white background with white cards, soft olive-grey rules and an olive accent.
    - The dark theme uses a graphite background with a lime accent.
    - At the time the journey chart (the "instrument") stayed dark in both themes; the 2026-12-09 rule below replaced that.
  - **Cards.**
    - Cards are now **12px radius with a 1px, 5%-alpha shadow**, and controls are 8px. This knowingly departs from the 0/4/8px rule above, to meet the owner's request for a more polished look.
    - If the owner prefers the stricter rule, change `--ui-radius` in `styles/tokens.css`.
  - **Type.**
    - The minimum text size is 12px.
    - Small eyebrow labels are sans-serif and no longer wide-tracked monospace, for Chinese legibility.
    - Page titles are 28px and stat numbers 32px.
  - **Mobile.** The people list hides secondary columns and shows labels under the name instead of scrolling sideways.
  - **Lint.** The frontend has no ESLint/Prettier, and none was added. The checks are `tsc -b`, vitest and the style audit; Rust uses `cargo fmt` and `clippy -D warnings`.
- **2026-12-09, owner rule: light mode is light end to end.** The owner had already rejected "a light theme with a dark sidebar and dark chart panels" in a sibling repo and asked for this repo to follow the same rule. Before this change the light theme still had a near-black header and navigation, a dark journey instrument (overview and person pages), a dark 「一段程式」 install hero, dark code blocks and a dark left half on the sign-in, first-login and registration pages.
  - **Rule.** In light mode there are no large near-black surfaces: the header and navigation are white with a quiet olive active state; the journey instrument is white; the install hero and sign-in story use a soft olive tint (`--ui-story`); code samples sit on a light code surface. Only the logo tile, small accents and transient toasts may stay dark. Do not bring back dark slabs in light mode and do not force the `dark` class onto parts of the light layout.
  - **Colour.** On white, text and lines use the deep olive `--ui-accent` `#4b5e00` (7.2:1; 6.1:1 on the selected-row tint); secondary text `--ui-muted` `#5b6451` (6.2:1); lime `#c7e45b` (`--ui-lime`, `--ui-node-active`) is only a fill or highlight, with `--ui-on-lime` text (12.2:1). The olive primary button stays `brand-600` `#596d00` with white text (5.8:1).
  - **How it is built.** The always-dark literals and the old `--ink-*` tokens were replaced by theme-aware tokens (now in `src/web/src/styles/tokens.css`): `--ui-chrome-*` (header and navigation), `--ui-panel-*` and `--ui-node*` (journey instrument), `--ui-story-*` (install hero and sign-in story), `--ui-code-*` and `--ui-scrollbar`. `html.dark` gives the same tokens the previous dark values, so dark mode looks as before. `index.css`, `signal-console.css`, `journey-motion.css` and the journey SVG (`JourneyExplorer.tsx`, now CSS classes instead of hard-coded `stroke`/`fill`) all read these tokens; unused dark rules for the old install banner were deleted.
  - **Checked.** A scratch audit (not committed) looked at 56 page/theme/width combinations (every route plus sign-in, registration and first-login, light and dark, 1440 and 390 px): no near-black surface larger than 6,000 px² in light mode, no text below WCAG AA in either theme, no horizontal overflow.

- **2026-12-25, UI round 2.** The owner asked again for a better interface. Decisions made by the implementer:
  - **The task comes first.** The overview opens with the metric cards, the install page with the snippet, the person page with the visit. The large install banner, the section numbers and the "OBSERVE THE JOURNEY" ornament were removed; brand eyebrows and headlines stay.
  - **Install page tabs.** One task per tab instead of one 5,000 px page. Drafts survive switching tabs and saving another form.
  - **One stylesheet structure.** The override layers were merged into `styles/*.css` in `@layer components`. The merge was checked by comparing computed styles element by element on 16 screens at seven widths in light (two in dark) before any design change.
  - **Disabled accounts keep their site memberships**: `set_members` leaves rows of disabled users that were not listed, because the form cannot show them.
  - **Web font.** Noto Sans TC stays the chosen face; only its loading became non-blocking.

- **2026-12-25, one access-kit lineage.** The hosts share one canonical kit again; this repo's copy was replaced as a whole. Consequences here:
  - `CDP_TRUST_PROXY` is gone. `ACCESS_TRUSTED_PROXIES` is an exact number, used for sign-in, OAuth and the collector alike, because a yes/no switch cannot express a second proxy.
  - Password guesses count per client address and account (5) and per client address (30) in five minutes, before hashing. There is deliberately no account-only limit: it would let anyone lock a known account.

## Documentation

- **2026-12-09, owner request.** The README cover is light as well.
  - `docs/images/cover.svg` is the light version: warm off-white page, white schematic card, deep-olive lines and text, and lime only on small fills (identify nodes, the member-ID tag, a short bar).
  - `docs/images/cover-dark.svg` repeats it in the dark theme's graphite style.
  - Both READMEs switch between them with `<picture>` and `prefers-color-scheme`, as the other rewrites do.

- **2026-12-07.** The README leads with an illustrated tour of each main screen, before setup (replaced on 2026-12-22, below). Screenshots come only from the isolated synthetic demo, regenerated by the scripts in `docs/`.
- **2026-12-22, owner request.** The README is a short introduction: what it does, a six-picture gallery, quick start and a documentation table. The illustrated tour moved to `docs/tour.md`; setup, accounts and development have their own pages, each in both languages.
- **2026-12-08, owner request.** The README is bilingual:
  - `README.md` is English and `README.zh_tw.md` is Traditional Chinese, each with a language switch at the top.
  - Both have the same sections, screenshots and commands.
  - The English reads as native technical writing. UI labels stay in Chinese with an English gloss.
- **2026-12-08, owner rule.** Rust incremental compilation is off across the repo (`.cargo/config.toml`), because incremental caches filled the disk. Run `cargo clean` after each work session.
- **2026-12-08.** Project context for Claude Code lives in `.claude/CLAUDE.md` and `.claude/context/`. Local-only Claude files stay ignored.
