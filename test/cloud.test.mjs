import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {seal} from '../src/sync.mjs'
import worker from '../src/worker.mjs'
const token=()=>randomBytes(32).toString('hex')
const key=token(),READ=token(),WRITE=token()
const fake={providers:[{id:'codex',identity:'PRIVATE',cookie:'PRIVATE',windows:[{kind:'session',label:'PRIVATE',usedPercent:42}]}]}
const env={READ,WRITE,DATA:new Map()}
env.DATA.put=env.DATA.set
const request=(t,method='GET',body)=>worker.fetch(new Request('https://example.test/usage',{method,body,
  headers:{authorization:'Bearer '+t,'content-length':String(body?.length||0)}}),env)
test('separate read/write authorization and encrypted phone round trip',async()=>{
  const body=seal(fake,key)
  assert.notEqual(body,seal(fake,key))
  assert.equal((await request('')).status,401)
  assert.equal((await request(WRITE)).status,401)
  assert.equal((await request(READ,'PUT',body)).status,401)
  assert.equal((await request(WRITE,'PUT',JSON.stringify(fake))).status,400)
  assert.equal((await request(WRITE,'PUT',body)).status,204)
  assert.equal(env.DATA.get('latest'),body)
  const storage=new Map(),window={}
  runInNewContext(readFileSync(new URL('../web/cloud.js',import.meta.url),'utf8'),{window,location:{hash:'#'+READ+key},history:{replaceState(){}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},crypto,TextDecoder,AbortSignal,
    fetch:(_,opts)=>request(opts.headers.authorization.slice(7))})
  const result=await window.cloudRead()
  assert.equal(result.rows[0].windows[0].used,42)
  assert.ok(!JSON.stringify(result).includes('PRIVATE'))
  storage.set('pair',READ+token())
  await assert.rejects(window.cloudRead())
})

test('seal refuses to upload when every provider has zero quota windows',()=>{
  assert.throws(()=>seal({providers:[
    {id:'codex',windows:[]},
    {id:'claude',windows:[]},
    {id:'antigravity',windows:[]}
  ]},key),/Empty export/)
})
