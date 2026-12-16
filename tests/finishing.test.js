'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,M,W,DRIVE,SPECIAL}=require('../match');
const dt=1/120;

function chance({gap=160,id=5,side=0,power=100,rules}={}){
  const m=new Match({random:()=>.5,rules});
  const p=m.rosters[side][id],[keeper,,guard]=m.rosters[1-side];
  m.phase='play';
  m.sides[side].power=power;
  for(const q of m.players)Object.assign(q,{x:W/2,y:35});
  Object.assign(p,{x:side?gap:W-gap,y:M});
  Object.assign(keeper,{x:side?21:W-21,y:M+26});
  m.possess(p);
  return {m,p,keeper,guard}
}

function finish(m,p){
  for(let i=0;i<100&&m.ball.owner===p;i++)m.tick(dt);
  assert.equal(m.ball.last,p);
  assert.ok(m.ball.shot);
  return m.ball
}

test('an open one-on-one finishes before the keeper reaches the ball, without wasting energy',()=>{
  for(const offset of [-26,26]){
    const {m,p,keeper}=chance({gap:86});
    keeper.y=M+offset;
    const b=finish(m,p);
    assert.ok(p.hold<DRIVE&&p.hold>=.16);
    assert.ok((b.endY-M)*offset<0);
    assert.equal(m.sides[0].power,100)
  }
});

test('shot ratings affect preparation and a teammate can drive through pressure',()=>{
  const times=[5,4].map(id=>{
    const {m,p}=chance({id});
    assert.equal(finish(m,p).tier,'drive');
    return p.hold
  });
  assert.ok(times[0]<times[1]);
  const {m,p,guard}=chance();
  Object.assign(guard,{x:p.x+40,y:p.y+3});
  p.hold=.28;m.cpu(p,dt);
  assert.ok(m.ball.pressure>.35);
  assert.equal(m.ball.tier,'drive');
  assert.ok(m.ball.force<42);
  assert.equal(m.sides[0].power,100)
});

test('a smothered teammate moves sideways once and can still respond to a call',()=>{
  for(const call of [false,true]){
    const {m,p,keeper}=chance({gap:68});
    Object.assign(keeper,{x:m.ball.x+5,y:m.ball.y+1});
    p.hold=.18;
    const original=p.y;
    m.tick(dt);
    assert.equal(m.ball.owner,p);
    assert.ok(p.finishCut);
    if(call){
      m.tick(dt,{x:0,y:0,call:true});
      assert.equal(m.ball.target,m.hero);
      assert.equal(m.ball.shot,false)
    }else{
      finish(m,p);
      assert.ok(p.hold<.35);
      assert.ok(Math.abs(p.y-original)>4);
      m.possess(p);
      assert.equal(p.finishCut,null)
    }
  }
});

test('a front block prompts a short lateral touch, without a new immunity window',()=>{
  const {m,p,guard}=chance({gap:124});
  Object.assign(guard,{x:p.x+23,y:M-4});
  p.hold=.27;p.immune=0;
  const cmd=m.cpu(p,dt);
  assert.equal(cmd.x,0);assert.equal(cmd.y,1);
  assert.equal(p.immune,0);
  p.hold+=.09;m.cpu(p,dt);
  assert.equal(m.ball.tier,'drive')
});

test('longer clear strikes require a full meter and preparation before a special',()=>{
  for(const [power,hold,shoots] of [[100,SPECIAL,true],[99,SPECIAL,false],[100,.44,false]]){
    const {m,p}=chance({gap:270,power});
    p.hold=hold;m.cpu(p,dt);
    assert.equal(m.ball.shot,shoots);
    if(shoots){assert.equal(m.ball.tier,'special');assert.equal(m.sides[0].power,0)}
  }
});

test('the earlier finishing logic applies only to computer teammates',()=>{
  for(const side of [0,1]){
    const {m,p}=chance({gap:90,side,id:side?5:6});
    p.hold=.2;m.tick(dt);
    assert.equal(m.ball.owner,p);
    assert.equal(p.finishCut,null)
  }
  const {m,p}=chance({gap:90,rules:3});
  p.hold=.2;m.tick(dt);
  assert.equal(m.ball.owner,p)
});
