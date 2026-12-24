English | [繁體中文](tour.zh_tw.md) · [Back to the README](../README.md)

# A tour of Lite CDP

Signal Console answers three questions: **what was sent in, why two records are considered the same person, and which events actually arrived**. Light mode is light end to end: a white header and navigation, a white journey chart with a deep-olive route and lime highlights, and soft olive tints for the install status bar and the sign-in story. Dark mode keeps the graphite look. The site switcher and navigation stay at the top, leaving the full width for lists, identities and behaviour timelines. Every screen below comes from an isolated, fictional demo (`lite-cdp demo`), and every number is computed by the API. Light, dark and mobile views share one set of colour and spacing tokens.

## Overview: start from a single visit

Four metric cards open the page: total visitors, then visitors, pageviews and recognised members for the last 7 days. The journey chart below them lists the six most recent visitors. Pick one, then pick a visit: the latest 50 events are grouped by the `session_id` that was actually recorded, and pageviews, interactions and identifications are laid out as one event path. Click a node to see its time, page, referrer and properties. Nodes are evenly spaced to show order, not duration, and because data may span several pages the screen says so when a visit may be incomplete.

![Overview (總覽): metric cards, journey chart, daily traffic and current identity distribution](images/screenshot-overview-light.png)

Below the chart are the daily curve and the return grid:

- **Daily signal** (每日訊號): switch between pageviews and daily visitors, then click the chart or drag the date axis to read a single day; it works from the keyboard too. Daily visitors are de-duplicated per day, so the daily figures cannot be summed into a total for the period.
- **Return grid** (回訪座標): identified members and anonymous visitors, split by last visit into within 7 days, 7–30 days and more than 30 days. Each person sits in exactly one cell and percentages use all visitors of the site as the denominator. Click a cell to open the list with the same filters. This is the current distribution, not a conversion rate.

![Journey chart detail: a customer journey grouped by real sessions](images/screenshot-journey-light.png)

## People and individual journeys

The people list (名單) can be filtered by search, identity, label, segment and recent activity, and the result exports straight to CSV. One export holds at most 50,000 people; when more match, the page says so and suggests splitting the list. On phones the secondary columns collapse and labels move under the name, so there is no sideways scrolling.

![People list (名單)](images/screenshot-people-light.png)

A person's page opens with how recently and how often they came. The journey chart switches between visits and event types, with the event-by-event record and "load earlier events" below it; identity, labels, top pages, referrers and devices sit beside it. Administrators can delete a person's entire data from here.

![Individual journey](images/screenshot-person-light.png)

## Pages, labels and segments

Pages (頁面) lists visitors and views for each path, along with the labels a visitor earns by viewing it. You can create a label directly from any row.

![Pages (頁面)](images/screenshot-pages-light.png)

Labels (標籤) use rules to describe "people who did something": viewed pages under a path, a URL or title containing certain words, or a named event, with an optional minimum number of matches. Change a rule and existing data is recalculated.

![Labels (標籤)](images/screenshot-labels-light.png)

Segments (分群) combine labels, referrer, email, recency and page count into a list, organised into three groups: match all, match at least one, and match none. The panel on the right updates the matching count and a sample as you edit; when the audience is "everyone" (所有人) you need at least one condition before it starts counting. A saved segment always shows the current result when you open it.

![Segment list (分群)](images/screenshot-segments-light.png)
![Segment editor with live preview](images/screenshot-segment-light.png)

## Install and settings: look first, then collect

The page (安裝與設定) has one tab per task, and opens on the snippet to paste into your site. HTML, React/Vite, Next.js, Vue/Vite, Nuxt 3/4 and GTM each have an example with lifecycle notes. A form with changes you have not saved is marked 未儲存 (unsaved), keeps them while you switch tabs or save another form, and asks before you leave the page.

![Install and settings (安裝與設定)](images/screenshot-install-light.png)
![Framework installation and the consent/login lifecycle guide](images/signal-install-light.png)

Under 採集政策 (Collection policy) each site configures consent, DNT, automatic pageview/click/scroll capture, SPA mode, query and referrer cleanup, ignored regions, the traits allowlist and identity policy. A minimum-collection preset is one click away; nothing applies until you press save. Administrators also get 網站設定 (Site settings) for the allowed origins, who can see the site, the tracking key and deletion.

The identity simulator under 身分演練 (Identity lab) walks through a return visit, cross-device login, logout, cleared storage, refused consent and a duplicate installation. Change the input on the left, read the outgoing payload in the middle, and see the identity match on the right. Everything stays in the local demonstration; nothing is written to analytics.

![Identity simulator: two browsers merge after explicitly sending the same member ID](images/signal-identity-light.png)

Before collecting for real, you can also create a 15-minute installation test code, load the test snippet on the tracked site, and come back to inspect the collector's receipt. The receipt shows the cleaned event, its origin and the identity-signature status, and **does not create a person or add to view counts**. Steps and troubleshooting are in [installation receipt](tracking.md#real-installation-receipt).

[Illustrated walkthrough and integration guide](tracking.md#illustrated-walkthrough) · [Verification and how to re-capture](signal-console-verification.md)

## Connections and account settings

Connections (連線與存取) links GitHub/Google, creates and revokes API keys, manages OAuth application grants, and reconciles usage against real requests. When the deployment has no provider credentials configured, the link buttons are disabled and say why. Details are in [Account linking, OAuth, API and MCP](accounts.md#account-linking-oauth-api-and-mcp).

![Connections (連線與存取)](images/screenshot-connections-light.png)

Account settings (帳號設定) covers your profile and password; administrators can also add accounts and choose how registration and review work.

![Account settings (帳號設定)](images/screenshot-settings-light.png)

## Sign-in, dark mode and mobile

![Sign-in page](images/screenshot-login-light.png)

Dark mode gives the same tokens dark values: a graphite base, lighter card surfaces and a lime accent. In both themes body and secondary text meet WCAG AA contrast, checked on every screen at 1440 and 390 px.

![Overview in dark mode](images/screenshot-overview-dark.png)
![People list in dark mode](images/screenshot-people-dark.png)
![Journey chart detail in dark mode](images/screenshot-journey-dark.png)

At 390px wide the page never scrolls sideways: navigation folds into a menu, the people, page and label lists turn into stacked rows, and only the journey chart scrolls horizontally inside its own panel.

<p>
  <img src="images/screenshot-mobile.png" alt="Overview on mobile" width="300">
  <img src="images/screenshot-people-mobile.png" alt="People list on mobile" width="300">
</p>

## Features

- **One line to install**: optional automatic pageview, click and scroll-depth capture, with history, hash and manual SPA modes. The tracker sets no cookies and loads no third-party code.
- **Recognise anonymous visitors**: a stable, site-scoped `user_id` connects multiple devices; legacy email-only identify stays compatible and can be turned off. Different member IDs are never merged because they share an email.
- **Journey chart and personal timeline**: which pages, from where, on what device, which events, one section per visit.
- **Labels and segments**: rule-based labels are recalculated retroactively; segments preview their size live and always return the current result.
- **Return grid and daily signal**: see at a glance how active members and anonymous visitors are, and how traffic moves day by day.
- **CSV export**: lists and segments both export, honouring identity, recency, search, label and segment filters. Each row carries the email and the `user_id`.
- **Multiple sites and accounts**: each site has its own tracking key and allowed origins. Members only see the sites assigned to them.
- **Privacy**: visitor IPs are not stored; events can expire after a set number of days; a person can be deleted entirely; the browser's Do Not Track can be respected.
- **Accounts**: whoever opens the page first creates the administrator; there is no default account and no default password. Passwords are hashed with Argon2 and sign-in uses an HttpOnly cookie. Later members are added by an administrator, or apply and get reviewed according to the registration setting.
- **API and MCP**: read reports with scoped keys or OAuth grants; every request is counted and audited.
- Light, dark and follow-system appearance.
