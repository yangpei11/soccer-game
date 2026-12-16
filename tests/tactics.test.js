'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,clubs,W,M}=require('../match');
const Season=require('../season');
const dt=Season.dt,still={x:0,y:0};
const place=(p,x,y)=>Object.assign(p,{x,y:M+y,immune:0,wait:0});
function setup(us=0,them=5){
  const m=new Match({teams:[us,them],random:()=>.5});
  m.phase='play';
  for(const p of m.players)place(p,300,-273);
  place(m.hero,740,34);m.possess(m.hero);
  return m
}

test('twenty distinct club combinations create different runs for the same 1P dribble',()=>{
  assert.equal(new Set(clubs.map(c=>c.tactics.attack+'/'+c.tactics.defense)).size,20);
  const runs=i=>{
    const m=setup(i),a=m.planAttack();
    assert.ok(!a.runs.has(m.hero));
    return m.rosters[0].map(q=>a.runs.get(q))
  };
  const link=runs(0),direct=runs(2),wide=runs(4);
  assert.equal(link[5].type,'check');
  assert.equal(direct[5].type,'channel');assert.ok(direct[5].sprint);
  assert.ok(direct[5].x>link[5].x+80);
  assert.equal(wide[4].type,'overlap');assert.equal(wide[1].type,'wide');
  assert.ok(wide[4].y>M+150&&wide[1].y<M-150)
});

test('a free far flank attracts a switch, while a covered receiver or a switch straight back does not',()=>{
  const m=setup(3),p=place(m.rosters[0][5],740,40),far=place(m.rosters[0][1],806,-185);
  place(m.hero,350,220);
  m.possess(p);m.attack=m.planAttack();
  const play=m.choosePass(p,42);
  assert.equal(play.q,far);assert.equal(play.type,'switch');
  m.lastPass={from:far,to:p,type:'switch'};
  assert.notEqual(m.choosePass(p,42)?.q,far);
  m.lastPass=null;
  place(m.rosters[1][2],810,-181);
  assert.notEqual(m.choosePass(p,42)?.q,far)
});

test('when 1P lays the ball off, the teammate can lead a real forward run without moving 1P',()=>{
  const m=setup(),p=m.hero,q=place(m.rosters[0][5],694,-70);
  m.pass(p,still,q);
  for(let n=0;n<100&&!m.ball.owner;n++)m.tick(dt,still);
  assert.equal(m.ball.owner,q);
  m.attack=m.planAttack();
  assert.equal(m.attack.wall,p);assert.ok(!m.attack.runs.has(p));
  assert.notEqual(m.choosePass(q,45)?.type,'return');
  p.vx=100;
  const play=m.choosePass(q,45);
  assert.equal(play.type,'return');assert.equal(play.q,p);
  m.pass(q,still,p,play);assert.ok(m.ball.tx>p.x);
  assert.equal(m.wall,null);
  m.possess(m.rosters[1][3]);assert.equal(m.lastPass,null);assert.equal(m.attack,null);
  assert.equal(m.planAttack().counter,true)
});

test('a marked striker can be bypassed with a cutback, and pressure shortens shooting range',()=>{
  const m=setup(),p=place(m.rosters[0][4],W-80,154);
  const target=place(m.rosters[0][1],W-155,50);
  place(m.rosters[0][5],W-58,-10);place(m.rosters[1][2],W-55,-5);
  m.possess(p);p.hold=.46;m.cross=m.planCross();m.attack=m.planAttack();
  const clear=m.shootingRange(p,m.attack,true);
  const marker=place(m.rosters[1][4],p.x+22,152);
  assert.ok(m.shootingRange(p,m.attack,true)<clear);
  marker.stun=.3;
  m.cpu(p,dt);
  assert.equal(m.ball.target,target);assert.equal(m.ball.pattern,'cutback');
  assert.equal(m.ball.crossing,false)
});

test('a late lead and a deficit change the risk taken in the same shape',()=>{
  const m=setup(),back=m.rosters[0][2];
  m.time=12;m.sides[0].goals=1;
  const safe=m.planAttack();m.attack=safe;
  m.sides[1].goals=2;
  const chasing=m.planAttack();
  assert.equal(safe.risk,-1);assert.equal(chasing.risk,1);
  assert.ok(chasing.runs.get(back).x>safe.runs.get(back).x+75);
  assert.ok(chasing.runs.get(m.rosters[0][5]).sprint);
  assert.equal(m.hero.profile.pace,96);
  m.time=91;assert.equal(m.urgency(0),0)
});

test('flank traps, passing lane cover and man marking preserve a separate covering back',()=>{
  function flank(club){
    const m=setup(4,club),r=m.rosters[1];
    place(m.hero,W-470,165);m.attach(m.hero);
    place(m.rosters[0][5],W-355,47);
    place(r[1],W-285,-80);place(r[2],W-303,47);place(r[3],W-205,24);
    place(r[4],W-406,170);place(r[5],W-526,121);
    const plan=m.planDefense(1);
    assert.equal(plan.press,r[4]);assert.equal(plan.jobs.get(plan.cover).type,'cover');
    assert.notEqual(plan.press,plan.cover);
    return {m,plan,r}
  }
  const trap=flank(2);
  assert.equal(trap.plan.support,trap.r[5]);assert.ok(!trap.plan.jobs.has(trap.plan.support));
  const zone=flank(0);
  assert.equal(zone.plan.jobs.get(zone.r[5]).type,'cut');
  const mark=flank(3);
  const job=[...mark.plan.jobs.values()].find(q=>q.runner);
  assert.equal(job.type,'mark');assert.equal(job.x-job.runner.x,12);
  assert.ok(flank(1).plan.chase)
});

test('a defender can step into a low passing lane, but cannot jump to intercept a high ball',()=>{
  const m=setup(),p=place(m.rosters[1][2],853,0);
  Object.assign(m.ball,{owner:null,x:810,y:M,vx:330,vy:0,z:5,vz:0,age:.18,flight:.54});
  const point=m.readPass(p,1);assert.ok(point.x>810&&point.x<900);
  m.ball.z=63;assert.equal(m.readPass(p,1),null);
  m.ball.z=4;p.tackleCD=1;assert.equal(m.readPass(p,1),null)
});

test('the keeper steps out for a breakaway but leaves a covered attacker to the back',()=>{
  const m=setup(),keeper=place(m.rosters[1][0],W-21,0);
  place(m.hero,W-147,0);m.attach(m.hero);
  assert.ok(m.cpu(keeper,dt).x<0);
  place(m.rosters[1][2],W-105,0);
  assert.equal(m.cpu(keeper,dt).x,0)
});

test('rules 7 restore the pre-tactics score, passes, tackles and original highlight',()=>{
  const g=new Season.Session({teams:[1,7],difficulty:1,duration:60},{rules:7,seed:1,runs:[[9000,0,0,0]]});
  assert.deepEqual(g.match.sides.map(s=>[s.goals,s.shots,s.passes,s.tackles]),[[0,0,11,2],[1,2,13,8]]);
  assert.deepEqual(g.highlights.goals.map(h=>[h.at,h.player]),[[53,'美里']]);
  assert.equal(g.match.attack,null)
});
