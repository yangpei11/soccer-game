'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,W,M,DRIVE,STRIKER}=require('../match');
const Season=require('../season');
const dt=1/120,still={x:0,y:0};
function pitch(options={}){
  const m=new Match({random:()=>.5,...options});
  m.phase='play';m.cpu=()=>still;
  for(const p of m.players){p.y=30;p.immune=0}
  Object.assign(m.hero,{x:W-210,y:M});
  Object.assign(m.rosters[1][0],{x:W-21,y:M+12});
  m.attach(m.hero);
  return m
}
function passToHero(){
  const m=pitch(),p=m.rosters[0][1];
  Object.assign(p,{x:m.hero.x-195,y:M});
  m.possess(p);m.pass(p,still,m.hero);
  return m
}
function advance(m,n,command=still){
  for(let i=0;i<n;i++)m.tick(dt,command)
}

test('J just before a receipt buffers one shot with its aim and never starts a slide',()=>{
  const m=passToHero();
  advance(m,1,{...still,shoot:true});
  assert.equal(m.hero.slide,0);assert.equal(m.ball.firstTouch,null);
  while(m.ball.flight-m.ball.age>.24)m.tick(dt);
  m.tick(dt,{x:0,y:1,shoot:true});
  assert.equal(m.hero.slide,0);assert.equal(m.ball.owner,null);
  advance(m,36);
  assert.equal(m.sides[0].passes,1);assert.equal(m.sides[0].shots,1);
  assert.ok(m.ball.endY>M);assert.equal(m.ball.last,m.hero);
  assert.equal(m.hero.pendingKick,false);assert.equal(m.hero.tackleCD,0)
});

test('holding J through a pass charges from the time the ball is received',()=>{
  const m=passToHero();
  while(m.ball.flight-m.ball.age>.20)m.tick(dt);
  m.tick(dt,{x:0,y:-1,shoot:true,held:true});
  for(let n=0;n<40&&m.ball.owner!==m.hero;n++)m.tick(dt,{...still,held:true});
  assert.equal(m.ball.owner,m.hero);assert.equal(m.hero.charge,0);
  assert.equal(m.hero.immune,.64);
  advance(m,30,{...still,held:true});m.tick(dt);
  assert.equal(m.ball.tier,'drive');assert.equal(m.sides[0].shots,1)
});

test('an interception cancels first-touch intent and no protection is granted on a loose ball',()=>{
  const m=passToHero();
  while(m.ball.flight-m.ball.age>.25)m.tick(dt);
  m.tick(dt,{...still,shoot:true});
  assert.equal(m.ball.firstTouch,0);
  m.possess(m.rosters[1][2]);m.possess(m.hero);
  assert.equal(m.hero.immune,.38);advance(m,10);
  assert.equal(m.sides[0].shots,0);assert.equal(m.hero.pendingKick,false)
});

test('a well timed feint at close quarters prevents only the fooled player from stealing',()=>{
  const m=pitch(),p=m.hero,q=m.rosters[1][2],cover=m.rosters[1][3];
  Object.assign(q,{x:p.x+21,y:M});
  assert.ok(m.feint(p));assert.ok(q.fooled);
  q.x=p.x+12;m.contest();assert.equal(m.ball.owner,p);
  Object.assign(cover,{x:p.x+12,y:M});
  m.contest();assert.equal(m.ball.owner,cover)
});

test('charging 1P is challenged less eagerly, but a committed defender can still tackle',()=>{
  function slides(rules,manual,roll){
    const m=pitch({rules,random:()=>roll}),p=m.hero,q=m.rosters[1][2];
    if(!manual)m.hero=null;
    p.charge=.15;Object.assign(q,{x:p.x+32,y:M});
    m.closeDown(q,p,1,true,()=>still);
    return q.slide>0
  }
  assert.ok(slides(2,true,.8));assert.ok(slides(3,false,.8));
  assert.ok(!slides(3,true,.8));assert.ok(slides(3,true,.2))
});

test('near-box assistance favours corners and reduces pressure losses only for 1P',()=>{
  function attempt(rules,{depth=185,id=STRIKER,magic=false,aim=0,marked=true,drive=false}={}){
    const m=pitch({rules}),p=m.rosters[0][id];
    Object.assign(p,{x:W-depth,y:M});m.possess(p);
    if(marked)Object.assign(m.rosters[1][2],{x:p.x+20,y:M+17});
    if(drive)p.charge=DRIVE;
    m.shoot(p,aim,magic);
    const b=m.ball;return {flight:b.flight,pressure:b.pressure,force:b.force,endY:b.endY}
  }
  for(const drive of [true,false])for(const aim of [-1,0,1]){
    const before=attempt(2,{aim,drive}),after=attempt(3,{aim,drive}),open=attempt(3,{aim,drive,marked:false});
    assert.ok(after.flight<before.flight&&after.force>before.force);
    assert.ok(after.pressure===before.pressure&&after.force<open.force);
    assert.ok(Math.abs(after.endY-M)>Math.abs(before.endY-M));
    assert.equal(Math.sign(after.endY-M),aim||-1)
  }
  for(const opts of [{id:5},{magic:true},{depth:485}])assert.deepEqual(attempt(3,opts),attempt(2,opts))
});

test('a league recording from rules 2 still replays and resumes with its original results',()=>{
  const runs=[[190,0,0,0],[10,1,0,0],[1,1,0,16],[53,1,0,0],[1,1,0,32],[113,1,0,0],
    [1,1,0,32],[77,1,0,0],[1,1,0,3],[23,1,0,2],[10,0,0,2],[7833,0,0,0]];
  const options={teams:[0,1],difficulty:1,duration:60};
  const old=new Season.Session(options,{rules:2,seed:76305,runs:runs.slice(0,8)});
  const resumed=new Season.Session(options,{...old.save(),runs});
  assert.equal(resumed.match.phase,'end');
  assert.deepEqual(resumed.highlights.goals.map(g=>[g.at,g.player]),[[24,'火野'],[43,'火野']]);
  assert.deepEqual(resumed.match.sides.map(t=>t.shots),[1,5])
});
