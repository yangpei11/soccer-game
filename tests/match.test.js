'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,W,H,M,POST,BAR,clubs,SPRINT,COOLDOWN}=require('../match');
const dt=1/120;
function simulate(m,seconds,input){
  for(let i=0;i<Math.round(seconds/dt);i++)m.tick(dt,input)
}
function kickoff(options={}){
  const m=new Match({...options,random:()=>.54});
  simulate(m,1.31);assert.equal(m.phase,'play');return m
}
// Give 1P the ball in midfield for drills that need possession from frame one.
function midfield(options={}){
  const m=kickoff(options),nine=m.rosters[0][5];
  Object.assign(nine,{x:nine.home,y:M-110,immune:0});
  Object.assign(m.hero,{x:W/2-12,y:M});
  m.possess(m.hero);
  return m
}
const still={x:0,y:0};
test('No. 9 takes every home kickoff while 1P starts wide on the right for either side',()=>{
  for(let i=0;i<clubs.length;i++){
    const m=new Match({teams:[i,(i+1)%clubs.length]}),p=m.hero;
    const {x,y}=p;
    assert.equal(p.profile.number,10);assert.equal(p.profile.position,'右边锋');
    assert.ok(x>m.rosters[0][4].x&&x<W/2&&y>H*.75&&y<H-30);
    for(const side of [0,1,0]){
      assert.equal(m.hero,p);assert.deepEqual([p.x,p.y],[x,y]);
      assert.equal(m.ball.owner.team,side);
      assert.equal(m.ball.owner.profile.number,9);
      assert.equal(m.ball.owner.y,M);assert.equal(m.ball.last,m.ball.owner);
      assert.notEqual(m.ball.owner,p);
      p.x=900;p.y=100;m.kickoff(1-side)
    }
  }
});
test('after conceding, 1P can sprint down the right and call for the kickoff pass',()=>{
  const m=kickoff(),p=m.hero;
  Object.assign(m.ball,{x:-8,y:M,z:4,owner:null,vx:-220,last:m.rosters[1][5]});
  simulate(m,.05);assert.equal(m.phase,'goal');
  simulate(m,2.4);assert.equal(m.phase,'ready');assert.equal(m.ball.owner.profile.number,9);
  assert.equal(m.hero,p);assert.ok(p.y>H*.75);
  const y=p.y,run={x:1,y:0};
  simulate(m,1.2);m.tick(dt,{...run,dash:true,call:true});simulate(m,.14,run);
  assert.equal(m.ball.target,p);assert.ok(m.ball.tx>p.x);
  simulate(m,.75,run);
  assert.equal(m.ball.owner,p);assert.ok(p.x>W/2);assert.equal(p.y,y);
  simulate(m,.25,{x:0,y:-1});assert.ok(p.y<y-15)
});
test('legacy games retain their original central kickoff for both restarts',()=>{
  const m=kickoff({rules:6});
  assert.equal(m.ball.owner,m.hero);assert.equal(m.hero.y,m.M);
  m.kickoff(1);assert.equal(m.hero.y,m.M);
  m.kickoff(0);assert.equal(m.ball.owner,m.hero)
});
test('each team starts with a keeper, two defenders, a pivot, a playmaker and three attackers',()=>{
  const m=kickoff(),hero=m.hero;
  assert.equal(new Set(m.players).size,16);
  for(const [team,players] of m.rosters.entries()){
    assert.equal(players.length,8);
    assert.deepEqual(players.map(p=>p.role),['keeper','wing','back','back','mid','forward','wing','pivot']);
    for(const p of players){
      assert.equal(p.team,team);
      assert.ok(team?p.x>W/2:p.x<W/2);
      assert.ok(p.y>0&&p.y<H);
    }
  }
  assert.equal(hero.role,'wing');assert.equal(hero.team,0);
  m.kickoff(1);assert.equal(m.hero,hero);assert.equal(m.ball.owner.team,1);
  const automated=new Set(),cpu=m.cpu.bind(m);
  m.cpu=(p,dt)=>{automated.add(p);return cpu(p,dt)};
  simulate(m,1.4);
  assert.equal(automated.size,15);assert.ok(!automated.has(hero))
});
test('normal and sprint speeds suit the larger pitch while game time stays real-time',()=>{
  const m=midfield(),p=m.hero,t=m.time;
  simulate(m,.45,{x:-1,y:0});
  assert.ok(p.speed>84&&p.speed<87);
  assert.ok(W/p.speed>16&&H/p.speed>6);
  m.tick(dt,{x:-1,y:0,dash:true});simulate(m,.35,{x:-1,y:0});
  assert.ok(p.speed>142&&p.speed<145);
  assert.ok(Math.abs(t-m.time-.8-dt)<.0001);
  assert.equal(SPRINT,2);assert.equal(COOLDOWN,4)
});
test('each team shoots at the opposing goalkeeper, regardless of roster size',()=>{
  const m=kickoff();
  for(const team of [0,1]){
    const shooter=m.rosters[team][5],keeper=m.rosters[1-team][0];
    keeper.y=M+30;m.possess(shooter);m.shoot(shooter);
    assert.ok(m.ball.endY<M);
    assert.equal(Math.sign(m.ball.vx),team?-1:1)
  }
});
test('the clock waits for kick-off, pauses after a goal and passes the ball to the other team',()=>{
  const m=kickoff();const start=m.time;
  Object.assign(m.ball,{x:W-1,y:M,z:5,owner:null,vx:200});
  simulate(m,.05);assert.equal(m.phase,'goal');assert.equal(m.sides[0].goals,1);
  simulate(m,2.4);assert.equal(m.phase,'ready');assert.equal(m.ball.owner.team,1);
  assert.ok(start-m.time<.05)
});
test('only goals under the bar and between the posts count',()=>{
  for(const [x,vx] of [[W-1,270],[1,-270]]){
    for(const [y,z] of [[M,BAR+2],[M-POST-2,9],[M+POST+2,7]]){
      const m=kickoff();Object.assign(m.ball,{x,y,z,owner:null,vx});
      m.tick(dt);assert.equal(m.phase,'play');assert.ok(m.ball.vx*vx<0)
    }
  }
});
test('each club can charge and release its own power shot from midfield',()=>{
  for(const [i,club] of clubs.entries()){
    const m=midfield({teams:[i,(i+1)%clubs.length]});
    // Isolate the keeper. A third midfield block can now stop the ball before it gets there.
    for(const q of m.rosters[1])if(q.id)q.y=30;
    m.tick(dt,{...still,held:true,shoot:true});simulate(m,.65,{...still,held:true});
    assert.equal(m.ball.magic,club.effect);assert.equal(m.sides[0].power,0);
    assert.equal(m.ball.tier,'special');assert.equal(m.sides[0].shots,1);
    for(let j=0;j<360&&m.phase==='play'&&m.ball.shot;j++)m.tick(dt);
    assert.equal(m.sides[0].goals,0);
    assert.equal(m.sides[1].saves,1,'the keeper can stop a weakened midfield shot');
  }
});
test('a tap shoots normally and a charge without enough energy produces a drive',()=>{
  for(const type of ['tap','empty']){
    const m=midfield();if(type==='empty')m.sides[0].power=13;
    m.tick(dt,{...still,shoot:true,held:true});
    if(type==='empty')simulate(m,.8,{...still,held:true});
    m.tick(dt);assert.equal(m.sides[0].shots,1);assert.equal(m.ball.magic,null);
    assert.equal(m.ball.tier,type==='tap'?'normal':'drive')
  }
});
test('K passes to the selected teammate, Space requests the return and the hero stays fixed',()=>{
  const m=midfield();m.sides[0].power=15;const hero=m.hero;
  m.tick(dt,{x:0,y:-1,pass:true});const receiver=m.ball.target;
  assert.ok(receiver.y<M);simulate(m,m.ball.flight+.1);assert.equal(m.ball.owner,receiver);
  assert.equal(m.hero,hero);assert.ok(m.sides[0].power>28);
  m.tick(dt,{...still,call:true});assert.equal(m.ball.target,hero);assert.equal(m.hero.z,0);
  simulate(m,m.ball.flight+.02);assert.equal(m.ball.owner,hero);assert.equal(m.hero,hero);
  assert.equal(m.sides[0].passes,2)
});
test('a call during an outgoing pass is buffered until the teammate receives it',()=>{
  const m=midfield();m.tick(dt,{x:0,y:1,pass:true});
  const receiver=m.ball.target;
  m.tick(dt,{...still,call:true});assert.ok(m.request>0);
  for(let i=0;i<180&&m.ball.target!==m.hero;i++)m.tick(dt);
  assert.equal(m.ball.last,receiver);assert.equal(m.ball.target,m.hero);assert.equal(m.request,0);
  simulate(m,m.ball.flight+.03);
  assert.equal(m.ball.owner,m.hero)
});
test('a return pass leads a sprinting forward into space',()=>{
  const m=midfield(),run={x:1,y:0};
  m.tick(dt,{...still,pass:true});simulate(m,.15);
  m.tick(dt,{...run,dash:true});simulate(m,.27,run);
  m.tick(dt,{...run,call:true});simulate(m,.9,run);
  assert.equal(m.ball.owner,m.hero);assert.equal(m.sides[0].passes,2);
  assert.ok(m.hero.dash>0&&m.hero.x>W/2+115)
});
test('the goalkeeper also responds to a call, opponents do not',()=>{
  const m=kickoff(),hero=m.hero;
  m.possess(m.players[0]);m.tick(dt,{...still,call:true});simulate(m,.13);
  assert.equal(m.ball.target,hero);
  m.possess(m.rosters[1][4]);m.tick(dt,{...still,call:true});assert.equal(m.request,0);
  assert.equal(m.ball.owner,m.rosters[1][4]);assert.equal(m.hero,hero);
  m.kickoff(1);assert.equal(m.hero,hero);assert.equal(m.ball.owner,m.rosters[1][5])
});
test('one sprint tap works from rest, survives releasing L, and follows a change of direction',()=>{
  const m=kickoff(),p=m.hero,x=p.x;
  m.tick(dt,{...still,dash:true});assert.equal(p.dash,SPRINT);
  simulate(m,.1);assert.equal(p.x,x);
  simulate(m,.18,{x:1,y:0});assert.ok(p.speed>132&&p.speed<145);
  simulate(m,.24,{x:0,y:-1});assert.ok(p.vy< -136&&p.vy> -145);
  m.tick(dt,{...still,dash:true});assert.ok(p.dash>1.4&&p.dash<1.5);
  m.tick(dt,{...still,pass:true});assert.ok(p.dash>1.4)
});
test('each player has a full independent sprint and cooldown, without retriggering',()=>{
  const m=kickoff(),p=m.hero;
  m.cpu=()=>still;
  m.dash(p);simulate(m,.5);
  for(const q of m.players)if(q!==p){m.dash(q);assert.equal(q.dash,SPRINT)}
  simulate(m,SPRINT-.5);assert.equal(p.dash,0);assert.equal(p.sprintCD,COOLDOWN);
  for(const q of m.players)if(q!==p){assert.ok(Math.abs(q.dash-.5)<1e-6);assert.equal(q.sprintCD,0)}
  m.tick(dt,{...still,dash:true});assert.equal(p.dash,0);
  for(let i=0;i<Math.round(COOLDOWN/dt)-1;i++)m.updateSprint(p,dt);
  assert.equal(p.sprintCD,0);assert.equal(p.dash,0);
  m.dash(p);assert.equal(p.dash,SPRINT);
});
test('the player can tackle a computer dribbler without switching',()=>{
  const m=midfield();const defender=m.hero,opponent=m.rosters[1][6];
  opponent.x=defender.x+29;opponent.y=defender.y;m.possess(opponent);opponent.immune=0;
  m.tick(dt,{...still,shoot:true});simulate(m,.17);assert.equal(m.ball.owner,defender);
  assert.equal(m.sides[0].tackles,1);
  m.shoot(defender,0);m.tick(dt,{...still,pass:true});assert.equal(m.hero,defender);
});
test('the computer advances, aims and shoots with no external commands',()=>{
  const m=kickoff();const p=m.rosters[1][6];p.x=127;p.y=M+24;
  m.possess(p);simulate(m,.43);
  assert.equal(m.sides[1].shots,1);assert.ok(m.ball.vx<0);
});
test('arrow or WASD movement never controls the opponent',()=>{
  const m=kickoff(),cpu=m.rosters[1][6],x=cpu.x,start=m.hero.x;
  simulate(m,.25,{x:1,y:0});
  assert.ok(m.hero.x>start);assert.ok(cpu.x<x)
});
test('the clock waits for both a last-second close finish and a saved midfield special',()=>{
  for(const near of [true,false]){
    const m=midfield();
    if(near)m.hero.x=W-127;
    m.time=.05;m.shoot(m.ball.owner,1,true);
    simulate(m,.4);
    assert.equal(m.time,0);assert.equal(m.phase,'play');assert.ok(m.ball.shot);
    simulate(m,1.45);
    if(near)assert.equal(m.phase,'goal');
    simulate(m,3);assert.equal(m.phase,'end');assert.equal(m.time,0);
    assert.equal(m.sides[0].goals,+near);assert.equal(m.sides[1].saves,+!near)
  }
});
test('seeded simulations finish without invalid coordinates or duplicate goals',()=>{
  for(let difficulty=0;difficulty<3;difficulty++){
    let seed=3157,goals=0;
    const m=new Match({duration:60,difficulty,random:()=>((seed=seed*16807%2147483647)/2147483647),notify:e=>{if(e==='goal')goals++}});
    m.hero=null;
    for(let i=0;i<25000&&m.phase!=='end';i++){
      m.tick(dt);
      for(const p of m.players)assert.ok(p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H&&p.z>=0);
      assert.ok(Number.isFinite(m.ball.x+m.ball.y+m.ball.z))
    }
    assert.equal(m.phase,'end');assert.equal(goals,m.sides[0].goals+m.sides[1].goals);
    assert.ok(m.sides[0].shots+m.sides[1].shots>0)
  }
});
