'use strict';
const Football=(()=>{
  const W=1440,WIDTH=622,POST=64,BAR=48;
  const BOX={depth:194,halfWidth:166};
  const clubs=[
    {name:'海风飞鹰',power:'旋风抽射',effect:'curve',kit:'#1050e0',dark:'#081d8d',trim:'#5ac5ff',glow:'#32edff',band:'#ff3534'},
    {name:'赤坂烈火',power:'烈焰爆射',effect:'fire',kit:'#e52a26',dark:'#900e35',trim:'#ff9062',glow:'#ff5424',band:'#fff280'},
    {name:'金城雷霆',power:'雷霆闪射',effect:'bolt',kit:'#ffad05',dark:'#b24a0c',trim:'#fff589',glow:'#ffeb25',band:'#153576'},
    {name:'紫夜流星',power:'流星吊射',effect:'star',kit:'#9e3bdd',dark:'#411582',trim:'#f593ff',glow:'#ff76ed',band:'#5cfff8'}
  ];
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const direction=s=>1-2*s;
  const goalDistance=(s,x)=>s?W-x:x;
  const available=p=>p.id&&!p.stun&&!p.wait&&!p.slide;
  const unit=(x,y)=>{const d=Math.hypot(x,y)||1;return [x/d,y/d]};
  const empty=()=>({x:0,y:0});
  // Keep the original indices and geometry for recorded seven-a-side matches.
  const legacySlots=[
    [.019,0,'keeper'],
    [.345,-.30,'mid'],[.205,-.135,'back'],[.18,.135,'back'],[.345,.30,'mid'],
    [.43,-.18,'forward'],[.46,.13,'forward']
  ];
  const STRIKER=6;
  // 2-2-3. Mirror the wide players with the direction of attack.
  const slots=[
    [.019,0,'keeper'],
    [.399,-.235,'wing'],[.205,-.135,'back'],[.18,.135,'back'],[.352,.045,'mid'],
    [.435,0,'forward'],[.46,.32,'wing'],[.276,0,'pivot']
  ];
  const attacker=p=>p.role==='forward'||p.role==='wing';
  // Slot order is shared by the formation, portraits and roster viewer.
  const positions=[
    [1,'门将','门将型'],
    [7,'边前卫','组织型','边路传中','沿上路拉开空间，擅长传中，单防偏弱。'],
    [4,'中卫','防守型','上抢中卫','主动迎上持球人，出脚快，转身回追较慢。'],
    [3,'中卫','防守型','拖后中卫','留在队友身后补位，擅长拦截和封堵射门。'],
    [8,'边前卫','均衡型','攻守兼备','下路推进，丢球后跟住前插的对手。'],
    [9,'前锋','进攻型','抢点前锋','边路起球时冲进禁区，接应传中完成射门。'],
    [10,'前锋','进攻型','速度射手','擅长冲刺和射门，回防时很少主动逼抢。'],
    [6,'后腰','防守型','拦截后腰','封住中路，接应回传，抢下球后向空侧分球。']
  ];
  const keepers=[
    ['稳健门将','横移、扑救和传球都比较均衡。'],
    ['灵活门将','横移快，长传发动反击稍慢。'],
    ['扑救专家','扑救范围大，横移慢，怕反向射门。'],
    ['出球门将','拿球后擅长快速长传，扑救范围较小。']
  ];
  // Name, pace, shooting, passing, dribbling, pressing, defending.
  // Keepers use only lateral pace, distribution and save reach.
  const squads=[
    [
      ['海野',74,null,80,null,null,88],['青柳',88,55,94,82,54,41],
      ['石原',62,32,54,45,94,88],['岩崎',72,36,63,48,58,96],
      ['松田',76,67,79,71,74,68],['朝仓',82,90,62,77,55,36],
      ['风间',92,94,60,83,28,26],['水谷',76,55,86,69,85,83]
    ],[
      ['赤泽',79,null,68,null,null,85],['日野',82,64,90,79,52,44],
      ['大山',59,40,52,42,97,86],['森川',68,43,60,46,63,93],
      ['北原',80,74,70,68,78,59],['神谷',76,95,57,80,58,34],
      ['火野',87,97,54,86,31,29],['真壁',78,64,76,67,92,79]
    ],[
      ['金井',64,null,73,null,null,97],['长谷',78,50,92,74,68,55],
      ['铁平',65,29,49,39,92,95],['藤森',73,30,58,41,65,98],
      ['中岛',72,60,74,68,84,77],['雷太',86,88,55,72,64,39],
      ['早川',94,90,57,78,37,31],['冈田',71,52,78,64,87,91]
    ],[
      ['月岛',70,null,93,null,null,84],['星野',80,51,98,89,47,38],
      ['安藤',61,31,67,53,88,83],['神田',67,35,78,51,55,92],
      ['白石',74,64,86,79,66,62],['悠真',79,86,73,83,49,33],
      ['夜川',89,91,69,90,24,24],['结城',73,58,92,75,79,81]
    ]
  ];
  // The expansion clubs combine a formation template with a different training focus.
  // Each focus trades some skills for others, in the same order as the roster ratings.
  const focuses=[
    [6,0,-4,3,-3,-2],[-3,6,-3,-4,5,-1],[-4,-5,6,4,-3,2],[1,-6,-4,-3,6,6]
  ];
  const expansion=[
    ['北陆冰狼','冰川弧线',0,'39bff2','064d8c','ddffff','白川 冰室 北见 雪村 泷野 长岛 鹿岛 高野'],
    ['南港鲨鱼','深海爆射',1,'006478','082546','4cfbea','川崎 港口 山岸 海老 沟口 池田 渡边 今井'],
    ['松原青鹿','青岚闪射',2,'18994d','074235','a1ff75','新田 浅野 岸本 青山 泽村 田岛 松浦 大森'],
    ['樱丘飞燕','落樱吊射',3,'f65096','82105b','ffcbea','樱木 春野 野村 千叶 小泽 美里 飞鸟 花田'],
    ['西京黑豹','暗影爆射',1,'343653','101227','f6f2e7','木下 鹤田 黑泽 西田 宫本 岩本 拓海 浅井'],
    ['东海白鲸','巨浪闪射',2,'e9f5ff','4170a0','94d6ff','小林 东山 久保 原田 大泽 清水 佐野 北川'],
    ['山城铁壁','山岳吊射',3,'85492f','401629','ffc48e','秋山 柴田 上野 峰岸 土屋 荒木 岛崎 小田'],
    ['晴空云雀','天际弧线',0,'4e6be9','292068','ffda67','天野 风见 长野 平井 青空 云井 晴彦 长谷川'],
    ['枫桥赤狐','红叶闪射',2,'a10835','570e30','ff8d52','枫原 宫泽 泽田 神崎 加藤 池上 藤原 三浦'],
    ['银河极光','极光吊射',3,'426578','1a294a','65ffda','新井 大野 天川 水野 牧野 本田 光太 新谷'],
    ['竹林疾风','竹影弧线',0,'9bdf19','237336','eeff6c','宫田 若林 竹内 菊池 田中 佐藤 一树 木村'],
    ['日出金乌','烈日爆射',1,'f8740b','973108','fff379','日向 旭川 小川 辰巳 石川 杉山 晓生 坂井'],
    ['远野天马','天马吊射',3,'6331b9','280e68','cbbcff','远藤 藤田 柳川 三木 小岛 村上 翔太 丰田'],
    ['潮汐蓝鲸','潮汐弧线',0,'14c2a4','00445b','99fff2','井上 青岛 波田 河合 中川 山本 潮生 大竹'],
    ['沙原火箭','流沙爆射',1,'d29649','85421a','fff5ae','砂田 井口 黄山 西野 安田 武田 速水 远山'],
    ['天峰隼队','破空闪射',2,'cb36cd','61157b','fda5ff','高桥 仁科 峰田 田边 和田 奥村 隼人 鹰野']
  ];
  expansion.forEach(([name,power,model,kit,dark,trim,lineup],i)=>{
    const base=clubs[model],focus=focuses[Math.floor(i/4)];
    const names=lineup.split(' ');
    clubs.push({name,power,effect:base.effect,kit:'#'+kit,dark:'#'+dark,trim:'#'+trim,glow:base.glow,band:base.band});
    const keeper=(model+Math.floor(i/4)+1)%4;
    keepers.push(keepers[keeper]);
    squads.push(squads[model].map((row,id)=>{
      if(!id)return [names[id],...squads[keeper][0].slice(1)];
      const ratings=row.slice(1).map((v,j)=>clamp(v+focus[j],1,[95,97,99,99,99,99][j]));
      return [names[id],...ratings]
    }))
  });
  // Each club pairs a preferred way of advancing with a defensive shape.
  const attacks={link:'短传渗透',wide:'边路传中',direct:'快速反击',switch:'大脚转移',dribble:'带球突破'};
  const defenses={zone:'区域联防',high:'高位逼抢',mark:'贴身盯人',trap:'边路夹击'};
  const systems=[
    ['link','zone'],['dribble','high'],['direct','trap'],['switch','mark'],
    ['wide','high'],['wide','trap'],['link','mark'],['direct','zone'],
    ['dribble','mark'],['switch','high'],['switch','zone'],['wide','mark'],
    ['link','trap'],['link','high'],['direct','high'],['dribble','trap'],
    ['direct','mark'],['wide','zone'],['dribble','zone'],['switch','trap']
  ];
  clubs.forEach((club,i)=>{
    const [attack,defense]=systems[i];
    club.tactics={attack,defense,attackName:attacks[attack],defenseName:defenses[defense]}
  });
  function rosterFor(club,side,rules=RULES){
    const index=clubs.indexOf(club);
    const formation=rules>=10?slots:legacySlots;
    return squads[index].slice(0,formation.length).map(([name,pace,shot,pass,dribble,press,defense],id)=>{
      const [number,position,type,style,tip]=positions[id];
      const profile={name,number,position,type,style,tip,pace,shot,pass,dribble,press,defense};
      if(!id)[profile.style,profile.tip]=keepers[index];
      if(rules>=10){
        if(number===7)Object.assign(profile,{position:'左边锋',tip:'左路拉开宽度，擅长传中，也会从远端内切抢点。'});
        if(number===8)Object.assign(profile,{position:'前腰',style:'前场串联',tip:'在中路接应两翼，插上接倒三角，丢球就地反抢。'});
        if(number===9)profile.position='中锋';
        if(number===10)profile.position='右边锋'
      }
      // The same player-controlled build follows 1P across all clubs.
      if(side===0&&id===STRIKER)Object.assign(profile,{
        pace:96,shot:98,pass:60,dribble:84,press:0,defense:22,
        position:'右边锋',tip:'右路起步，冲刺快、射门强。贴身不抢球，按 J 手动铲球。'
      });
      return Object.freeze(profile)
    })
  }
  // Keep club identity and player stats intact when the opponent needs a change kit.
  function uniforms(pair){
    const rgb=club=>club.kit.slice(1).match(/../g).map(c=>parseInt(c,16));
    const [us,them]=pair.map(rgb);
    if(Math.hypot(...us.map((v,i)=>v-them[i]))>=110)return pair;
    const light=us[0]*.3+us[1]*.6+us[2]*.1>155;
    return [pair[0],{...pair[1],kit:light?'#20214b':'#e5f1ff',dark:light?'#060a20':'#546997',trim:light?'#ee72ff':'#ffffff'}]
  }
  // Defensive tendencies by roster slot.
  // The actual assignments change with the ball, the runners and available cover.
  const backStyles=[
    null,
    {style:'wide',    step:211,press: 9,mark: 0,tackle: .06,hold:.40},
    {style:'stopper', step:242,press:22,mark: 4,tackle: .10,hold:.24},
    {style:'sweeper', step:144,press:-9,mark: 0,tackle:-.16,hold:.10},
    {style:'marker',  step:176,press: 0,mark:26,tackle:-.06,hold:.64},
    null,null,
    {style:'pivot',   step:185,press:10,mark:18,tackle:-.04,hold:.14}
  ];
  // Scale player movement independently of the clock, shot velocity and input timing.
  const PACE=.8;
  const SPRINT=2,COOLDOWN=4,BOOST=1.58,CALL_TIME=1.5;
  const FEINT=.4,FEINT_CD=3,FEINT_MAX=3,DRIVE=.24,SPECIAL=.62,RADIUS=7;
  const RULES=10,MARKED=.35,STREAK_TIME=4,STREAK_BOOST=.15,VOLLEY_FULL=135;
  const SLIDE=.34,BOOT=13,TOUCH=RADIUS+1.5;
  // In the plane of the pitch, the dribbler screens the ball if their body
  // lies between the challenger and the ball, within a body radius of the path.
  function screened(p,q,b){
    const dx=q.x-p.x,dy=q.y-p.y,bx=b.x-p.x,by=b.y-p.y;
    if(dx*bx+dy*by>0)return false;
    return Math.abs(dx*by-dy*bx)<8.5*dist(q,b)
  }
  const bootLength=q=>BOOT+(q.profile.defense-65)*.075;
  const slideReach=q=>bootLength(q)*clamp((SLIDE-q.slide)/.11,0,1);
  function slideTouches(q,b){
    const [ux,uy]=unit(q.vx,q.vy);
    const dx=b.x-q.x,dy=b.y-q.y;
    const along=dx*ux+dy*uy;
    if(along<0)return false;
    const foot=Math.min(slideReach(q),along);
    return Math.hypot(dx-foot*ux,dy-foot*uy)<=TOUCH
  }
  // Distance in pitch units for shot power to drop by half. No clock-based decay.
  const HALF_POWER={normal:620,drive:620,volley:620,special:1140};
  const timers=['slide','stun','tackleCD','kick','immune','wait','dive','decision','fooled','read'];
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  const clearShot=()=>({shot:false,magic:null,tier:null,force:0,hits:0,dribbles:0,struck:null,shock:false,distance:0,reaction:0,diver:null,
    pressure:0,rangeFactor:0,corner:0,lofted:false,volleyAim:null,volleyBonus:0,pattern:null});
  function player(team,id,{rules,H,M}){
    const [depth,offset,role]=(rules>=10?slots:legacySlots)[id];
    const x=W*depth,y=H*offset*(rules>=10&&role!=='back'?direction(team):1);
    const back=role==='wing'?backStyles[1]:backStyles[id];
    return {team,id,role,back,home:x,lane:y,x:team?W-x:x,y:M+y,z:0,vx:0,vy:0,vz:0,dir:direction(team),run:0,
      speed:0,charge:0,hold:0,crossPrep:0,finishCut:null,dash:0,sprintCD:0,feint:null,impact:null,carry:null,
      feints:FEINT_MAX,feintCD:0,pendingKick:false,volley:null,...Object.fromEntries(timers.map(s=>[s,0]))}
  }
  class Match{
    constructor({teams=[0,1],difficulty=1,duration=120,notify=()=>{},random=Math.random,rules=RULES}={}){
      this.rules=rules;
      this.H=rules>=10?WIDTH:576;this.M=this.H/2;
      this.clubs=teams.map(i=>clubs[i]);this.difficulty=difficulty;this.notify=notify;this.random=random;
      this.kits=uniforms(this.clubs);
      this.duration=duration;this.time=duration;this.elapsed=0;
      this.sides=[0,1].map(i=>({human:i===0,goals:0,power:i?[15,48,80][difficulty]:100,shots:0,saves:0,passes:0,tackles:0,possession:0}));
      this.rosters=this.clubs.map((club,team)=>rosterFor(club,team,rules).map((profile,id)=>({...player(team,id,this),profile})));
      this.players=this.rosters.flat();
      this.hero=this.rosters[0][STRIKER];
      this.kickoff(0);
    }
    kickoff(side){
      const {H,M}=this;
      this.phase='ready';this.delay=1.3;this.freeze=0;this.kicking=side;
      this.defense=[null,null];this.cross=null;
      this.attack=null;this.wall=null;this.transition=null;this.lastPass=null;
      for(const q of this.players)Object.assign(q,player(q.team,q.id,this),{feints:q.feints,feintCD:q.feintCD});
      this.request=0;
      this.resetStreak();
      // Facing the right goal, our right wing is the lower flank. No. 9 takes
      // the central position for both restarts. Older replays used No. 10.
      const centers=[this.rosters[0][this.rules>=7?5:STRIKER],this.rosters[1][this.rules>=10?5:STRIKER]];
      if(this.rules>=7&&this.rules<10){
        const wing=this.rosters[0][STRIKER];
        wing.lane=H*.32;wing.y=M+wing.lane
      }
      const p=centers[side];p.x=W/2-p.dir*12;p.y=M;p.immune=1.04;
      const rival=centers[1-side];rival.x=W/2+p.dir*113;rival.y=M;
      this.block=null;
      this.ball={x:W/2,y:M,z:0,vx:0,vy:0,vz:0,last:p,owner:p,age:0,spin:0,opening:this.rules>=7,...clearShot()};
      this.notify('kickoff',side);
    }
    gain(team,value){const side=this.sides[team];side.power=clamp(side.power+value,0,100)}
    resetStreak(){
      this.streak={count:0,left:0,energy:0,duels:new Map(),beaten:new Set()}
    }
    updateStreak(dt){
      const p=this.hero,s=this.streak;
      if(this.rules<5||!p||this.ball.owner!==p)return;
      if(s.left>0){
        s.left=Math.max(0,s.left-dt);
        if(s.left<1e-9){s.count=0;s.left=0}
      }
      // Register an actual challenge, then wait for 1P to get goal-side of
      // that player with the ball. A fooled defender alone earns no credit.
      for(const q of this.rosters[1]){
        if(!q.id||s.beaten.has(q.id))continue;
        const ahead=q.x-p.x,across=Math.abs(q.y-p.y);
        const duel=s.duels.get(q.id);
        if(!duel){
          if((p.dash||p.feint)&&!q.stun&&ahead>2&&
            (ahead<60&&across<42||p.feint&&q.fooled&&dist(q,p)<98)){
            s.duels.set(q.id,{x:p.x,until:this.elapsed+1.35,fooled:!!q.fooled})
          }
          continue
        }
        // A fooled marker can run a long way in the opposite direction.
        if(q.fooled)duel.fooled=true;
        if(this.elapsed>duel.until||p.x<duel.x-24||(!duel.fooled&&across>90)){
          s.duels.delete(q.id);continue
        }
        if(ahead>-7||p.x<duel.x+12)continue;
        s.duels.delete(q.id);s.beaten.add(q.id);
        s.count++;s.left=STREAK_TIME;
        const before=this.sides[0].power;
        if(s.count<=2)this.gain(0,s.count*5);
        s.energy=Math.round(this.sides[0].power-before);
        this.notify('dribble',p)
      }
    }
    nearest(team,target,skip=null,pressing=false){
      let best=null,least=Infinity;
      for(const p of this.rosters[team]){
        if(!p.id||p===skip||pressing&&!p.profile.press)continue;
        const d=dist(p,target)+p.stun*120+(p.wait>0?35:0);
        if(d<least){best=p;least=d}
      }
      return best;
    }
    receivePass(p){
      const b=this.ball;
      if(b.target&&b.last.team===p.team&&b.last!==p){this.gain(p.team,13);this.sides[p.team].passes++;this.notify('receive',p)}
    }
    possess(p){
      const b=this.ball;
      if(this.rules>=8){
        const won=p.team!==b.last.team;
        if(won){this.transition={team:p.team,until:this.elapsed+2.3};this.lastPass=null}
        if(won||this.wall?.receiver!==p)this.wall=null;
        this.attack=null
      }
      if(b.owner!==p&&(b.owner===this.hero||p===this.hero))this.resetStreak();
      this.cross=null;
      // An intended receiver can start winding up while the cross is in flight.
      p.crossPrep=b.crossing&&b.target===p?Math.min(.12,b.age):0;
      p.finishCut=null;
      b.crossing=false;
      this.receivePass(p);
      if(b.owner){b.owner.charge=0;b.owner.feint=null;b.owner.pendingKick=false}
      Object.assign(b,{owner:p,last:p,z:0,vx:0,vy:0,vz:0,age:0,target:null,opening:false,...clearShot()});
      p.hold=0;p.charge=0;p.immune=Math.max(.38,p.immune);p.dir=direction(p.team);
      if(p===this.hero||p.team===1)this.request=0;
      this.attach(p);
    }
    attach(p){
      const {H}=this;
      const b=this.ball,step=Math.sin(p.run)*Math.min(p.speed/34,3);
      const cut=p.feint?.lean||0;
      // Lead the dribble into a diagonal or vertical run. The feint has its own touch.
      const lateral=p.id&&!p.feint?p.vy/Math.max(55,p.speed,Math.abs(p.vy)):0;
      const reach=12+step;
      b.x=clamp(p.x+p.dir*(reach*(1-.27*lateral*lateral)+cut*4),1,W-1);
      b.y=clamp(p.y+1+reach*lateral+cut*(p.feint?.side||0)*9,1,H-1);
      b.z=p.id?p.z*.76+Math.abs(step*.6):13;
    }
    release(p,dx,dy,speed,vz){
      const b=this.ball,[ux,uy]=unit(dx,dy);
      if(p===this.hero)this.resetStreak();
      this.cross=null;
      Object.assign(b,{vx:speed*ux,vy:speed*uy,vz,age:0,owner:null,last:p,opening:false,originX:b.x,originY:b.y,originZ:b.z});
      p.kick=.25;p.wait=.28;p.dir=Math.sign(dx)||p.dir;p.charge=0;p.feint=null;p.pendingKick=false;
    }
    planCross(){
      const {M}=this;
      const carrier=this.ball.owner;
      if(!carrier?.id)return null;
      const s=carrier.team,side=Math.sign(carrier.y-M),gap=goalDistance(1-s,carrier.x);
      const early=this.rules>=8&&carrier!==this.hero&&this.clubs[s].tactics.attack==='wide';
      if(gap>470||Math.abs(carrier.y-M)<127)return null;
      const runs=new Map(),old=this.cross;
      const spots=[[94,41],[79,-52],[148,-8]].map(([d,lane])=>({x:s?d:W-d,y:M+side*lane}));
      const forwards=this.rosters[s].filter(q=>attacker(q)&&q!==carrier&&available(q));
      let receiver=null,best=-Infinity;
      // Give the two forwards separate lanes. A manual 1P always chooses their own run.
      for(const q of forwards){
        if(q!==this.hero){
          const last=old?.carrier===carrier&&old.side===side?old.runs.get(q):null;
          const value=spot=>Math.min(105,dist(spot,this.nearest(1-s,spot)))-.37*dist(q,spot)
            +(last&&last.y===spot.y?52:0)-(spot===spots[2]?20:0);
          const free=spots.filter(spot=>![...runs.values()].some(t=>t.y===spot.y)
            &&(!forwards.includes(this.hero)||dist(this.hero,spot)>50));
          if(free.length)runs.set(q,free.sort((a,b)=>value(b)-value(a))[0])
        }
        const depth=goalDistance(1-s,q.x);
        if(gap>(early?395:330)||depth>(early?285:245)||Math.abs(q.y-M)>110||dist(carrier,q)<78)continue;
        const score=Math.min(115,dist(q,this.nearest(1-s,q)))-Math.abs(depth-100)*.35
          -Math.abs(q.y-M)*.25+(old?.receiver===q?18:0);
        if(score>best){best=score;receiver=q}
      }
      return {carrier,side,runs,receiver}
    }
    pass(p,input=empty(),requested=null,play=null){
      const {H,M}=this;
      const dir=direction(p.team),b=this.ball;
      const cross=this.cross?.carrier===p?this.cross:null;
      if(!requested&&cross?.receiver&&input.x*dir>=0&&input.y*cross.side<=0)requested=cross.receiver;
      let choice=null,best=-Infinity;
      const [ax,ay]=unit(input.x||(!input.y?dir:0),input.y);
      for(const q of this.rosters[p.team]){
        if(!q.id||q===p||q.stun||(requested&&q!==requested))continue;
        const dx=q.x-p.x,dy=q.y-p.y,l=Math.hypot(dx,dy)||1;
        let score=(ax*dx+ay*dy)/l*215-Math.abs(l-185)*.4+dx*dir*.12;
        if(p!==this.hero&&!requested){
          // Prefer a free runner, with short outlets for defenders and the keeper.
          const room=dist(q,this.nearest(1-p.team,q));
          score+=Math.min(room,105)*1.12-Math.max(0,l-360)*.65;
          if(q.wait||l<54)score-=160;
          if(!p.id)score+=Math.abs(q.y-M)*.27;
          if(q===this.hero&&dx*dir>0)score+=23;
        }
        if(score>best){choice=q;best=score}
      }
      if(!choice)return false;
      const delivery=1+(p.profile.pass-70)*.004;
      const d=dist(choice,b),speed=clamp(237+d*.44,265,500)*delivery;
      // Use the same flight time for predicting the forward's run and launching the pass.
      const toHero=choice===this.hero;
      const arrival=clamp(d/((305+d*.36)*delivery),.09,1.33);
      const afterSprint=choice.dash?Math.max(0,arrival-choice.dash):0;
      const lead=toHero?arrival-afterSprint*(1-1/BOOST):.13;
      const crossing=cross?.receiver===choice&&play?.type!=='cutback',spot=crossing?cross.runs.get(choice):play?.spot;
      // Lead a cross into the runner's path, limited by what they can reach in flight.
      const progress=spot?Math.min(1,(choice.dash?104:66)*arrival/Math.max(1,dist(choice,spot))):0;
      const tx=clamp(choice.x+(spot?(spot.x-choice.x)*progress:choice.vx*lead),10,W-10);
      const ty=clamp(choice.y+(spot?(spot.y-choice.y)*progress:choice.vy*lead),7,H-7);
      const flight=toHero?arrival:clamp(Math.hypot(tx-b.x,ty-b.y)/speed,.08,1.33);
      const velocity=Math.hypot(tx-b.x,ty-b.y)*.09/(1-Math.exp(-.09*flight));
      // Float crosses to shin height. Keep short ground exchanges unchanged.
      const height=this.rules>=6&&crossing?7:3;
      this.release(p,tx-b.x,ty-b.y,velocity,Math.max(0,202*flight+(height-b.z)/flight));
      b.lofted=this.rules>=6&&(crossing||flight>=.24);
      b.volleyAim=null;
      b.target=choice;b.tx=tx;b.ty=ty;b.shot=false;b.magic=null;b.crossing=crossing;
      b.flight=flight;
      if(this.rules>=8){
        b.pattern=crossing?'cross':play?.type||null;
        this.lastPass={from:p,to:choice,type:b.pattern};
        this.attack=null;
        // After laying it off, break past the marker for a possible return.
        this.wall=!crossing&&p.id&&p.role!=='back'&&p.role!=='pivot'&&
          d<242&&play?.type!=='return'&&goalDistance(1-p.team,p.x)>140?
          {runner:p,receiver:choice,until:this.elapsed+flight+1.15}:null
      }
      if(choice===this.hero)this.request=0;
      this.notify('pass',p);
      if(crossing)this.notify('cross',p);
      return true
    }
    shotPressure(p){
      if(this.rules===1)return 0;
      const dir=direction(p.team);
      let space=1;
      for(const q of this.rosters[1-p.team]){
        if(!q.id||!q.profile.press||q.stun||q.wait||q.fooled||q.z>9)continue;
        const d=dist(p,q);
        if(d>=72)continue;
        // The shooter's body shields their kicking foot from a trailing player.
        const front=clamp(.68+.44*dir*(q.x-p.x)/Math.max(d,1),.24,1);
        const strength=.38+.0036*q.profile.press+.003*q.profile.defense;
        const challenge=ease((72-d)/56)*front*strength;
        space*=1-clamp(challenge,0,1)
      }
      return 1-space
    }
    volleyReady(){
      const b=this.ball;
      return b.lofted&&b.target===this.hero&&!b.owner&&available(this.hero)
    }
    volleyBonus(team,x,y){
      const {M}=this;
      if(this.rules<9)return 1;
      // Measure from contact to the centre of the goal. A wide position by the
      // end line is not necessarily close, and aiming at a corner costs nothing.
      const wide=Math.abs(y-M),range=Math.hypot(goalDistance(1-team,x),wide);
      const fade=(d,edge)=>(d-VOLLEY_FULL)/(edge-VOLLEY_FULL);
      return 1-ease(Math.max(fade(range,BOX.depth),fade(wide,BOX.halfWidth)))
    }
    tryVolley(p){
      const {M}=this;
      const b=this.ball;
      if(!b.lofted||b.target!==p||b.z<4||b.vz>0||p.slide||p.stun||p.z)return false;
      let aim=b.volleyAim;
      if(p===this.hero){
        if(aim===null)return false
      }else{
        // Only attack clear crosses near goal. Leave room for a called return.
        const gap=goalDistance(1-p.team,p.x);
        if(!b.crossing||!attacker(p)||gap>VOLLEY_FULL||Math.abs(p.y-M)>90||
          !p.team&&this.request>0||this.shotPressure(p)>=MARKED)return false;
        const keeper=this.rosters[1-p.team][0];
        aim=keeper.y+keeper.vy*.1>M?-1:1
      }
      this.receivePass(p);
      b.crossing=false;
      this.shoot(p,aim,false,true);
      return true
    }
    shoot(p,aim=0,magic=false,volley=false){
      const {M}=this;
      const b=this.ball,team=p.team,dir=direction(team),gx=team?0:W;
      const keeper=this.rosters[1-team][0];
      const y=aim?Math.sign(aim):keeper.y>M?-1:1;
      const shooting=p.profile.shot,pressure=this.shotPressure(p);
      let spread=5+(100-shooting)*.38+pressure*(80+(100-shooting)*.55);
      if(!volley&&this.rules>=4&&!team&&p!==this.hero&&p.hold>0&&p.hold<DRIVE){
        // Pressure already includes a rushed release. Only add the remaining
        // first-touch error, which is smaller when anticipating a cross.
        const hurry=(p.crossPrep?24:33)*clamp((DRIVE-p.hold)/.05,0,1);
        spread+=Math.max(0,hurry-pressure*65)
      }
      const target=M+y*(aim?45:33)*(1-.42*pressure)+(this.random()-.5)*spread;
      const charged=p.charge>=DRIVE;
      const name=magic?this.clubs[team].effect:null;
      const volleyBonus=volley?this.volleyBonus(team,b.x,b.y):0;
      const pace=volley?338+(460-338)*volleyBonus:charged?398:338;
      const baseSpeed=magic?({fire:505,curve:534,bolt:620,star:485}[name]):pace+(p.dash?37:0);
      const speed=baseSpeed*(1+(shooting-75)*.002)*(1-.24*pressure);
      const tier=magic?'special':volley?'volley':charged?'drive':'normal';
      const dribbles=p===this.hero?this.streak.count:0;
      const boost=(p.dash?1.2:1)+(dribbles>=3?STREAK_BOOST:0);
      const power=magic?100:volley?12+(58-12)*volleyBonus:charged?48:12;
      const force=power*(1+(shooting-98)*.004)*boost*(1-.44*pressure);
      p.dir=dir;
      // Strike at the real contact point, without a possession or immunity frame.
      if(volley)p.volley={dx:b.x-p.x,dy:b.y-p.y,z:b.z};
      else this.attach(p);
      const d=Math.hypot(target-b.y,gx-b.x),flight=Math.max(.06,d/speed);
      const vz=volley?clamp((11-b.z)/flight+202*flight,-90,85):clamp((16-b.z)/flight+202*flight,0,charged?94:155);
      this.release(p,gx-b.x,target-b.y,speed,vz);
      // Use goal-line depth for preparation time and actual placement for difficulty.
      // A cross-goal shot from the byline is still a close-range shot.
      const rangeFactor=this.rules===1?0:ease((Math.abs(gx-b.x)-175)/210);
      const corner=this.rules===1?0:ease((Math.abs(target-M)-30)/22);
      Object.assign(b,{...clearShot(),shot:true,magic:name,tier,force,dribbles,hits:0,struck:new Set(),pressure,rangeFactor,corner,volleyBonus,
        reaction:this.keeperReaction(keeper,p),
        target:null,flight,endY:target,progress:0,travel:1});
      this.sides[team].shots++;
      if(magic){
        this.sides[team].power=0;
        this.freeze=.27;this.notify('special',p)
      }else{
        if(volley)this.freeze=.15;
        this.gain(team,6);this.notify(volley?'volley':charged?'drive':'shot',p)
      }
    }
    keeperReaction(keeper,shooter){
      const skill=keeper.team?this.difficulty:1,b=this.ball;
      const dx=b.x-keeper.x,dy=b.y-keeper.y,length=Math.hypot(dx,dy)||1;
      const obscured=this.players.some(q=>{
        if(q===keeper||q===shooter||q.stun||q.slide)return false;
        const x=q.x-keeper.x,y=q.y-keeper.y;
        const along=(x*dx+y*dy)/length;
        return along>14&&along<length-10&&Math.abs(x*dy-y*dx)<length*13
      });
      return [.30,.22,.15][skill]+(obscured?.10:0)
    }
    tackle(p,input,lead=0){
      if(p.tackleCD||p.z||p.slide||p.stun)return;
      const b=this.ball,t=b.owner||b;
      let x=input.x,y=input.y;
      if(dist(t,p)<70||!(x||y)){x=b.x+t.vx*lead-p.x;y=b.y+t.vy*lead-p.y}
      const [ax,ay]=unit(x,y);p.dir=Math.sign(ax)||p.dir;
      p.slide=SLIDE;p.tackleCD=1.18+(65-p.profile.defense)*.008;p.vx=ax*207*PACE;p.vy=ay*207*PACE;
      this.notify('slide',p);
    }
    dash(p){
      if(p.sprintCD||p.dash||p.stun||p.slide)return;
      p.dash=SPRINT;this.notify('dash',p)
    }
    updateSprint(p,dt){
      if(p.dash>0){
        p.dash-=dt;
        if(p.dash<1e-9){p.dash=0;p.sprintCD=COOLDOWN}
      }else if(p.sprintCD>0){
        p.sprintCD-=dt;
        if(p.sprintCD<1e-9)p.sprintCD=0
      }
    }
    callForBall(){
      const b=this.ball,p=this.hero;
      if(b.owner===p){this.notify('already',p);return}
      if(!b.owner&&b.target===p){this.notify('incoming',p);return}
      if((b.owner||b.target)?.team!==0){this.notify('unavailable',p);return}
      this.request=CALL_TIME;this.notify('call',p)
    }
    feint(p,k=empty()){
      const {H}=this;
      if(this.ball.owner!==p||!p.id||p.stun||p.feint||!p.feints||p.slide||p.charge)return false;
      const dir=direction(p.team),back=k.x*dir<-.5&&Math.abs(k.y)<.5;
      const space=side=>{
        const point={x:p.x+dir*34,y:p.y+side*48};
        const edge=Math.min(point.y,H-point.y);
        return Math.min(dist(this.nearest(1-p.team,point),point),edge*1.7)
      };
      let side=back?0:Math.sign(k.y)||(space(-1)>space(1)?-1:1);
      if(p.y+side*42<5||p.y+side*42>H-5)side=-side;
      p.feint={time:0,side,lean:0};p.dir=dir;
      if(p.feints===FEINT_MAX)p.feintCD=FEINT_CD;
      p.feints--;
      this.notify('feint',p);
      // Only one approaching defender can buy the dummy. No invulnerability window.
      const q=this.nearest(1-p.team,p),range=dist(q,p);
      if(q!==this.hero&&available(q)&&range>=26&&range<=92&&(q.x-p.x)*dir>5){
        const skill=q.team?this.difficulty:1;
        const deception=(p.profile.dribble-q.profile.defense)*.0025;
        if(this.random()<clamp([.96,.81,.57][skill]+deception,.1,.98)){
          q.fooled=.51;q.wrongX=dir*(side?-.48:-1);q.wrongY=side?-side*.87:0;
          this.notify('fooled',q)
        }else{
          q.read=.4;this.notify('read',q)
        }
      }
      return true
    }
    rechargeFeint(p,dt){
      if(p.feints===FEINT_MAX)return;
      p.feintCD-=dt;
      if(p.feintCD<=1e-9){
        p.feints++;
        p.feintCD=p.feints<FEINT_MAX?FEINT_CD:0
      }
    }
    moveFeint(p,dt){
      const f=p.feint,dir=direction(p.team);
      // A short plant in the false direction followed by the actual cut.
      const offset=t=>{
        const plant=ease(t/.12),cut=ease((t-.12)/(FEINT-.12));
        return f.side?[dir*(5*plant+25*cut),f.side*(-8*plant+51*cut)]:[dir*(10*plant-52*cut),0]
      };
      const from=offset(f.time);
      f.time=Math.min(FEINT,f.time+dt);
      const to=offset(f.time);
      p.vx=(to[0]-from[0])/dt;p.vy=(to[1]-from[1])/dt;
      f.lean=Math.sin(f.time/FEINT*Math.PI*2);
      if(f.time>=FEINT-1e-8)p.feint=null
    }
    human(p,k,dt){
      const b=this.ball;
      if(p.stun||p.slide)return empty();
      if(k.dash)this.dash(p);
      if(k.feint){
        if(b.owner!==p)this.notify('needBall',p);
        else if(!p.feints)this.notify('emptyFeint',p);
        else this.feint(p,k)
      }
      if(p.feint){
        if(k.shoot)p.pendingKick=true;
        return empty()
      }
      if(p===b.owner){
        if(k.pass)this.pass(p,k);
        else if(k.shoot||p.pendingKick||p.charge>0){
          p.pendingKick=false;
          if(k.held)p.charge+=dt;
          const ready=this.sides[p.team].power>=100&&p.charge>=SPECIAL;
          if(!k.held||ready||p.charge>=.79)this.shoot(p,k.y,ready)
        }
      }else if(this.rules>=6&&b.target===p&&!b.owner){
        // Buffer a tap on this pass only. A missed reception must never turn into a slide.
        if(k.shoot||k.held&&b.volleyAim===null)b.volleyAim=k.y||0;
        else if(k.held&&k.y)b.volleyAim=k.y
      }else if(k.shoot&&!this.block&&b.owner?.team!==p.team){
        if(!b.owner&&!b.shot&&dist(p,b)<29&&Math.abs(p.z-b.z)<22){this.possess(p);this.shoot(p,k.y)}
        else if(!p.z)this.tackle(p,k)
      }
      return {x:k.x,y:k.y}
    }
    // A late deficit raises risk tolerance. Never change physical player ratings.
    urgency(s){
      return this.time>this.duration*.25?0:Math.sign(this.sides[1-s].goals-this.sides[s].goals)
    }
    planAttack(){
      const {H,M}=this;
      const b=this.ball,p=b.owner||b.target,old=this.attack;
      if(!p?.id)return null;
      const s=p.team,risk=this.urgency(s);
      const counter=this.transition?.team===s&&this.elapsed<this.transition.until;
      if(old?.carrier===p&&old.next>this.elapsed&&old.risk===risk&&old.counter===counter)return old;
      const style=this.clubs[s].tactics.attack;
      const x=b.owner?p.x:b.tx,y=b.owner?p.y:b.ty;
      const depth=goalDistance(s,x),side=Math.sign(y-M)||Math.sign(p.lane)||direction(s);
      const runs=new Map(),fast=counter&&risk>=0||style==='direct'||risk>0;
      const add=(q,type,d,lane,sprint=false)=>{
        const u=clamp(d,80,W-62);
        runs.set(q,{type,x:s?W-u:u,y:clamp(M+lane,34,H-34),sprint})
      };
      const runners=this.rosters[s].filter(q=>q!==p&&q!==this.hero&&q.id&&!q.stun&&!q.slide);
      const wall=this.wall?.receiver===p&&this.elapsed<this.wall.until?this.wall.runner:null;
      // Give one forward the channel and another a different passing angle.
      const forwards=runners.filter(q=>q.role==='forward'&&q!==wall);
      const near=forwards.length>1?forwards.find(q=>q.lane*side>0):null;
      for(const q of runners){
        const lane=Math.sign(q.lane);
        if(q===wall){
          add(q,'wall',Math.max(depth+96,goalDistance(s,q.x)+95),lane*69,true);
        }else if(q.role==='pivot'){
          // Stay available diagonally behind either wing. Only join a settled
          // attack at the edge of the box when both centre-backs are in place.
          const late=depth>W-380&&Math.abs(y-M)>110&&!counter&&risk>=0&&
            (risk>0||style==='link'||style==='direct')&&
            this.rosters[s].filter(t=>t.role==='back'&&available(t)&&goalDistance(s,t.x)<depth-300).length===2;
          const outlet=clamp(depth-147+risk*52,Math.min(depth+126,W*.25),W*.69+risk*52);
          add(q,late?'trail':'outlet',late?W-238:outlet,
            late?-side*24:clamp((y-M)*.44,-97,97)-(Math.abs(y-M)<70?side*58:0),late)
        }else if(q.role==='wing'){
          const overlap=lane===side&&depth>W*.36&&depth<W-195&&Math.abs(y-M)<170&&
            (style==='wide'||style==='dribble'||fast);
          const inside=depth>W-444&&lane!==side;
          const lead=overlap?145:inside||fast?176:style==='link'?75:115;
          add(q,overlap?'overlap':inside?'channel':'wide',Math.max(W*.39,depth+lead),
            lane*(inside?85:style==='link'?157:205),overlap||inside||fast)
        }else if(q.role==='mid'&&this.rules>=10){
          const cut=depth>W-295;
          // Run inside a wing carrying the ball, or take over the open lane
          // when that winger cuts in.
          const outside=Math.abs(y-M)<110&&p.role==='wing'&&depth>W*.36&&!cut&&
            (style==='wide'||fast);
          const offset=cut?side*57:outside?side*198:Math.abs(y-M)>110?side*65:-side*83;
          add(q,cut?'cutback':outside?'overlap':'support',cut?W-175:
            outside?depth+126:depth+(attacker(p)?-58:86),offset,outside||fast&&!cut)
        }else if(q.role==='forward'){
          const show=!fast&&style!=='wide'&&(q===near||p===this.hero&&style==='link'&&depth<W-350);
          const lead=show?82:fast?214:165;
          let offset=show?(y-M)*.6+lane*47:lane*(style==='wide'?52:95);
          if(this.rules>=10)offset=show?(y-M)*.36:-side*24;
          if(this.hero&&s===0&&Math.abs(this.hero.y-M-offset)<66)offset=this.hero.y>M?-81:81;
          add(q,show?'check':'channel',Math.max(W*.41,depth+lead),offset,!show&&fast&&q!==near)
        }else if(q.role==='mid'){
          const overlap=lane===side&&depth>W*.36&&depth<W-195&&
            Math.abs(y-M)<170&&(style==='wide'||style==='dribble'||fast);
          if(overlap)add(q,'overlap',depth+145,lane*195,true);
          else if(lane!==side&&(style==='switch'||style==='wide'||fast))
            add(q,'wide',Math.min(W-177,depth+(style==='wide'?135:style==='switch'?72:-50)),lane*194,style==='wide');
          else{
            // Arrive behind the ball for a cutback, or form a triangle in midfield.
            const cut=depth>W-295;
            add(q,cut?'cutback':'support',cut?W-177:depth-(style==='link'?62:105),
              cut?lane*62:lane*(style==='link'?105:148)+(y-M)*.19)
          }
        }else if(q.role==='back'&&depth>W*.42){
          add(q,'balance',Math.min(W*.45,depth-280)+risk*48-(q.back.style==='sweeper'?97:0),lane*89)
        }
      }
      return {carrier:p,runs,risk,counter,style,wall,next:this.elapsed+.32}
    }
    // Score the actual passing corridor, including defenders moving across it.
    // On long balls it is the landing zone, not the high part of the arc, that matters.
    passRisk(p,target){
      const dx=target.x-p.x,dy=target.y-p.y,len=Math.hypot(dx,dy)||1;
      let danger=0;
      for(const q of this.rosters[1-p.team]){
        if(q.stun||q.wait||q.fooled)continue;
        const t=clamp(((q.x-p.x)*dx+(q.y-p.y)*dy)/(len*len),0,1);
        if(t<.06)continue;
        const lead=Math.min(.31,len*t/375);
        const miss=Math.hypot(q.x+q.vx*lead-p.x-t*dx,q.y+q.vy*lead-p.y-t*dy);
        const air=len>235&&t>.17&&t<.78;
        danger=Math.max(danger,clamp(1-miss/(25+lead*64),0,1)*(air?.23:1))
      }
      return danger
    }
    choosePass(p,close){
      const {M}=this;
      const plan=this.attack;
      if(!plan||plan.carrier!==p)return null;
      const {style,counter,risk,runs}=plan,s=p.team,dir=direction(s);
      const gap=goalDistance(1-s,p.x),pressed=close<85;
      let best=null;
      for(const q of this.rosters[s]){
        if(q===p||!available(q)||q.feint||q.fooled)continue;
        const d=dist(p,q);
        if(d<54||d>535)continue;
        const run=runs.get(q),forward=dir*(q.x-p.x);
        const switching=(q.y-M)*(p.y-M)<0&&Math.abs(q.y-p.y)>208;
        const cutback=gap<208&&Math.abs(p.y-M)>103&&forward<0&&forward>-145&&Math.abs(q.y-M)<89;
        const through=forward>35&&run&&['channel','overlap'].includes(run.type);
        const returning=plan.wall===q&&forward>0&&(q!==this.hero||q.vx>35);
        const type=returning?'return':cutback?'cutback':
          switching?'switch':through?'through':forward< -35?'reset':'short';
        const spot=run&&['return','through','switch','cutback'].includes(type)?run:null;
        const lead=spot?Math.min(1,d*.18/Math.max(1,dist(q,spot))):0;
        const target={x:q.x+(spot?(spot.x-q.x)*lead:q.vx*.17),y:q.y+(spot?(spot.y-q.y)*lead:q.vy*.17)};
        const room=Math.min(115,dist(target,this.nearest(1-s,target)));
        const danger=this.passRisk(p,target);
        const progress=(target.x-p.x)*dir;
        let score=clamp(progress*.32,-38,75)+room*.48-105*danger-Math.max(0,d-245)*.25;
        if(type==='return')score+=style==='link'?56:31;
        if(type==='cutback')score+=88;
        if(type==='through')score+=style==='direct'||counter?25:0;
        if(!counter&&style!=='direct'&&style!=='switch')score-=Math.max(0,d-195)*.13;
        if(type==='switch'){
          // Don't reverse a switch straight back to a crowded flank.
          if(this.lastPass?.type==='switch'&&(progress<96||this.rules>=10&&forward<96))continue;
          if(room<60||!pressed&&progress<34)score-=62;
          else score+=style==='switch'?44:pressed?12:-12
        }
        if(type!=='return'&&this.lastPass?.from===q&&this.lastPass.to===p&&p.hold<1.35)score-=55;
        if(style==='wide'&&(q.role==='mid'||q.role==='wing')&&Math.abs(q.y-M)>127&&Math.abs(p.y-M)<120)score+=61;
        if(q.role==='pivot'&&pressed&&room>60&&danger<.32)score+=31;
        if(p.role==='pivot'&&danger<.35&&room>57){
          if(q.role==='wing'&&progress>0)score+=23;
          if(this.lastPass?.to===p&&(this.lastPass.from.y-M)*(target.y-M)<0)score+=31
        }
        if(style==='link'&&d<220)score+=21;
        if(q===this.hero)score+=q.dash||q.vx>50?24:q.speed<10?-20:3;
        if(progress<0&&!cutback)score+=pressed?19:-23;
        if(counter||risk>0)score+=clamp(progress*.14,-21,25);
        if(!best||score>best.score)best={q,score,spot,type}
      }
      if(!best)return null;
      const wideRun=style==='wide'&&Math.abs(p.y-M)>112&&gap<575&&gap>145;
      const carry=clamp((close-35)*.58,0,56)+(style==='dribble'?21:wideRun?32:0);
      const threshold=43+(p.role==='pivot'?carry*.35:carry)+(p.profile.dribble-p.profile.pass)*.4+this.random()*21-
        Math.min(28,p.hold*14)+(risk<0?-12:0);
      return best.score>threshold?best:null
    }
    shootingRange(p,plan,power){
      const {M}=this;
      // Judge the angle and pressure before committing to a long shot. A
      // side-on finish from the byline is often better played back inside.
      const angle=Math.max(0,Math.abs(p.y-M)-60);
      const range=221+(p.profile.shot-75)*1.1+(power?86:0)+plan.risk*32;
      return Math.max(128,range-angle*.58-this.shotPressure(p)*113)
    }
    carryRoute(p,guard,close){
      const {H,M}=this;
      const plan=this.attack,dir=direction(p.team);
      // Commit to a route long enough to actually get around a marker.
      if(plan.route&&plan.route.until>this.elapsed)return plan.route;
      const gap=goalDistance(1-p.team,p.x),side=Math.sign(p.y-M)||Math.sign(p.lane);
      const wide=(p.role==='mid'||p.role==='wing')&&(plan.style==='wide'||Math.abs(p.y-M)>137&&gap<600)&&gap>138;
      const target=wide?side*185:gap<260?0:p.lane*.45;
      let best=-Infinity;
      for(const offset of [0,-56,56,-102,102]){
        const x=p.x+dir*83,y=clamp(p.y+offset,26,H-26);
        const space=Math.min(112,dist(this.nearest(1-p.team,{x,y}),{x,y}));
        const dodge=close<95&&dir*(guard.x-p.x)>0?Math.sign((y-p.y)*(p.y-guard.y))*12:0;
        const score=space*.54-Math.abs(y-M-target)*(gap<150 ? .74 : .38)-Math.abs(offset)*.29+dodge;
        if(score>best){best=score;plan.route={x,y,until:this.elapsed+.29}}
      }
      return plan.route
    }
    // Unassigned backs protect their own lanes. Away from goal they can hold
    // their current depth briefly and move sideways first after losing the ball.
    backZone(p,depth,y,transition){
      const {M}=this;
      if(p.role==='pivot'){
        const d=clamp(depth-140,123,W*.44);
        return {type:'shield',x:p.team?W-d:d,y:M+clamp((y-M)*.45,-83,83)}
      }
      const side=Math.sign(p.lane),flank=side*(y-M),style=p.back.style;
      const wide=style==='wide'||style==='marker';
      const width=wide?clamp(119+flank*.37,62,203):clamp(43+flank*.22,20,78);
      const step=wide?(style==='wide'?70:42)+clamp(flank*.32,-50,56):style==='stopper'?49:-20;
      let d=clamp(depth*.46-62+step,wide?83:51,W*.42);
      if(transition){
        const start=transition.at[p.id],age=this.elapsed-transition.time;
        if(start>d&&start<depth-85)d+=(start-d)*(1-ease((age-p.back.hold)/.65))
      }
      return {type:'zone',x:p.team?W-d:d,y:M+side*width}
    }
    planDefense(s){
      const {H,M}=this;
      const b=this.ball,opponent=b.owner||b.target;
      if(!opponent?.id||opponent.team===s)return null;
      const dir=direction(s),skill=s?this.difficulty:1;
      const x=b.owner?opponent.x:b.tx,y=b.owner?opponent.y:b.ty;
      const depth=goalDistance(s,x),closing=b.owner?Math.max(0,-dir*opponent.vx):0;
      const previous=this.defense[s];
      const transition=previous?.transition||{time:this.elapsed,at:this.rosters[s].map(p=>goalDistance(s,p.x))};
      const free=this.rosters[s].filter(p=>p!==this.hero&&available(p)&&p.profile.press>0&&!p.fooled);
      const recovery=b.owner?0:Math.max(0,b.flight-b.age)*125;
      const backs=free.filter(p=>p.role==='back'||p.back&&
        goalDistance(s,p.x)<Math.min(p.role==='wing'?W*.32:W/2,depth+22+recovery));
      if(!backs.length)return null;
      const predicted={x:x-dir*closing*.35,y:y+(b.owner?opponent.vy*.32:0)};
      const urgent=depth<BOX.depth+74+skill*26+closing*.33;
      const wide=Math.abs(predicted.y-M)>100;
      const cost=p=>{
        // Prefer a defender facing the run, and hand off if that defender is beaten.
        const behind=(p.x-x)*dir;
        const beaten=behind>10&&closing>20?Math.min(200,behind*2+45):0;
        const continuity=!beaten&&previous?.front===p&&previous.opponent===opponent?32:0;
        const flank=Math.abs(p.lane)>H*.25;
        const fit=p.role==='pivot'?(wide?-37:52):flank===wide?26:0;
        return dist(p,predicted)+beaten+(p.tackleCD?27:0)-continuity-fit-p.back.press-(p.profile.press-65)*.55
      };
      const front=backs.sort((a,b)=>cost(a)-cost(b))[0];
      const chaseCost=p=>dist(p,predicted)-p.profile.press*.8-(previous?.chaser===p&&previous.opponent===opponent?24:0);
      const chaser=free.filter(p=>!backs.includes(p)&&p.role!=='pivot').sort((a,b)=>chaseCost(a)-chaseCost(b))[0];
      const guarded=chaser&&dist(chaser,predicted)<138&&(chaser.x-x)*dir<12;
      const committed=previous?.press===front&&previous.opponent===opponent;
      const scheme=this.rules>=8?this.clubs[s].tactics.defense:null;
      const risk=scheme?this.urgency(s):0;
      const chase=scheme==='high'||risk>0;
      const reach=front.back.step+(front.profile.press-65)*.8+skill*16+closing*.35+(committed?52:0)+
        (chase?45:scheme==='trap'&&wide?24:0)+risk*24;
      const gap=dist(front,predicted);
      // Only leave the line early for an exposed dribbler or a ball in reach.
      const counter=b.owner&&closing>(previous?.counter&&previous.opponent===opponent?18:38)&&(!chaser||(chaser.x-x)*dir>12);
      const trigger=(counter?575+skill*22:380+skill*20)+(chase?122:0)+risk*55;
      const stepIn=front.role==='pivot'&&!wide&&!guarded&&depth<W*.51&&gap<reach;
      const protectCentre=front.role==='pivot'&&wide&&!chase&&gap>103&&chaser;
      const engage=urgent||stepIn||gap<68||!protectCentre&&gap<reach&&(committed&&depth<640||!guarded&&depth<trigger);
      const press=engage||!chaser?front:chaser;
      let support=urgent&&chaser&&dist(chaser,predicted)<115?chaser:null;
      const jobs=new Map();
      // When midfield is already closing, a back blocks the route through them.
      if(press!==front){
        if(front.role==='pivot')jobs.set(front,this.backZone(front,depth,predicted.y));
        else{
          const step=counter?depth*.50+100:depth*.39+27;
          const d=clamp(Math.max(step,transition.at[front.id]),76,Math.min(W*.34,depth-100));
          const lane=predicted.y*.70+M*.30+front.lane*.22;
          jobs.set(front,{type:'screen',x:s?W-d:d,y:clamp(lane,30,H-30)})
        }
      }
      const coverDepth=clamp(depth*.42-22-closing*.17+risk*30,42,W*.36);
      const coverPoint={
        type:'cover',x:s?W-coverDepth:coverDepth,
        y:M+clamp((predicted.y-M)*.36,-POST,POST)
      };
      if(scheme&&depth<510){
        // The keeper tracks the near post. The spare back protects the diagonal
        // towards the far corner rather than duplicating that coverage.
        const farPost=clamp((M-predicted.y)*.71,-45,45);
        coverPoint.y=M+farPost+(predicted.y-M-farPost)*clamp(coverDepth/Math.max(1,depth),0,.56)
      }
      const coverCost=p=>dist(p,coverPoint)-(p.back.style==='sweeper'?48:0)-(previous?.cover===p?32:0)+(p.role==='pivot'?95:0);
      const cover=backs.slice(1).sort((a,b)=>coverCost(a)-coverCost(b))[0];
      if(cover)jobs.set(cover,coverPoint);

      // A second defender closes a different exit. Protect the centre-backs'
      // cover and never pull 1P out of the user's run.
      if(scheme&&b.owner&&!urgent&&depth<W*.79){
        const trap=wide&&scheme==='trap';
        const lost=this.transition?.team===1-s&&this.transition.until-this.elapsed>1.25;
        const helper=free.filter(q=>q!==press&&!jobs.has(q)&&q.role!=='back'&&q.role!=='pivot'&&
          (attacker(q)||trap||lost)).sort((a,b)=>dist(a,predicted)-dist(b,predicted))[0];
        if(helper&&dist(helper,predicted)<(trap?201:chase?186:138)){
          if(trap||chase&&lost)support=helper;
          else{
            let outlet=null,value=Infinity;
            for(const q of this.rosters[1-s]){
              if(!q.id||q===opponent||q.stun||dist(q,opponent)>350)continue;
              const cost=dist(helper,q)+dist(opponent,q)*.32+dir*(q.x-x)*.4;
              if(cost<value){value=cost;outlet=q}
            }
            if(outlet){
              const f=clamp(92/Math.max(1,dist(opponent,outlet)),.24,.76);
              jobs.set(helper,{type:'cut',x:x+(outlet.x-x)*f,y:y+(outlet.y-y)*f})
            }
          }
        }
      }

      // Pick up runs early, especially a sprint behind the weak side.
      const markers=free.filter(p=>p!==press&&!jobs.has(p)&&p!==support&&p.role!=='forward');
      const danger=q=>goalDistance(s,q.x)+Math.abs(q.y-M)*.45+q.vx*dir*.34;
      const limit=clamp(coverDepth+(scheme==='mark'?307:203),BOX.depth+164,W*.46);
      const runners=this.rosters[1-s].filter(q=>q.id&&q!==opponent&&!q.stun&&goalDistance(s,q.x+q.vx*.38)<limit)
        .sort((a,b)=>danger(a)-danger(b));
      for(const runner of runners.slice(0,3)){
        const point={
          type:'mark',
          x:clamp(runner.x+runner.vx*.22-dir*(scheme==='mark'?12:20),20,W-20),
          y:clamp(runner.y+runner.vy*.22+clamp((y-runner.y)*.12,scheme==='mark'?-10:-22,scheme==='mark'?10:22),10,H-10)
        };
        let best=null,score=scheme==='mark'?333:255;
        for(const p of markers){
          if(p.role==='pivot'&&Math.abs(point.y-M)>132||p.role==='wing'&&!backs.includes(p))continue;
          const distance=dist(p,point)-(previous?.jobs.get(p)?.runner===runner?36:0)-(p.back?.mark||0);
          if(distance<score){best=p;score=distance}
        }
        if(best){
          jobs.set(best,{...point,runner});
          markers.splice(markers.indexOf(best),1)
        }
      }
      for(const p of backs){
        if(p!==press&&p!==support&&!jobs.has(p))jobs.set(p,this.backZone(p,depth,predicted.y,transition))
      }
      const intercept=scheme&&!b.owner&&press.back?this.readPass(press,skill):null;
      return {opponent,press,front,cover,support,jobs,urgent,transition,chaser,counter,scheme,chase,intercept}
    }
    readPass(p,skill){
      // Move only to a point that can be reached before the ball and where
      // the pass will be low enough to intercept. Contact is still physical.
      const b=this.ball,left=b.flight-b.age;
      if(left<.08||p.tackleCD||b.age<.12-skill*.035)return null;
      const speed=PACE*(66+p.profile.pace*.5+(skill-1)*8)*(p.dash||!p.sprintCD?BOOST:1);
      for(let t=.06;t<left;t+=.045){
        if(b.z+b.vz*t-202*t*t>12+(p.profile.defense-60)*.075)continue;
        const travel=(1-Math.exp(-.09*t))/.09;
        const x=b.x+b.vx*travel,y=b.y+b.vy*travel;
        if(Math.hypot(p.x-x,p.y-y)<speed*(t-.045)+11)return {x,y}
      }
      return null
    }
    closeDown(p,carrier,skill,urgent,go){
      const {H,M}=this;
      const dx=carrier.x-p.x,dy=carrier.y-p.y,range=Math.hypot(dx,dy)||1;
      const away=(dx*carrier.vx+dy*carrier.vy)/range;
      const lead=clamp((range-14)/Math.max(90,155-away),0,urgent ? .28+skill*.075 : .16);
      const x=carrier.x+carrier.vx*lead;
      // Approach a wide player from the inside, then close the final few steps.
      const flank=p.back&&Math.abs(p.lane)>H*.25&&Math.abs(carrier.y-M)>90;
      let y=carrier.y+carrier.vy*lead-(flank?Math.sign(carrier.y-M)*clamp((range-36)*.22,0,27):0);
      const plan=this.defense[p.team];
      if(plan?.scheme&&range>38){
        if(p.role==='pivot'&&!urgent&&!plan.chase&&range>77){
          // Delay the dribble while the midfield recovers on the far side.
          return go(x-direction(p.team)*33,y+(M-y)*.27)
        }else if(p===plan.support){
          // Close from the other shoulder, leaving the first defender the tackle.
          const side=Math.sign(carrier.y-plan.press.y)||Math.sign(p.y-carrier.y)||1;
          y+=side*clamp((range-38)*.48,0,37);
          if(range>82)this.dash(p)
        }else if(!urgent&&plan.chase&&range<328&&carrier.immune<.5)this.dash(p);
        else if(!urgent&&plan.scheme==='zone'&&range<117&&
          (carrier.x-p.x)*direction(p.team)>0&&!carrier.dash&&carrier.speed<62&&carrier.hold<.78){
          // Contain a slow dribbler, but step in as soon as they accelerate.
          return go(x-direction(p.team)*39,y+(M-y)*.10)
        }
      }
      if(urgent&&range>60&&range<320&&(skill>0||carrier.dash||range>135))this.dash(p);
      if(!urgent&&range>125&&range<252&&skill>=1&&goalDistance(p.team,carrier.x)<W/2)this.dash(p);
      // A trailing player needs to get level first. Pick the nearer shoulder
      // and run around the carrier instead of sliding through their back.
      const ball=this.ball;
      if(range<78&&screened(carrier,p,ball)){
        const side=carrier.y<30?1:carrier.y>H-30?-1:Math.sign(p.y-carrier.y)||Math.sign(p.lane);
        if(range>23&&carrier.speed>55&&goalDistance(p.team,carrier.x)<W/2)this.dash(p);
        return go(clamp(x+carrier.dir*17,8,W-8),clamp(y+side*17,4,H-4))
      }
      if(range<53&&!p.tackleCD&&!p.decision&&carrier.immune<.12){
        const t=clamp((range-17)/Math.max(70,145-away),.055,.25);
        const reachable=Math.hypot(ball.x-p.x+carrier.vx*t,ball.y-p.y+carrier.vy*t)<bootLength(p)+TOUCH+137*t;
        if(reachable){
          const exposed=carrier.dash>0||carrier.charge>.12;
          const chance=urgent ? .53+skill*.16+(exposed ? .12 : 0) : .22+skill*.21;
          p.decision=urgent ? .17 : .33;
          if(this.random()<chance+(p.back?.tackle||0)+(p.profile.press-65)*.004)this.tackle(p,empty(),t*(.52+skill*.18))
        }
      }
      return go(clamp(x,8,W-8),clamp(y,4,H-4))
    }
    // Compare the two shooting lanes from the ball, including the keeper's momentum.
    finishingLane(){
      const {M}=this;
      const b=this.ball,rivals=this.rosters[1],keeper=rivals[0];
      const dx=W-b.x;
      const lane=side=>{
        const dy=M+side*45-b.y;
        const clearance=q=>{
          const x=q.x-b.x,y=q.y-b.y+q.vy*clamp(x/390,0,.12);
          const t=clamp((dx*x+dy*y)/(dx*dx+dy*dy),0,1);
          return Math.hypot(x-t*dx,y-t*dy)
        };
        const room=keeper.wait||keeper.stun?60:clearance(keeper);
        let score=Math.min(room,50);
        for(const q of rivals){
          if(!q.id||q.stun||q.wait||q.x<b.x)continue;
          score-=Math.max(0,18-clearance(q))
        }
        return {room,score}
      };
      const top=lane(-1),bottom=lane(1);
      return {aim:top.score>bottom.score?-1:1,blocked:Math.max(top.room,bottom.room)<11}
    }
    finishInBox(p,gap,guard,close){
      const keeper=this.rosters[1][0],b=this.ball;
      const delay=clamp((96-p.profile.shot)*.0013,0,.05);
      const urgent=gap<110||dist(b,keeper)<65;
      const readyAt=(p.crossPrep ? .12 : urgent ? .17 : DRIVE)+delay;
      if(!p.finishCut&&p.hold<readyAt)return null;
      const lane=this.finishingLane();
      // Take at most one lateral touch before finishing. Normal tackles still apply.
      if(!p.finishCut){
        if(close<37&&this.shotPressure(p)>.55){
          const side=Math.sign(p.y-guard.y-guard.vy*.055)||lane.aim;
          p.finishCut={side,until:p.hold+.075}
        }else if(lane.blocked&&dist(b,keeper)<26&&close>32){
          const side=Math.sign(b.y-keeper.y-keeper.vy*.1)||lane.aim;
          p.finishCut={side,until:p.hold+.125}
        }
      }
      if(p.finishCut&&p.hold<p.finishCut.until)return {x:0,y:p.finishCut.side};
      const special=gap>=130&&this.sides[0].power>=100&&p.hold>=SPECIAL;
      if(!special&&p.hold+p.crossPrep>=DRIVE)p.charge=DRIVE;
      this.shoot(p,lane.aim,special);
      return empty()
    }
    cpu(p,dt){
      const {H,M}=this;
      const b=this.ball,s=p.team,dir=direction(s),held=b.owner;
      const skill=this.sides[s].human?1:this.difficulty;
      if(p.feint)return empty();
      if(p.fooled)return {x:p.wrongX,y:p.wrongY};
      const go=(x,y,easeDistance=9)=>{
        const dx=x-p.x,dy=y-p.y,r=Math.max(easeDistance,Math.hypot(dx,dy));
        return {x:dx/r,y:dy/r}
      };
      if(held===p&&!s&&this.request>0&&p.hold>.075&&!this.hero.stun&&!this.hero.wait){
        // Read the winger's initial run when sprint and call arrive on the same tick.
        if(b.opening&&CALL_TIME-this.request<.11)return empty();
        if(this.pass(p,empty(),this.hero))return empty()
      }
      if(!p.id){
        if(held===p){if(p.hold>.68)this.pass(p);return empty()}
        if(p.wait||p.dive)return empty();
        const attack=(b.x-W/2)*dir+W/2;
        const incoming=b.shot&&b.vx*dir<0;
        if(incoming&&b.age<b.reaction)return empty();
        const read=incoming&&b.magic?b.rangeFactor:0;
        const danger=incoming&&attack<172+read*116;
        let target=danger?b.y+b.vy*clamp(attack/Math.abs(b.vx),0,.18):b.y;
        // With time to read a bending shot, cover its finish instead of chasing the bend.
        if(read&&danger)target+=(b.endY-target)*read*(.9-.22*b.corner);
        const setting=this.rules>=8&&!incoming&&attack<400;
        const y=M+clamp((target-M)*(danger ? .98 : setting ? .39 : .63),-POST+7,POST-7);
        if(danger&&Math.abs(y-p.y)>34)this.dash(p);
        let x=attack<104&&!b.shot&&Math.abs(b.y-M)<65?clamp(attack-13,16,63):21;
        if(setting&&held&&held.team!==s&&attack<210&&attack>=104&&Math.abs(b.y-M)<99){
          const cover=this.rosters[s].some(q=>q.id&&!q.stun&&goalDistance(s,q.x)<attack-18&&Math.abs(q.y-b.y)<51);
          if(!cover)x+=clamp((210-attack)*.34,0,30)
        }
        return go(s?W-x:x,y)
      }
      if(held===p){
        const goal=s?0:W,gap=Math.abs(goal-p.x);
        const guard=this.nearest(1-s,p),close=dist(p,guard);
        const plan=this.attack?.carrier===p?this.attack:null;
        if(this.cross?.receiver&&p.hold>.32){
          const target=this.cross.receiver;
          const behind=target.role==='wing'&&(p.x-target.x)*dir>35;
          if(plan&&gap<208&&(behind||dist(target,this.nearest(1-s,target))<57)){
            const play=this.choosePass(p,close);
            if(play?.type==='cutback'&&this.pass(p,empty(),play.q,play))return empty()
          }
          if(this.pass(p,empty(),target))return empty()
        }
        const teammate=this.rules>=4&&!s;
        const central=Math.abs(p.y-M)<BOX.halfWidth*.78;
        if(teammate&&(p.finishCut||central&&(gap<BOX.depth||p.crossPrep&&gap<245))){
          const finish=this.finishInBox(p,gap,guard,close);
          if(finish)return finish;
          return go(Math.max(p.x,Math.min(W-20,p.x+68)),M+.54*p.lane)
        }
        // Keep an open flank long enough for a forward to reach the box.
        const wing=p.role==='mid'&&Math.abs(p.y-M)>112&&gap<700&&gap>115;
        const pressed=close<62&&gap<BOX.depth+178;
        const early=plan&&(plan.wall||close<66)&&gap>250;
        const prepare=plan&&b.opening ? .54 : early ? .17 : pressed ? .26 : .38;
        if(p.hold>prepare&&p.decision<=(pressed&&close<39 ? .07 : 0)){
          p.decision=(pressed ? .10 : .20)+this.random()*.12;
          const power=this.sides[s].power>=100&&p.hold>=SPECIAL;
          // A forward under pressure can get the shot away before the stepping back arrives.
          const extra=guard.back?(power?159:107):(power?76:43);
          const shootEarly=pressed&&central&&gap<BOX.depth+extra+skill*11;
          const lateShot=p.role==='pivot'&&power&&central&&gap<260&&close>76;
          const opportunity=lateShot||gap<148+skill*26+(p.profile.shot-70)*.85||shootEarly||(gap<236&&close<39)||
            (teammate&&central&&power&&gap<310);
          if(opportunity&&(!plan||gap<this.shootingRange(p,plan,power))){
            const aim=this.random()<.35+skill*.21?(this.rosters[1-s][0].y>M?-1:1):0;
            // Keep the old pressure and distance gates for archived matches.
            const quickDrive=this.rules>=3&&this.sides[s].human&&p.hold>=DRIVE&&
              (teammate||gap>=80&&this.shotPressure(p)<MARKED);
            if(!power&&(p.hold>.45||quickDrive))p.charge=DRIVE;
            this.shoot(p,aim,power);
          }else if(plan){
            const play=this.choosePass(p,close);
            if(play&&this.pass(p,empty(),play.q,play))return empty();
            if(p.role!=='back'&&close>39&&close<94&&p.feints&&(guard.x-p.x)*dir>8&&
              this.random()<(plan.style==='dribble' ? .55 : .18)+skill*.08){
              this.feint(p);return empty()
            }
            if(plan.counter||close<98||plan.style==='dribble'&&gap<580)this.dash(p)
          }else if(p.role!=='back'&&close>42&&close<88&&p.feints&&(guard.x-p.x)*dir>8&&this.random()<.12+skill*.1){
            this.feint(p);return empty()
          }else if((close<68&&this.random()<.35+skill*.1+(p.profile.pass-70)*.006)||(p.hold>1.15&&p.role!=='forward'&&!wing&&gap>340)){
            this.pass(p,{x:dir,y:p.y>M?-.4:.4})
          }else if(close<88&&this.random()<.37+skill*.15)this.dash(p)
        }
        if(plan){
          const route=this.carryRoute(p,guard,close);
          return go(route.x,route.y)
        }
        const dodge=close<93&&(guard.x-p.x)*dir>0?(p.y<guard.y?-1:1)*(41+skill*19):0;
        if(wing)return go(p.x+dir*68,clamp(M+Math.sign(p.y-M)*179+dodge,35,H-35));
        return go(p.x+dir*68,clamp(M+.54*p.lane+dodge,42,H-42))
      }
      if(b.target===p&&!held)return go(b.tx,b.ty);
      const run=this.cross?.runs.get(p);
      if(run&&held===this.cross.carrier){
        if(dist(p,run)>108)this.dash(p);
        return go(run.x,run.y,18)
      }
      const move=this.attack?.runs.get(p);
      if(move&&this.attack.carrier===(held||b.target)){
        if(move.sprint&&dist(p,move)>90)this.dash(p);
        return go(move.x,move.y,22)
      }
      const plan=this.defense[s];
      if(plan&&plan.opponent===(held||b.target)){
        if(p===plan.press||p===plan.support){
          if(held)return this.closeDown(p,held,skill,plan.urgent,go);
          if(p===plan.press&&plan.intercept){
            const spot=plan.intercept;
            if(dist(p,spot)>32)this.dash(p);
            return go(spot.x,spot.y,6)
          }
          // Meet an incoming pass at the receiving end, not at its current position.
          // A winger pressing in midfield cuts in from the inside. Save the
          // sprint for a loose touch instead of charging into the receiver.
          if(p.role==='wing'&&!plan.urgent&&Math.abs(b.ty-M)>110){
            return go(b.tx-dir*29,b.ty+(M-b.ty)*.24)
          }
          if((p.back||plan.urgent)&&dist(p,{x:b.tx,y:b.ty})>65)this.dash(p);
          return go(b.tx,b.ty)
        }
        const task=plan.jobs.get(p);
        if(task){
          if(dist(p,task)>94&&(p===plan.cover&&plan.urgent||task.runner?.dash||
            p.role==='pivot'&&(p.x-task.x)*dir>135))this.dash(p);
          return go(task.x,task.y,task.runner?15:task.type==='zone'?56:33)
        }
      }else if((held||b.target)?.team!==s&&this.chasers[s]===p){
        if(held?.id)return this.closeDown(p,held,skill,false,go);
        return go(b.x+clamp(b.vx*.15,-45,45),b.y+clamp(b.vy*.15,-45,45))
      }
      // Players without an individual assignment hold their line and shift toward play.
      const advance=(b.x-W/2)*dir,attacking=(held||b.last)?.team===s;
      const wide=Math.abs(p.lane)>H*.25;
      let tx,spread;
      if(p.role==='pivot'){
        const zone=this.backZone(p,goalDistance(s,b.x),b.y);
        if(!attacking&&(p.x-zone.x)*dir>145)this.dash(p);
        return go(zone.x,zone.y,38)
      }else if(p.role==='back'){
        if(!attacking){
          const zone=this.backZone(p,goalDistance(s,b.x),b.y);
          return go(zone.x,zone.y,56)
        }
        tx=clamp(p.home+advance*.48+115,wide?115:66,W*.52);
        spread=1
      }else if(p.role==='mid'){
        tx=clamp(p.home+advance*.73+(attacking?250:45),wide?213:169,W-206);
        spread=attacking?1:.81;
      }else{
        tx=clamp(p.home+advance*.68+(attacking?312:66),W*.34,W-78);
        spread=attacking?.76:1;
      }
      let ty=M+p.lane*spread+(b.y-M)*(wide?.13:.24)+9*Math.sin(this.elapsed*1.6+p.id*3);
      if(attacking&&Math.abs(tx-(W/2+advance))<85&&Math.abs(ty-b.y)<68){
        ty+=p.lane>0?76:-76
      }
      return go(s?W-tx:tx,clamp(ty,26,H-26))
    }
    move(p,cmd,dt,manual){
      const {H}=this;
      if(p.feint)this.moveFeint(p,dt);
      else if(!p.stun&&!p.slide){
        const skill=this.sides[p.team].human?1:this.difficulty;
        const speed=66+p.profile.pace*.5+(skill-1)*8;
        const factor=PACE*speed*(p.dash?BOOST:p.charge?.76:p===this.ball.owner?.94:1)*(p.kick?.42:1);
        const mag=Math.max(1,Math.hypot(cmd.x,cmd.y)),accel=Math.min(1,dt*(p.z?7:19));
        p.vx+=(cmd.x/mag*factor-p.vx)*accel;
        const desiredY=cmd.y/mag*factor;
        if(p.id)p.vy+=(desiredY-p.vy)*accel;
        else{
          // The keeper must brake on the planted foot before changing direction.
          const braking=desiredY*p.vy<0||(!desiredY&&this.ball.shot);
          const limit=dt*(braking?295+skill*35:620+skill*55);
          p.vy+=clamp(desiredY-p.vy,-limit,limit)
        }
        if(!p.kick&&p.id&&Math.abs(cmd.x)>.12)p.dir=Math.sign(cmd.x);
        if(!manual&&p!==this.ball.owner&&Math.abs(p.vx)<9)p.dir=Math.sign(this.ball.x-p.x)||p.dir
      }else{
        p.vx*=1-dt*(p.stun?5:1.7);p.vy*=1-dt*(p.stun?5:1.7)
      }
      p.x=clamp(p.x+p.vx*dt,8,W-8);p.y=clamp(p.y+p.vy*dt,4,H-4);
      p.speed=Math.hypot(p.vx,p.vy);p.run+=dt*p.speed*.18;
      if(p.z||p.vz){p.z=Math.max(0,p.z+p.vz*dt);p.vz=p.z?p.vz-418*dt:0}
    }
    knock(p,vx,vy,delay,impact=null){
      p.vx=vx;p.vy=vy;p.stun=delay;p.charge=p.slide=p.fooled=0;p.vz=72;
      p.feint=null;p.pendingKick=false;
      p.impact=impact;
      if(!impact)this.notify('hit',p)
    }
    contest(){
      const b=this.ball,p=b.owner;
      if(!p||p.z>6||!p.id)return;
      for(const q of this.players){
        if(q.team===p.team||q.stun||q.z>9||q.wait)continue;
        const sliding=q.slide>0,range=dist(q,p);
        if(!sliding&&range>(q.id?13+(q.profile.press-60)*.05:20))continue;
        if(screened(p,q,b)){
          if(sliding&&range<14){
            // Blocked by the carrier. End the slide but keep the tackle cooldown.
            q.slide=0;q.vx*=.15;q.vy*=.15
          }
          continue
        }
        if(p.immune)continue;
        if(p.dash&&p.speed>120*PACE&&!sliding&&q.id){this.knock(q,p.vx*.6,p.vy*.6,.45);continue}
        if(!sliding&&q.id&&(!q.profile.press||q.tackleCD))continue;
        const reach=q.id?16+(q.profile.defense-p.profile.dribble)*.05:23;
        const reachable=sliding?slideTouches(q,b):dist(q,b)<=reach;
        if(!reachable)continue;
        this.knock(p,q.vx*.65,q.vy*.65,sliding?.8:.39);
        q.slide=0;q.vx*=.4;q.vy*=.4;
        this.gain(q.team,sliding?24:14);this.sides[q.team].tackles++;this.possess(q);
        break
      }
    }
    launch(p,blast=false){
      const b=this.ball,dir=direction(b.last.team),type=b.magic||'drive';
      const normalCost=16+p.profile.defense*.16;
      const cost=Math.round(normalCost*(type==='fire'?.72:1));
      if(b.struck.has(p)||b.force<cost||b.tier==='normal'||(b.tier==='drive'||b.tier==='volley')&&b.hits)return false;
      const speed=type==='fire'?400:type==='bolt'?175:type==='curve'?268:224;
      const [dx,dy]=blast&&dist(p,b)>0?unit(p.x-b.x,p.y-b.y):unit(dir,b.vy/600);
      this.knock(p,dx*speed,dy*speed,1.5,{type,sign:(Math.sign(dx)||dir)*p.dir});
      p.vz=type==='curve'?202:type==='bolt'?83:145;
      b.hits++;b.struck.add(p);b.force-=cost;
      // Reduce both components together. Special-shot arcs advance by distance, not age.
      this.slowShot(.88);
      this.notify('launch',p);
      return true
    }
    slowShot(factor){
      const b=this.ball;
      b.vx*=factor;b.vy*=factor;b.travel*=factor
    }
    attenuate(distance){
      const b=this.ball;
      b.distance+=distance;
      const retention=2**(-distance/HALF_POWER[b.tier]);
      b.force*=retention;
      // Ordinary shots already have air and turf drag. Magic trajectories are scripted.
      if(b.magic)this.slowShot(Math.sqrt(retention))
    }
    meteor(){
      const b=this.ball;
      b.shock=true;this.notify('shock',b);
      const near=this.rosters[1-b.last.team].filter(p=>p.id&&!p.stun&&dist(p,b)<68)
        .sort((a,c)=>dist(a,b)-dist(c,b));
      for(const p of near)this.launch(p,true)
    }
    catchChance(p){
      const b=this.ball;
      if(!b.magic||!b.rangeFactor||b.age<b.reaction||b.distance<=170)return 0;
      const skill=p.team?this.difficulty:1;
      const handling=.76+(p.profile.defense-88)*.011+(skill-1)*.11+(75-b.force)*.005;
      const stretch=clamp(Math.abs(b.y-p.y)/22,0,1);
      return clamp(handling,.12,.94)*b.rangeFactor*(1-.58*b.corner)*(1-.36*stretch)
    }
    keeperContact(p){
      const {M}=this;
      const b=this.ball,dir=direction(b.last.team);
      p.dive=0;p.dir=-dir;
      // Roll only once, after the keeper has physically reached the incoming ball.
      const chance=this.catchChance(p);
      if(b.force<25||chance>0&&this.random()<chance){
        this.recordSave(p);
        if(b.magic&&b.rangeFactor)this.notify('cleanCatch',p);
        this.possess(p);return
      }
      if(b.force<45){
        this.recordSave(p);this.notify('parry',p);
        p.wait=.5;p.dive=.32;
        Object.assign(b,{...clearShot(),last:p,age:0,vx:-dir*186,vy:b.y>M?108:-108,vz:76});
        return
      }
      // A keeper can hold the ball and still concede. Resolve the catch only after sliding.
      const fly=b.force>=78;
      const distance=fly?94:13+(b.force-45)*1.03;
      this.block={keeper:p,dir,fly,distance,elapsed:0,duration:fly?.44:.36,
        startX:p.x,startY:p.y,ballX:b.x,ballY:b.y,ballZ:b.z};
      p.carry={fly,offset:0,progress:0};p.vx=p.vy=p.speed=0;
      b.vx=b.vy=b.vz=0;
      if(fly)b.hits++;
      this.notify(fly?'keeperFly':'keeperSlide',p)
    }
    recordSave(p){
      this.sides[p.team].saves++;this.gain(p.team,12);this.notify('save',p)
    }
    carryBall(dt){
      const a=this.block,b=this.ball,p=a.keeper;
      a.elapsed+=dt;
      const t=clamp(a.elapsed/a.duration,0,1),shift=a.dir*a.distance*(1-(1-t)**2);
      const body=a.startX+shift;
      p.x=clamp(body,0,W);
      p.carry={fly:a.fly,progress:t,offset:body-p.x};
      p.z=a.fly?Math.sin(t*Math.PI)*15:0;
      const grip=ease(t*4);
      b.x=a.ballX+shift+(a.startX-10*a.dir-a.ballX)*grip;
      b.y=a.ballY+(a.startY-a.ballY)*grip;
      b.z=a.ballZ+(12-a.ballZ)*grip+p.z;
      if(this.crossedLine()){
        a.goalOffset=p.carry.offset;
        a.goalProgress=t;
        return
      }
      if(t>=1){
        p.carry=null;p.z=0;p.x=clamp(p.x,8,W-8);this.block=null;
        this.recordSave(p);this.possess(p)
      }
    }
    crossedLine(){
      const {M}=this;
      const b=this.ball;
      if(b.x>=-RADIUS&&b.x<=W+RADIUS||Math.abs(b.y-M)>=POST||b.z>=BAR)return false;
      this.scorer=b.x>W?0:1;this.sides[this.scorer].goals++;
      this.gain(1-this.scorer,30);this.phase='goal';this.delay=2.25;
      this.notify('goal',this.scorer);return true
    }
    intercept(){
      const b=this.ball;
      if(b.age<(b.shot?.012:.055))return;
      for(const p of this.players){
        if(p.stun||p.wait||p.dive&&b.diver!==p||b.struck?.has(p)||p===b.last&&b.age<.31)continue;
        const keeper=!p.id,enemy=p.team!==b.last.team;
        if(!enemy&&b.target&&p!==b.target)continue;
        if(b.shot&&!enemy)continue;
        const range=dist(b,p);
        if(range>(keeper?31:18))continue;
        if(keeper&&enemy&&b.shot){
          const skill=this.sides[p.team].human?1:this.difficulty;
          // Before reading the shot the keeper can still block a ball aimed at their body.
          const ready=b.age>=b.reaction;
          if(ready&&!p.dive){p.dive=.36;b.diver=p}
          if(b.z>(ready?35:27))continue;
          const reach=ready?18+skill*2+(p.profile.defense-88)*.22+1.75*b.rangeFactor-3.5*b.corner:10;
          if(range>reach)continue;
          this.keeperContact(p);return
        }else{
          if(b.shot&&enemy&&range<15&&b.z<=30){
            if(this.launch(p))continue;
            this.possess(p);return
          }
          const reach=p===b.target||keeper?17:enemy&&b.target?12+(p.profile.defense-60)*.075:12;
          if(Math.abs(b.z-p.z)>(p===b.target||keeper?22:13)||range>reach)continue;
          if(p===b.target&&this.rules>=6){
            if(this.tryVolley(p))return;
            if(p===this.hero&&b.volleyAim!==null&&!p.slide){
              const aim=b.volleyAim;
              this.possess(p);this.shoot(p,aim);return
            }
          }
        }
        this.possess(p);break
      }
    }
    freeBall(dt){
      const {H,M}=this;
      const b=this.ball,{x,y,z}=b;
      let landed=false;
      b.age+=dt;b.x+=dt*b.vx;
      if(b.magic){
        b.progress+=dt*b.travel/b.flight;
        const f=clamp(b.progress,0,1),arc=Math.sin(Math.PI*f);
        b.y=b.originY+(b.endY-b.originY)*f;
        if(b.magic==='curve')b.y+=(b.originY>M?-1:1)*arc*60;
        if(b.magic==='bolt')b.y+=Math.sin(f*Math.PI*6)*arc*17;
        if(b.magic==='star'){
          const landing=clamp(1-75/Math.max(1,Math.abs(b.originX-(b.last.team?0:W))),.59,.91);
          b.z=f<landing?b.originZ*(1-f/landing)+76*Math.sin(Math.PI*f/landing):13*(f-landing)/(1-landing);
          landed=f>=landing&&!b.shock
        }else b.z=b.originZ*(1-f)+13*f+arc*(b.magic==='fire'?6:19);
      }else{
        b.y+=dt*b.vy;b.z+=b.vz*dt;b.vz-=404*dt;
        if(b.z<0){b.lofted=false;b.z=0;b.vz=b.vz< -49?-b.vz*.33:0}
        const turf=b.tier==='drive' ? .61 : b.tier==='volley' ? .61+(1.08-.61)*(1-b.volleyBonus) : 1.08;
        const drag=Math.exp(-(b.z ? .09 : turf)*dt);
        b.vx*=drag;b.vy*=drag
      }
      if(b.shot)this.attenuate(Math.hypot(b.x-x,b.y-y,b.z-z));
      if(b.shot&&!b.magic&&!b.z&&Math.hypot(b.vx,b.vy)<55)Object.assign(b,clearShot());
      if(landed)this.meteor();
      if(b.y<0||b.y>H){b.y=clamp(b.y,0,H);b.vy*=-.76;b.magic=null;b.target=null}
      if(b.x<0||b.x>W){
        if(this.crossedLine())return;
        if(Math.abs(b.y-M)<POST&&b.z<BAR&&Math.abs(b.vx)>8)return;
        b.x=clamp(b.x,0,W);b.vx*=-.65;Object.assign(b,clearShot());b.target=null;
        this.notify('post',b)
      }
      this.intercept()
    }
    tick(dt,input=empty()){
      const {H}=this;
      if(this.phase==='end')return;
      if(this.freeze>0){this.freeze=Math.max(0,this.freeze-dt);return}
      if(this.phase!=='play'){
        if(this.phase==='goal'){
          for(const q of this.players)if(q.impact&&q.stun){
            q.stun=Math.max(0,q.stun-dt);this.move(q,empty(),dt,false);
            if(!q.stun)q.impact=null
          }
          if(this.block?.fly){
            const a=this.block,p=a.keeper;
            a.elapsed+=dt;
            p.carry.progress=clamp(a.elapsed/a.duration,0,1);
            p.z=Math.sin(p.carry.progress*Math.PI)*15;
            const f=clamp((p.carry.progress-a.goalProgress)/(1-a.goalProgress||1),0,1);
            p.carry.offset=a.goalOffset+a.dir*11*ease(f);
            this.ball.x=p.x+p.carry.offset-10*a.dir;
            this.ball.z=p.z+12
          }
        }
        this.delay-=dt;
        if(this.delay<=0){
          if(this.phase==='goal'){if(this.time<=0)this.end();else this.kickoff(1-this.scorer)}
          else {this.phase='play';this.notify('whistle')}
        }
        return
      }
      this.time=Math.max(0,this.time-dt);this.elapsed+=dt;
      const b=this.ball;
      if(b.owner){this.sides[b.owner.team].possession+=dt;b.owner.hold+=dt}
      if(!b.owner&&b.target&&b.age>b.flight+.18)b.target=null;
      this.chasers=[this.nearest(0,b,this.hero,!!b.owner),this.nearest(1,b,null,!!b.owner)];
      this.defense=[this.planDefense(0),this.planDefense(1)];
      this.cross=this.planCross();
      if(this.rules>=8)this.attack=this.planAttack();
      this.gain(0,dt*3.6);this.gain(1,dt*(1.8+.76*this.difficulty));
      this.request=Math.max(0,this.request-dt);
      if(input.call)this.callForBall();
      for(const p of this.players){
        for(const k of timers)if(p[k])p[k]=p[k]<=dt+1e-9?0:p[k]-dt;
        if(!p.kick)p.volley=null;
        if(!p.stun)p.impact=null;
        this.updateSprint(p,dt);
        this.rechargeFeint(p,dt);
        if(p.carry)continue;
        const manual=p===this.hero;
        const cmd=manual?this.human(p,input,dt):p.stun||p.slide?empty():this.cpu(p,dt);
        this.move(p,cmd,dt,manual);
      }
      // Body separation keeps players occupying different lanes, even in a scrum.
      for(let i=0;i<this.players.length;i++){
        const a=this.players[i];
        for(let j=0;j<i;j++){
          const q=this.players[j],d=dist(a,q);
          if(!d||d>17||a.z>7||q.z>7||a.stun||q.stun||a.carry||q.carry)continue;
          const f=((a.team===q.team?17:10)-d)/d*.25;
          if(f>0){
            const dx=(a.x-q.x)*f,dy=(a.y-q.y)*f;
            a.x=clamp(a.x+dx,8,W-8);q.x=clamp(q.x-dx,8,W-8);a.y=clamp(a.y+dy,4,H-4);q.y=clamp(q.y-dy,4,H-4)
          }
        }
      }
      b.spin+=(b.owner?b.owner.speed:Math.hypot(b.vx,b.vy))*dt*.13;
      if(this.block)this.carryBall(dt);
      else if(b.owner){this.attach(b.owner);this.contest()}else this.freeBall(dt);
      if(this.phase==='play')this.updateStreak(dt);
      if(this.time<=0&&this.phase==='play'&&!this.block&&(!b.shot||b.age>4.5))this.end()
    }
    end(){this.phase='end';this.notify('end')}
  }
  return {Match,clubs,rosterFor,uniforms,W,H:WIDTH,M:WIDTH/2,POST,BAR,BOX,STRIKER,SPRINT,COOLDOWN,FEINT,FEINT_CD,FEINT_MAX,DRIVE,SPECIAL,RULES,MARKED,STREAK_TIME,STREAK_BOOST,RADIUS,clamp,slideReach};
})();
if(typeof module!=='undefined')module.exports=Football;
