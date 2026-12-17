'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,W,M,BOX,STRIKER}=require('../match');
const Season=require('../season');
const dt=Season.dt,still={x:0,y:0};

function cross({team=0,id=STRIKER,flank=1,rules}={}){
  const events=[],m=new Match({rules,random:()=>.5,notify:e=>events.push(e)});
  m.phase='play';
  const winger=m.rosters[team][1],p=m.rosters[team][id];
  for(const q of m.players)Object.assign(q,{x:W/2,y:35});
  Object.assign(winger,{x:team?186:W-186,y:M+flank*195});
  Object.assign(p,{x:team?111:W-111,y:M,immune:0});
  m.possess(winger);winger.hold=.45;
  m.tick(dt);
  assert.equal(m.ball.target,p);
  assert.ok(m.ball.crossing);
  return {m,p,b:m.ball,events}
}
function untilContact(m){
  for(let i=0;i<180&&!m.ball.owner&&!m.ball.shot;i++)m.tick(dt);
  return m.ball
}
function volleyAt(gap,{side=0,offset=0,rules,dash=false,aim=1}={}){
  const m=new Match({rules,random:()=>.5}),b=m.ball,p=m.rosters[side][STRIKER];
  for(const q of m.players)Object.assign(q,{x:W/2,y:25});
  const x=side?gap:W-gap,y=M+offset;
  Object.assign(p,{x:x+(side?10:-10),y,dash:dash?1:0});
  Object.assign(b,{x,y,z:10,owner:null});
  m.shoot(p,aim,false,true);
  return m
}

test('volleys keep full pace and power near goal, then smoothly lose the bonus by the box line',()=>{
  const speed=b=>Math.hypot(b.vx,b.vy);
  const balls=[80,135,150,164.5,180,BOX.depth,360].map(gap=>volleyAt(gap).ball);
  assert.deepEqual(balls.map(b=>Math.round(b.force)),[58,58,51,35,19,12,12]);
  for(let i=2;i<=5;i++)assert.ok(speed(balls[i])<speed(balls[i-1]));
  assert.ok(Math.abs(speed(balls[5])/speed(balls[0])-338/460)<1e-9);
  assert.equal(volleyAt(164.5,{aim:-1}).ball.force,35);
  assert.equal(volleyAt(360,{rules:8}).ball.force,58)
});

test('the other team and both flanks use the same volley distance, even on the end line',()=>{
  for(const side of [0,1]){
    assert.equal(volleyAt(115,{side}).ball.volleyBonus,1);
    assert.equal(volleyAt(BOX.depth,{side}).ball.volleyBonus,0);
    for(const offset of [-BOX.halfWidth,BOX.halfWidth]){
      assert.equal(volleyAt(20,{side,offset}).ball.volleyBonus,0);
      assert.ok(volleyAt(120,{side,offset:offset*.75}).ball.volleyBonus<.5)
    }
  }
});

test('a keeper can hold a distant sprint volley, parry a medium one and slide on a close one',()=>{
  for(const gap of [105,164.5,250]){
    const m=volleyAt(gap,{dash:gap===250}),keeper=m.rosters[1][0];
    if(gap===250){
      assert.equal(m.ball.force,12*1.2);
      assert.equal(m.launch(m.rosters[1][2]),false)
    }
    m.attenuate(gap-30);m.keeperContact(keeper);
    if(gap===105)assert.equal(m.block.keeper,keeper);
    else if(gap===164.5)assert.ok(keeper.wait>0&&!m.block&&!m.ball.owner);
    else assert.equal(m.ball.owner,keeper)
  }
});

test('tapping J while a cross is in flight strikes it once at contact without a slide or a jump',()=>{
  for(const flank of [-1,1]){
    const {m,p,b,events}=cross({flank});
    assert.ok(m.volleyReady());
    m.tick(dt,{x:0,y:flank,shoot:true});
    assert.equal(p.slide,0);assert.equal(p.tackleCD,0);
    assert.equal(b.volleyAim,flank);assert.equal(m.sides[0].shots,0);
    untilContact(m);
    assert.equal(b.tier,'volley');assert.equal(b.last,p);assert.equal(b.owner,null);
    assert.ok(b.z>=4&&b.z<=22);assert.equal(b.z,b.originZ);
    assert.equal(p.volley.z,b.z);assert.equal(b.x-p.x,p.volley.dx);
    assert.equal(p.z,0);assert.equal(p.immune,0);assert.equal(b.endY,M+45*flank);
    assert.equal(m.sides[0].shots,1);assert.equal(m.sides[0].passes,1);
    assert.equal(m.sides[0].power,100);assert.equal(b.magic,null);
    assert.equal(events.filter(e=>e==='volley').length,1);
    assert.ok(!m.volleyReady()&&m.freeze>0);
    const x=b.x,time=m.time;
    m.tick(dt);assert.equal(m.time,time);assert.equal(b.x,x);
    for(let i=0;i<26;i++)m.tick(dt);
    assert.ok(b.x>x&&b.force<58&&b.force>0)
  }
});

test('no input controls a high ball normally, and a low return uses a normal first-time shot',()=>{
  const {m,p,b}=cross();
  untilContact(m);assert.equal(b.owner,p);assert.equal(m.sides[0].shots,0);
  const q=m.rosters[0][4];
  Object.assign(q,{x:p.x-65,y:p.y});
  m.possess(q);m.pass(q,still,p);
  assert.ok(!m.volleyReady());
  m.tick(dt,{...still,shoot:true});
  untilContact(m);assert.equal(b.tier,'normal');assert.equal(b.last,p);
  assert.equal(p.slide,0);assert.equal(p.volley,null)
});

test('a held J can arm the volley, but an intercepted or grounded ball cannot trigger it',()=>{
  const {m,p,b,events}=cross();
  m.tick(dt,{...still,held:true});assert.equal(b.volleyAim,0);
  m.possess(m.rosters[1][2]);assert.equal(b.volleyAim,null);assert.ok(!m.volleyReady());
  m.possess(p);m.tick(dt);assert.equal(b.owner,p);assert.ok(!events.includes('volley'));
  const bounced=cross();
  bounced.m.tick(dt,{...still,shoot:true});
  Object.assign(bounced.b,{z:.1,vz:-60});
  bounced.m.tick(dt);assert.equal(bounced.b.lofted,false);
  untilContact(bounced.m);assert.ok(!bounced.events.includes('volley'))
});

test('computer forwards on both teams volley open crosses at either post and respect a call for the ball',()=>{
  for(const team of [0,1])for(const flank of [-1,1]){
    const {m,p,b}=cross({team,id:5,flank});
    untilContact(m);
    assert.equal(b.last,p);assert.equal(b.tier,'volley');assert.equal(Math.sign(b.vx),1-2*team);
    assert.equal(m.sides[team].shots,1)
  }
  const {m,p,b}=cross({id:5});
  m.tick(dt,{...still,call:true});untilContact(m);assert.equal(b.owner,p);assert.equal(b.shot,false)
});

test('volley power scales with sprint and pressure, and only one defender can be knocked back',()=>{
  function play(dash,pressure){
    const {m,p,b}=cross();
    m.tick(dt,{...still,shoot:true,dash});
    if(pressure)Object.assign(m.rosters[1][2],{x:p.x+26,y:p.y});
    while(b.age<b.flight-.10&&!b.owner&&!b.shot)m.tick(dt);
    if(pressure)Object.assign(m.rosters[1][2],{x:p.x+26,y:p.y});
    untilContact(m);
    assert.equal(b.tier,'volley');
    return m
  }
  const clear=play(false,false),sprint=play(true,false),marked=play(false,true);
  assert.equal(clear.ball.force,58);assert.equal(sprint.ball.force,58*1.2);
  assert.ok(marked.ball.force<clear.ball.force&&marked.ball.pressure>0);
  assert.equal(sprint.launch(sprint.rosters[1][2]),true);
  assert.equal(sprint.launch(sprint.rosters[1][3]),false)
});

test('an actual return pass preserves the queued volley, scorer, effect and goal through save and replay',()=>{
  const opts={teams:[2,4],difficulty:1,duration:60};
  const runs=[[157,1,0,0],[1,1,0,16],[36,1,0,0],[1,1,0,32],[134,1,0,0],[1,1,0,32],[98,1,0,0],
    [1,1,0,32],[100,1,0,0],[1,0,-1,4],[185,1,0,0],[1,1,0,8],[1,1,-1,1]];
  const g=new Season.Session(opts,{seed:40,rules:6,runs});
  assert.equal(g.match.ball.volleyAim,-1);
  const old=new Season.Session(opts,{seed:40,rules:5,runs});
  assert.equal(old.match.volleyReady(),false);
  assert.ok(old.match.hero.slide>0);
  const copy=new Season.Session(opts,g.save());
  for(const game of [g,copy]){
    for(let i=0;i<200&&game.match.phase==='play';i++)game.tick({x:1,y:0});
    const goal=game.highlights.goals[0];
    assert.equal(goal.player,game.match.hero.profile.name);
    assert.equal(goal.shot,'凌空射门');
    const hit=goal.frames.find(f=>f.events.some(([e])=>e==='volley'));
    assert.ok(hit.hero.volley&&hit.ball.z>0);
    assert.equal(hit.ball.last,hit.hero);
    assert.equal(hit.ball.tier,'volley')
  }
  assert.deepEqual(g.save(),copy.save())
});
