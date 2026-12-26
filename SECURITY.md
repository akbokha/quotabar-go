# Security and privacy

The Mac runs the installed CodexBar CLI with a redacted identity and cost collection disabled. The CLI may still contact providers and return sensitive metadata. [The filter](src/filter.mjs) processes its output in memory. [The sync process](src/sync.mjs) builds a fresh, limited data object and encrypts it with AES-256-GCM and a fresh random nonce. Provider credentials are outside the upload schema.

The public page contains no readings. The Worker authenticates reads and writes with separate tokens and stores one encrypted snapshot in KV. Cloudflare receives the API tokens and request metadata. The QR contains the read token and decryption key in a URL fragment. Treat the entire link as a secret, including clipboard copies and screenshots.

Pairing material lives in browser local storage and in a private folder on your Mac. Anyone controlling those devices or the deployed JavaScript may be able to read it. Protect your Cloudflare account with MFA and review updates before installing. The installer requests Cloudflare CLI permissions. Only run it on a trusted Mac.

[Revoke access and uninstall](docs/help.md). Never post a pairing link, QR code, device.json, raw CLI output, deployment logs or real account screenshots in issues. Report sensitive problems privately using GitHub private vulnerability reporting when available.
