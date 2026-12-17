'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {clubs,uniforms,W,M}=require('../match');
const S=require('../season');
const still={x:0,y:0};
const roundTrip=s=>S.parse(JSON.stringify(s));

test('20 teams play once per round, meeting each rival home and away',()=>{
  assert.equal(clubs.length,20);assert.equal(S.rounds,38);
  assert.equal(new Set(clubs.map(c=>c.name)).size,20);
  for(const seed of [0,23,4294967295]){
    const s=S.create(19,2,180,seed),all=new Set();
    for(let i=0;i<38;i++){
      const pairs=S.fixtures(s,i);
      assert.equal(pairs.length,10);
      assert.equal(new Set(pairs.flat()).size,20);
      for(const [a,b] of pairs){
        assert.notEqual(a,b);all.add(a+'-'+b);
        if(a===19||b===19){
          assert.deepEqual(S.fixture(s,i),{home:a===19,opponent:a===19?b:a});
          assert.deepEqual(S.settings(s,i).teams,[19,a===19?b:a])
        }
      }
      if(i<19)assert.deepEqual(pairs.map(([a,b])=>[b,a]),S.fixtures(s,i+19))
    }
    assert.equal(all.size,380)
  }
});

test('similar strips get a change kit without altering the club or its power',()=>{
  const pair=[clubs[0],clubs[11]],kits=uniforms(pair);
  assert.notEqual(kits[1].kit,pair[1].kit);
  assert.equal(kits[1].power,pair[1].power);
  assert.deepEqual(uniforms([clubs[0],clubs[1]]),[clubs[0],clubs[1]])
});

test('a season settles each result once, scores away games correctly and survives reloads',()=>{
  let s=S.create(9,1,120,478);
  const expected=S.create(9,1,120,478);
  let wins=0,draws=0,losses=0;
  for(let i=0;i<38;i++){
    const {home}=S.fixture(s);
    const j=S.fixtures(s,i).findIndex(p=>p.includes(s.club));
    const goals=i%3;
    if(goals>1)wins++;else if(goals===1)draws++;else losses++;
    assert.ok(S.finish(s,i,goals,1,null));
    assert.equal(S.finish(s,i,4,0,null),false);
    assert.deepEqual(s.results[i][j],home?[goals,1]:[1,goals]);
    S.finish(expected,i,goals,1,null);
    s=roundTrip(s);assert.deepEqual(s,expected);
    const rows=S.standings(s),me=rows.find(r=>r.id===s.club);
    assert.deepEqual([me.w,me.d,me.l,me.pts],[wins,draws,losses,wins*3+draws]);
    assert.equal(rows.reduce((n,r)=>n+r.gd,0),0);
    assert.ok(rows.every(r=>r.w+r.d+r.l===i+1&&r.pts===r.w*3+r.d));
    for(let k=1;k<rows.length;k++){
      const a=rows[k-1],b=rows[k];
      assert.ok(a.pts>b.pts||a.pts===b.pts&&(a.gd>b.gd||a.gd===b.gd&&a.gf>=b.gf))
    }
  }
  assert.equal(S.fixture(s),null);
  assert.equal(S.finish(s,38,2,0,null),false)
});

test('a mid-game save restores controls, ball, score, cooldowns and identical highlights',()=>{
  const s=S.create(1,1,60,42);
  const game=new S.Session(S.settings(s),{seed:15,runs:[]});
  for(let i=0;i<355;i++){
    game.tick({x:i>200?.45:0,y:-.3,dash:i===210,feint:i===230,pass:i===287,call:i===330})
  }
  s.pending=game.save();
  const copy=roundTrip(s),resume=new S.Session(S.settings(copy),copy.pending);
  const state=({match:m})=>[m.time,m.sides,m.ball.x,m.ball.y,m.ball.z,m.ball.owner?.id,
    m.players.map(p=>[p.x,p.y,p.vx,p.vy,p.feints,p.feintCD,p.dash,p.sprintCD,p.stun,p.slide])];
  assert.deepEqual(state(game),state(resume));
  for(const g of [game,resume]){
    for(let n=0;n<17000&&g.match.phase!=='end';n++)g.tick(still);
    assert.equal(g.match.phase,'end')
  }
  assert.deepEqual(state(game),state(resume));
  assert.deepEqual(game.save(),resume.save());assert.deepEqual(s.pending,copy.pending);
  const goals=game.highlights.goals;
  assert.equal(goals.length,game.match.sides.reduce((n,q)=>n+q.goals,0));
  assert.ok(goals.length>0);
  const [a,b]=game.match.sides;
  S.finish(s,0,a.goals,b.goals,game.save());
  assert.equal(s.pending,null);
  const archived=new S.Session(S.settings(s,0),roundTrip(s).last);
  const trace=g=>g.highlights.goals.map(c=>[c.player,c.shot,c.at,c.frames.map(f=>[f.ball.x,f.ball.y,f.ball.z])]);
  assert.deepEqual(trace(game),trace(archived));
  for(const c of goals){
    assert.ok(c.strike>0&&c.strike<=5*S.fps);
    assert.equal(c.frames[c.strike-1].phase,'play');
    assert.equal(c.frames[c.strike].phase,'goal');
    assert.ok(c.frames.length>c.strike+S.fps)
  }
});

test('clips include both teams, freeze the original poses and reset at each kickoff',()=>{
  const g=new S.Session({teams:[5,12]});
  for(const side of [0,1]){
    const m=g.match;
    while(m.phase!=='play')g.tick(still);
    for(let i=0;i<20;i++)g.tick(still);
    Object.assign(m.ball,{x:side?-7:W+7,y:M,z:5,owner:null,vx:side?-205:205,last:m.rosters[side][5]});
    g.tick(still);
    for(let i=0;i<160;i++)g.tick(still);
    const c=g.highlights.goals[side],f=c.frames[c.strike];
    assert.equal(c.club,clubs[side?12:5].name);assert.equal(c.player,m.rosters[side][5].profile.name);
    assert.equal(c.strike,5);assert.equal(f.scorer,side);assert.equal(f.ball.last,f.players[side*m.rosters[0].length+5]);
    assert.notEqual(f.hero,m.hero);
    const original=f.hero.x;m.hero.x+=10;assert.equal(f.hero.x,original)
  }
});

test('empty and malformed save files are rejected before use',()=>{
  const s=S.create(0,1,120,12);
  for(const data of [null,{},{...s,club:20},{...s,version:2},{...s,results:[[[1,2]]]},
    {...s,pending:{seed:77,runs:[[99999999,0,0,0]]}},{...s,last:{seed:1,runs:[]}}]){
    assert.throws(()=>roundTrip(data))
  }
});
