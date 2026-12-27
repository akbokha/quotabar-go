import './build.mjs'
import {randomBytes} from 'node:crypto'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {existsSync,mkdirSync,writeFileSync,readFileSync,copyFileSync,unlinkSync,chmodSync,realpathSync} from 'node:fs'
import {execFileSync,spawn} from 'node:child_process'
import {createInterface} from 'node:readline/promises'

process.umask(0o077)
const root=fileURLToPath(new URL('..',import.meta.url))
const home=homedir(),dir=home+'/Library/Application Support/QuotaBar Go'
const label='local.quotabargo.sync',domain='gui/'+process.getuid()
const plist=home+'/Library/LaunchAgents/'+label+'.plist'
const run=(cmd,args,opts={})=>execFileSync(cmd,args,{stdio:'inherit',...opts})
const stop=()=>{try{run('launchctl',['bootout',domain+'/'+label],{stdio:'ignore'})}catch{}}
if(process.argv.includes('--stop')){
  stop()
  if(existsSync(plist))unlinkSync(plist)
  console.log('Background sync disabled. Remove your Worker and KV namespace in Cloudflare to delete the hosted copy.')
  process.exit()
}
if(!existsSync('/Applications/CodexBar.app/Contents/Helpers/CodexBarCLI'))throw Error('Install CodexBar in Applications first.')
mkdirSync(dir,{recursive:true})
chmodSync(dir,0o700)
const id=dir+'/device.json', qr=dir+'/Pair.png'
const secret=()=>randomBytes(32).toString('hex')
const device=existsSync(id)?JSON.parse(readFileSync(id)):{name:'quotabar-go-'+secret().slice(0,8)}
if(!device.key||process.argv.includes('--rotate'))Object.assign(device,{key:secret(),read:secret(),write:secret()})
function pair(){
  const link=device.url+'/#'+device.read+device.key
  run('/usr/bin/osascript',['-l','JavaScript',join(root,'scripts/pair.js'),qr],{input:link,stdio:['pipe','inherit','inherit']})
  chmodSync(qr,0o600)
  run('open',[qr])
  console.log('3/3  Scan the private QR in Preview with your phone camera.')
  console.log('Open the link in Safari. Once the gauges appear, choose Share → Add to Home Screen.')
  console.log('Keep the QR private. You can close Terminal now. Sync runs automatically.')
}
if(process.argv.includes('--pair')&&device.url){pair();process.exit()}
console.log('2/3  Your Cloudflare account')
console.log('This deploys a personal Cloudflare Worker and enables sync every five minutes while logged in. Only encrypted allowances leave your Mac for the Worker.')
if(existsSync(id))console.log('Existing installation detected. Use the same Cloudflare account to update it.')
if(process.argv.includes('--rotate'))console.log('Rotating keys will disconnect every phone. Scan the new QR to reconnect.')
const prompt=createInterface({input:process.stdin,output:process.stdout})
const ok=await prompt.question('Continue with Cloudflare sign-in? [y/N] ')
prompt.close()
if(!/^y(es)?$/i.test(ok.trim()))process.exit()
const cli=join(root,'node_modules/.bin/wrangler')
process.env.WRANGLER_SEND_METRICS='false'
process.env.WRANGLER_HIDE_BANNER='true'
if(!process.argv.includes('--signed-in')){
  console.log('Approve Wrangler in your browser and return here. No provider password is needed.')
  run(cli,['login'],{cwd:root})
}
const temp=dir+'/upload-'+secret()+'.json'
writeFileSync(temp,JSON.stringify({READ:device.read,WRITE:device.write}),{flag:'wx'})
let output=''
try{
  const child=spawn(cli,['deploy','--name',device.name,'--secrets-file',temp],{cwd:root,stdio:['inherit','pipe','inherit']})
  child.stdout.on('data',chunk=>{output+=chunk;process.stdout.write(chunk)})
  const status=await new Promise(resolve=>child.once('close',resolve))
  if(status!==0)throw Error('Deployment did not finish.')
}finally{unlinkSync(temp)}
const url=output.match(/https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev/g)?.find(value=>value.startsWith('https://'+device.name+'.'))
if(!url||!url.startsWith('https://'+device.name+'.'))throw Error('No matching workers.dev address found.')
device.url=url
writeFileSync(id,JSON.stringify(device))
for(const [src,dest] of [['src/sync.mjs','sync.mjs'],['src/filter.mjs','filter.mjs'],['src/server.mjs','server.mjs'],['scripts/push.sh','push.sh']])copyFileSync(join(root,src),dir+'/'+dest)
mkdirSync(home+'/Library/LaunchAgents',{recursive:true})
const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const nodeBin=['/opt/homebrew/bin/node','/usr/local/bin/node'].find(p=>{try{return realpathSync(p)===process.execPath}catch{return false}})||process.execPath
writeFileSync(plist,`<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array><string>/bin/sh</string><string>${xml(dir)}/push.sh</string><string>${xml(nodeBin)}</string></array>
<key>RunAtLoad</key><true/><key>StartInterval</key><integer>300</integer>
</dict></plist>`)
stop()
run('launchctl',['bootstrap',domain,plist])
console.log('Background sync enabled. Allow a minute for the first reading.')
pair()
