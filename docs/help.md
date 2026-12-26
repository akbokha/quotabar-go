# Setup and recovery

Run commands in the extracted QuotaBar Go folder. Keep the same Cloudflare account when updating or rotating keys.

| What you see | What to do |
| --- | --- |
| Missing Node or npm | Install Node.js 26 or newer with npm and reopen Setup.command. |
| No CodexBar dashboard command | Update CodexBar in Applications. We tested the CLI included with 0.88.3. |
| Waiting for sync | Keep the Mac awake, check CodexBar, then refresh after a minute. Refresh reads the latest upload. It doesn't make a new provider request. |
| Only one provider is unavailable | Check that provider in CodexBar. It may need a fresh sign-in or may have no supported quota windows. |
| Home Screen asks to pair again | Safari and the installed app can have separate storage. Copy the private URL from your own QR code and select **Pair with a private link** in the installed app. |
| Another device needs access | Run `node scripts/setup.mjs --pair` on your original Mac and scan the code. |
| A phone or link is lost | Run `node scripts/setup.mjs --rotate`, then pair all devices again. **Forget this device** only clears the local browser. |

## Updating or removing the app

Run Setup.command from a fresh release on the same Mac to update. Keep the same Cloudflare account and the local device settings. If you move Node or change its installed path, rerun setup.

1. To stop background uploads, run `node scripts/setup.mjs --stop`.
2. To remove the hosted data, delete your QuotaBar Go Worker and its matching KV namespace in Cloudflare.
3. Forget the dashboard on each phone. Remove the QuotaBar Go folder under your Mac's Library/Application Support after you no longer need its keys.

## Development

Run `npm ci --ignore-scripts`, then `npm test`. Run `npm run build` and `npx wrangler deploy --dry-run` to check the Worker bundle. The installer is the supported deployment path because it provisions independent keys and installs the Mac agent. Use fictional data in contributions.
