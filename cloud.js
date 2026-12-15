'use strict';
const LeagueCloud=(()=>{
  const url='https://soccer-game-yangpei11.agreeablepassionflower32.chatgpt.site';
  const pages='https://yangpei11.github.io';
  const encoder=new TextEncoder(),bytes=s=>encoder.encode(s);
  const hex=arr=>Array.from(new Uint8Array(arr),b=>b.toString(16).padStart(2,'0')).join('');
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  async function request(body){
    const response=await fetch('/api/league',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok){
      const msg={401:'用户名或密码错误',409:'用户名已被注册',429:'操作太频繁，请稍后再试'};
      throw Object.assign(new Error(msg[response.status]||'暂时连不上云存档'),{status:response.status})
    }
    return response.json()
  }
  // A separate encryption key never leaves this page. The other half of
  // the KDF output authorizes access to this single save slot over HTTPS.
  async function keys(password,id,salt){
    const input=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits']);
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',
      salt:bytes('soccer:v1:'+id+':'+salt),iterations:600000},input,512);
    const key=await crypto.subtle.importKey('raw',bits.slice(32),'AES-GCM',false,['encrypt','decrypt']);
    return {proof:hex(bits.slice(0,32)),key}
  }
  const limit=8000000;
  async function zip(data,stream){
    const reader=new Blob([data]).stream().pipeThrough(stream).getReader();
    const parts=[];
    let length=0;
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      length+=value.length;
      if(length>limit){await reader.cancel();throw Error('存档过大')}
      parts.push(value)
    }
    return new Uint8Array(await new Blob(parts).arrayBuffer())
  }
  async function seal(key,text){
    let data=bytes(text);
    if(data.length>limit)throw Error('存档过大');
    const compressed=typeof CompressionStream!=='undefined'&&data.length>4096;
    if(compressed)data=await zip(data,new CompressionStream('gzip'));
    const iv=random(12);
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,data);
    const payload=new Uint8Array(13+encrypted.byteLength);
    payload[0]=compressed?1:0;payload.set(iv,1);payload.set(new Uint8Array(encrypted),13);
    let s='';
    for(let i=0;i<payload.length;i+=8192)s+=String.fromCharCode(...payload.subarray(i,i+8192));
    return btoa(s)
  }
  async function open(key,payload){
    if(!payload)return null;
    const packed=Uint8Array.from(atob(payload),c=>c.charCodeAt(0));
    let data=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:packed.slice(1,13)},key,packed.slice(13)));
    if(packed[0]===1)data=await zip(data,new DecompressionStream('gzip'));
    return new TextDecoder().decode(data)
  }
  async function login(name,password,register,notify){
    if(!globalThis.crypto?.subtle)throw Error('请使用支持加密的浏览器打开 HTTPS 版');
    name=name.normalize('NFKC').trim();
    if(!/^[\p{Script=Han}a-zA-Z0-9_]{2,16}$/u.test(name))throw Error('用户名为 2–16 个汉字、字母、数字或下划线');
    if(password.length<8||password.length>128||!password.trim())throw Error('密码需为 8–128 个字符');
    const id=hex(await crypto.subtle.digest('SHA-256',bytes('league:v1:'+name.toLowerCase())));
    const salt=register?hex(random(16)):(await request({action:'salt',id})).salt;
    const {proof,key}=await keys(password,id,salt);
    const call=(action,fields)=>request({action,id,proof,...fields});
    const initial=await call(register?'register':'read',register?{salt}:{});
    const remote=await open(key,initial.payload);
    const prefix='turboLeague.pending.'+id;
    let revision=initial.revision,queued=null,working=false,conflict=null,closed=false,status='云端已同步';
    let cached=null,lastLocal=null;
    try{cached=JSON.parse(localStorage.getItem(prefix))}catch{}
    const report=message=>{status=message;if(!closed)notify(message)};
    function clear(payload){
      try{
        if(JSON.parse(localStorage.getItem(prefix))?.payload===payload)localStorage.removeItem(prefix)
      }catch{}
    }
    async function flush(){
      if(working||closed||queued===null)return;
      working=true;
      try{
        while(queued!==null&&!closed){
          const text=queued;
          report('正在同步…');
          const payload=await seal(key,text);
          if(closed)return;
          let onDisk=false;
          try{localStorage.setItem(prefix,JSON.stringify({revision,payload}));lastLocal=payload;onDisk=true}catch{}
          if(payload.length>1800000){report('存档过大，请导出备份');return}
          if(conflict){report('存档冲突，请选择进度');return}
          try{
            const saved=await call('save',{revision,payload});
            revision=saved.revision;
            clear(payload)
          }catch(e){
            if(queued!==text&&e.status!==409)continue;
            if(e.status!==409){
              report(onDisk?'待同步 · 已暂存本机':'同步失败，请导出备份');
              return
            }
            const other=await call('read');
            if(other.payload!==payload){
              conflict={revision:other.revision,text:await open(key,other.payload)};
              report('存档冲突，请选择进度');
              return
            }
            revision=other.revision;clear(payload)
          }
          if(queued===text)queued=null
        }
        if(!closed)report('云端已同步')
      }catch{report('同步失败，请导出备份')}
      finally{working=false}
    }
    if(cached?.payload){
      if(cached.payload===initial.payload)clear(cached.payload);
      else{
        queued=await open(key,cached.payload);lastLocal=cached.payload;
        if(cached.revision!==revision){conflict={revision,text:remote};status='存档冲突，请选择进度'}
        else status='本机有待同步进度'
      }
    }
    return {
      name,initial:queued??remote,
      get status(){return status},get conflict(){return conflict},get pending(){return queued!==null},
      get working(){return working},
      save(text){queued=text;return flush()},
      retry:flush,
      resolve(useLocal){
        if(!conflict||working)return;
        revision=conflict.revision;conflict=null;
        if(useLocal)return flush();
        queued=null;
        clear(lastLocal);
        report('云端已同步')
      },
      close(){closed=true;queued=null}
    }
  }
  return {url,pages,login}
})();
if(typeof module!=='undefined')module.exports=LeagueCloud;
