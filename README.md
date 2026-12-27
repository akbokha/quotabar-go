# QuotaBar Go

**See what’s left across your AI accounts and when each limit resets. Your provider credentials stay out of the dashboard.** Keep the original CodexBar and choose where to host your dashboard. **Cloudflare is optional.**

An unofficial companion to [CodexBar](https://github.com/steipete/CodexBar) by Peter Steinberger and contributors.

[Download (Mac & Linux)](https://github.com/akbokha/quotabar-go/releases/latest/download/QuotaBar-Go.zip) · [Hosting options](#choose-your-hosting) · [Local mode](docs/local.md) · [Privacy](SECURITY.md)

![Check your limits. Keep control. A phone shows demo readings for Codex and Claude without needing their login credentials.](docs/images/launch.png)

## Why I built QuotaBar Go

I loved CodexBar, but I wanted to check my AI allowances from my phone, even when my Mac was closed.

[CodexBar Mobile](https://github.com/o1xhack/CodexBar-Mobile) already offered this functionality. However, it required replacing the original Mac app with a separately maintained version.

That gave me pause. CodexBar can access sensitive credentials to retrieve usage statistics, and those credentials may grant access to much more than just usage data. I wasn't comfortable extending that trust to another application and its future updates.

**I wanted to check my usage without giving another app the keys to my AI accounts.**

![Security architecture comparing a fork-based companion with QuotaBar Go: original CodexBar stays the only app with your AI logins on your Mac, while QuotaBar Go filters and encrypts usage percentages before they reach your chosen host and phone.](docs/images/safety.png)

So I built QuotaBar Go. It lets the original CodexBar handle authentication, filters the usage report on your Mac and makes the readings available on your phone. With cloud sync enabled, your Mac encrypts each reading before upload.

Even if someone obtains your dashboard credentials, they cannot use them to access your AI accounts or consume your subscriptions.

You control the deployment and can [revoke phone access](docs/help.md) without changing your provider logins. You still need to trust the software on your Mac and the code served by your chosen host. [Read the security model](SECURITY.md).

## What you can check

QuotaBar Go puts **Codex, Claude, Gemini and Antigravity** on one screen. Each gauge shows how much you have left. Providers with the highest percentage used appear first.

QuotaBar Go runs on **macOS** (MacBook or always-on Mac mini) and **Linux** (always-on VPS, Raspberry Pi, or home server) using the CodexBar CLI. It checks every five minutes while the host machine is awake. With cloud sync, even when a laptop sleeps your phone keeps showing the last reading and counting down — or pair an always-on Mac mini / Linux VPS for 24/7 live updates. **Check the sync time** before relying on a percentage. A countdown reaching zero doesn't confirm a reset.

## Choose your hosting

| Where it runs | When your laptop sleeps | How to start |
| --- | --- | --- |
| Your Mac or Linux box, with private phone access via Tailscale | Unavailable while a laptop sleeps; always on with a Mac mini or Linux VPS. | [Run locally](docs/local.md). No Cloudflare account needed. |
| Your own Cloudflare Free account | Your phone opens the last encrypted snapshot and counts down (or stays live 24/7 from a Mac mini / Linux VPS). | [Use the guided installer](#set-up-your-phone). |

**Prefer another host?** You can adapt the open-source project to your own server or cloud provider. The bundled installer targets Cloudflare Workers and KV. Other cloud deployments require a compatible storage API, changes to the deployment and pairing flow, and an update to the uploader’s `workers.dev` address check. Changing the URL alone won’t work.

## Set up your phone

These steps cover **optional Cloudflare sync** (fits inside Cloudflare's $0/month Free plan). For a local-only setup, follow the [local guide](docs/local.md).

### macOS (MacBook or always-on Mac mini)

You'll need a Mac with [CodexBar](https://github.com/steipete/CodexBar/releases) in Applications, [Node.js 26 or newer](https://nodejs.org/en/download) with npm, and a [Cloudflare account](https://dash.cloudflare.com/sign-up). No GitHub account, custom domain or phone app required.

1. **Check CodexBar.** Open it on your Mac and confirm you can see your quotas. The dashboard can only show limits CodexBar reports.
2. **Run the installer.** [Download the ZIP](https://github.com/akbokha/quotabar-go/releases/latest/download/QuotaBar-Go.zip), unzip it and open **Setup.command**. It's a shell script. If you prefer Terminal, type `sh ` with a trailing space, drag the file into Terminal and press Return.
3. **Sign in to Cloudflare.** Confirm the setup prompt and authorize Wrangler in your browser. Pick a workers.dev subdomain if asked. The installer deploys your own copy and starts a background sync agent.
4. **Scan the QR code** that opens in Preview. Open the link in Safari and allow a minute for the first update. Use **Share → Add to Home Screen** for quick access.

### Linux (always-on VPS, Raspberry Pi, or home server)

Install the [CodexBar Linux CLI](https://github.com/steipete/CodexBar/releases) (`codexbar` on `PATH`, or set `CODEXBAR_CLI`) and [Node.js 26 or newer](https://nodejs.org/en/download), then run:

```sh
git clone https://github.com/akbokha/quotabar-go.git
cd quotabar-go
npm ci --no-audit --no-fund --ignore-scripts
CLOUDFLARE_API_TOKEN="your-workers-token" node scripts/setup.mjs
```

On Linux, the installer deploys your personal Worker, installs a 5-minute `systemd --user` timer (or `cron` job if systemd isn't active), stores keys under `~/.config/quotabar-go` (`0700`), and prints a **scannable QR code directly in your terminal**. For headless SSH sessions, run `loginctl enable-linger "$USER"` so the user timer keeps syncing after you disconnect.

**Keep your QR private.** Anyone with it can read your dashboard. The installer never asks you to paste a provider login, API key or session cookie. [Pair another device or revoke access](docs/help.md).

Prefer to try the interface first? Run `sh scripts/start.sh --demo` from the extracted folder and open [localhost](http://127.0.0.1:4783). Demo mode uses fictional readings and needs no Cloudflare account.

## What leaves your Mac with Cloudflare sync?

![CodexBar handles provider authentication. Your Cloudflare account stores one encrypted snapshot. Your phone gets read access to that snapshot.](docs/images/steps.png)

CodexBar handles provider authentication. QuotaBar Go keeps only supported provider IDs, fixed limit labels, percentages and timestamps. Your Mac encrypts that data before uploading it. Your phone decrypts it locally. Each upload replaces the previous snapshot, which expires after seven days without an update.

Five-minute sync uses up to 288 scheduled writes per day. That fits the [Cloudflare Free allowance](https://developers.cloudflare.com/kv/platform/pricing/) of 1,000 KV writes per day if you have enough quota left. Limits are shared across your account.

## On a larger screen

![Demo showing aligned session and weekly gauges for Claude, Codex and Antigravity](docs/images/desktop.png)

Provider support depends on your CodexBar version and account. Missing limits appear as unavailable. Claude usage through Antigravity belongs to Google's quota, separate from a direct Anthropic subscription.

[Setup help and uninstall](docs/help.md) · [How to run locally](docs/local.md) · [Security model](SECURITY.md) · [MIT license](LICENSE)

Provider artwork comes from [CodexBar](https://github.com/steipete/CodexBar/tree/v0.88.3/docs/logos) under its [upstream license](LICENSE-upstream). Trademarks belong to their owners. QuotaBar Go is independently maintained.
