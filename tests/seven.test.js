'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,W,M,STRIKER,FEINT_CD,FEINT_MAX}=require('../match');
const dt=1/120,still={x:0,y:0};
function play(options={}){
  const m=new Match({random:()=>.5,...options});
  m.phase='play';
  m.possess(m.hero);
  return m
}
function run(m,n){
  for(let i=0;i<n;i++)m.tick(dt,still)
}
test('three feints share a single recharge clock, even across changes of possession',()=>{
  const m=play(),p=m.hero,q=m.rosters[0][5];
  m.cpu=()=>still;
  assert.equal(FEINT_MAX,3);assert.equal(p.feints,3);
  assert.equal(m.feint(p),true);assert.equal(p.feints,2);
  assert.equal(m.feint(p),false);assert.equal(p.feints,2);
  run(m,60);assert.equal(m.feint(p),true);assert.equal(p.feints,1);
  assert.ok(Math.abs(p.feintCD-2.5)<1e-6);
  run(m,60);assert.equal(m.feint(p),true);assert.equal(p.feints,0);
  run(m,60);assert.equal(m.feint(p),false);
  m.possess(q);assert.equal(m.feint(q),true);assert.equal(q.feints,2);
  run(m,179);assert.equal(p.feints,0);
  run(m,1);assert.equal(p.feints,1);assert.equal(p.feintCD,FEINT_CD);
  run(m,360);assert.equal(p.feints,2);assert.equal(q.feints,3);
  run(m,360);assert.equal(p.feints,3);assert.equal(p.feintCD,0);
  run(m,120);assert.equal(p.feints,3)
});
test('spending a second charge still restores only one when the first interval ends',()=>{
  const m=play(),p=m.hero;m.cpu=()=>still;
  m.feint(p);run(m,150);m.feint(p);
  assert.equal(p.feints,1);
  run(m,210);assert.equal(p.feints,2);assert.equal(p.feintCD,3);
  m.kickoff(1);run(m,80);assert.equal(p.feints,2);assert.equal(p.feintCD,3);
  m.phase='play';run(m,360);assert.equal(p.feints,3)
});
function attempt(difficulty=1,screen=false,distance=175,aim=-1){
  const m=play({difficulty}),p=m.hero,k=m.rosters[1][0];
  for(const q of m.players)q.y=35;
  k.x=W-21;k.y=M;p.x=W-distance;p.y=M;
  if(screen)Object.assign(m.rosters[1][2],{x:W-45,y:M});
  m.shoot(p,aim);
  return {m,k}
}
test('keeper waits for the shot and reacts later with an obstructed view',()=>{
  for(const skill of [0,1,2]){
    const {m,k}=attempt(skill),obscured=attempt(skill,true);
    assert.equal(m.ball.reaction,[.3,.22,.15][skill]);
    assert.ok(obscured.m.ball.reaction>m.ball.reaction);
    run(m,Math.floor(m.ball.reaction/dt));
    assert.equal(k.y,M);assert.equal(k.dash,0);
    run(m,7);assert.ok(k.y<M);
    run(obscured.m,Math.floor(m.ball.reaction/dt)+7);assert.equal(obscured.k.y,M)
  }
});
test('a wrong-footed keeper keeps moving before turning and can be beaten at the other post',()=>{
  const {m,k}=attempt(1,false,160);
  k.vy=80;run(m,8);assert.ok(k.y>M+3&&k.vy>0);
  run(m,40);assert.ok(k.vy<0);
  run(m,45);assert.equal(m.sides[0].goals,1)
});
test('a close shot can hit the keeper before reaction, and a parry requires recovery',()=>{
  const {m,k}=attempt();
  Object.assign(m.ball,{x:k.x-8,y:k.y,age:.03,z:9,force:34});
  m.intercept();assert.equal(m.sides[1].saves,1);assert.ok(k.dive>0&&k.wait>0);
  Object.assign(m.ball,{y:M+55,vx:0,vy:0});
  run(m,42);assert.equal(k.y,M);assert.ok(k.wait>0);
  run(m,24);assert.ok(k.y>M)
});
test('from either flank K leads a forward into the box and the runner receives it',()=>{
  for(const side of [-1,1]){
    const events=[],m=play({notify:e=>events.push(e)}),p=m.hero,q=m.rosters[0][5];
    for(const rival of m.rosters[1])if(rival.id)Object.assign(rival,{x:W/2,y:35});
    Object.assign(p,{x:W-210,y:M+side*190});
    Object.assign(q,{x:W-300,y:M-55});m.attach(p);
    run(m,95);
    assert.equal(m.cross.receiver,q);assert.ok(q.x>W-230);assert.ok(q.dash>0);
    const old=q.x;
    m.tick(dt,{...still,pass:true});assert.equal(m.ball.target,q);assert.ok(m.ball.tx>old);
    assert.equal(m.cross,null);
    for(let j=0;j<160&&!m.ball.owner&&!m.ball.shot;j++)m.tick(dt);
    assert.ok(events.includes('cross'));assert.equal(m.hero,p);
    if(m.ball.shot){
      assert.equal(m.ball.tier,'volley');assert.equal(m.ball.last,q);assert.ok(events.includes('volley'));continue
    }
    assert.equal(m.ball.owner,q);
    for(let j=0;j<54&&!m.ball.shot;j++)m.tick(dt);
    assert.equal(m.ball.last,q);assert.equal(m.ball.tier,'drive');
    assert.ok(q.hold>=.12&&q.hold<=.18);assert.ok(events.includes('drive'));
    assert.equal(m.sides[0].power,100)
  }
});
test('different AI forwards aim for separate spaces, and a winger can cross to 1P',()=>{
  const m=play(),r=m.rosters[1],p=r[1];
  Object.assign(p,{x:230,y:M-179});m.possess(p);
  const plan=m.planCross();
  assert.equal(plan.runs.size,2);
  assert.notEqual(plan.runs.get(r[5]).y,plan.runs.get(r[STRIKER]).y);
  const wing=m.rosters[0][4],hero=m.hero;
  Object.assign(wing,{x:W-186,y:M+195});Object.assign(hero,{x:W-111,y:M});
  m.possess(wing);wing.hold=.45;
  m.tick(dt);assert.equal(m.ball.target,hero);assert.equal(hero.x,W-111);
  m.possess(hero);assert.equal(m.planCross(),null)
});
