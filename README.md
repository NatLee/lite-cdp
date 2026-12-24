English | [繁體中文](README.zh_tw.md)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/cover-dark.svg">
    <img src="docs/images/cover.svg" alt="Lite CDP Signal Console: see how data and identity connect" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/NatLee/lite-cdp/actions/workflows/ci.yml"><img src="https://github.com/NatLee/lite-cdp/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/backend-Rust%20%2B%20axum-b7410e" alt="Rust + axum">
  <img src="https://img.shields.io/badge/frontend-React%20%2B%20Tailwind-596d00" alt="React + Tailwind">
  <img src="https://img.shields.io/badge/docker-nginx%20%2B%20API-2496ed" alt="Docker">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT">
</p>

Web analytics tells you how many people came this month. Marketing and sales usually want to know something else: **who** looked at the pricing page three times without leaving their details, whether last month's customers have been back, and who put something in the cart and never checked out.

**Lite CDP is a small customer data platform you host yourself**, for one or a few websites. Add one line to your pages and it records each visit as a path you can read. When a visitor logs in and your site passes their member ID, their anonymous history is attached to them. Then label people with rules, combine labels into lists, and export them for email or ad campaigns.

The data stays on your own machine, in one SQLite file. The interface is in Traditional Chinese.

## What it does

| Feature | What you get |
|---|---|
| **One-line install** | Automatic pageviews, clicks and scroll depth, including single-page apps; examples for React, Next.js, Vue, Nuxt and GTM |
| **Readable journeys** | Pages, interactions and logins of one visit laid out as a path, with a timeline per person |
| **Identity you can explain** | People are joined by the member ID your site sends, never guessed from IP, browser traits or an LLM |
| **Labels** | Rules such as "viewed pricing at least 3 times", applied to past data too |
| **Segments** | Combine labels, referrer, recency and page count, with a live count of who matches; export to CSV |
| **Privacy controls** | Per-site consent and Do Not Track, no stored IPs, configurable retention, delete a person entirely |
| **Several sites and members** | Each site has its own key and allowed origins; members see only the sites assigned to them |
| **API and MCP** | Read reports with scoped keys or OAuth, with usage and audit records |

## Screenshots

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-overview-light.png"><img src="docs/images/gallery/overview.webp" alt="Overview: key numbers and the journey chart of a single visit" width="100%"></a>
      <br><b>Overview</b><br>Start from one visit and read it as a path
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-people-light.png"><img src="docs/images/gallery/people.webp" alt="People list with labels and filters" width="100%"></a>
      <br><b>People</b><br>Filter by label, segment and recency, then export
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-person-light.png"><img src="docs/images/gallery/person.webp" alt="Individual journey" width="100%"></a>
      <br><b>One person</b><br>Every visit and event, step by step
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-segment-light.png"><img src="docs/images/gallery/segment.webp" alt="Segment editor with live preview" width="100%"></a>
      <br><b>Segment editor</b><br>See who matches while you edit the conditions
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-install-light.png"><img src="docs/images/gallery/install.webp" alt="Install and settings: the snippet for your framework" width="100%"></a>
      <br><b>Install and settings</b><br>Copy one line, then decide what is collected
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/signal-identity-light.png"><img src="docs/images/gallery/identity.webp" alt="Identity simulator: two browsers merge after sending the same member ID" width="100%"></a>
      <br><b>Identity simulator</b><br>Try how two devices become one member
    </td>
  </tr>
</table>

All people and numbers come from the built-in fictional demo. Click a picture for the full screen; dark mode, phones and the other screens are in the [tour](docs/tour.md).

## Quick start

```bash
git clone https://github.com/NatLee/lite-cdp.git
cd lite-cdp
docker compose up -d --build
```

Open <http://127.0.0.1:8585> and create the administrator account; there is no default account or password. Add a website, then paste the line it gives you into the `<head>` of every page:

```html
<script async src="http://127.0.0.1:8585/t.js" data-key="your-tracking-key"></script>
```

To look around with data in it first, seed an **empty** database. The password is printed to the terminal:

```bash
docker compose run --rm lite-cdp lite-cdp demo
```

Next: [consent, login and custom events](docs/configuration.md#tracking-snippet), or [putting it on the internet](docs/configuration.md#putting-it-on-the-internet).

> Lite CDP stores personal data. Inform visitors and obtain consent as the law where you operate requires. What the software does and does not keep is listed under [Privacy](docs/configuration.md#privacy).

## Good fit, bad fit

Good fit: one or a few websites, a team that wants to know *who* did what and wants to keep its own data. A small machine and one SQLite file are enough.

Bad fit: real-time ad-platform integrations, joining app and offline data, or hundreds of millions of events a day. That is a job for a large CDP.

## Documentation

| Document | What's in it |
|---|---|
| [Tour](docs/tour.md) | Every screen in light, dark and phone layouts, and the full feature list |
| [Setup and configuration](docs/configuration.md) | First run, tracking snippet, going public, privacy, environment variables, backup |
| [Tracking and identity contract](docs/tracking.md) | Illustrated walkthrough, framework recipes, consent, signed member IDs, test receipts |
| [Accounts and registration](docs/accounts.md) | The first administrator, member sign-up and review, connected apps |
| [Development](docs/development.md) | Running it locally, checks, re-capturing the screenshots |
| [Access guide](docs/access.md) | GitHub / Google sign-in, API keys, OAuth and MCP (in Chinese) |
| [nginx deployment](docs/nginx-deployment.md) | HTTPS domain, proxy routes, upgrades |
| [API reference](docs/api.md) | Collection format and endpoints (in Chinese) |
| [Changelog](CHANGELOG.md) | What changed between versions |

## License

[MIT](LICENSE) © Nat Lee
