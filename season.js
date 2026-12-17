'use strict';
const Season=(()=>{
  const {clubs,rosterFor,Match,RULES}=typeof module!=='undefined'?require('./match'):Football;
  const size=clubs.length,rounds=2*(size-1),dt=1/120,fps=30;
  const storageKey='turboLeague.v1';
  const randomSeed=()=>Math.floor(Math.random()*4294967296);
  // Match randomness is independent of animation, sound and the other fixtures.
  function generator(seed){
    return ()=>{
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      return seed/4294967296
    }
  }
  function create(club,difficulty,duration,seed=randomSeed()){
    return {version:1,seed,club,difficulty,duration,results:[],pending:null,last:null}
  }
  // Circle rotation. Reverse every fixture in the second half of the season.
  function fixtures(season,round){
    if(round<0||round>=rounds)return [];
    const random=generator(season.seed),ids=clubs.map((_,i)=>i);
    for(let i=size-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [ids[i],ids[j]]=[ids[j],ids[i]]
    }
    const n=size-1,r=round%n,at=i=>ids[(r+i+n)%n];
    return Array.from({length:size/2},(_,i)=>{
      const pair=[at(i),i?at(-i):ids[n]];
      return !!((i||r)%2)!==(round>=n)?pair.reverse():pair
    })
  }
  function fixture(s,r=s.results.length){
    const pair=fixtures(s,r).find(pair=>pair.includes(s.club));
    if(!pair)return null;
    const home=pair[0]===s.club;
    return {home,opponent:pair[home?1:0]}
  }
  function settings(s,r){
    return {teams:[s.club,fixture(s,r).opponent],difficulty:s.difficulty,duration:s.duration}
  }
  const ratings=rules=>clubs.map(club=>{
    const [g,w,a,b,m,f,t,pivot]=rosterFor(club,1,rules);
    const attack=w.pass+m.dribble+f.shot+t.shot+t.pace;
    const defend=a.press+a.defense+b.defense+m.defense+g.defense;
    if(!pivot)return {attack:attack/5,defend:defend/5};
    return {attack:(attack+pivot.pass)/6,defend:(defend+(pivot.press+pivot.defense)/2)/6}
  });
  const seven=ratings(9),eight=ratings(RULES);
  function simulate(home,away,duration,random,strength){
    // A scoring rate per side weighted by finishers, creators and opposition defence.
    function goals(a,b,bonus){
      const rate=Math.max(.25,1.34+bonus+(strength[a].attack-strength[b].defend)*.075)*duration/120;
      const limit=Math.exp(-rate);
      let count=0;
      for(let p=random();p>limit;p*=random())count++;
      return count
    }
    return [goals(home,away,.16),goals(away,home,0)]
  }
  // Only results are authoritative. Derive the standings from them on every load.
  function finish(s,round,ours,theirs,log){
    if(round!==s.results.length||round>=rounds)return false;
    const random=generator(s.seed+round+1);
    const strength=rulesFor(log)<10?seven:eight;
    s.results.push(fixtures(s,round).map(([a,b])=>{
      if(a===s.club)return [ours,theirs];
      if(b===s.club)return [theirs,ours];
      return simulate(a,b,s.duration,random,strength)
    }));
    s.last=ours+theirs?log:null;
    s.pending=null;
    return true
  }
  function standings(s){
    const rows=clubs.map((_,id)=>({id,w:0,d:0,l:0,gf:0,ga:0,gd:0,pts:0}));
    s.results.forEach((results,i)=>fixtures(s,i).forEach(([a,b],j)=>{
      const [x,y]=results[j];
      function add(row,forUs,against){
        row.gf+=forUs;row.ga+=against;row.gd+=forUs-against;
        if(forUs>against){row.w++;row.pts+=3}
        else if(forUs===against){row.d++;row.pts++}
        else row.l++
      }
      add(rows[a],x,y);add(rows[b],y,x)
    }));
    return rows.sort((a,b)=>b.pts-a.pts||b.gd-a.gd||b.gf-a.gf||a.id-b.id)
  }
  const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
  function validLog(log){
    if(log===null)return true;
    if(!log||!integer(log.seed,4294967295)||!Array.isArray(log.runs)||
      (log.rules!==undefined&&(!integer(log.rules,RULES)||log.rules<1)))return false;
    let steps=0;
    return log.runs.every(row=>{
      if(!Array.isArray(row)||row.length!==4)return false;
      const [n,x,y,mask]=row;
      steps+=n;
      return integer(n,72000)&&n>0&&steps<=72000&&Number.isFinite(x)&&Math.abs(x)<=2&&
        Number.isFinite(y)&&Math.abs(y)<=2&&integer(mask,63)
    })
  }
  function parse(text){
    const s=JSON.parse(text);
    if(!s||s.version!==1||!integer(s.seed,4294967295)||!integer(s.club,size-1)||!integer(s.difficulty,2)||
      ![60,120,180].includes(s.duration)||!Array.isArray(s.results)||s.results.length>rounds||
      !s.results.every(row=>Array.isArray(row)&&row.length===size/2&&row.every(pair=>
        Array.isArray(pair)&&pair.length===2&&pair.every(score=>integer(score,300))))||
      !validLog(s.pending)||!validLog(s.last)||s.last&&!s.results.length||s.pending&&s.results.length===rounds)
      throw new Error('联赛存档格式错误');
    return s
  }

  // The usual five-second buffer grows only during a dribble streak.
  function snapshot(m,events){
    const players=m.players.map(p=>({...p,feint:p.feint&&{...p.feint},carry:p.carry&&{...p.carry}}));
    const copy=p=>p&&players[m.players.indexOf(p)];
    const {x,y,z,vx,spin,tier,magic,last,owner,dribbles}=m.ball;
    return {H:m.H,clubs:m.clubs,kits:m.kits,players,hero:copy(m.hero),sides:m.sides.map(s=>({...s})),
      phase:m.phase,delay:m.delay,freeze:m.freeze,time:m.time,scorer:m.scorer,block:!!m.block,
      streak:{count:m.streak.count},ball:{x,y,z,vx,spin,tier,magic,dribbles,last:copy(last),owner:copy(owner)},events}
  }
  class Highlights{
    constructor(){this.goals=[];this.recent=[];this.events=[];this.count=0;this.runFrames=0}
    capture(m){
      if(m.phase==='ready'){this.recent.length=0;this.events.length=0;this.runFrames=0;return}
      if(m.phase==='end')return;
      const goal=m.phase==='goal',scored=goal&&this.goals.length<m.sides[0].goals+m.sides[1].goals;
      if(!scored&&++this.count<120/fps)return;
      this.count=0;
      if(goal&&m.delay<1.05)return;
      const frame=snapshot(m,this.events);this.events=[];
      if(!goal){
        this.runFrames=m.streak.count||m.ball.dribbles?this.runFrames+1:0;
        const keep=Math.max(5*fps,this.runFrames+2*fps);
        this.recent.push(frame);
        if(this.recent.length>keep)this.recent.splice(0,this.recent.length-keep);
      }else{
        if(scored){
          const p=m.ball.last,club=m.clubs[m.scorer];
          const shot=p.team!==m.scorer?'乌龙球':m.ball.magic?club.power:m.ball.tier==='volley'?'凌空射门':
            m.ball.tier==='drive'?'大力抽射':m.ball.shot?'普通射门':'进球';
          const dribbles=m.ball.dribbles;
          if(dribbles<2&&this.recent.length>5*fps)this.recent=this.recent.slice(-5*fps);
          this.goals.push({club:club.name,player:p.profile.name,shot,dribbles,at:Math.floor(m.duration-m.time),
            strike:this.recent.length,frames:this.recent});
          this.recent=[]
        }
        this.goals.at(-1).frames.push(frame)
      }
    }
  }
  const flags=['shoot','held','pass','call','dash','feint'];
  // Input logs created before the first rules change had no version number.
  const rulesFor=log=>log?.rules??(log?.runs.length?1:RULES);
  class Session{
    constructor(options,log=null){
      this.seed=log?.seed??randomSeed();this.runs=[];this.highlights=new Highlights();
      const rules=rulesFor(log);
      this.match=new Match({...options,random:generator(this.seed),rules});
      this.match.notify=(e,p)=>{
        if(e!=='kickoff'&&e!=='end')this.highlights.events.push([e,this.match.players.indexOf(p)]);
        this.notify?.(e,p)
      };
      // Restore the exact fixed-step simulation, including cooldowns and goal clips.
      // The UI listener is attached afterwards so loading cannot settle a round.
      if(log)for(const [n,x,y,mask] of log.runs){
        const input={x,y};
        flags.forEach((key,i)=>input[key]=!!(mask&(1<<i)));
        for(let i=0;i<n;i++)this.tick(input)
      }
    }
    tick(input){
      const {x,y}=input;
      let mask=0;
      for(let i=0;i<flags.length;i++)if(input[flags[i]])mask|=1<<i;
      const last=this.runs.at(-1);
      if(last&&last[1]===x&&last[2]===y&&last[3]===mask)last[0]++;
      else this.runs.push([1,x,y,mask]);
      this.match.tick(dt,input);
      this.highlights.capture(this.match)
    }
    save(){return {seed:this.seed,rules:this.match.rules,runs:this.runs.map(row=>row.slice())}}
  }
  return {create,fixtures,fixture,settings,finish,standings,rounds,storageKey,parse,rulesFor,Session,dt,fps}
})();
if(typeof module!=='undefined')module.exports=Season;
