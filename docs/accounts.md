English | [繁體中文](accounts.zh_tw.md) · [Back to the README](../README.md)

# Accounts and registration

## First sign-in and creating the administrator

On a blank installation, the home page, the sign-in page and every page that requires sign-in redirect to `/first-login`. Enter a username of 3–64 letters, digits or `. _ -`, an optional display name, and a password of 8–200 characters with confirmation, then press 建立管理員 (Create administrator) to enter the workspace as the new administrator. If the passwords differ, no request is sent.

This page exists only to create the first administrator. An installation that already has accounts shows `/login` instead; other members are added by an administrator or apply according to the registration setting. If another administrator finishes setup first, a stale page turns into the sign-in page automatically. A legitimate same-site OAuth authorisation flow resumes after the account is created.

Keep `CDP_PUBLIC_URL` and `ACCESS_PUBLIC_URL` on the same origin for the Docker public URL. Steps and real-browser verification are in the [first sign-in verification record](first-login-verification.md).

![First sign-in page](images/first-login-1440-light.png)

## Member registration and review

`/first-login` only creates the first administrator. Later members reach `/register` from 註冊帳號 (Register) on the sign-in page, which shows the link only while registration is open to applications; new installations have registration closed. Under 設定 → 註冊與審核 (Settings → Registration and review) an administrator chooses closed, approval required, or open. Closing only stops new applications; ones already submitted can still be handled.

Password registration includes a confirmation field. Usernames are 3–64 alphanumerics or `. _ -` and passwords are 8–200 characters (the same rules as first-run setup and administrator-created accounts), and the display name is optional, up to 100 characters. Once Google/GitHub are configured, the registration page shows only the available providers. Third-party registration creates a regular member and never merges into an existing account by email; the existing third-party sign-in entry still only signs in accounts that are already linked.

Pending or rejected accounts cannot enter the workspace or use the API/MCP. Administrators review applications by status tab, approving them or rejecting with a reason; the log below keeps the time and operator of each application, review and registration-setting change. Disabling or enabling an existing account does not replace registration review.

The [registration and review verification record](registration-verification.md) has the test scope and real-browser screenshots.

Real Chrome captures: [registration page, desktop light](images/registration-register-desktop-light.png) · [administrator review, mobile dark](images/registration-review-mobile-dark.png). All eight desktop/mobile, light/dark screenshots are in the verification record. After building, run `python docs/verify-registration.py --binary /path/to/binary` to reproduce the whole flow; it needs Python Playwright and Google Chrome (or `PLAYWRIGHT_CHROMIUM_EXECUTABLE`).

## Account linking, OAuth, API and MCP

The built-in Connections screen (連線與存取) links GitHub/Google, creates and revokes keys, manages application grants and reconciles real usage. `reports:read` only reads sites and aggregate reports; `people:read` is required for individual events, full event URLs and properties. New keys exclude individual events unless you tick the extra scope. The consent page shows which site an application returns to and warns when the application registered itself; administrators can delete an application together with all its grants. Configuration and protocol details are in the [access guide](access.md); for a real local run, see the [recording](images/access-workflow.webm) and the [audit screenshot](images/access-03-usage.png).
