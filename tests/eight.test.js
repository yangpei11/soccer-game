'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,clubs,rosterFor,W,H,M,BOX,RULES}=require('../match');
const Season=require('../season');
const still={x:0,y:0};
const place=(q,x,y)=>Object.assign(q,{x,y:M+y,vx:0,vy:0,immune:0});
const byNumber=(m,s,n)=>m.rosters[s].find(q=>q.profile.number===n);

test('both teams line up in two lines of two behind three forwards on the wider pitch',()=>{
  const m=new Match();
  assert.equal(W,1440);assert.ok(Math.abs(H/576-1.08)<.001);
  for(const side of [0,1]){
    m.kickoff(side);
    for(const s of [0,1]){
      const p=n=>byNumber(m,s,n),depth=n=>s?W-p(n).x:p(n).x;
      assert.deepEqual([1,3,4,6,8,7,9,10].map(n=>p(n).profile.position),
        ['门将','中卫','中卫','后腰','前腰','左边锋','中锋','右边锋']);
      assert.ok(depth(6)>Math.max(depth(3),depth(4))&&depth(6)<depth(8));
      assert.ok(depth(8)<Math.min(depth(7),depth(9),depth(10)));
      assert.equal(p(6).y,M);
      assert.ok((p(7).y-M)*(s?1:-1)>125&&(p(10).y-M)*(s?-1:1)>175);
      assert.equal(p(9).y,M);
      assert.equal(m.ball.owner,byNumber(m,side,9))
    }
  }
});

test('a sprint and call on the opening touch reach the right winger against every opponent',()=>{
  for(const [i] of clubs.entries())for(const difficulty of [0,1,2]){
    const m=new Match({teams:[(i+1)%clubs.length,i],difficulty,random:()=>.54});
    m.phase='play';
    for(let j=0;j<108;j++)m.tick(Season.dt,{x:1,y:0,call:j===0,dash:j===0});
    assert.equal(m.ball.owner,m.hero);
    assert.ok(m.hero.x>W/2&&m.hero.y>H*.75)
  }
});

test('No. 6 offers a diagonal return on the right and can switch to the free left winger',()=>{
  const m=new Match({random:()=>.5}),p=m.hero,pivot=byNumber(m,0,6),wing=byNumber(m,0,7);
  for(const q of m.rosters[1])place(q,W-300,-300);
  place(p,920,205);m.possess(p);
  const plan=m.planAttack(),job=plan.runs.get(pivot);
  assert.equal(job.type,'outlet');
  assert.ok(job.x<p.x-100&&job.y>M&&job.y<p.y-65);
  assert.ok(!plan.runs.has(p));
  for(const [q,run] of plan.runs)place(q,run.x,run.y-M);
  m.pass(p,{x:-1,y:-1});
  assert.equal(m.ball.target,pivot);
  m.possess(pivot);m.attack=m.planAttack();
  const pass=m.choosePass(pivot,55);
  assert.equal(pass.q,wing);assert.equal(pass.type,'switch');
  place(m.rosters[1][2],wing.x,wing.y-M);
  assert.notEqual(m.choosePass(pivot,55)?.q,wing)
});

test('a late pivot run stays outside the box and needs both backs plus a safe scoreline',()=>{
  const m=new Match({random:()=>.5}),p=m.hero,pivot=byNumber(m,0,6);
  place(p,W-205,196);m.possess(p);
  const run=()=>m.planAttack().runs.get(pivot);
  assert.equal(run().type,'trail');assert.ok(run().x<W-BOX.depth&&run().sprint);
  byNumber(m,0,4).stun=.6;assert.equal(run().type,'outlet');
  byNumber(m,0,4).stun=0;m.time=10;m.sides[0].goals=1;
  assert.equal(run().type,'outlet');
  m.time=90;m.transition={team:0,until:2};
  assert.equal(run().type,'outlet')
});

test('a central pivot steps out, yields when beaten and leaves a separate covering defender',()=>{
  for(const s of [0,1]){
    const m=new Match({teams:[0,7]}),dir=s?-1:1;
    const at=(q,d,y)=>place(q,s?W-d:d,y);
    for(const q of m.rosters[s])at(q,800,225);
    for(const q of m.rosters[1-s])at(q,940,-220);
    const pivot=at(byNumber(m,s,6),410,8),p=at(byNumber(m,1-s,9),540,0);
    const stopper=at(byNumber(m,s,4),293,-34),cover=at(byNumber(m,s,3),200,39);
    m.possess(p);p.vx=-dir*90;
    const plan=m.planDefense(s);m.defense[s]=plan;
    assert.equal(plan.press,pivot);assert.equal(plan.cover,cover);
    assert.equal(plan.jobs.get(cover).type,'cover');
    assert.ok(!plan.jobs.has(m.hero));
    at(p,380,0);p.vx=-dir*92;at(pivot,460,0);
    const relief=m.planDefense(s);
    assert.equal(relief.press,stopper);assert.equal(relief.cover,cover)
  }
});

test('an archived version 9 game keeps the old pitch, scorer, timings and roster until the next fixture',()=>{
  const options={teams:[1,7],difficulty:1,duration:60};
  const log={rules:9,seed:1,runs:[[9000,0,0,0]]};
  const g=new Season.Session(options,log),m=g.match;
  assert.equal(m.H,576);assert.equal(m.players.length,14);
  assert.deepEqual(m.rosters[0].map(p=>p.profile),rosterFor(m.clubs[0],0,Season.rulesFor(log)));
  assert.deepEqual(m.sides.map(s=>[s.goals,s.shots,s.passes,s.tackles]),[[2,2,11,4],[1,1,14,6]]);
  assert.deepEqual(g.highlights.goals.map(h=>[h.at,h.player,h.shot]),
    [[23,'神谷','烈焰爆射'],[38,'神谷','烈焰爆射'],[56,'飞鸟','落樱吊射']]);
  for(const h of g.highlights.goals)assert.ok(h.frames.every(f=>f.H===576&&f.players.length===14));
  const next=new Season.Session(options);
  assert.equal(next.match.players.length,16);assert.equal(next.match.H,H);
  assert.equal(next.save().rules,RULES);assert.equal(next.match.hero.profile.number,10);
  while(next.match.phase!=='play')next.tick(still);
  Object.assign(next.match.ball,{x:W+8,y:M,z:5,owner:null,vx:200,last:next.match.hero});
  next.tick(still);
  const clip=next.highlights.goals[0].frames[0];
  assert.equal(clip.H,H);assert.equal(clip.players.length,16);assert.equal(clip.hero,clip.ball.last)
});
