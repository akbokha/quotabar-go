const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const reply=(status,body=null)=>new Response(body,{status,headers})
export default {
  async fetch(req,env){
    const path=new URL(req.url).pathname
    if(path==='/usage'){
      const write=req.method==='PUT'
      if(!write && req.method!=='GET')return reply(405)
      const token=write?env.WRITE:env.READ
      if(!/^[a-f0-9]{64}$/.test(token||'') || env.WRITE===env.READ ||
        req.headers.get('authorization')!=='Bearer '+token)return reply(401)
      if(write){
        const len=Number(req.headers.get('content-length'))
        if(!len||len>16384)return reply(413)
        const box=await req.text()
        if(!/^[a-f0-9]{60,16384}$/.test(box)||box.length%2)return reply(400)
        await env.DATA.put('latest',box,{expirationTtl:604800})
        return reply(204)
      }
      const box=await env.DATA.get('latest')
      return box?reply(200,box):reply(404)
    }
    if(req.method!=='GET'||!/^\/(cloud.js|manifest.webmanifest|icon-(180|192|512)\.png)?$/.test(path))return reply(404)
    const asset=await env.ASSETS.fetch(req)
    if(path!=='/'||!asset.ok)return asset
    const nonce=crypto.randomUUID().replaceAll('-','')
    const html=(await asset.text()).replace('<script nonce="NONCE">','<script nonce="'+nonce+'" src="/cloud.js"></script><script nonce="'+nonce+'">')
    return new Response(html,{headers:{...headers,'Content-Type':'text/html;charset=utf-8',
      'Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; manifest-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'"}})
  }
}
