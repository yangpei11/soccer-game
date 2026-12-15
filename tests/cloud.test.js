'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const LeagueCloud=require('../cloud');
const Season=require('../season');
const sqlite=process.getBuiltinModule?.('node:sqlite');

test('独立账号、加密存档、并发检查和断网恢复', {skip:!sqlite&&'需要支持 node:sqlite 的 Node.js'},async t=>{
  const {handle}=await import('../cloud/service.mjs');
  const sql=new sqlite.DatabaseSync(':memory:');
  sql.exec(readFileSync(join(__dirname,'../cloud/initial.sql'),'utf8'));
  const db={prepare(statement){
    const q=sql.prepare(statement);
    return {bind(...values){return {first:()=>q.get(...values),run:()=>({meta:q.run(...values)})}}}
  }};
  t.after(()=>sql.close());
  const local=new Map();
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)
  }});
  t.after(()=>{if(prior)Object.defineProperty(globalThis,'localStorage',prior);else delete globalThis.localStorage});
  const password=crypto.randomUUID();
  let offline=false;
  const api=async(path,init)=>{
    assert.equal(path,'/api/league');
    assert.ok(!init.body.includes(password)&&!init.body.includes('results'));
    if(offline)throw TypeError('Offline');
    return handle(new Request('https://game.test'+path,init),db)
  };
  t.mock.method(globalThis,'fetch',api);
  const login=(name,register=false,pass=password)=>LeagueCloud.login(name,pass,register,()=>{});
  const user=await login('球员_A',true);
  await assert.rejects(login('球员_a',true),{status:409});
  await assert.rejects(login('球员_A',false,'wrong123'),{status:401});
  const s=Season.create(3,1,120,101);
  s.pending={seed:22,rules:2,runs:Array.from({length:800},(_,i)=>[1,(i%3)-1,0,0])};
  const text=JSON.stringify(s);
  await user.save(text);
  assert.equal(user.pending,false);
  assert.equal(local.size,0);
  const stored=sql.prepare('SELECT * FROM saves').get();
  assert.equal(stored.revision,1);
  assert.ok(!JSON.stringify(stored).includes(password));
  assert.ok(!stored.payload.includes('results'));
  const other=await login('球员_B',true);
  assert.equal(other.initial,null);
  const second=await login('球员_a');
  assert.deepEqual(Season.parse(second.initial),s);
  s.pending.runs.pop();
  await user.save(JSON.stringify(s));
  await second.save(text);
  assert.equal(second.conflict.text,JSON.stringify(s));
  second.resolve(false);
  assert.equal(second.pending,false);
  assert.equal((await login('球员_b')).initial,null);
  offline=true;
  s.pending.runs.pop();
  await user.save(JSON.stringify(s));
  assert.ok(user.pending);
  assert.equal(local.size,1);
  assert.ok(![...local.values()][0].includes('results'));
  user.close();
  offline=false;
  const back=await login('球员_a');
  assert.equal(back.initial,JSON.stringify(s));
  assert.equal(back.pending,true);
  await back.retry();
  assert.equal(back.pending,false);
  assert.equal(local.size,0);
  await second.save(text);
  assert.ok(second.conflict);
  await second.resolve(true);
  assert.equal((await login('球员_a')).initial,text);
  const newest=await login('球员_a');
  await Promise.all([newest.save(text),newest.save(JSON.stringify(s))]);
  assert.equal((await login('球员_a')).initial,JSON.stringify(s));
  const invalid=await handle(new Request('https://game.test/api/league',{method:'POST',body:'{}',
    headers:{'sec-fetch-site':'cross-site','Content-Type':'application/json'}}),db);
  assert.equal(invalid.status,403)
});
