import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {create,project} from '../src/server.mjs'
const stamp='2026-12-25T01:00:00Z'
const entry={provider:'codex',updatedAt:stamp,quotaOwnerKey:'PRIVATE',details:['PRIVATE'],
  primary:{usedPercent:36.4,windowMinutes:300,resetsAt:stamp,title:'PRIVATE',cookie:'PRIVATE'},
  secondary:{usedPercent:'PRIVATE'},tertiary:{usedPercent:0,resetsAt:'PRIVATE'}}
const input={enabledProviders:['codex','unknown'],accounts:['PRIVATE'],
  entries:[entry,{...entry,provider:'unknown'},{...entry,provider:'claude'}]}
test('only allowlisted fields, active providers and valid windows',()=>{
  assert.deepEqual(project(input),[{id:'codex',updated:'2026-12-25T01:00:00.000Z',windows:[
    {slot:'primary',minutes:300,used:36.4,reset:'2026-12-25T01:00:00.000Z'},
    {slot:'tertiary',minutes:null,used:0,reset:null}]}])
  assert.throws(()=>project({}))
})
test('HTTP boundaries and errors',async t=>{
  let value=input
  const server=create(()=>value,false,'mac.example.ts.net')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  function request(path,host='mac.example.ts.net',method='GET',headers={}) {
    return new Promise((resolve,reject)=>http.request({host:'127.0.0.1',port:server.address().port,
      path,method,headers:{host,...headers}},res=>{
      let body=''
      res.on('data',d=>body+=d)
      res.on('end',()=>resolve({body,status:res.statusCode,headers:res.headers}))
    }).on('error',reject).end())
  }
  const home=await request('/')
  assert.equal(home.status,200)
  assert.ok(home.headers['content-security-policy'].includes(home.body.match(/nonce="([^"]+)"/)[1]))
  assert.match(home.body,/Unofficial companion/)
  assert.match(home.body,/https:\/\/github\.com\/akbokha\/quotabar-go/)
  const manifest=JSON.parse((await request('/manifest.webmanifest')).body)
  assert.equal(manifest.name,'QuotaBar Go')
  for(const path of ['/icon-180.png',...manifest.icons.map(icon=>icon.src)])
    assert.equal((await request(path)).headers['content-type'],'image/png')
  const usage=await request('/usage')
  assert.equal(usage.headers['cache-control'],'no-store')
  assert.deepEqual(JSON.parse(usage.body),{demo:false,rows:project(input)})
  assert.equal((await request('/widget-snapshot.json')).status,404)
  assert.equal((await request('/usage','bad.example')).status,403)
  assert.equal((await request('/usage',undefined,'POST')).status,403)
  assert.equal((await request('/usage',undefined,'GET',{'sec-fetch-site':'cross-site'})).status,403)
  value={error:'PRIVATE'}
  const error=await request('/usage')
  assert.equal(error.status,503)
  assert.equal(error.body,'')
})

import {filter} from '../src/filter.mjs'
test('live export strips identities, custom names, diagnostics and unknown providers',()=>{
  const result=filter({providers:[
    {id:'claude',identity:'PRIVATE',error:{message:'PRIVATE'},windows:[]},
    {id:'PRIVATE',windows:[]},
    {id:'codex',enabled:false,windows:[]},
    {id:'antigravity',windows:[{kind:'antigravity-quota-summary-gemini-5h',usedPercent:0,resetAt:stamp},
      {kind:'PRIVATE',label:'PRIVATE',usedPercent:36}]}]})
  assert.ok(!JSON.stringify(result).includes('PRIVATE'))
  const rows=project(result)
  assert.deepEqual(rows.map(r=>r.id),['claude','antigravity'])
  assert.deepEqual(rows[0].windows,[])
  assert.equal(rows[1].windows[0].slot,'Gemini · 5h')
  assert.equal(rows[1].windows[0].used,0)
  assert.equal(rows[1].windows[1].slot,'Limit 2')
})

import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
test('dashboard ranks by peak current usage, with zero and unavailable readings last',()=>{
  const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8')
  const sort=runInNewContext(html.slice(html.indexOf('function byUsage('),html.indexOf('function render()'))+';byUsage')
  const rows=[
    {id:'claude',windows:[]},
    {id:'gemini',windows:[{used:0}]},
    {id:'codex',windows:[{used:40},{used:50}]},
    {id:'antigravity',windows:[{used:1},{used:80}]},
    {id:'expired',windows:[{used:99,reset:'2020-01-01T00:00:00Z'}]},
    {id:'tie',windows:[{used:50}]}
  ]
  assert.equal(sort(rows).map(r=>r.id).join(','),'antigravity,codex,tie,gemini,claude,expired')
  assert.equal(rows[0].id,'claude')
  assert.match(html,/cards.innerHTML=byUsage\(rows\).map/)
})

test('gauges always show remaining allowance without a display toggle',()=>{
  const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8')
  const gauge=runInNewContext(html.slice(html.indexOf('function gauge('),html.indexOf('function byUsage('))+';gauge')
  for(const [used,left] of [[0,100],[28,72],[99.9,0.1],[100,0]]){
    assert.ok(gauge({used,slot:'Session'}).includes('<strong>'+left+'% left</strong>'))
  }
  assert.doesNotMatch(html,/aria-pressed|class="switch"/)
})
