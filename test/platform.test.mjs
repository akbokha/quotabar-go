import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {writeFileSync,unlinkSync} from 'node:fs'
import {
  configDir,findCodexBarCli,resolveNodeBin,
  launchAgentPlist,systemdService,systemdTimer,upsertCronLine,removeCronLine
} from '../scripts/platform.mjs'
import {qrMatrix,renderTerminalQR} from '../scripts/qr.mjs'

test('configDir resolves macOS Application Support and Linux XDG config paths', () => {
  assert.equal(configDir('darwin', '/Users/alice'), '/Users/alice/Library/Application Support/QuotaBar Go')
  assert.equal(configDir('linux', '/home/alice'), '/home/alice/.config/quotabar-go')
  assert.equal(configDir('linux', '/home/alice', {XDG_CONFIG_HOME: '/srv/cfg'}), '/srv/cfg/quotabar-go')
  assert.throws(() => configDir('win32', 'C:\\Users\\alice'), /macOS and Linux/)
})

test('findCodexBarCli checks CODEXBAR_CLI override, macOS bundle, and Linux PATH', () => {
  const only = set => p => set.has(p)
  assert.equal(
    findCodexBarCli('linux', '/home/alice', {PATH: '/usr/local/bin:/usr/bin'}, only(new Set(['/usr/local/bin/codexbar']))),
    '/usr/local/bin/codexbar'
  )
  assert.equal(
    findCodexBarCli('linux', '/home/alice', {PATH: ''}, only(new Set(['/home/alice/.local/bin/codexbar']))),
    '/home/alice/.local/bin/codexbar'
  )
  assert.equal(
    findCodexBarCli('linux', '/home/alice', {CODEXBAR_CLI: '/opt/cb/codexbar'}, only(new Set(['/opt/cb/codexbar', '/usr/bin/codexbar']))),
    '/opt/cb/codexbar'
  )
  assert.equal(
    findCodexBarCli('darwin', '/Users/alice', {}, only(new Set(['/Applications/CodexBar.app/Contents/Helpers/CodexBarCLI']))),
    '/Applications/CodexBar.app/Contents/Helpers/CodexBarCLI'
  )
  assert.equal(findCodexBarCli('linux', '/home/alice', {}, only(new Set())), null)
})

test('resolveNodeBin prefers stable Homebrew/system symlink when targeting running binary', () => {
  const map = {'/opt/homebrew/bin/node': '/opt/homebrew/Cellar/node/26.15.1_2/bin/node'}
  assert.equal(resolveNodeBin('/opt/homebrew/Cellar/node/26.15.1_2/bin/node', p => {
    if (!map[p]) throw Error('ENOENT')
    return map[p]
  }), '/opt/homebrew/bin/node')
  assert.equal(resolveNodeBin('/home/alice/.nvm/node', () => { throw Error('ENOENT') }), '/home/alice/.nvm/node')
})

test('systemd, cron, and LaunchAgent helpers generate safe, idempotent configs', () => {
  const svc = systemdService('/home/alice/.config/quotabar-go', '/usr/bin/node')
  assert.match(svc, /ExecStart=\/bin\/sh "\/home\/alice\/\.config\/quotabar-go\/push\.sh" "\/usr\/bin\/node"/)
  const tmr = systemdTimer()
  assert.match(tmr, /OnUnitActiveSec=5min/)
  assert.match(tmr, /Persistent=true/)

  const existing = '0 3 * * * /usr/local/bin/backup.sh\n'
  const added = upsertCronLine(existing, '/home/alice/.config/quotabar-go', '/usr/bin/node')
  assert.match(added, /backup\.sh/)
  assert.match(added, /\*\/5 \* \* \* \* \/bin\/sh '\/home\/alice\/\.config\/quotabar-go\/push\.sh' '\/usr\/bin\/node'.*# quotabar-go-sync/)
  const updated = upsertCronLine(added, '/srv/quotabar', '/usr/local/bin/node')
  assert.equal(updated.match(/# quotabar-go-sync/g).length, 1)
  assert.equal(removeCronLine(updated), existing)

  const plist = launchAgentPlist('local.quotabargo.sync', '/Users/a&b/Support', '/opt/homebrew/bin/node')
  assert.match(plist, /\/Users\/a&amp;b\/Support\/push\.sh/)
})

test('terminal QR generator produces valid scannable QR codes for pairing URLs', () => {
  const url = 'https://quotabar-go-6b5df28a.example.workers.dev/#' + 'a1b2c3d4'.repeat(16)
  const matrix = qrMatrix(url)
  assert.equal(matrix.length, 49)
  assert.equal(matrix[0].length, 49)
  const art = renderTerminalQR(url)
  assert.ok(art.split('\n').length > 20)
  assert.throws(() => qrMatrix('x'.repeat(600)), /too large/)

  if (process.platform === 'darwin') {
    const pad = 4, scale = 6, side = (matrix.length + pad * 2) * scale
    const rowSize = Math.ceil((side * 3) / 4) * 4
    const buf = Buffer.alloc(54 + rowSize * side, 0)
    buf.fill(255, 54)
    buf.write('BM', 0)
    buf.writeUInt32LE(54 + rowSize * side, 2)
    buf.writeUInt32LE(54, 10)
    buf.writeUInt32LE(40, 14)
    buf.writeInt32LE(side, 18)
    buf.writeInt32LE(side, 22)
    buf.writeUInt16LE(1, 26)
    buf.writeUInt16LE(24, 28)
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix.length; c++) {
        if (!matrix[r][c]) continue
        for (let dy = 0; dy < scale; dy++) {
          const y = side - 1 - ((r + pad) * scale + dy)
          for (let dx = 0; dx < scale; dx++) {
            const x = (c + pad) * scale + dx
            const o = 54 + y * rowSize + x * 3
            buf[o] = buf[o + 1] = buf[o + 2] = 0
          }
        }
      }
    }
    const tmp = '/tmp/quotabar-go-qr-test.bmp'
    writeFileSync(tmp, buf)
    try {
      const decoded = execFileSync('/usr/bin/osascript', ['-l', 'JavaScript', '-e', `
        ObjC.import("CoreImage");
        const img = $.CIImage.imageWithContentsOfURL($.NSURL.fileURLWithPath("${tmp}"));
        const det = $.CIDetector.detectorOfTypeContextOptions("CIDetectorTypeQRCode", $.CIContext.context, $({ CIDetectorAccuracy: "CIDetectorAccuracyHigh" }));
        const f = det.featuresInImage(img);
        f.count > 0 ? ObjC.unwrap(f.objectAtIndex(0).messageString) : "";
      `], {encoding: 'utf8'}).trim()
      assert.equal(decoded, url)
    } finally {
      unlinkSync(tmp)
    }
  }
})
