;(function(){
  const fragment=location.hash.slice(1)
  if(fragment){
    history.replaceState(null,'','/')
    if(/^[a-f0-9]{128}$/.test(fragment))localStorage.setItem('pair',fragment)
  }
  window.pairPhone=()=>{
    const link=prompt('Paste your private QR link from your host machine. Never enter a provider login or API key.')
    if(!link)return
    try{
      const url=new URL(link)
      if(url.origin!==location.origin||!/^#[a-f0-9]{128}$/.test(url.hash))throw Error()
      localStorage.setItem('pair',url.hash.slice(1))
      location.reload()
    }catch{alert('This link does not match your dashboard.')}
  }
  window.forgetPhone=()=>{
    localStorage.removeItem('pair')
    location.reload()
  }
  const bytes=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16))
  window.cloudRead=async function(){
    const pair=localStorage.getItem('pair')
    if(!pair)throw Error('pair')
    const r=await fetch('/usage',{headers:{authorization:'Bearer '+pair.slice(0,64)},redirect:'error',signal:AbortSignal.timeout(8000)})
    if(!r.ok)throw Error(r.status===401?'pair':'waiting')
    const box=bytes(await r.text())
    const key=await crypto.subtle.importKey('raw',bytes(pair.slice(64)),'AES-GCM',false,['decrypt'])
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:box.slice(0,12)},key,box.slice(12))
    return JSON.parse(new TextDecoder().decode(plain))
  }
})()
