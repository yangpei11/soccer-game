'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,W,M}=require('../match');
const dt=1/120,still={x:0,y:0};
function duel(dx,dy,team=0){
  const m=new Match({random:()=>0});
  m.phase='play';
  const carrier=m.rosters[team][6],defender=m.rosters[1-team][6];
  // Isolate a single challenge. Keep the full movement and collision simulation.
  for(const p of m.players)p.y=30;
  Object.assign(carrier,{x:W/2,y:M});
  Object.assign(defender,{x:W/2+dx,y:M+dy,immune:0});
  m.possess(carrier);carrier.immune=0;
  m.cpu=()=>still;
  return {m,carrier,defender}
}
function run(m,n,keys=still){
  for(let i=0;i<n;i++)m.tick(dt,keys)
}

test('neither side can slide through a stationary dribbler from behind',()=>{
  for(const team of [0,1]){
    const {m,carrier,defender}=duel(team?22:-22,0,team);
    m.tackle(defender,still);run(m,52);
    assert.equal(m.ball.owner,carrier);
    assert.equal(carrier.stun,0);assert.equal(carrier.immune,0);
    assert.ok(defender.tackleCD>0);assert.equal(defender.slide,0);
    assert.equal(m.sides[1-team].tackles,0)
  }
});

test('shielding follows the run in all eight directions at normal and sprint speed',()=>{
  for(const speed of [86,144])for(const x of [-1,0,1])for(const y of [-1,0,1]){
    if(!x&&!y)continue;
    const length=Math.hypot(x,y);
    const {m,carrier,defender}=duel(-x*20/length,-y*20/length);
    Object.assign(carrier,{speed,vx:x*speed/length,vy:y*speed/length,dir:x||1,dash:speed===144?1:0});
    m.attach(carrier);m.tackle(defender,still);
    run(m,50,{x,y});
    assert.equal(m.ball.owner,carrier);
    assert.equal(carrier.stun,0);assert.equal(m.sides[1].tackles,0)
  }
});

test('standing contact from behind cannot steal until turning exposes the ball',()=>{
  const {m,carrier,defender}=duel(-11,0);
  m.contest();assert.equal(m.ball.owner,carrier);
  carrier.dir=-1;m.attach(carrier);m.contest();
  assert.equal(m.ball.owner,defender);assert.equal(m.sides[1].tackles,1)
});

test('a front or side slide can win the ball with a clean touch',()=>{
  for(const [x,y] of [[34,0],[12,19],[12,-19]]){
    const {m,defender}=duel(x,y);
    m.tackle(defender,still);run(m,20);
    assert.equal(m.ball.owner,defender);
    assert.equal(m.sides[1].tackles,1)
  }
});

test('a committed slide cannot swivel to steal as a runner sprints across it',()=>{
  const {m,carrier,defender}=duel(12,18);
  Object.assign(carrier,{speed:144,vx:144,dash:1});m.attach(carrier);
  m.tackle(defender,still);run(m,50,{x:1,y:0});
  assert.equal(m.ball.owner,carrier);assert.equal(m.sides[1].tackles,0)
});

test('a defender chasing the shielded side tries to get level before tackling',()=>{
  const {m,carrier,defender}=duel(-22,0);
  const target=m.closeDown(defender,carrier,2,true,(x,y)=>({x,y}));
  assert.equal(defender.slide,0);assert.equal(defender.tackleCD,0);
  assert.ok(target.x>carrier.x);assert.ok(Math.abs(target.y-carrier.y)>10)
});
