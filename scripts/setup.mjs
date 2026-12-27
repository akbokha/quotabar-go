import './build.mjs'
import {randomBytes} from 'node:crypto'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {existsSync,mkdirSync,writeFileSync,readFileSync,copyFileSync,unlinkSync,chmodSync} from 'node:fs'
import {execFileSync,spawn} from 'node:child_process'
import {createInterface} from 'node:readline/promises'
import {renderTerminalQR} from './qr.mjs'
import {
  configDir,findCodexBarCli,resolveNodeBin,
  launchAgentPlist,systemdService,systemdTimer,upsertCronLine,removeCronLine
} from './platform.mjs'

process.umask(0o077)
const root=fileURLToPath(new URL('..',import.meta.url))
const home=homedir()
const isMac=process.platform==='darwin'
const isLinux=process.platform==='linux'
const dir=configDir(process.platform,home,process.env)
const label='local.quotabargo.sync'
const domain=isMac?'gui/'+process.getuid():''
const plist=join(home,'Library/LaunchAgents',label+'.plist')
const systemdDir=join(process.env.XDG_CONFIG_HOME||join(home,'.config'),'systemd/user')
const serviceFile=join(systemdDir,'quotabar-go-sync.service')
const timerFile=join(systemdDir,'quotabar-go-sync.timer')

const run=(cmd,args,opts={})=>execFileSync(cmd,args,{stdio:'inherit',...opts})
const canRun=(cmd,args)=>{try{execFileSync(cmd,args,{stdio:'ignore'});return true}catch{return false}}
const readCron=()=>{try{return execFileSync('crontab',['-l'],{encoding:'utf8',stdio:['ignore','pipe','ignore']})}catch{return ''}}
const writeCron=text=>{
  if(text)execFileSync('crontab',['-'],{input:text,stdio:['pipe','ignore','inherit']})
  else try{execFileSync('crontab',['-r'],{stdio:'ignore'})}catch{}
}

const stop=()=>{
  if(isMac){
    try{run('launchctl',['bootout',domain+'/'+label],{stdio:'ignore'})}catch{}
    return
  }
  if(canRun('systemctl',['--user','show-environment'])){
    try{run('systemctl',['--user','disable','--now','quotabar-go-sync.timer'],{stdio:'ignore'})}catch{}
    for(const f of [timerFile,serviceFile])if(existsSync(f))unlinkSync(f)
    try{run('systemctl',['--user','daemon-reload'],{stdio:'ignore'})}catch{}
  }
  if(canRun('crontab',['-l'])){
    const cur=readCron(),next=removeCronLine(cur)
    if(next!==cur)writeCron(next)
  }
}

if(process.argv.includes('--stop')){
  stop()
  if(isMac&&existsSync(plist))unlinkSync(plist)
  console.log('Background sync disabled. Remove your Worker and KV namespace in Cloudflare to delete the hosted copy.')
  process.exit()
}

const codexbarCli=findCodexBarCli(process.platform,home,process.env)
if(!codexbarCli){
  throw Error(isMac
    ?'Install CodexBar in Applications first (https://github.com/steipete/CodexBar/releases).'
    :'Install the CodexBar Linux CLI and ensure `codexbar` is on PATH (or set CODEXBAR_CLI).')
}
try{
  const help=execFileSync(codexbarCli,['dashboard','--help'],{encoding:'utf8',stdio:['ignore','pipe','pipe']})
  if(!help.includes('--identity'))throw Error()
}catch{
  throw Error('Update CodexBar to a version with `dashboard --identity` support, then retry.')
}

mkdirSync(dir,{recursive:true})
chmodSync(dir,0o700)
const id=join(dir,'device.json'), qr=join(dir,'Pair.png')
const secret=()=>randomBytes(32).toString('hex')
const device=existsSync(id)?JSON.parse(readFileSync(id)):{name:'quotabar-go-'+secret().slice(0,8)}
if(!device.key||process.argv.includes('--rotate'))Object.assign(device,{key:secret(),read:secret(),write:secret()})

function pair(){
  const link=device.url+'/#'+device.read+device.key
  const terminalMode=!isMac||process.argv.includes('--terminal-qr')||process.argv.includes('--print-link')
  if(terminalMode){
    console.log('\n'+renderTerminalQR(link)+'\n')
    console.log('3/3  Scan the private QR above with your phone camera.')
    console.log('Open the link in your phone browser. Once the gauges appear, choose Add to Home Screen.')
    if(process.argv.includes('--print-link')){
      console.log('\nPrivate pairing link (keep secret, clear scrollback after pasting):\n'+link+'\n')
    }else{
      console.log('Need to paste instead of scan? Run: node scripts/setup.mjs --pair --print-link')
    }
    console.log('Keep the QR private. Sync runs automatically.')
    return
  }
  run('/usr/bin/osascript',['-l','JavaScript',join(root,'scripts/pair.js'),qr],{input:link,stdio:['pipe','inherit','inherit']})
  chmodSync(qr,0o600)
  run('open',[qr])
  console.log('3/3  Scan the private QR in Preview with your phone camera.')
  console.log('Open the link in Safari. Once the gauges appear, choose Share → Add to Home Screen.')
  console.log('Keep the QR private. You can close Terminal now. Sync runs automatically.')
}

if(process.argv.includes('--pair')&&device.url){pair();process.exit()}

console.log('2/3  Your Cloudflare account')
console.log('This deploys a personal Cloudflare Worker and enables sync every five minutes. Only encrypted allowances leave this machine for the Worker.')
if(existsSync(id))console.log('Existing installation detected. Use the same Cloudflare account to update it.')
if(process.argv.includes('--rotate'))console.log('Rotating keys will disconnect every phone. Scan the new QR to reconnect.')
const yes=process.argv.includes('--yes')
if(!yes){
  const prompt=createInterface({input:process.stdin,output:process.stdout})
  const ok=await prompt.question('Continue with Cloudflare deployment? [y/N] ')
  prompt.close()
  if(!/^y(es)?$/i.test(ok.trim()))process.exit()
}

const cli=join(root,'node_modules/.bin/wrangler')
process.env.WRANGLER_SEND_METRICS='false'
process.env.WRANGLER_HIDE_BANNER='true'
if(process.env.CLOUDFLARE_API_TOKEN){
  console.log('Using CLOUDFLARE_API_TOKEN for Cloudflare deployment.')
}else if(!process.argv.includes('--signed-in')){
  if(isLinux&&!process.env.DISPLAY&&!process.env.WAYLAND_DISPLAY){
    console.log('Headless Linux detected. Open the Wrangler URL in a browser, or cancel and set CLOUDFLARE_API_TOKEN.')
  }else{
    console.log('Approve Wrangler in your browser and return here. No provider login is needed.')
  }
  run(cli,['login'],{cwd:root})
}

const temp=join(dir,'upload-'+secret()+'.json')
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
for(const [src,dest] of [['src/sync.mjs','sync.mjs'],['src/filter.mjs','filter.mjs'],['src/server.mjs','server.mjs'],['scripts/push.sh','push.sh']]){
  copyFileSync(join(root,src),join(dir,dest))
}
chmodSync(join(dir,'push.sh'),0o700)

const nodeBin=resolveNodeBin()
if(isMac){
  mkdirSync(join(home,'Library/LaunchAgents'),{recursive:true})
  writeFileSync(plist,launchAgentPlist(label,dir,nodeBin))
  stop()
  run('launchctl',['bootstrap',domain,plist])
  console.log('Background sync enabled (macOS LaunchAgent). Allow a minute for the first reading.')
}else if(isLinux){
  stop()
  if(canRun('systemctl',['--user','show-environment'])){
    mkdirSync(systemdDir,{recursive:true})
    writeFileSync(serviceFile,systemdService(dir,nodeBin))
    writeFileSync(timerFile,systemdTimer())
    run('systemctl',['--user','daemon-reload'])
    run('systemctl',['--user','enable','--now','quotabar-go-sync.timer'])
    try{run('systemctl',['--user','start','--no-block','quotabar-go-sync.service'],{stdio:'ignore'})}catch{}
    console.log('Background sync enabled (systemd user timer). Allow a minute for the first reading.')
    try{
      const linger=execFileSync('loginctl',['show-user',process.env.USER||'','-p','Linger','--value'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
      if(linger!=='yes')console.log('Tip: on a headless VPS, run `loginctl enable-linger "$USER"` so sync keeps running after SSH logout.')
    }catch{}
  }else{
    writeCron(upsertCronLine(readCron(),dir,nodeBin))
    const first=spawn('/bin/sh',[join(dir,'push.sh'),nodeBin],{detached:true,stdio:'ignore'})
    first.unref()
    console.log('Background sync enabled (cron, every 5 minutes). Allow a minute for the first reading.')
  }
}
pair()
