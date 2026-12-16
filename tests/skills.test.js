'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,W,H,M,FEINT,FEINT_CD,DRIVE,SPECIAL,RADIUS}=require('../match');
const dt=1/120,still={x:0,y:0};
const close=(x,y,d=.001)=>assert.ok(Math.abs(x-y)<d,`${x} differs from ${y}`);
function game(options={}){
  const events=[];
  const m=new Match({random:()=>.5,notify:(e,p)=>events.push([e,p]),...options});
  m.events=events;m.phase='play';
  m.hero.y=M;m.possess(m.hero);m.hero.immune=0;
  return m
}
function lane(options={}){
  const m=game(options);
  for(const p of m.players)if(p!==m.hero)p.y=30;
  return m
}
function run(m,n,keys=still){
  for(let i=0;i<n;i++)m.tick(dt,keys)
}
test('I plants on the wrong foot then cuts the chosen way. Back pulls the ball out',()=>{
  for(const [x,y] of [[0,1],[0,-1],[-1,0]]){
    const m=lane(),p=m.hero,start=p.x;
    m.cpu=()=>still; // Keep defenders away while timing the full cooldown.
    m.tick(dt,{x,y,feint:true});run(m,11);
    assert.ok(y?(p.y-M)*y<0:p.x>start);
    run(m,Math.round(FEINT/dt)-12);
    assert.equal(p.feint,null);assert.equal(m.ball.owner,p);
    close(p.x,start+(y?30:-42));close(p.y,M+y*43);
    assert.equal(p.feints,2);
    close(p.feintCD,FEINT_CD-FEINT+dt);
    run(m,Math.round((FEINT_CD-FEINT)/dt)+1);
    assert.equal(p.feints,3);assert.equal(m.feint(p),true)
  }
});
test('automatic feint takes the clearer lane and respects the touchline',()=>{
  const m=lane(),p=m.hero,q=m.rosters[1][4];
  q.x=p.x+36;q.y=p.y+46;
  assert.ok(m.feint(p));assert.equal(p.feint.side,-1);assert.ok(q.fooled);assert.ok(q.wrongY>0);
  const n=lane();n.hero.y=H-12;n.feint(n.hero,{x:0,y:1});
  assert.equal(n.hero.feint.side,-1)
});
test('a feint only misleads one approaching defender in reach, and experts can read it',()=>{
  for(const [x,difficulty,fooled,read] of [[15,0,false,false],[55,0,true,false],[55,2,false,true],[99,0,false,false],[-52,0,false,false]]){
    const m=lane({difficulty,random:()=>.72}),p=m.hero,q=m.rosters[1][5];
    Object.assign(q,{x:p.x+x,y:M});m.feint(p,{x:0,y:-1});
    assert.equal(!!q.fooled,fooled);assert.equal(!!q.read,read);
    assert.equal(m.players.filter(a=>a.fooled).length,+fooled);
    assert.equal(p.immune,0)
  }
});
test('AI can feint but never takes over 1P, and a player without the ball cannot feint',()=>{
  const m=lane({random:()=>0}),q=m.rosters[1][5];
  q.x=m.hero.x+54;q.y=M;m.possess(q);q.hold=.6;
  assert.equal(m.feint(m.hero),false);assert.equal(m.hero.feintCD,0);
  m.tick(dt,{x:0,y:-1,feint:true});
  assert.ok(q.feint);assert.equal(m.hero.fooled,0);assert.ok(m.hero.vy<0)
});
test('I then L then J keeps the shot until the end of the feint',()=>{
  const m=lane();m.tick(dt,{...still,feint:true});m.tick(dt,{...still,dash:true});
  m.tick(dt,{...still,shoot:true});run(m,45);
  assert.equal(m.sides[0].shots,0);m.tick(dt);
  assert.equal(m.sides[0].shots,1);assert.ok(m.hero.dash);assert.ok(m.ball.force>12)
});
test('releasing J in orange preserves full energy, only reaching gold spends it',()=>{
  const start=Math.ceil(DRIVE/dt),end=Math.ceil(SPECIAL/dt);
  for(const [frames,result] of [[1,'normal'],[start-1,'normal'],[start,'drive'],[end-1,'drive'],[end,'special']]){
    const m=lane();m.tick(dt,{...still,shoot:true,held:true});
    run(m,frames-1,{...still,held:true});
    assert.equal(m.sides[0].shots,result==='special'?1:0);
    m.tick(dt);assert.equal(m.ball.tier,result);
    assert.equal(m.sides[0].power,result==='special'?0:100);
    assert.equal(m.sides[0].shots,1)
  }
  const m=lane();m.sides[0].power=20;
  m.tick(dt,{...still,held:true,shoot:true});run(m,100,{...still,held:true});
  assert.equal(m.ball.tier,'drive');assert.ok(m.sides[0].power>=20)
});
test('distance continuously reduces power and sprint contributes exactly 20 percent',()=>{
  for(const tier of ['normal','drive','special']){
    const m=lane(),p=m.hero;
    if(tier==='drive')p.charge=DRIVE;
    m.shoot(p,0,tier==='special');
    const force=m.ball.force;
    m.possess(p);m.dash(p);if(tier==='drive')p.charge=DRIVE;
    m.shoot(p,0,tier==='special');close(m.ball.force,1.2*force);
    let prev=m.ball.force;
    for(let i=0;i<60;i++){
      m.freeBall(dt);assert.ok(m.ball.force<prev);prev=m.ball.force
    }
    const far=m.ball.distance;
    assert.ok(far>100);
    close(prev/(1.2*force),2**(-far/(tier==='special'?1140:620)));
    m.possess(p);assert.equal(m.ball.force,0);assert.equal(m.ball.distance,0)
  }
});
test('the same unobstructed shot has a different outcome from the box and from midfield',()=>{
  for(const magic of [false,true])for(const distance of [200,W/2]){
    const m=lane({teams:[1,0]});
    m.cpu=()=>still;
    const keeper=m.rosters[1][0];
    keeper.y=m.hero.y=M+45;m.hero.x=W-distance-12;
    if(!magic)m.hero.charge=DRIVE;
    m.shoot(m.hero,1,magic);
    for(let i=0;i<480&&m.phase==='play'&&m.ball.shot;i++)m.tick(dt);
    const action=magic?(distance===200?'keeperFly':'keeperSlide'):(distance===200?'parry':'save');
    assert.ok(m.events.some(([e])=>e===action));
    if(distance===W/2)assert.equal(m.ball.owner,keeper);
    assert.equal(m.sides[0].goals,+(magic&&distance===200))
  }
});
test('a tap can be blocked, a drive launches at most one, specials can hit multiple players',()=>{
  for(const [tier,count] of [['normal',0],['drive',1],['special',3]]){
    const m=lane(),p=m.hero;
    if(tier==='drive')p.charge=DRIVE;
    m.shoot(p,0,tier==='special');
    const b=m.ball;b.age=.1;
    const guards=m.rosters[1].slice(4,7);
    for(const q of guards){
      Object.assign(q,{x:b.x,y:b.y});m.intercept();
      if(b.owner)break
    }
    assert.equal(guards.filter(q=>q.impact).length,count);
    if(count<3)assert.equal(b.owner,guards[count]);
    else {assert.equal(b.hits,3);close(b.force,33);assert.equal(m.launch(guards[0]),false)}
    for(const q of guards.slice(0,count))assert.equal(q.stun,1.5)
  }
});
test('fire has more penetration, bolt stuns low, curve spins higher and meteor sends a single shock wave',()=>{
  const effects=[];
  for(let i=0;i<4;i++){
    const m=lane({teams:[i,(i+1)%4]}),q=m.rosters[1][2];
    m.shoot(m.hero,0,true);
    if(i===3){
      q.x=W-74;q.y=M+66;
      for(let j=0;j<240&&m.phase==='play';j++)m.freeBall(dt);
      assert.equal(m.events.filter(([e])=>e==='shock').length,1);
      assert.equal(q.impact.type,'star');assert.ok(q.vy>0)
    }else {
      assert.ok(m.launch(q));assert.equal(q.impact.type,m.clubs[0].effect);
      effects.push({vx:q.vx,vz:q.vz,force:m.ball.force})
    }
  }
  const [curve,fire,bolt]=effects;
  assert.ok(fire.vx>curve.vx&&fire.force>curve.force);
  assert.ok(curve.vz>fire.vz&&fire.vz>bolt.vz)
});
test('keeper can catch, parry, slide to a stop or be driven across either goal line',()=>{
  for(const team of [0,1])for(const force of [20,35,48,76,100]){
    const m=game(),keeper=m.rosters[1-team][0],striker=m.rosters[team][5],dir=team?-1:1;
    const goal=team?0:W;
    m.possess(striker);m.shoot(striker,0,true);m.freeze=0;
    Object.assign(keeper,{x:goal-dir*21,y:M});
    const b=m.ball;
    Object.assign(b,{force,x:keeper.x-dir*14,y:M,z:13,age:.5});
    m.intercept();
    if(force<25)assert.equal(b.owner,keeper);
    else if(force<45){assert.equal(b.owner,null);assert.ok(b.vx*dir<0);assert.equal(b.shot,false)}
    else{
      assert.ok(m.block);assert.equal(m.block.fly,force>=78);
      assert.equal(m.sides[1-team].saves,0);
      for(let i=0;i<60&&m.block&&m.phase==='play';i++)m.tick(dt);
      if(force===48)assert.equal(b.owner,keeper);
      else{
        assert.equal(m.phase,'goal');assert.ok((b.x-goal)*dir>RADIUS);
        run(m,20);assert.ok((b.x-goal)*dir>RADIUS);assert.ok(keeper.carry)
      }
    }
    assert.equal(m.sides[team].goals,+(force>=76));
    assert.equal(m.sides[1-team].saves,+(force<76))
  }
});
test('the whole ball must cross before the goal is awarded',()=>{
  for(const team of [0,1]){
    const m=game(),goal=team?0:W,dir=team?-1:1;
    Object.assign(m.ball,{owner:null,y:M,z:2,x:goal+dir*RADIUS});
    assert.equal(m.crossedLine(),false);m.ball.x+=dir*.01;
    assert.equal(m.crossedLine(),true);assert.equal(m.sides[team].goals,1)
  }
});
