import http from 'node:http'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'

const providers = ['codex', 'claude', 'gemini', 'antigravity']
const date = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value))
  ? new Date(value).toISOString() : null

// Reconstruct from allowed primitives. Never return account records or arbitrary labels.
export function project(snapshot) {
  if (!Array.isArray(snapshot?.entries)) throw Error('Unsupported snapshot')
  const rows = []
  for (const id of providers) {
    if (snapshot.enabledProviders !== undefined &&
        (!Array.isArray(snapshot.enabledProviders) || !snapshot.enabledProviders.includes(id))) continue
    const entry = snapshot.entries.find(e => e?.provider === id)
    if (!entry) continue
    const windows = []
    const slots=['primary','secondary','tertiary']
    const list=Array.isArray(entry.safeWindows)?entry.safeWindows.slice(0,12):slots.map(k=>entry[k])
    for (const [i,w] of list.entries()) {
      const slot=typeof w?.title==='string' && /^(Session|Weekly|Daily|Sonnet|(Gemini|Claude) · (5h|Week)|Limit [0-9]{1,2})$/.test(w.title)?w.title:slots[i]||'Limit '+(i+1)
      if (!Number.isFinite(w?.usedPercent) || w.usedPercent < 0) continue
      windows.push({slot, used: Math.round(Math.min(w.usedPercent, 100)*10)/10,
        minutes: Number.isSafeInteger(w.windowMinutes) && w.windowMinutes > 0 ? w.windowMinutes : null,
        reset: date(w.resetsAt)})
    }
    rows.push({id, updated: date(entry.updatedAt), windows})
  }
  return rows
}

function example() {
  const time = minutes => new Date(Date.now()+minutes*60000).toISOString()
  return { entries: [
    {
      provider: 'claude', updatedAt: time(-2),
      safeWindows: [
        { title: 'Session', usedPercent: 82, resetsAt: time(43) },
        { title: 'Weekly', usedPercent: 66, resetsAt: time(3720) }
      ]
    },
    {
      provider: 'codex', updatedAt: time(-2),
      safeWindows: [
        { title: 'Session', usedPercent: 71, resetsAt: time(134) },
        { title: 'Weekly', usedPercent: 59, resetsAt: time(4680) }
      ]
    },
    {
      provider: 'antigravity', updatedAt: time(-2),
      safeWindows: [
        { title: 'Gemini · 5h', usedPercent: 54, resetsAt: time(200) },
        { title: 'Gemini · Week', usedPercent: 38, resetsAt: time(6840) },
        { title: 'Claude · 5h', usedPercent: 62, resetsAt: time(105) },
        { title: 'Claude · Week', usedPercent: 45, resetsAt: time(7740) }
      ]
    }
  ] }
}

export function create(read, demo=false, hostname='') {
  const web = new URL('../web/',import.meta.url)
  const html = readFileSync(new URL('index.html',web),'utf8')
  const allowed = new Set(['localhost:4783','127.0.0.1:4783'])
  if (hostname && /^[a-z0-9.-]+\.ts\.net$/.test(hostname)) allowed.add(hostname)
  const assets = new Map(['manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']
    .map(file => ['/'+file, readFileSync(new URL(file,web))]))
  return http.createServer((req,res) => {
    const nonce = randomBytes(18).toString('base64')
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; manifest-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'")
    if (!allowed.has(req.headers.host) || req.method !== 'GET' ||
        ['cross-site','same-site'].includes(req.headers['sec-fetch-site'])) {
      res.writeHead(403).end()
    } else if (req.url === '/') {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html.replace('NONCE',nonce))
    } else if (assets.has(req.url)) {
      const type = req.url.endsWith('.png') ? 'image/png' : 'application/manifest+json'
      res.writeHead(200,{'Content-Type':type}).end(assets.get(req.url))
    } else if (req.url === '/usage') {
      try {
        const rows = project(read())
        res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({demo,rows}))
      } catch {
        res.writeHead(503).end()
      }
    } else res.writeHead(404).end()
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sample = process.argv.includes('--demo') ? example() : null
  const path = process.env.SNAPSHOT || homedir()+'/Library/Group Containers/Y5PE65HELJ.com.steipete.codexbar/widget-snapshot.json'
  const read = () => sample || JSON.parse(readFileSync(path,'utf8'))
  create(read, !!sample, process.env.TAIL_HOST).listen(4783,'127.0.0.1',() => {
    console.log('QuotaBar Go • http://127.0.0.1:4783' + (sample ? ' (demo)' : ''))
  })
}
