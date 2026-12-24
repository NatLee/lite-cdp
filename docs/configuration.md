English | [繁體中文](configuration.zh_tw.md) · [Back to the README](../README.md)

# Setup and configuration

## Quick start

```bash
git clone https://github.com/NatLee/lite-cdp.git
cd lite-cdp
docker compose up -d --build
```

Only nginx publishes `8585`. It serves the frontend assets and forwards API, OAuth and MCP traffic to the internal `lite-cdp` service. Data stays in one SQLite volume.

```mermaid
flowchart LR
  Browser[Browser / API / MCP] -->|:8585| Nginx[nginx]
  Nginx --> Static[Frontend static files]
  Nginx --> API[Internal Rust API]
  API --> SQLite[(SQLite volume)]
```

The URL in your browser must match `ACCESS_PUBLIC_URL` exactly; the default is `http://127.0.0.1:8585`. For a real HTTPS domain, the existing URL variables, proxy routing and upgrades, see the [nginx deployment notes](nginx-deployment.md).

Open <http://127.0.0.1:8585>. The first visit asks you to create the administrator account. Then:

1. Add a website under 所有網站 (All sites).
2. The 安裝與設定 (Install and settings) page has a one-line tracking snippet. Paste it into the `<head>` of every page:

   ```html
   <script async src="http://127.0.0.1:8585/t.js" data-key="your-tracking-key"></script>
   ```

3. On the same page, choose what to collect under 採集政策 (Collection policy) and save. Start from the minimum-collection preset and wire up the consent callback below; a site that never saves a policy collects pageviews, clicks and scrolls without asking for consent.
4. Confirm the origin and events with an installation test receipt first. Real pageviews only reach the list once the test code is removed.

To see what it looks like with data, create a sample account, site and visitors in an **empty** database (the password is printed to the terminal):

```bash
docker compose run --rm lite-cdp lite-cdp demo
```

If you forget a password:

```bash
docker compose exec lite-cdp lite-cdp reset-password <username>
```

## Tracking snippet

Install the loader once. After the configuration has loaded, connect your CMP and login system; **the consent decision is stored by your site and supplied again on every page load**.

```js
function send(command, ...args) {
  (window.cdpq = window.cdpq || []).push([command, ...args]);
}

// Call from your own CMP's update callback; while consent is required, no ID is created and no events are buffered.
function onAnalyticsConsent(granted) {
  send("ready", tracker => tracker.consent(granted));
}

// Call after consent, on successful login; user.id must be a stable member ID on this site.
function onLogin(user) {
  send("ready", tracker => tracker.identify({
    user_id: String(user.id), email: user.email, name: user.name, plan: user.plan
  }));
}

function onLogout() {
  send("ready", tracker => tracker.reset());
}

// Call only when the action really happens, never from a function that runs on every render.
send("track", "add_to_cart", { sku: "A-1001", price: 1280 });
```

`user_id` is an explicitly asserted identity, not visitor verification; you can enable server-side HMAC signing of member IDs. The older `identify({ email })` still works, but it never merges people with different `user_id` values. `name` and `account` are base fields; other flat fields are collected according to the traits allowlist. Data boundaries, logout, cross-tab behaviour, signing and every framework example are in the [tracking contract](tracking.md).

| Script attribute | Description |
|---|---|
| `data-key` | Required. The site's public tracking key |
| `data-respect-dnt="true"` | Extra restriction: respect the browser's DNT |
| `data-auto-page="false"` | Disable the initial and automatic route pageviews; call `page()` manually |
| `data-auto-click="false"`, `data-auto-scroll="false"` | Additionally disable automatic click/scroll capture |
| `data-spa-mode="history\|hash\|manual"` | Choose the router lifecycle; in manual mode do not also use automatic routes |
| `data-endpoint="https://…/collect"` | Custom collector; public configuration is still read from the script's origin |
| `data-test-token="…"` | Installation-receipt mode; expired or wrong-site tokens are rejected, never turned into real data |

`data-cdp-ignore` excludes clicks inside a region, and `data-cdp-click="add_to_cart"` names a click. When click text is turned off the server normalises the name to `click`. The `props` of manual events are supplied by your site; URL cleanup does not recursively mask text inside props. Use `cdp.status()` or the `cdp:diagnostic` event to inspect duplicate installations, conflicts, stale identity ordering, transport failures and drop counts. The current tracker protects login order with a cross-tab sequence; identify-only calls from older trackers without mutation metadata are still processed in arrival order. See the tracking contract for details.

### Putting it on the internet

Put a reverse proxy with HTTPS in front (Caddy, nginx, …), then set:

- `CDP_PUBLIC_URL`: the externally visible URL. The snippet on the install page is built from it, and when it is https the session cookie gets `Secure`.
- `ACCESS_TRUSTED_PROXIES`: exactly how many reverse proxies a request passes before it reaches the server. Use `2` with your HTTPS proxy in front of the bundled nginx, or `1` when the proxy talks to the server directly. Sign-in and rate limits count per visitor address: too low and all visitors share one limit, too high and a visitor can fake an address. Every proxy must add its peer to `X-Forwarded-For`.
- Fill in each site's allowed origins with its own URL. The tracking key is in your page source and anyone can read it; once origins are set, another website cannot send data with your key.

## Privacy

Lite CDP stores personal data. Inform visitors and obtain consent as the law where you operate requires. The software itself does the following:

- **No IP storage.** IPs are used only in memory for rate limiting. They are not in the database or in the logs of the bundled nginx and API; a proxy you put in front has its own logs.
- **No cookies or fingerprinting to recognise people.** The tracker stores a cryptographically random ID in first-party `localStorage`, isolated per site ID. A different origin (including subdomains), another device, a private window or cleared storage is never recognised automatically. Only logging in with the same `user_id` connects them within one CDP site. The admin console itself signs in with a separate HttpOnly cookie.
- **Configurable retention.** `CDP_RETENTION_DAYS=365` removes events older than a year every 6 hours; by default nothing is deleted.
- **Delete a person.** An administrator presses delete on that person's page and their data, events and labels go together.
- **Consent and DNT.** Each site can require consent and respect DNT. Withdrawing consent discards the queue and identifiers and notifies open tabs on the same origin. History already received is handled with person deletion.
- **Per-site data reduction.** Queries can be removed or kept by allowlist, referrers can be reduced to the origin, and traits can be restricted to named fields.
- Recognisable crawlers are not recorded.

## Configuration

Everything is an environment variable and everything is optional. With docker compose, put them in a `.env` file in the same folder ([.env.example](../.env.example) has a sample).

| Variable | Default | Description |
|---|---|---|
| `CDP_PORT` | `8585` | Port published by docker compose |
| `CDP_PUBLIC_URL` | | Externally visible URL, for example `https://cdp.example.com` |
| `CDP_COOKIE_SECURE` | Follows `CDP_PUBLIC_URL` | `true` / `false`, forces whether the cookie carries `Secure` |
| `ACCESS_TRUSTED_PROXIES` | `0`; Docker Compose `1` | How many trusted reverse proxies stand in front of the server, 0 to 8; `2` when another HTTPS proxy sits in front of the bundled nginx |
| `CDP_RATE_LIMIT` | `600` | Maximum submissions per address per minute (an IPv6 /64 counts as one); `0` disables the limit |
| `CDP_RETENTION_DAYS` | `0` | Days to keep events before automatic deletion; `0` keeps them |
| `CDP_BIND` | `0.0.0.0:8585` | Address the server listens on |
| `CDP_DATA_DIR` | `data` (`/app/data` in the image) | Folder for the SQLite database |
| `CDP_DATABASE_PATH` | `<CDP_DATA_DIR>/lite-cdp.db` | Database file |
| `CDP_STATIC_DIR` | `src/web/dist` (`/app/web` in the image) | Location of the frontend files |
| `CDP_DEMO_PASSWORD` | Randomly generated | Password for the sample account created by the `demo` command |

### Backup

All data lives in one SQLite database inside the `lite-cdp-data` volume. While the server runs, recent writes sit in a separate `lite-cdp.db-wal` file, so copying only `lite-cdp.db` loses them. Stop the API first, then copy the whole folder:

```bash
docker compose stop lite-cdp
docker compose cp lite-cdp:/app/data ./lite-cdp-backup
docker compose start lite-cdp
```

To back up without stopping, run SQLite's own online backup against the database file (this needs the `sqlite3` tool): `sqlite3 lite-cdp.db ".backup 'lite-cdp-backup.db'"`. Never copy the files of a running server directly.
