'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,W,M,STRIKER,DRIVE,RULES}=require('../match');
const Season=require('../season');

function setup({side=0,depth=400,teams=[1,0],difficulty=1,random=()=>.5}={}){
  const events=[],m=new Match({teams,difficulty,random,notify:e=>events.push(e)});
  m.phase='play';
  const dir=side?-1:1,goal=side?0:W,p=m.rosters[side][STRIKER];
  const [keeper,,stopper,cover]=m.rosters[1-side];
  for(const q of m.players)q.y=25;
  Object.assign(p,{x:goal-dir*(depth+12),y:M});
  Object.assign(keeper,{x:goal-dir*21,y:M});
  m.possess(p);
  const mark=(q,forward,lateral=0)=>Object.assign(q,{x:p.x+forward*dir,y:M+lateral});
  return {m,p,keeper,stopper,cover,events,mark}
}

test('pressure follows distance, shielding and extra defenders on either team',()=>{
  for(const side of [0,1]){
    const {m,p,mark,stopper,cover}=setup({side});
    const pr=(x,y)=>{mark(stopper,x,y);return m.shotPressure(p)};
    assert.equal(pr(80,0),0);
    assert.ok(pr(28,0)>pr(55,0));
    assert.ok(pr(0,28)>pr(-28,0));
    const front=pr(28,0);assert.ok(front>pr(0,28));
    mark(stopper,28);mark(cover,0,-25);
    assert.ok(m.shotPressure(p)>front&&m.shotPressure(p)<=1);
    cover.stun=.5;assert.equal(m.shotPressure(p),front);
    stopper.fooled=.4;assert.equal(m.shotPressure(p),0);
    if(side===1){mark(m.hero,15);assert.equal(m.shotPressure(p),0)}
  }
});

test('closing down at release reduces pace, power and precision for every shot type',()=>{
  function hit(tier,marked,roll){
    const {m,p,mark,stopper}=setup({random:()=>roll});
    if(tier!=='normal')p.charge=DRIVE;
    if(marked)mark(stopper,20,10);
    m.shoot(p,1,tier==='special');return m.ball
  }
  for(const tier of ['normal','drive','special']){
    const free=hit(tier,false,.5),tight=hit(tier,true,.5);
    assert.equal(tight.tier,tier);assert.equal(free.pressure,0);
    assert.ok(tight.pressure>.5&&tight.force<free.force&&tight.flight>free.flight);
    assert.ok(tight.endY<free.endY);
    const spread=marked=>hit(tier,marked,.98).endY-hit(tier,marked,.02).endY;
    assert.ok(spread(true)>spread(false)*2)
  }
});

function contact({aim=0,lateral=0,magic=true,roll=.5,...rest}={}){
  const scene=setup(rest),{m,p,keeper}=scene;
  m.shoot(p,aim,magic);
  const b=m.ball;
  Object.assign(b,{x:keeper.x,y:b.endY,z:12,age:.8,distance:Math.abs(b.originX-keeper.x),force:78});
  keeper.y=b.endY+lateral;
  let draws=0;m.random=()=>{draws++;return roll};
  return {...scene,draws:()=>draws}
}

test('a long special can be caught cleanly or overpower the keeper on the same trajectory',()=>{
  for(const side of [0,1]){
    const low=contact({side,roll:.1}),high=contact({side,roll:.99});
    for(const scene of [low,high]){scene.m.intercept();assert.equal(scene.draws(),1)}
    assert.equal(low.m.ball.owner,low.keeper);assert.equal(low.m.sides[1-side].saves,1);
    assert.ok(low.events.includes('cleanCatch'));assert.equal(low.m.ball.force,0);
    assert.ok(high.m.block.fly);assert.equal(high.m.sides[1-side].saves,0)
  }
});

test('short range, late reads and balls beyond reach do not get a free catch roll',()=>{
  for(const params of [{depth:120},{lateral:29},{magic:false},{late:true}]){
    const {m,keeper,draws}=contact({...params,roll:0});
    if(params.late)m.ball.age=.05;
    m.intercept();
    assert.equal(draws(),0);assert.notEqual(m.ball.owner,keeper);
    if(params.lateral)assert.equal(m.block,null);
    else assert.ok(m.block.fly)
  }
});

test('placement, distance, positioning, residual power and keeper skill affect handling',()=>{
  const chance=(options,force=78)=>{
    const {m,keeper}=contact(options);m.ball.force=force;return m.catchChance(keeper)
  };
  assert.ok(chance({depth:420})>chance({depth:270}));
  assert.ok(chance({aim:0})>chance({aim:1}));
  assert.ok(chance({aim:0})>chance({aim:-1}));
  assert.ok(chance({lateral:0})>chance({lateral:14}));
  assert.ok(chance({},56)>chance({},92));
  assert.ok(chance({teams:[1,2]})>chance({teams:[1,3]}));
  assert.ok(chance({difficulty:2})>chance({difficulty:0}));
  const straight=contact({lateral:21,roll:0}),corner=contact({lateral:21,aim:1,roll:0});
  straight.m.intercept();corner.m.intercept();
  assert.equal(straight.m.ball.owner,straight.keeper);
  assert.equal(corner.m.ball.owner,null);assert.equal(corner.draws(),0)
});

test('a real long curving special is tracked, with no instant save before contact',()=>{
  const {m,p,keeper,events}=setup({teams:[0,1],depth:485,random:()=>0});
  for(const q of m.players)if(q.id&&q!==p)q.stun=3;
  m.shoot(p,0,true);
  for(let i=0;i<250&&m.ball.shot;i++)m.tick(1/120);
  assert.ok(events.includes('cleanCatch'));assert.equal(m.ball.owner,keeper);
  assert.equal(m.sides[1].saves,1)
});

test('rules 3 preserve the old distance and pressure gates for early drives',()=>{
  function attempt({rules=3,side=0,hold=.27,gap=160,mark=55,power=20,id=5}={}){
    const m=new Match({rules,random:()=>.5});
    m.phase='play';
    const p=m.rosters[side][id],dir=side?-1:1;
    for(const q of m.players)q.y=20;
    Object.assign(p,{x:side?gap:W-gap,y:M});
    Object.assign(m.rosters[1-side][2],{x:p.x+dir*mark,y:M});
    m.possess(p);p.hold=hold;m.sides[side].power=power;
    m.cpu(p,1/120);
    return [m.ball.tier,m.sides[side].power]
  }
  assert.deepEqual(attempt(),['drive',26]);
  assert.deepEqual(attempt({id:4}),['drive',26]);
  assert.deepEqual(attempt({hold:.23}),[null,20]);
  assert.deepEqual(attempt({mark:19}),['normal',26]);
  assert.deepEqual(attempt({gap:52}),['normal',26]);
  assert.deepEqual(attempt({power:100}),['drive',100]);
  assert.deepEqual(attempt({power:100,hold:.65}),['special',0]);
  assert.deepEqual(attempt({side:1}),['normal',26]);
  assert.deepEqual(attempt({side:1,hold:.55}),['drive',26]);
  for(const rules of [1,2])assert.deepEqual(attempt({rules}),['normal',26])
});

test('older league replays and unfinished games retain their original match rules',()=>{
  const options={teams:[1,12],difficulty:1,duration:60};
  // Recorded with the pre-pressure engine, before input logs carried a rules number.
  const log={seed:15,runs:[[8708,0,0,0]]};
  const archive=new Season.Session(options,log);
  assert.equal(archive.match.phase,'end');
  assert.deepEqual(archive.highlights.goals.map(g=>g.at),[25,44,52]);
  const partial=new Season.Session(options,{seed:15,runs:[[4000,0,0,0]]});
  const resumed=new Season.Session(options,partial.save());
  for(let i=4000;i<8708;i++)resumed.tick({x:0,y:0});
  assert.deepEqual(resumed.match.sides,archive.match.sides);
  const previous=new Season.Session(options,{...log,rules:2});
  assert.equal(previous.save().rules,2);
  assert.deepEqual(previous.highlights.goals.map(g=>[g.at,g.shot]),[[45,'红叶闪射']]);
  const v3=new Season.Session(options,{seed:15,rules:3,runs:[[4000,0,0,0]]});
  const old=new Season.Session(options,v3.save());
  for(let i=4000;i<8708;i++)old.tick({x:0,y:0});
  assert.equal(old.match.rules,3);
  assert.deepEqual(old.highlights.goals.map(g=>[g.at,g.shot,g.player]),[[45,'红叶闪射','池上']]);
  const fresh=new Season.Session(options);
  assert.equal(fresh.save().rules,RULES);assert.equal(new Season.Session(options,fresh.save()).match.rules,RULES)
});
