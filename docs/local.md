# Try it locally

Use Node.js 26.3 or compatible with --permission and --allow-net. From the extracted project directory run

    sh scripts/start.sh --demo

Open http://127.0.0.1:4783 on the Mac. Demo numbers are fictional. Stop with Ctrl+C. Run tests with `npm test`.

## Live dashboard on macOS or Linux

Install the original CodexBar in Applications (macOS) or install the `codexbar` Linux CLI on `PATH` (or set `CODEXBAR_CLI`), configure your providers, then run

    sh scripts/live.sh

Open http://127.0.0.1:4783 and allow up to 30 seconds for the first reading. Every five minutes CodexBar’s own CLI runs a redacted dashboard refresh with cost collection disabled. It uses your existing provider settings and may contact providers or trigger permission prompts. The filter processes the CLI output in memory and writes only known provider IDs, fixed labels, percentages and timestamps into a private temporary directory. The web process has read access to the filtered file. Stop with Ctrl+C.

Refresh reloads the latest reading. It does not force provider requests. Unknown window names get numbered labels. An unavailable provider is distinct from 0% used. Quotas inside Google Antigravity are separate from direct subscriptions.

## Alternative widget mode

Run the original Mac app and let it refresh. Run `sh scripts/start.sh` without --demo. Leave it running. The dashboard reads this file once per refresh

    ~/Library/Group Containers/Y5PE65HELJ.com.steipete.codexbar/widget-snapshot.json

For a local fallback snapshot use

    SNAPSHOT="$HOME/Library/Application Support/CodexBar/widget-snapshot.json" sh scripts/start.sh

Only select a trusted, regular widget snapshot file. Do not select a directory, symlink or credential file. If macOS denies access, check the file location and app container permissions. Avoid granting Full Disk Access. No iCloud settings are required.

## Private phone access

Install Tailscale on both devices, sign in to the same private network and enable HTTPS as described in [Tailscale Serve](https://tailscale.com/docs/reference/examples/serve). Check `tailscale serve status` for conflicting services first. In a separate Mac terminal run

    tailscale serve 4783

Use the exact hostname from the printed HTTPS URL to restart the dashboard, replacing the example below. Omit the scheme and slash.

    TAIL_HOST=mac.example.ts.net sh scripts/live.sh

Keep both processes running and the Mac awake. Open the printed HTTPS URL on the phone. On iPhone, use Safari’s Share menu and choose **Add to Home Screen**. On Android, use the browser’s **Add to Home screen** or **Install app** option. The web app needs a live connection to the Mac. It does not cache quota data for offline use. Stop both commands with Ctrl+C. Never use Funnel or public port forwarding. The app has no separate password. Local processes and anyone allowed to reach this Serve endpoint can read usage. Restrict access in your tailnet policy before sharing, especially on a team network.

## Privacy and limitations

The server binds to IPv4 loopback. Only in widget mode, it reads the full widget JSON in memory, which may contain private information. It sends only recognized provider IDs, refresh dates, window positions, durations, usage percentages capped at 100 and reset timestamps, plus a demo flag. No raw file route, analytics or persistent history. Never publish your own snapshot. The launcher limits Node file reads and permits networking for the HTTP server. This is defense in depth, not an OS sandbox.

Widget mode uses the [v0.88.3 widget format](https://github.com/steipete/CodexBar/blob/v0.88.3/Sources/CodexBarCore/WidgetSnapshot.swift), an internal format that may change. Tested with synthetic snapshots. Only primary, secondary and tertiary provider windows are read. Account breakdowns, model labels and text-only reset estimates are omitted. Reading age reflects the provider entry timestamp and may differ from quota freshness. Refresh rereads the file every minute without forcing CodexBar to contact providers. After a deadline, wait for a fresh reading before assuming a reset.
