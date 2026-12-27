import {readFileSync} from 'node:fs'
import {randomBytes,createCipheriv} from 'node:crypto'
import {project} from './server.mjs'
import {filter} from './filter.mjs'

export function seal(input,key){
  const rows=project(filter(input))
  if(!rows.some(r=>r.windows.length))throw Error('Empty export')
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',Buffer.from(key,'hex'),iv)
  return Buffer.concat([iv,cipher.update(JSON.stringify({rows,synced:Date.now()})),cipher.final(),cipher.getAuthTag()]).toString('hex')
}
if(import.meta.main){
  try{
    const {url,write,key}=JSON.parse(readFileSync(process.argv[2]))
    if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url))throw Error()
    const body=seal(JSON.parse(readFileSync(0,'utf8')),key)
    const response=await fetch(url+'/usage',{method:'PUT',body,redirect:'error',
      headers:{authorization:'Bearer '+write},signal:AbortSignal.timeout(15000)})
    if(response.status!==204)throw Error()
  }catch{console.error('Sync failed. Check CodexBar and your connection.');process.exitCode=1}
}
