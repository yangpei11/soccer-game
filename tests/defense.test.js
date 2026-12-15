'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,W,M,BOX}=require('../match');
const dt=1/120;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const run={x:1,y:0};

// An attacker in front of a retreating midfield, with four defenders goalside.
function attack({team=1,lane=0,sprint=false,difficulty=1,random=()=>.5}={}){
  const m=new Match({difficulty,random});
  for(let i=0;i<157;i++)m.tick(dt);
  const dir=team?1:-1,depth=p=>team?W-p.x:p.x;
  const place=(p,x,y,v=0)=>Object.assign(p,{x:team?W-x:x,y:M+y,vx:dir*v,vy:0,immune:0});
  const backs=m.rosters[team].slice(1,5),helper=m.rosters[team][5];
  const carrier=place(m.rosters[1-team][6],283,lane,sprint?143:86);
  place(backs[0],132,-136);place(backs[1],113,-45);
  place(backs[2],104,48);place(backs[3],134,151);
  place(helper,342,lane+6,80);helper.sprintCD=2;
  m.possess(carrier);carrier.immune=0;
  if(sprint)m.dash(carrier);
  return {m,carrier,backs,helper,place,depth}
}

test('a closer forward trailing the attacker does not hold the centre-back back',()=>{
  const {m,carrier,backs,helper,depth}=attack();
  assert.equal(m.nearest(1,m.ball),helper);
  m.tick(dt,run);
  const {press,cover}=m.defense[1];
  assert.ok(backs.includes(press)&&backs.includes(cover)&&press!==cover);
  const start=depth(press);
  for(let i=0;i<48;i++)m.tick(dt,run);
  assert.ok(depth(press)>start+36);
  assert.ok(depth(cover)<depth(press));
  assert.ok(Math.abs(cover.y-M)<44);
  assert.ok(distance(press,carrier)<105);
  for(let i=0;i<90&&m.ball.owner===carrier;i++)m.tick(dt,run);
  assert.ok(backs.includes(m.ball.owner));
  assert.ok(depth(carrier)>BOX.depth);
});

test('both flanks close down a sprint and keep cover on the inside',()=>{
  for(const lane of [-183,183]){
    const {m,backs,carrier}=attack({lane,sprint:true});
    m.tick(dt,run);
    const {press,cover}=m.defense[1];
    assert.equal(press,lane<0?backs[0]:backs[3]);
    assert.ok(press.dash>0);
    for(let i=0;i<52;i++)m.tick(dt,run);
    assert.ok(distance(press,carrier)<85);
    assert.ok(Math.abs(cover.y-M)<80);
    assert.ok(backs.filter(p=>distance(p,carrier)<90).length<3);
  }
});

test('the same press works for the player’s AI defenders and never takes control of the hero',()=>{
  const {m,backs,helper,depth}=attack({team:0});
  const x=m.hero.x;
  assert.equal(m.nearest(0,m.ball,m.hero),helper);
  m.tick(dt);
  const {press,jobs}=m.defense[0],start=depth(press);
  assert.ok(backs.includes(press));assert.ok(!jobs.has(m.hero));
  for(let i=0;i<35;i++)m.tick(dt);
  assert.ok(depth(press)>start+26);
  assert.equal(m.hero.x,x);
});

test('when beaten or stunned the original presser hands off immediately',()=>{
  for(const reason of ['stunned','beaten']){
    const {m,place,backs}=attack();
    m.tick(dt,run);
    const first=m.defense[1].press;
    if(reason==='stunned')first.stun=.55;
    else place(first,335,0);
    m.tick(dt,run);
    const next=m.defense[1].press;
    assert.ok(backs.includes(next)&&next!==first);
    assert.ok(!next.stun&&next.dash>0)
  }
});

test('two dangerous runners receive separate markers while one back covers the goal',()=>{
  const {m,place}=attack();
  const a=place(m.rosters[0][5],188,-120),b=place(m.rosters[0][4],209,116);
  m.tick(dt,run);
  const plan=m.defense[1],markers=[...plan.jobs].filter(([,job])=>job.runner);
  assert.deepEqual(new Set(markers.map(([,job])=>job.runner)),new Set([a,b]));
  for(const [p,task] of markers){
    assert.notEqual(p,plan.press);assert.notEqual(p,plan.cover);
    assert.ok(task.x>task.runner.x);
    assert.ok(Math.abs(task.y-task.runner.y)<=22);
  }
});

test('a pass into the box draws pressure before it arrives, and a turnover releases the line',()=>{
  const {m,place,carrier}=attack();
  const target=place(m.rosters[0][5],160,121);
  place(carrier,417,125);m.attach(carrier);
  assert.equal(m.pass(carrier,run,target),true);
  m.tick(dt);
  const press=m.defense[1].press,start=distance(target,press);
  for(let i=0;i<20;i++)m.tick(dt);
  assert.equal(m.ball.owner,null);
  assert.ok(distance(target,press)<start-8);
  m.possess(press);m.tick(dt);
  assert.equal(m.defense[1],null);
});

test('a defender on cooldown still closes down without bypassing the sprint timer',()=>{
  const {m,backs}=attack({difficulty:2});
  backs.forEach(q=>q.sprintCD=3);
  m.tick(dt,run);
  const p=m.defense[1].press;
  for(let i=0;i<25;i++)m.tick(dt,run);
  assert.ok(p.vx< -55);assert.equal(p.dash,0);
  assert.ok(p.sprintCD>2.7);
});

test('a player closing at an angle aims ahead of the run, not at the dribbler’s last position',()=>{
  const {m,carrier,place,backs}=attack();
  carrier.vy=69;carrier.vx=52;
  place(backs[1],169,0);
  m.tick(dt,{x:1,y:1});
  const {press}=m.defense[1];
  assert.ok(press.vy>0&&press.vx<0);
});

// Both wide midfielders have recovered to the flanks of the two centre-backs.
function counter({team=1,lane=0,depth=650}={}){
  const m=new Match({random:()=>.5}),dir=team?1:-1;
  m.phase='play';
  const at=(p,d,y,v=0)=>Object.assign(p,{x:team?W-d:d,y:M+y,vx:v*dir,vy:0,immune:0});
  const r=m.rosters[team],backs=r.slice(1,5);
  for(const p of backs)at(p,p.role==='mid'?417:360,p.lane);
  for(const p of r.slice(5))at(p,depth+220,p.lane);
  const carrier=at(m.rosters[1-team][6],depth,lane,86);
  m.possess(carrier);carrier.immune=0;
  const start=backs.map(p=>({x:p.x,y:p.y}));
  const change=p=>dir*(start[backs.indexOf(p)].x-p.x);
  return {m,backs,carrier,at,change,start}
}

test('on both teams the stopper steps up, the sweeper drops and the wide midfielders tuck in',()=>{
  for(const team of [0,1]){
    const {m,backs,change,start}=counter({team});
    const [upper,stopper,sweeper,lower]=backs;
    for(let i=0;i<40;i++)m.tick(dt,run);
    const plan=m.defense[team];
    assert.equal(plan.front,stopper);assert.equal(plan.cover,sweeper);
    assert.ok(change(stopper)>8);assert.ok(change(sweeper)<-8);
    assert.ok(Math.abs(change(upper))<3&&Math.abs(change(lower))<3);
    assert.ok(upper.y>start[0].y+12&&lower.y<start[3].y-12)
  }
});

test('an open break down either side draws only the near wide midfielder out before the final third',()=>{
  for(const lane of [-160,160]){
    const {m,backs,change}=counter({lane,depth:530});
    const near=backs[lane<0?0:3],far=backs[lane<0?3:0];
    for(let i=0;i<32;i++)m.tick(dt,run);
    const plan=m.defense[1];
    assert.equal(plan.press,near);assert.equal(plan.urgent,false);
    assert.equal(plan.jobs.get(far).type,'zone');
    assert.ok(change(near)>12);assert.ok(Math.abs(change(far))<3);
    assert.ok(Math.abs(far.y-M)<Math.abs(far.lane)-10)
  }
});

test('midfield pressure leaves the stopper screening, while the other wide midfielder tracks a runner',()=>{
  const {m,backs,at,carrier}=counter({depth:550});
  const helper=at(m.rosters[1][5],480,15);
  const runner=at(m.rosters[0][5],375,163,92);
  m.tick(dt,run);
  const plan=m.defense[1];
  assert.equal(plan.press,helper);
  assert.equal(plan.jobs.get(backs[1]).type,'screen');
  assert.equal(plan.jobs.get(backs[3]).runner,runner);
  assert.equal(plan.cover,backs[2]);
  assert.ok(plan.jobs.get(backs[3]).x>runner.x);
  // Once midfield is beaten, the spare defender can take over.
  at(helper,630,22);at(carrier,496,0,86);m.attach(carrier);
  m.tick(dt,run);
  assert.equal(m.defense[1].press,backs[1]);
  assert.equal(m.defense[1].jobs.get(backs[3]).runner,runner)
});

test('a fooled presser is relieved, then a cross-field pass brings the other wide midfielder into play',()=>{
  const {m,backs,at,carrier}=counter({depth:480,lane:-165});
  m.tick(dt,run);assert.equal(m.defense[1].press,backs[0]);
  assert.ok(m.feint(carrier,{x:0,y:1}));assert.ok(backs[0].fooled);
  m.tick(dt,run);assert.notEqual(m.defense[1].front,backs[0]);
  for(let i=0;i<48;i++)m.tick(dt,run);
  const target=at(m.rosters[0][5],265,180);
  assert.equal(m.pass(carrier,run,target),true);
  m.tick(dt,run);assert.equal(m.defense[1].press,backs[3]);
  assert.ok(m.defense[1].cover!==backs[3])
});

test('the stopper commits more readily than the sweeper against both AI and 1P',()=>{
  for(const [manual,roll] of [[false,.70],[true,.37]])for(const id of [2,3]){
    const {m,carrier,place}=attack({random:()=>roll});
    if(!manual)m.hero=null;
    const back=place(m.rosters[1][id],252,0);
    m.closeDown(back,carrier,1,true,()=>run);
    assert.equal(back.slide>0,id===2)
  }
});
