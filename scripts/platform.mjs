import {accessSync,constants,realpathSync} from 'node:fs'
import {join} from 'node:path'

const isExec = path => {
  try { accessSync(path, constants.X_OK); return true }
  catch { return false }
}

export function configDir(platform, home, env = {}) {
  if (platform === 'darwin') return join(home, 'Library/Application Support/QuotaBar Go')
  if (platform === 'linux') return join(env.XDG_CONFIG_HOME || join(home, '.config'), 'quotabar-go')
  throw Error('QuotaBar Go supports macOS and Linux.')
}

export function findCodexBarCli(platform, home, env = {}, check = isExec) {
  const candidates = []
  if (env.CODEXBAR_CLI) candidates.push(env.CODEXBAR_CLI)
  if (platform === 'darwin') candidates.push('/Applications/CodexBar.app/Contents/Helpers/CodexBarCLI')
  const pathDirs = (env.PATH || '').split(':').filter(Boolean)
  for (const dir of [...pathDirs, join(home, '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']) {
    candidates.push(join(dir, 'codexbar'))
  }
  return candidates.find(check) || null
}

export function resolveNodeBin(execPath = process.execPath, realpath = realpathSync) {
  return ['/opt/homebrew/bin/node', '/usr/local/bin/node', '/usr/bin/node']
    .find(p => { try { return realpath(p) === execPath } catch { return false } }) || execPath
}

const xml = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const shQuote = s => "'" + s.replaceAll("'", "'\\''") + "'"
const systemdQuote = s => '"' + s.replaceAll('\\', '\\\\').replaceAll('"', '\\"') + '"'

export function launchAgentPlist(label, dir, nodeBin) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>Label</key><string>${xml(label)}</string>
<key>ProgramArguments</key><array><string>/bin/sh</string><string>${xml(dir)}/push.sh</string><string>${xml(nodeBin)}</string></array>
<key>RunAtLoad</key><true/><key>StartInterval</key><integer>300</integer>
</dict></plist>`
}

export function systemdService(dir, nodeBin) {
  return `[Unit]
Description=QuotaBar Go encrypted usage sync

[Service]
Type=oneshot
ExecStart=/bin/sh ${systemdQuote(join(dir, 'push.sh'))} ${systemdQuote(nodeBin)}
`
}

export function systemdTimer() {
  return `[Unit]
Description=Run QuotaBar Go sync every 5 minutes

[Timer]
OnBootSec=1min
OnUnitActiveSec=5min
Persistent=true

[Install]
WantedBy=timers.target
`
}

const CRON_TAG = '# quotabar-go-sync'

export function removeCronLine(existing = '') {
  const lines = existing.split('\n').filter(line => !line.includes(CRON_TAG))
  while (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines.length ? lines.join('\n') + '\n' : ''
}

export function upsertCronLine(existing, dir, nodeBin) {
  const clean = removeCronLine(existing)
  const entry = `*/5 * * * * /bin/sh ${shQuote(join(dir, 'push.sh'))} ${shQuote(nodeBin)} >/dev/null 2>&1 ${CRON_TAG}`
  return clean + entry + '\n'
}
