'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,W,M,DRIVE,STREAK_TIME}=require('../match');
const Season=require('../season');
const dt=Season.dt,still={x:0,y:0},right={x:1,y:0};
function setup(rules){
  const m=new Match({rules,random:()=>.5});
  m.phase='play';m.sides[0].power=0;m.possess(m.hero);
  m.cpu=()=>still;
  for(const p of m.players)if(p!==m.hero)Object.assign(p,{y:40,x:W-30});
  m.events=[];m.notify=e=>m.events.push(e);
  return m
}
function step(m,n,k=still){for(let i=0;i<n;i++)m.tick(dt,k)}
function marker(m,id,ahead=28){
  Object.assign(m.rosters[1][id],{x:m.hero.x+ahead,y:m.hero.y+24})
}
function takeOn(m,id){
  marker(m,id);
  m.tick(dt,{...right,dash:true});
  step(m,41,right)
}
test('L and I together count only after a real overtake, not on keypress or a fooled marker',()=>{
  const m=setup();
  marker(m,2,45);m.tick(dt,{x:1,y:-1,dash:true,feint:true});
  assert.ok(m.events.includes('fooled'));
  assert.equal(m.streak.count,0);
  step(m,84,right);
  assert.equal(m.streak.count,1);
  assert.equal(m.streak.energy,5);
  assert.equal(m.streak.beaten.has(2),true);
  takeOn(m,2);assert.equal(m.streak.count,1);
  const empty=setup();
  empty.tick(dt,{x:1,y:1,dash:true,feint:true});step(empty,90,right);
  assert.equal(empty.streak.count,0)
});
test('streak rewards distinct opponents, caps the boost and stacks it with sprint once',()=>{
  const m=setup();
  takeOn(m,1);takeOn(m,2);
  assert.equal(m.streak.count,2);assert.equal(m.streak.energy,10);
  assert.ok(Math.abs(m.sides[0].power-(15+84*dt*3.6))<.00001);
  takeOn(m,3);takeOn(m,4);
  assert.equal(m.streak.count,4);assert.equal(m.streak.energy,0);
  assert.equal(m.events.filter(e=>e==='dribble').length,4);
  for(const q of m.rosters[1])q.y=45;
  m.hero.charge=DRIVE;
  assert.ok(m.hero.dash>0);
  m.shoot(m.hero);
  assert.equal(m.streak.count,0);assert.equal(m.ball.dribbles,4);
  assert.ok(Math.abs(m.ball.force-48*1.35)<.001);
  m.possess(m.hero);m.hero.charge=DRIVE;m.shoot(m.hero);
  assert.equal(m.ball.dribbles,0);assert.ok(Math.abs(m.ball.force-48*1.2)<.001)
});
test('timeout, passing, losing the ball and kickoff end a streak; passing does not transfer the buff',()=>{
  for(const stop of ['timeout','pass','lost','kickoff']){
    const m=setup();takeOn(m,1);
    assert.equal(m.streak.count,1);
    if(stop==='timeout')step(m,STREAK_TIME/dt);
    if(stop==='pass'){
      m.pass(m.hero,right,m.rosters[0][5]);assert.equal(m.ball.dribbles,0)
    }
    if(stop==='lost')m.possess(m.rosters[1][5]);
    if(stop==='kickoff')m.kickoff(1);
    assert.equal(m.streak.count,0);
    assert.ok(m.sides[0].power>=5)
  }
});
test('a recorded L + I run restores three dribbles and a super goal without changing version 4',()=>{
  const options={teams:[2,0],duration:60,difficulty:1};
  const runs=[[157,1,0,0],[1,1,0,16],[36,1,0,0],[1,1,0,32],[134,1,0,0],[1,1,0,32],
    [98,1,0,0],[1,1,0,32],[31,1,0,0]];
  const game=new Season.Session(options,{seed:40,rules:5,runs});
  const previous=new Season.Session(options,{seed:40,rules:4,runs});
  assert.equal(previous.match.streak.count,0);
  assert.equal(game.match.streak.count,3);
  const copy=new Season.Session(options,game.save());
  assert.deepEqual(copy.match.streak,game.match.streak);
  for(const g of [game,copy]){
    for(let i=0;i<260&&g.match.phase==='play';i++)g.tick({x:1,y:0,shoot:i===0,held:i<150});
    assert.equal(g.match.phase,'goal');
    assert.equal(g.highlights.goals[0].dribbles,3);
    assert.equal(g.highlights.goals[0].frames.flatMap(f=>f.events).filter(([e])=>e==='dribble').length,3)
  }
  assert.deepEqual(copy.save(),game.save())
});
test('a long combo goal retains its first dribble before the normal five-second replay cutoff',()=>{
  const g=new Season.Session({teams:[0,1],duration:60,difficulty:1});
  const m=g.match;
  m.phase='play';m.cpu=()=>still;m.possess(m.hero);
  for(const p of m.players)if(p!==m.hero)Object.assign(p,{x:W-80,y:25});
  for(let id=1;id<=3;id++){
    marker(m,id);
    g.tick({...right,feint:true,y:-1});
    for(let i=0;i<73;i++)g.tick(right);
    if(id!==3)for(let i=0;i<290;i++)g.tick(still)
  }
  assert.equal(m.streak.count,3);
  const pressure=m.shotPressure(m.hero);
  m.shoot(m.hero,1,true);
  assert.ok(Math.abs(m.ball.force-115*(1-.44*pressure))<.001);
  for(let i=0;i<350&&m.phase==='play';i++)g.tick(still);
  const goal=g.highlights.goals[0];
  assert.equal(goal.dribbles,3);
  assert.ok(goal.strike>5*Season.fps);
  assert.equal(goal.frames.flatMap(f=>f.events).filter(([e])=>e==='dribble').length,3)
});
