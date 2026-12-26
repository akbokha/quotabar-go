import {readFileSync} from 'node:fs'
const labels = new Map(Object.entries({
  session:'Session', weekly:'Weekly', daily:'Daily', sonnet:'Sonnet',
  'antigravity-quota-summary-gemini-5h':'Gemini · 5h',
  'antigravity-quota-summary-gemini-weekly':'Gemini · Week',
  'antigravity-quota-summary-3p-5h':'Claude · 5h',
  'antigravity-quota-summary-3p-weekly':'Claude · Week'
}))
export function filter(input){
  if (!Array.isArray(input?.providers)) throw Error('Invalid dashboard')
  const iso = s=>typeof s==='string' && Number.isFinite(Date.parse(s)) ? new Date(s).toISOString():null
  return {entries:input.providers.filter(p=>p.enabled!==false &&
    ['codex','claude','antigravity','gemini'].includes(p.id)).map(p=>({
      provider:p.id, updatedAt:iso(p.updatedAt),
      safeWindows:(p.windows||[]).slice(0,12).map((w,i)=>({
        title:labels.get(w.kind)||'Limit '+(i+1),
        usedPercent:Number.isFinite(w.usedPercent)?w.usedPercent:null,
        resetsAt:iso(w.resetAt)
      }))
    }))}
}
if(import.meta.main){
  try{process.stdout.write(JSON.stringify(filter(JSON.parse(readFileSync(0,'utf8')))))}
  catch{process.exitCode=1}
}
