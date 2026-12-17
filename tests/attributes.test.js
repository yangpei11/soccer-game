'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,clubs,rosterFor,STRIKER,M,DRIVE,slideReach}=require('../match');
const still={x:0,y:0};

test('each club has eight distinct players and the preview matches both teams after kickoff',()=>{
  const names=new Set();
  for(let i=0;i<clubs.length;i++){
    const m=new Match({teams:[i,(i+1)%clubs.length]});
    const profiles=m.players.map(p=>p.profile);
    for(const [side,team] of m.rosters.entries()){
      assert.deepEqual(team.map(p=>p.profile),rosterFor(m.clubs[side],side));
      assert.equal(new Set(team.map(p=>p.profile.number)).size,8);
      assert.equal(new Set(team.map(p=>p.profile.style)).size,8);
      for(const {id,profile:p} of team){
        if(!side)names.add(p.name);
        const ratings=id?[p.pace,p.shot,p.pass,p.dribble,p.press,p.defense]:[p.pace,p.pass,p.defense];
        assert.ok(ratings.every(r=>Number.isInteger(r)&&r>=0&&r<=100));
        assert.ok(Math.max(...ratings)-Math.min(...ratings)>=10);
        if(id&&side)assert.ok(p.press>0)
      }
    }
    const h=m.hero.profile;
    assert.deepEqual([h.pace,h.shot,h.pass,h.dribble,h.press,h.defense],[96,98,60,84,0,22]);
    assert.ok(m.players.every(p=>p===m.hero||h.pace>p.profile.pace&&h.shot>p.profile.shot));
    m.kickoff(1);
    m.players.forEach((p,j)=>assert.equal(p.profile,profiles[j]))
  }
  assert.equal(clubs.length,20);assert.equal(names.size,160)
});

test('pace affects both running and sprinting, independent of who controls the player',()=>{
  for(const sprint of [false,true]){
    const m=new Match(),back=m.rosters[0][2];
    m.ball.owner=null;
    for(const q of [back,m.hero]){
      if(sprint)m.dash(q);
      for(let i=0;i<60;i++)m.move(q,{x:1,y:0},1/120,false)
    }
    assert.ok(m.hero.speed>back.speed*1.12)
  }
});

test('a strong finisher hits harder, faster and closer to the corner target',()=>{
  function shoot(id){
    const m=new Match({random:()=>.9}),p=m.rosters[0][id];
    Object.assign(p,{x:1200,y:M});m.possess(p);p.charge=DRIVE;m.shoot(p,1);
    return m.ball
  }
  const high=shoot(STRIKER),low=shoot(2);
  assert.ok(high.force>low.force&&high.flight<low.flight);
  assert.ok(Math.abs(high.endY-M-45)<Math.abs(low.endY-M-45))
});

test('the playmaker delivers both requested and ordinary passes sooner than a stopper',()=>{
  function pass(id,receiver){
    const m=new Match(),p=m.rosters[0][id],q=m.rosters[0][receiver];
    Object.assign(p,{x:600,y:M});Object.assign(q,{x:820,y:M+70});
    m.possess(p);m.pass(p,still,q);
    assert.equal(m.ball.tx,q.x);assert.equal(m.ball.ty,q.y);
    return m.ball.flight
  }
  for(const receiver of [5,STRIKER])assert.ok(pass(1,receiver)<pass(2,receiver))
});

test('dribbling and defending both influence the outcome of the same feint',()=>{
  function fooled(id,defender,roll){
    const m=new Match({random:()=>roll}),p=m.rosters[0][id],q=m.rosters[1][defender];
    Object.assign(p,{x:700,y:M});Object.assign(q,{x:750,y:M});
    m.possess(p);m.feint(p);
    return q.fooled>0
  }
  assert.ok(fooled(STRIKER,2,.76));assert.ok(!fooled(2,2,.76));
  assert.ok(fooled(STRIKER,5,.85));assert.ok(!fooled(STRIKER,3,.85))
});

test('zero pressing prevents automatic theft even at the ball, but a manual slide still works',()=>{
  const m=new Match(),p=m.hero,q=m.rosters[1][STRIKER];
  Object.assign(q,{x:700,y:M});Object.assign(p,{x:690,y:M});
  m.possess(q);q.immune=0;
  m.contest();assert.equal(m.ball.owner,q);
  m.hero=null;
  const plan=m.planDefense(0);
  assert.notEqual(plan.press,p);assert.notEqual(plan.chaser,p);assert.notEqual(plan.support,p);
  m.hero=p;p.x=676;
  m.human(p,{...still,shoot:true},1/120);
  assert.ok(p.slide>0);
  const back=m.rosters[0][2];m.tackle(back,still);
  assert.ok(p.tackleCD>back.tackleCD);
  p.slide=back.slide=.2;
  assert.ok(slideReach(p)<slideReach(back));
  m.contest();assert.equal(m.ball.owner,p)
});

test('higher pressing wins the chase assignment between two equally close attackers',()=>{
  const m=new Match(),[first,second]=m.rosters[1].slice(5);
  for(const q of [first,second])Object.assign(q,{x:m.hero.x+70,y:M});
  assert.equal(m.planDefense(1).chaser,first);
  [first.profile,second.profile]=[second.profile,first.profile];
  assert.equal(m.planDefense(1).chaser,second)
});

test('defenders intercept wider passing lanes but even 1P can collect a pass at their feet',()=>{
  function takes(id,offset){
    const m=new Match(),p=m.rosters[0][id];
    Object.assign(p,{x:720,y:M});
    Object.assign(m.ball,{age:.2,owner:null,last:m.rosters[1][1],target:m.rosters[1][5],x:720,y:M+offset});
    m.intercept();return m.ball.owner===p
  }
  assert.ok(takes(3,13));assert.ok(!takes(STRIKER,13));assert.ok(takes(STRIKER,3))
});

test('keepers trade off reach against movement and distribution',()=>{
  function saves(team){
    const m=new Match({teams:[0,team]}),keeper=m.rosters[1][0];
    m.shoot(m.hero);
    Object.assign(m.ball,{age:.5,x:keeper.x,y:keeper.y+21,z:8});
    m.intercept();return m.ball.owner===keeper
  }
  assert.ok(saves(2));assert.ok(!saves(3))
});
