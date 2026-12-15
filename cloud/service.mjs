// Each slot is protected by a random-salted, password-derived access key.
// Keep the encryption key on the player's device and only a digest of the
// access key in D1. No site sign-in, client-supplied SQL or public save list.
const send=(status,data={})=>Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
async function digest(s){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
}
async function allowed(db,key,max,now){
  const row=await db.prepare(`INSERT INTO limits(bucket,hits,expires) VALUES(?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN expires<=? THEN 1 ELSE hits+1 END,
    expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING hits`)
    .bind(key,now+600000,now,now).first();
  return row.hits<=max
}
async function readBody(req){
  const reader=req.body?.getReader();
  if(!reader)return null;
  let text='',length=0;
  const decoder=new TextDecoder();
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    length+=value.length;
    if(length>1810000){await reader.cancel();return null}
    text+=decoder.decode(value,{stream:true})
  }
  try{return JSON.parse(text+decoder.decode())}catch{return null}
}
export async function handle(req,db){
  if(req.method!=='POST'||req.headers.get('content-type')?.split(';')[0]!=='application/json'||
    (req.headers.has('sec-fetch-site')&&req.headers.get('sec-fetch-site')!=='same-origin'))return send(403);
  const body=await readBody(req);
  if(!body||!hex(body.id,64))return send(400);
  const {id,action,salt,proof,revision,payload}=body;
  const now=Date.now();
  const ip=await digest('ip:'+ (req.headers.get('cf-connecting-ip')||'unknown'));
  if(!await allowed(db,ip,360,now))return send(429);
  if(action==='salt'){
    const row=await db.prepare('SELECT salt FROM saves WHERE id=?').bind(id).first();
    return send(200,{salt:row?.salt||crypto.randomUUID().replaceAll('-','')})
  }
  if(!hex(proof,64))return send(400);
  const verifier=await digest('league:v1:'+id+':'+proof);
  if(action==='register'){
    if(!hex(salt,32))return send(400);
    if(!await allowed(db,'new:'+ip,12,now))return send(429);
    await db.prepare('DELETE FROM limits WHERE bucket IN (SELECT bucket FROM limits WHERE expires<=? LIMIT 100)').bind(now).run();
    const inserted=await db.prepare('INSERT INTO saves(id,salt,verifier,modified) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING')
      .bind(id,salt,verifier,now).run();
    return inserted.meta.changes?send(201,{revision:0,modified:now,payload:null}):send(409)
  }
  if(action==='read'){
    const row=await db.prepare('SELECT revision,modified,payload FROM saves WHERE id=? AND verifier=?')
      .bind(id,verifier).first();
    if(!row)return send(401);
    return send(200,row)
  }
  if(action!=='save'||!Number.isSafeInteger(revision)||revision<0||
    typeof payload!=='string'||payload.length<40||payload.length>1800000||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(payload))return send(400);
  // A single conditional write also protects against two tabs racing.
  const updated=await db.prepare('UPDATE saves SET payload=?,revision=revision+1,modified=? WHERE id=? AND verifier=? AND revision=?')
    .bind(payload,now,id,verifier,revision).run();
  if(updated.meta.changes)return send(200,{revision:revision+1,modified:now});
  const known=await db.prepare('SELECT 1 AS ok FROM saves WHERE id=? AND verifier=?').bind(id,verifier).first();
  return send(known?409:401)
}
