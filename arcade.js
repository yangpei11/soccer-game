'use strict';
(()=>{
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const home=$('#home'),game=$('#game'),shade=$('#shade'),panel=$('#panel'),content=$('#content'),touch=$('#touch');
  const view=new Graphics.View($('#pitch'));
  const {clubs,SPRINT,COOLDOWN,FEINT_MAX,FEINT_CD,DRIVE,SPECIAL}=Football;
  const options={teams:[0,1],difficulty:1,duration:120};
  const duration=[60,120,180],level=['轻松','标准','高手'];
  let mode='cup',opponents=[],round=0,session;
  let screen='home',cursor=0,guideFrom='home',match=null,special=0,coarse=matchMedia('(pointer: coarse)').matches;
  let rosterFrom,rosterSide,rosterTeams,rosterPlayers,rosterRules;
  const down=new Set(),pressed=new Set();
  const bind={up:['KeyW','ArrowUp'],down:['KeyS','ArrowDown'],left:['KeyA','ArrowLeft'],right:['KeyD','ArrowRight'],
    shoot:['KeyJ'],pass:['KeyK'],dash:['KeyL'],feint:['KeyI'],call:['Space']};
  const controls=new Set(Object.values(bind).flat());
  Art.logo($('#logo'));Art.sparks($('#sparks'));Art.drawIcons();
  // Original four-voice chip loop. The audio context is created on the first gesture.
  const audio=(()=>{
    let ac,master,noise,next=0,step=0,on=true;
    try{on=localStorage.getItem('turboSound')!=='off'}catch{}
    const tracks=[
      [76,0,79,81,0,79,76,74,72,0,74,76,0,72,0,0],
      [69,0,72,74,0,76,79,0,81,0,79,76,74,0,0,0],
      [77,0,77,76,0,74,72,0,69,72,0,76,0,77,79,0],
      [74,0,71,0,74,76,77,0,79,0,77,76,74,71,0,0],
      [76,0,79,81,0,84,83,0,81,79,0,76,0,74,72,0],
      [72,0,76,77,0,76,72,69,67,0,69,71,72,0,0,0],
      [69,0,72,76,0,77,79,0,81,0,79,77,76,0,74,72],
      [71,0,74,77,0,76,74,0,72,0,0,67,69,71,72,74]
    ];
    function start(){
      if(!on)return;
      if(!ac){
        if(!window.AudioContext)return;
        ac=new AudioContext();master=ac.createGain();master.gain.value=.5;master.connect(ac.destination);
        noise=ac.createBuffer(1,Math.ceil(ac.sampleRate*.4),ac.sampleRate);
        const channel=noise.getChannelData(0);
        for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
      }
      if(ac.state==='suspended')ac.resume().catch(()=>{})
    }
    function tone(hz,delay=0,len=.09,gain=.08,type='square',end=0){
      if(!on||!ac)return;
      const node=hz?ac.createOscillator():ac.createBufferSource(),amp=ac.createGain(),at=ac.currentTime+delay;
      if(hz){
        node.type=type;node.frequency.setValueAtTime(hz,at);if(end)node.frequency.exponentialRampToValueAtTime(end,at+len)
      }else node.buffer=noise;
      amp.gain.setValueAtTime(.0001,at);amp.gain.linearRampToValueAtTime(gain,at+.004);
      amp.gain.exponentialRampToValueAtTime(.0001,at+len);
      node.connect(amp);amp.connect(master);node.start(at);node.stop(at+len+.01)
    }
    function sound(key,count=0){
      if(!on||!ac)return;
      const seq=(notes,t=.075,vol=.11)=>notes.forEach((n,i)=>tone(n,i*t,t*2,vol));
      switch(key){
        case 'move':tone(680,0,.085,.07,'square',930);break;
        case 'back':seq([588,392]);break;
        case 'ok':seq([523,659,784]);break;
        case 'whistle':tone(1570,0,.32,.12,'sine',2040);tone(1864,.04,.28,.09,'sine',2080);break;
        case 'pass':case 'receive':case 'post':tone(193,0,.13,.23,'triangle',57);tone(0,0,.055,.13);break;
        case 'shot':tone(324,0,.2,.32,'triangle',43);tone(0,0,.17,.24);break;
        case 'drive':tone(402,0,.29,.35,'triangle',38);tone(0,0,.25,.27);break;
        case 'volley':
          tone(510,0,.25,.38,'triangle',40);tone(0,0,.16,.25);
          tone(466,.035,.17,.1,'square',1865);tone(920,.15,.32,.16,'triangle',115);break;
        case 'feint':tone(0,0,.095,.09);tone(520,.12,.12,.07,'triangle',1040);break;
        case 'dribble':seq(count>=3?[784,988,1175,1568]:count===2?[659,831,1047]:[523,784],.05,.09);break;
        case 'fooled':tone(365,0,.21,.055,'square',145);break;
        case 'launch':case 'keeperFly':case 'shock':
          tone(180,0,.27,.24,'sawtooth',29);tone(0,0,.24,.27);tone(815,.04,.21,.07,'triangle',130);break;
        case 'keeperSlide':tone(0,0,.35,.2);tone(152,0,.32,.16,'triangle',67);break;
        case 'call':seq([784,1047],.065,.08);break;
        case 'slide':case 'dash':tone(0,0,.26,.09);break;
        case 'save':case 'hit':tone(112,0,.23,.22,'sawtooth',38);tone(0,0,.22,.23);break;
        case 'special':tone(148,.02,.32,.17,'sawtooth',1278);seq([440,659,880,1175,1760],.06);tone(0,.25,.38,.28);break;
        case 'goal':seq([523,659,784,1047,0,784,1047,1319,1568],.117,.16);tone(0,0,.39,.2);break;
        case 'end':seq([784,988,1175,1568,1175,1568],.17);break
      }
    }
    setInterval(()=>{
      if(!ac||!on||document.hidden||!['home','setup','play'].includes(screen))return;
      if(screen==='play'&&match.phase!=='play')return;
      if(next<ac.currentTime)next=ac.currentTime+.015;
      while(next<ac.currentTime+.12){
        const i=step%16,bar=Math.floor(step/16)%8,note=tracks[bar][i],bass=[48,45,41,43,48,45,41,43][bar];
        const hz=n=>440*2**((n-69)/12),d=next-ac.currentTime,level=screen==='play'?.56:1;
        if(note)tone(hz(note),d,.175,.039*level,'square');
        if(i%2===0)tone(hz(bass+(i%8===6?7:i%8===2?12:0)),d,.19,.13*level,'triangle');
        if(i%4===0)tone(135,d,.13,.11*level,'sine',45);
        if(i%4===2)tone(0,d,.12,.042*level);
        if(i%2)tone(0,d,.042,.025*level);
        next+=screen==='play'?.104:.118;step++
      }
    },50);
    function icon(){
      $('#audio i').dataset.icon=on?'sound':'mute';$('#audio').setAttribute('aria-pressed',String(on));
      $('#audio').setAttribute('aria-label',on?'关闭声音':'开启声音');Art.drawIcons($('#tools'))
    }
    icon();
    function toggle(){
      on=!on;if(on)start();if(master)master.gain.value=on?.5:0;
      try{localStorage.setItem('turboSound',on?'on':'off')}catch{}
      icon();sound('move')
    }
    return {start,sound,toggle}
  })();
  const keys=labels=>labels.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('');
  const button=(txt,action,extra='')=>'<button class="arcade '+extra+'" data-do="'+action+'">'+txt+'</button>';
  const arrows=i=>['left','right'].map((a,j)=>'<button class="arrow" aria-label="'+(j?'下一项':'上一项')+'" data-row="'+i+'" data-delta="'+(j*2-1)+'"><i data-icon="'+a+'"></i></button>');
  function resetKeys(){
    down.clear();pressed.clear();stick.x=stick.y=0;stick.id=null;
    $('#stick div').style.transform='';all('#touch button').forEach(el=>el.classList.remove('pressed'))
  }
  function show(which,title='',html=''){
    screen=which;cursor=0;resetKeys();
    game.hidden=!['play','pause','end','replay'].includes(which)&&!(which==='guide'&&guideFrom==='pause')&&!(which==='roster'&&rosterFrom==='pause');
    home.hidden=!game.hidden;
    game.classList.toggle('watching',which==='replay');
    $('#replay').hidden=which!=='replay';
    shade.hidden=['home','play','replay'].includes(which);
    touch.hidden=which!=='play'||!coarse;
    if(!shade.hidden){
      panel.className=which;$('#back').hidden=which==='end';
      $('#heading').textContent=title;content.innerHTML=html;Art.drawIcons(content)
    }
    document.activeElement?.blur();if(which!=='newSeason')select(0,false)
  }
  function list(){
    if(screen==='home')return all('#choices button');
    if(screen==='setup')return all('#content .team,#content .setting,#content .arcade');
    if(screen==='newSeason')return all('#content [data-club],#content .setting,#content .arcade');
    if(screen==='hub')return [...all('.league-actions button'),...all('.board-tabs>button')];
    if(screen==='roster')return all('#content [data-player]');
    return all('#content .arcade')
  }
  function select(n,sound=true){
    if(screen==='play'||screen==='replay')return;
    const rows=list();if(!rows.length)return;
    cursor=(n+rows.length)%rows.length;
    if(sound)audio.sound('move');
    rows.forEach((el,i)=>{
      const cls=el.classList.contains('arcade')?'current':'focused';
      el.classList.toggle(cls,cursor===i);
      if(screen==='roster')el.setAttribute('aria-pressed',String(cursor===i))
    });
    if(screen==='roster')playerCard(+rows[cursor].dataset.player)
    if(screen==='newSeason'&&cursor<clubs.length)chooseClub(cursor)
  }
  function tactics(club){
    const t=club.tactics;
    return '<div class="tactics"><span>'+t.attackName+'</span><span>'+t.defenseName+'</span></div>'
  }
  function setup(){
    const cup=mode==='cup';
    const kits=Football.uniforms(options.teams.map(i=>clubs[i]));
    const cards=kits.map((t,i)=>{
      const [left,right]=arrows(i);
      return '<div class="team" style="--kit:'+t.kit+'"><small>'+(i?'电脑':'玩家')+'</small>'+left+
        '<canvas width="42" height="42"></canvas><b>'+t.name+'</b><span>⚡ '+t.power+'</span>'+tactics(t)+right+'</div>'
    });
    const settings=[['电脑难度',level[options.difficulty]],['比赛时间',options.duration/60+' 分钟']];
    const rows=settings.map(([label,val],i)=>{
      const [l,r]=arrows(i+2);
      return '<div class="setting">'+label+'<div class="pick">'+l+'<b>'+val+'</b>'+r+'</div></div>'
    });
    show('setup',cup?'疾风杯赛':'快速比赛',
      '<div class="teams">'+cards.join('<div class="versus">VS</div>')+'</div><div class="settings">'+rows.join('')+'</div>'+
      '<div class="actions">'+button('球员属性','roster')+button('开始比赛','first')+'</div><p class="tip">'+
      '8 对 8　·　2-2-3 阵型'+(cup?'　·　击败三队夺冠':'')+(coarse?'':'　↑ ↓ 选择　 ◀ ▶ 切换　 Enter 确认')+'</p>');
    all('.team canvas').forEach((c,i)=>Graphics.portrait(c,kits[i],i?-1:1));
    select(list().length-1,false)
  }
  function adjust(i,delta){
    if(screen==='newSeason'){
      if(i===2)draft.difficulty=(draft.difficulty+delta+3)%3;
      else draft.duration=duration[(duration.indexOf(draft.duration)+delta+3)%3];
      leagueSetup(clubs.length+i-2);return
    }
    if(i>=4){select(i===4?5:4);return}
    if(i<2){
      do{options.teams[i]=(options.teams[i]+delta+clubs.length)%clubs.length}while(options.teams[0]===options.teams[1]);
    }else if(i===2)options.difficulty=(options.difficulty+delta+3)%3;
    else options.duration=duration[(duration.indexOf(options.duration)+delta+3)%3];
    setup();select(i)
  }
  function roster(){
    rosterFrom=screen;
    rosterTeams=rosterFrom==='pause'?match.clubs:(rosterFrom==='hub'?Season.settings(season).teams:options.teams).map(i=>clubs[i]);
    rosterRules=rosterFrom==='pause'?match.rules:Season.rulesFor(rosterFrom==='hub'?season.pending:null);
    const legacy=rosterRules<8;
    const tabs=Football.uniforms(rosterTeams).map((club,i)=>'<button data-side="'+i+'" style="--kit:'+club.kit+'">'+
      '<span><i></i>'+(i?'对手':'我方')+' · '+club.name+'</span>'+(legacy?'':tactics(club))+'</button>').join('');
    show('roster','球员属性','<div class="team-tabs">'+tabs+'</div>'+
      '<div class="squad"><div class="lineup"></div><section class="player-card" aria-live="polite"></section></div>'+
      '<p class="tip">'+(coarse?'点选球员查看能力　·　点击队名切换球队':'↑ ↓ 选择球员　　◀ ▶ 切换球队　　Esc 返回')+'</p>');
    changeSide(0)
  }
  function changeSide(side){
    rosterSide=side;
    const club=Football.uniforms(rosterTeams)[side];
    rosterPlayers=rosterFrom==='pause'?match.rosters[side].map(p=>p.profile):Football.rosterFor(rosterTeams[side],side,rosterRules);
    all('.team-tabs button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===side)));
    const order=rosterPlayers.map((_,id)=>id).sort((a,b)=>rosterPlayers[b].number-rosterPlayers[a].number);
    $('.lineup').innerHTML=order.map(id=>{
      const p=rosterPlayers[id];
      return '<button data-player="'+id+'"><b>'+String(p.number).padStart(2,'0')+'</b><canvas width="42" height="42"></canvas>'+
        '<strong>'+p.name+(!side&&id===Football.STRIKER?' <em>1P</em>':'')+'</strong><small>'+p.position+'</small></button>'
    }).join('');
    all('.lineup canvas').forEach(c=>Graphics.portrait(c,club,side?-1:1,+c.parentElement.dataset.player));
    select(cursor,false)
  }
  function playerCard(id){
    const p=rosterPlayers[id],club=Football.uniforms(rosterTeams)[rosterSide],card=$('.player-card');
    const labels=id?{pace:'速度',shot:'射门',pass:'传球',dribble:'盘带',press:'逼抢',defense:'防守'}:
      {pace:'横移',pass:'传球',defense:'扑救'};
    const bars=Object.entries(labels).map(([key,label])=>{
      const value=p[key],color=value>=85?'#ffdc40':value<45?'#ff927d':'#5de4ff';
      return '<div class="rating" style="--tone:'+color+'"><span>'+label+'</span><div><i style="width:'+value+'%"></i></div><b>'+value+'</b></div>'
    }).join('');
    card.style.setProperty('--kit',club.kit);
    card.innerHTML='<div class="identity"><canvas width="42" height="42"></canvas><div><strong>'+p.name+
      '</strong><span>'+p.type+' · '+p.style+'</span></div><b>'+String(p.number).padStart(2,'0')+'</b></div>'+
      '<div class="ratings">'+bars+'</div><p>'+(coarse?p.tip.replace('按 J 手动铲球','点铲球键抢断'):p.tip)+'</p>';
    Graphics.portrait(card.querySelector('canvas'),club,rosterSide?-1:1,id)
  }
  let season=null,draft=null,saveState='',candidate=null,saveReturn='hub',tab='table',page=0;
  const homeLeague=$('#choices [data-do=league] span');
  const clockText=sec=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
  const clubTag=id=>'<span class="clubtag"><i style="background:'+clubs[id].kit+'"></i>'+clubs[id].name+'</span>';
  function refreshLeague(){
    homeLeague.textContent=season&&season.results.length<Season.rounds?'继续联赛':'联赛模式'
  }
  try{
    const data=localStorage.getItem(Season.storageKey);
    if(data){season=Season.parse(data);saveState='已读取本地存档'}
  }catch{saveState='本地存档读取失败，可导入备份'}
  refreshLeague();
  function syncState(text){
    saveState=text;
    for(const el of all('[data-sync]')){
      el.textContent=text;el.classList.toggle('sync-alert',!!account.current?.pending)
    }
  }
  const syncLabel=()=>'<span data-sync aria-live="polite">'+saveState+'</span>';
  const account=leagueAccount({
    getSeason:()=>season,exportSave:download,report:syncState,
    switchSeason(next,status){
      season=next;candidate=null;draft=null;session=null;match=null;
      saveState=status;refreshLeague();show('home');select(1,false)
    }
  });
  function persist(){
    if(!season)return;
    if(account.current){
      account.current.save(JSON.stringify(season));refreshLeague();return
    }
    try{
      localStorage.setItem(Season.storageKey,JSON.stringify(season));
      saveState='已保存到本机'
    }catch{saveState='本地保存失败，请导出备份'}
    refreshLeague()
  }
  function checkpoint(){
    if(mode==='league'&&screen==='play'&&match.phase!=='end'){
      season.pending=session.save();persist()
    }
  }
  window.addEventListener('pagehide',checkpoint);
  function leagueSetup(focus=draft.club){
    const grid=clubs.map((c,i)=>'<button data-club="'+i+'" style="--kit:'+c.kit+'"><canvas width="42" height="42"></canvas>'+c.name+'</button>').join('');
    const settings=[['电脑难度',level[draft.difficulty]],['比赛时间',draft.duration/60+' 分钟']].map(([label,val],i)=>{
      const [l,r]=arrows(i+2);
      return '<div class="setting">'+label+'<div class="pick">'+l+'<b>'+val+'</b>'+r+'</div></div>'
    }).join('');
    show('newSeason','新建联赛','<div class="league-summary">8 对 8　·　20 支球队　·　主客场双循环　·　38 轮</div>'+
      '<div class="club-grid">'+grid+'</div><div class="selection"></div><div class="settings">'+settings+'</div>'+
      '<div class="actions">'+button('导入存档','import')+button('开启联赛','create')+'</div>'+
      '<p class="tip">'+(!season&&saveState?saveState:'胜 3 分　平 1 分　负 0 分　·　自动保存联赛进度')+'</p>');
    all('.club-grid canvas').forEach((canvas,i)=>Graphics.portrait(canvas,clubs[i],1));
    chooseClub(draft.club);select(focus,false)
  }
  function chooseClub(id){
    draft.club=id;
    all('[data-club]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===id)));
    $('.selection').innerHTML=clubTag(id)+'<em>⚡ '+clubs[id].power+'</em>'+tactics(clubs[id])
  }
  function newSeason(){
    draft={club:season?.club??options.teams[0],duration:season?.duration??options.duration,difficulty:season?.difficulty??options.difficulty};
    leagueSetup()
  }
  function propose(data){
    candidate=data;saveReturn=screen;
    if(!season){acceptSeason();return}
    show('confirm','替换联赛存档','<p>将用 <em>'+clubs[data.club].name+'</em> 的联赛替换现有存档。</p>'+
      '<p class="tip">当前存档　'+clubs[season.club].name+' · 已完成 '+season.results.length+' 轮</p>'+
      button('取消','back')+button('确认替换','accept'))
  }
  function acceptSeason(){
    season=candidate;candidate=null;persist();hub(true)
  }
  function saves(){
    show('saves','联赛存档','<p>'+clubTag(season.club)+'　<em>'+season.results.length+' / '+Season.rounds+' 轮</em></p>'+
      '<p class="tip">'+syncLabel()+'</p>'+button('保存进度','save')+button('导出备份','export')+
      button(account.current?.conflict?'选择联赛进度':'联赛云存档','account')+
      button('导入存档','import')+button('新建联赛','newSeason')+button('返回联赛','back'))
  }
  function download(){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(season)],{type:'application/json'}));
    link.download='疾风联赛-'+clubs[season.club].name+'-'+season.results.length+'轮.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  }
  $('#importFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    const source=screen;
    try{
      if(file.size>8000000)throw new Error();
      const data=Season.parse(await file.text());
      if(screen===source)propose(data)
    }catch{
      if(screen===source)$('#content .tip').textContent='无法读取此存档，请选择游戏导出的 JSON 文件'
    }
  };
  function hub(reset=false){
    const played=season.results.length,rows=Season.standings(season),id=season.club;
    const rank=rows.findIndex(s=>s.id===id),mine=rows[rank],next=Season.fixture(season);
    if(reset){tab='table';page=Math.floor(rank/10)}
    const summary=next?'<b>第 '+(played+1)+' / '+Season.rounds+' 轮</b><span>'+clubTag(id)+' <em>'+(next.home?'主场':'客场')+'</em> '+clubTag(next.opponent)+'</span>':
      '<b>赛季结束</b><span>冠军　'+clubTag(rows[0].id)+'</span>';
    const table=tab==='table';
    const title=table?(page?'第 11–20 名':'第 1–10 名'):'第 '+(page+1)+' 轮';
    const tableHtml=table?'<div class="rank-row columns"><span>名次</span><span>球队</span><span>赛</span><span>胜</span><span>平</span><span>负</span><span>进</span><span>失</span><span>净</span><span>积分</span></div>'+
      rows.slice(page*10,page*10+10).map((s,i)=>'<div class="rank-row '+(s.id===id?'mine':'')+'"><b>'+(page*10+i+1)+'</b>'+clubTag(s.id)+
        [played,s.w,s.d,s.l,s.gf,s.ga,s.gd>0?'+'+s.gd:s.gd].map(n=>'<span>'+n+'</span>').join('')+'<strong>'+s.pts+'</strong></div>').join(''):
      '<div class="fixture-row columns"><span>主队</span><span>比分</span><span>客队</span></div>'+
      Season.fixtures(season,page).map(([a,b],i)=>'<div class="fixture-row '+([a,b].includes(id)?'mine':'')+'">'+
        clubTag(a)+'<strong>'+(season.results[page]?.[i].join(' : ')||'VS')+'</strong>'+clubTag(b)+'</div>').join('');
    show('hub',next?'疾风联赛':rank===0?'联赛冠军':'联赛第 '+(rank+1)+' 名',
      '<div class="match-next">'+summary+'<b>第 '+(rank+1)+' 名 · '+mine.pts+' 分</b></div>'+
      '<div class="board-tabs"><button data-do="table" aria-pressed="'+table+'">积分榜</button>'+
      '<button data-do="schedule" aria-pressed="'+!table+'">赛程战报</button>'+
      '<div><button data-do="prevPage" aria-label="上一页"><i data-icon="left"></i></button>'+title+
      '<button data-do="nextPage" aria-label="下一页"><i data-icon="right"></i></button></div></div>'+
      '<div class="board">'+tableHtml+'</div><div class="league-actions">'+
      (next?button(season.pending?'继续比赛':'开始比赛','playRound')+button('球员属性','roster'):button('新建联赛','newSeason'))+
      (season.last?button('上场回放','lastReplay'):'')+button('存档管理','saves')+'</div>'+
      '<p class="tip">'+level[season.difficulty]+' · '+season.duration/60+' 分钟　　'+syncLabel()+(coarse?'':'　　← → 翻页　↑ ↓ 选择　Esc 主菜单')+'</p>')
  }
  function turnPage(delta){
    const n=tab==='table'?2:Season.rounds;
    page=(page+delta+n)%n;const old=cursor;hub();select(old,false)
  }
  function guide(){
    guideFrom=screen;
    const rows=[['W A S D','移动','也可用方向键'],['J','射门 / 铲球','上下瞄准球门两角'],['K','传球 / 传中','方向键选队友'],['Space','要球','队友持球时按'],['L','冲刺 '+SPRINT+' 秒','点按一次，冷却 '+COOLDOWN+' 秒'],['I','假动作 × '+FEINT_MAX,'每 '+FEINT_CD+' 秒恢复 1 次']];
    show('guide','操作指南','<div class="controls"><span>按键</span><b>动作</b><span>提示</span></div>'+
      rows.map(([a,b,c])=>'<div class="controls"><span>'+keys(a)+'</span><b>'+b+'</b><span>'+c+'</span></div>').join('')+
      '<div class="rule">我方 9 号开球。你控制 <em>1P</em> 右边锋，从画面下方起步。见绿箭头按 <em>K</em> 传中。<br>高球飞来时提前点 <em>J</em> 凌空射门。门前威力最强，禁区外只有普通射门的威力。<br>按 <em>I</em> 自动找空当，配合上、下键选突破方向，向左加 I 拉球后撤。<br>用 <em>L 或 I</em> 连过不同对手，4 秒内续连。过 3 人射门威力 <em>+15%</em>。<br>按 <em>J</em> 到橙色松手（'+DRIVE+' 秒）大力抽射，满能量按到金色（'+SPECIAL+' 秒）放必杀。<br>冲刺射门威力 <em>+20%</em>，可叠加。按 <em>Esc</em> 暂停。</div>'+
      button('返回','back','action'))
  }
  function pause(){
    checkpoint();
    show('pause','比赛暂停',button('继续比赛','resume')+button('操作指南','guide')+button('球员属性','roster')+
      (mode==='league'?button('保存并退出','toHub')+'<p class="tip">'+syncLabel()+'</p>':
      button('重新比赛','start')+button('返回主菜单','home')))
  }
  function end(){
    const [a,b]=match.sides;
    const victory=a.goals>b.goals,cup=mode==='cup';
    const next=cup&&victory&&round+1<opponents.length;
    const count=session.highlights.goals.length;
    const label=a.goals===b.goals?'平局':!victory?'惜败':!cup?'比赛胜利':next?'晋级成功':'疾风杯冠军';
    const stat=(left,tag,right,extra='')=>'<div class="statline '+extra+'"><b>'+left+'</b><span>'+tag+'</span><b>'+right+'</b></div>';
    const pct=Math.round(a.possession/(a.possession+b.possession||1)*100);
    show('end',label,stat(match.clubs[0].name,a.goals+'  :  '+b.goals,match.clubs[1].name,'final')+
      stat(a.shots,'射门',b.shots)+stat(a.tackles,'抢断',b.tackles)+stat(a.saves,'扑救',b.saves)+stat(pct+'%','控球率',100-pct+'%')+
      (mode==='league'?button('查看积分榜','toHub'):next?button('下一场','next'):cup&&victory?button('再次挑战','first'):button('再来一场','start'))+
      (count?button('进球回放 × '+count,'highlights'):'<p class="tip">本场没有进球</p>')+
      (mode==='league'?'<p class="tip">'+syncLabel()+'</p>':button('返回主菜单','home')))
  }
  function announce(big,small){
    $('#callout strong').textContent=big;$('#callout span').textContent=small;$('#callout').hidden=false
  }
  const signal=$('#signal'),sprint=$('#sprint'),bar=$('#sprint i'),sprintLabel=$('#sprint span'),sprintTime=$('#sprint b');
  const feint=$('#feint'),feintTime=$('#feint b'),stock=$('#feint strong'),charges=all('#feint i'),combo=$('#combo');
  const hits=$('#combo strong'),remaining=$('#combo span');
  const streak=$('#streak'),praise=$('#streak strong'),reward=$('#streak span'),streakBar=$('#streak i');
  const volleyCue=$('#volley');
  let signalTime=0,comboTime=0;
  function kickoffBanner(){
    announce('开 球',match.kicking?'←  对方开球':match.ball.owner===match.hero?'我方开球  →':'9 号队友开球  →')
  }
  function goalBanner(team){
    const n=match.ball.dribbles,superGoal=n>=2&&team===0;
    const volley=match.ball.tier==='volley';
    announce(volley?'VOLLEY GOAL!':superGoal?'SUPER GOAL!':'GOAL!',(volley?'凌空射门　':superGoal?'连过 '+n+' 人　':'')+match.clubs[team].name+
      '　'+match.sides[0].goals+' - '+match.sides[1].goals)
  }
  function message(text){
    signal.textContent=text;signal.hidden=false;signalTime=1.05
  }
  function event(e,p){
    audio.sound(e,match.streak.count);view.emit(e,p,match);
    if((e==='shot'||e==='drive'||e==='special'||e==='volley')&&match.ball.pressure>=Football.MARKED){
      message(p===match.hero?'射门受到干扰！':p.team?'我方干扰了射门！':'队友射门受阻！')
    }
    switch(e){
      case 'dribble':
        if(!view.reduce)streak.animate([{scale:'1.23'},{scale:'1'}],{duration:205,easing:'ease-out'});
        break;
      case 'shot':case 'drive':case 'special':case 'volley':{
        const boost=(p.dash?20:0)+(match.ball.dribbles>=3?Football.STREAK_BOOST*100:0);
        if(e==='shot'&&match.ball.dribbles<3)break;
        special=e==='special'?.96:e==='volley'?.8:.54;
        const title=e==='volley'?'凌空射门':e==='shot'?'连击射门':e==='drive'?'大力抽射':match.clubs[p.team].power;
        $('#special').classList.toggle('volley',e==='volley');
        $('#special').textContent=title+(boost?' +'+boost+'%':' !');
        hits.hidden=true;comboTime=0;
        $('#special').hidden=false;break
      }
      case 'kickoff':signalTime=comboTime=0;kickoffBanner();break;
      case 'needBall':message('带球时按 I 过人');break;
      case 'emptyFeint':message('假动作恢复中');break;
      case 'cross':if(!p.team)message(p===match.hero?'传中！':'门前接应！');break;
      case 'feint':if(p===match.hero)message(p.feint.side===0?'拉球后撤':p.feint.side<0?'向上突破':'向下突破');break;
      case 'fooled':case 'read':
        if(match.ball.owner===match.hero)message(e==='fooled'?'晃开了！':'被识破了！');
        break;
      case 'launch':case 'keeperFly':
        comboTime=1.2;combo.hidden=false;
        hits.hidden=false;hits.textContent=match.ball.hits+' HIT';
        remaining.textContent=e==='keeperFly'?'门将被击飞！':'剩余威力 '+Math.round(match.ball.force);
        if(!view.reduce)combo.animate([{scale:'1.3'},{scale:'1'}],{duration:190,easing:'ease-out'});
        break;
      case 'keeperSlide':message('门将抱球后滑！');break;
      case 'parry':message('脱手了！');break;
      case 'save':message('门将扑救！');break;
      case 'cleanCatch':message('门将接稳了远射必杀！');break;
      case 'call':message('传给我！');break;
      case 'incoming':message('准备接球！');break;
      case 'already':message('你已持球');break;
      case 'unavailable':message('队友持球时可要球');break;
      case 'receive':if(p===match.hero)signalTime=0;break;
      case 'whistle':$('#callout').hidden=true;break;
      case 'goal':special=signalTime=comboTime=0;goalBanner(p);break;
      case 'end':
        if(mode==='league'&&Season.finish(season,round,match.sides[0].goals,match.sides[1].goals,session.save()))persist();
        end();break
    }
  }
  const sides=all('.side'),clock=$('time'),powers=all('.power div'),scores=all('.side b');
  function hud(){
    const time=Math.ceil(match.time),str='0'+Math.floor(time/60)+':'+String(time%60).padStart(2,'0');
    if(clock.textContent!==str)clock.textContent=str;
    clock.classList.toggle('low',time<11);
    match.sides.forEach((s,i)=>{
      if(scores[i].textContent!==String(s.goals))scores[i].textContent=s.goals;
      powers[i].style.width=s.power+'%';powers[i].classList.toggle('full',s.power>=100)
    });
    if(special<=0)$('#special').hidden=true;
    if(signalTime<=0){
      const p=match.hero;
      const marked=match.phase==='play'&&match.ball.owner===p&&(p.charge||Football.W-p.x<450)&&match.shotPressure(p)>=Football.MARKED;
      signal.hidden=!marked;
      if(marked&&signal.textContent!=='贴防中 · 射门受限')signal.textContent='贴防中 · 射门受限'
    }
    const shot=match.ball;
    const volley=match.phase==='play'&&match.volleyReady();
    volleyCue.hidden=!volley;
    if(volley){
      const armed=shot.volleyAim!==null;
      const bonus=match.volleyBonus(0,shot.tx,shot.ty);
      const range=match.rules<9?'':bonus===1?' · 强力':bonus===0?' · 普通威力':' · 威力减弱';
      const cue=(armed?'准备凌空射门':touch.hidden?'J　凌空射门':'点按「凌空」射门')+range;
      if(volleyCue.textContent!==cue)volleyCue.textContent=cue;
      volleyCue.classList.toggle('armed',armed)
    }
    const run=match.streak;
    streak.hidden=match.phase!=='play'||!run.count;
    if(!streak.hidden){
      const label=run.count>=3?'射门威力 +15%':run.energy?'能量 +'+run.energy:'能量已满';
      const text='连过 '+run.count+' 人　'+label;
      if(reward.textContent!==text){
        streak.dataset.level=Math.min(3,run.count);
        praise.textContent=run.count>=3?'UNSTOPPABLE!':run.count===2?'AMAZING!':'NICE!';
        reward.textContent=text
      }
      streakBar.style.transform='scaleX('+run.left/Football.STREAK_TIME+')'
    }
    if(match.phase==='play'&&shot.shot&&shot.tier!=='normal'&&!match.block){
      combo.hidden=false;
      const value='剩余威力 '+Math.round(shot.force);
      if(remaining.textContent!==value)remaining.textContent=value
    }else if(comboTime<=0)combo.hidden=true;
    const p=match.hero,active=p.dash>0,cool=p.sprintCD>0;
    const phase=active?'active':cool?'cool':'ready';
    if(sprint.dataset.phase!==phase){
      sprint.dataset.phase=phase;
      sprintLabel.textContent=active?'冲刺中':cool?'冲刺冷却':'冲刺'
    }
    const count=active||cool?(Math.ceil((p.dash||p.sprintCD)*10)/10).toFixed(1)+' 秒':'就绪';
    if(sprintTime.textContent!==count)sprintTime.textContent=count;
    bar.style.width=100*(active?p.dash/SPRINT:1-p.sprintCD/COOLDOWN)+'%';
    const feintCount=p.feintCD?(Math.ceil(p.feintCD*10)/10).toFixed(1)+'s':'已满';
    if(feintTime.textContent!==feintCount)feintTime.textContent=feintCount;
    if(feint.dataset.count!==String(p.feints)){
      feint.dataset.count=p.feints;stock.textContent=p.feints+'/'+FEINT_MAX;
      feint.dataset.phase=p.feints?'ready':'cool';
      charges.forEach((slot,i)=>{
        slot.style.setProperty('--pct',i<p.feints?'100%':'0%');
        slot.style.setProperty('--fill',i===p.feints?'#ffd462':'#edacff')
      })
    }
    if(p.feintCD)charges[p.feints].style.setProperty('--pct',100*(1-p.feintCD/FEINT_CD)+'%');
    if(!touch.hidden){
      const attacking=match.ball.owner===p;
      const shootButton=$('#touch [data-key=shoot]');
      shootButton.textContent=volley?'凌空':attacking||shot.target===p&&match.rules>=6?'射门':'铲球';
      shootButton.classList.toggle('volley',volley);
      $('#touch [data-key=pass]').textContent=attacking&&match.cross?.receiver?'传中':'传球';
      $('#touch [data-key=pass]').classList.toggle('unavailable',!attacking);
      $('#touch [data-key=feint]').classList.toggle('unavailable',!attacking||!p.feints||!!p.feint||!!p.charge);
      $('#touch [data-key=call]').classList.toggle('unavailable',attacking||match.ball.owner?.team!==0);
      $('#touch [data-key=dash]').classList.toggle('active',active);
      $('#touch [data-key=dash]').classList.toggle('unavailable',cool)
    }
  }
  let replay=null;
  const seek=$('#seek'),toggleButton=$('#transport [data-do=toggleReplay]');
  function scoreboard(m){
    sides.forEach((side,i)=>{
      side.style.setProperty('--kit',m.kits[i].kit);side.querySelector('strong').textContent=m.clubs[i].name
    })
  }
  function watch(goals){
    replay={from:screen,goals,index:0,rate:1,view:new Graphics.View($('#pitch'))};
    show('replay');$('#transport [data-do=rate]').textContent='1×';
    playGoal(0)
  }
  function playGoal(index){
    const n=replay.goals.length;
    replay.index=(index+n)%n;
    const goal=replay.goals[replay.index];
    replay.goal=goal;replay.pos=0;replay.shown=-1;replay.paused=false;
    seek.max=goal.frames.length-1;seek.value=0;
    toggleButton.textContent='暂停';
    $('#replayTitle').textContent='▶ 进球回放　'+(replay.index+1)+' / '+n;
    $('#replayInfo').textContent=clockText(goal.at)+'　'+goal.club+' · '+goal.player+'　'+goal.shot+
      (goal.dribbles>=2?' · 连过 '+goal.dribbles+' 人':'');
    $('#replayGoal').textContent=goal.shot==='凌空射门'?'VOLLEY GOAL!':goal.dribbles>=2?'SUPER GOAL!':'GOAL!';
    scoreboard(goal.frames[0]);
    drawReplay(true)
  }
  function drawReplay(jump=false){
    const r=replay,index=Math.min(r.goal.frames.length-1,Math.floor(r.pos));
    if(index===r.shown&&!jump)return;
    const m=r.goal.frames[index];
    if(jump){
      r.view.emit('kickoff');r.view.camera=Football.clamp(m.ball.x,r.view.center-50,Football.W-r.view.center+50)
    }else{
      for(let i=r.shown+1;i<=index;i++){
        const frame=r.goal.frames[i];
        for(const [event,id] of frame.events){
          r.view.emit(event,event==='shock'?frame.ball:frame.players[id],frame);
          if(['goal','shot','special','drive','volley','launch','keeperFly','pass','save','dribble'].includes(event))audio.sound(event,frame.streak.count)
        }
      }
    }
    r.view.paint(m,jump?0:(index-r.shown)/Season.fps,true);
    r.shown=index;seek.value=index;
    clock.textContent=clockText(Math.ceil(m.time));clock.classList.remove('low');
    m.sides.forEach((s,i)=>scores[i].textContent=s.goals);
    $('#replayGoal').hidden=index<r.goal.strike
  }
  function toggleReplay(){
    if(replay.pos>=replay.goal.frames.length){playGoal(0);return}
    replay.paused=!replay.paused;toggleButton.textContent=replay.paused?'播放':'暂停'
  }
  function advanceReplay(elapsed){
    if(replay.paused)return;
    replay.pos+=elapsed*Season.fps*replay.rate;
    if(replay.pos>=replay.goal.frames.length){
      if(replay.index+1<replay.goals.length){playGoal(replay.index+1);return}
      replay.paused=true;toggleButton.textContent='重播'
    }
    drawReplay()
  }
  seek.oninput=()=>{
    if(!replay)return;
    replay.pos=+seek.value;replay.paused=true;toggleButton.textContent='播放';drawReplay(true)
  };
  function exitReplay(){
    const from=replay.from;replay=null;
    if(from==='hub'){hub();return}
    end();view.paint(match,0);hud()
  }
  function start(){
    const league=mode==='league';
    const config=league?Season.settings(season):{...options,teams:[options.teams[0],opponents[round]]};
    session=new Season.Session(config,league?season.pending:null);
    match=session.match;session.notify=event;special=signalTime=comboTime=0;
    if(match.phase==='end'){event('end');return}
    $('#round').textContent=league?'联赛　'+(round+1)+' / '+Season.rounds+'　'+(Season.fixture(season).home?'主场':'客场'):
      mode==='cup'?'疾风杯　'+(round+1)+' / '+opponents.length:'快速比赛　'+level[options.difficulty];
    show('play');
    view.emit('kickoff');$('#callout').hidden=true;
    if(match.phase==='ready')kickoffBanner();
    if(match.phase==='goal')goalBanner(match.scorer);
    scoreboard(match);
    const sideTips=(player,ks)=>'<span><em>'+player+'</em>'+ks.map((k,i)=>keys(k)+['移动','射门/铲球','传球','冲刺','假动作','要球'][i]).join('')+'</span>';
    $('#tips').innerHTML=sideTips('1P',['WASD','J','K','L','I','Space'])+'<span><em>J 橙色松手抽射 · 满能量按到金色必杀</em>'+keys('Esc')+'暂停</span>';
    view.paint(match,0);hud()
  }
  function back(){
    if(screen==='replay'){exitReplay();return}
    if(screen==='hub'){show('home');select(1,false);return}
    if(screen==='saves'){hub();return}
    if(screen==='newSeason'&&season){saves();return}
    if(screen==='confirm'){candidate=null;if(saveReturn==='saves')saves();else leagueSetup();return}
    if(screen==='end'&&mode==='league'){hub(true);return}
    if(screen==='roster'){
      if(rosterFrom==='pause')pause();else if(rosterFrom==='hub')hub();else setup();
      select(list().findIndex(el=>el.dataset.do==='roster'),false)
    }
    else if(screen==='guide'&&guideFrom==='pause'){pause();select(1,false)}
    else if(screen==='pause')show('play');
    else if(screen==='play')pause();
    else if(screen!=='home'){
      const i=screen==='guide'?3:screen==='newSeason'?1:mode==='quick'?2:0;
      show('home');select(i,false)
    }
  }
  async function fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if($('#frame').requestFullscreen)await $('#frame').requestFullscreen();
      else if(document.webkitFullscreenElement)document.webkitExitFullscreen();
      else $('#frame').webkitRequestFullscreen()
    }catch{}
  }
  function act(name){
    if(name==='sound'){audio.toggle();return}
    if(name==='fullscreen'){fullscreen();return}
    audio.sound(['back','home'].includes(name)?'back':'ok');
    switch(name){
      case 'account':account.show();break;
      case 'cup':case 'quick':mode=name;setup();break;
      case 'league':mode='league';if(season)hub(true);else newSeason();break;
      case 'newSeason':newSeason();break;
      case 'create':propose(Season.create(draft.club,draft.difficulty,draft.duration));break;
      case 'accept':acceptSeason();break;
      case 'saves':saves();break;
      case 'save':persist();saves();break;
      case 'export':download();break;
      case 'import':$('#importFile').click();break;
      case 'toHub':hub(true);break;
      case 'table':hub(true);break;
      case 'schedule':tab='schedule';page=Math.max(0,season.results.length-1);hub();break;
      case 'prevPage':case 'nextPage':turnPage(name==='prevPage'?-1:1);break;
      case 'playRound':round=season.results.length;start();break;
      case 'highlights':watch(session.highlights.goals);break;
      case 'lastReplay':{
        const saved=new Season.Session(Season.settings(season,season.results.length-1),season.last);
        if(saved.highlights.goals.length)watch(saved.highlights.goals);
        else $('#content .tip').textContent='上场回放不可用';
        break
      }
      case 'toggleReplay':toggleReplay();break;
      case 'exitReplay':exitReplay();break;
      case 'prevGoal':case 'nextGoal':playGoal(replay.index+(name==='prevGoal'?-1:1));break;
      case 'rate':replay.rate=replay.rate===1?.5:replay.rate===.5?2:1;$('#transport [data-do=rate]').textContent=replay.rate+'×';break;
      case 'first':
        opponents=[options.teams[1]];
        if(mode==='cup'){
          const pool=clubs.map((_,i)=>i).filter(i=>!options.teams.includes(i));
          while(opponents.length<3)opponents.push(...pool.splice(Math.floor(Math.random()*pool.length),1))
        }
        round=0;start();break;
      case 'next':round++;start();break;
      case 'start':start();break;
      case 'guide':guide();break;
      case 'roster':roster();break;
      case 'home':show('home');break;
      case 'pause':pause();break;
      case 'resume':show('play');break;
      case 'back':back();break
    }
  }
  document.addEventListener('fullscreenchange',()=>{
    $('#fullscreen i').dataset.icon=document.fullscreenElement?'collapse':'expand';Art.drawIcons($('#tools'))
  });
  if(!document.fullscreenEnabled&&!document.webkitFullscreenEnabled)$('#fullscreen').hidden=true;
  document.addEventListener('pointerdown',e=>{
    document.body.classList.remove('keys');
    if(e.pointerType==='touch'){coarse=true;if(screen==='play')touch.hidden=false}
    audio.start()
  });
  document.addEventListener('pointermove',e=>{
    if(account.open)return;
    if(screen==='play'||e.pointerType!=='mouse')return;
    const el=e.target.closest('.arcade,.team,.setting');if(!el)return;
    const i=list().indexOf(el);if(i>=0&&cursor!==i)select(i)
  });
  document.addEventListener('click',e=>{
    const el=e.target.closest('button');if(!el)return;
    if(el.hasAttribute('data-club')){select(+el.dataset.club);return}
    if(el.hasAttribute('data-side')){audio.sound('move');changeSide(+el.dataset.side);return}
    if(el.hasAttribute('data-player')){select(list().indexOf(el));return}
    if(el.dataset.do)act(el.dataset.do);
    if(el.dataset.delta)adjust(+el.dataset.row,+el.dataset.delta)
  });
  window.addEventListener('keydown',e=>{
    if(account.open)return;
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const k=e.code;
    if(!controls.has(k)&&!['KeyV','KeyF','KeyP','Enter','NumpadEnter','Escape'].includes(k))return;
    e.preventDefault();if(e.repeat)return;
    audio.start();
    if(k==='KeyV'||k==='KeyF'){act(k==='KeyV'?'sound':'fullscreen');return}
    if(k==='Escape'||k==='KeyP'&&['pause','play'].includes(screen)){act('back');return}
    if(screen==='play'){
      if(controls.has(k)){down.add(k);pressed.add(k)}
      return
    }
    if(screen==='replay'){
      if(['Space','Enter','NumpadEnter','KeyJ','KeyP'].includes(k))toggleReplay();
      if(['ArrowLeft','KeyA'].includes(k))act('prevGoal');
      if(['ArrowRight','KeyD'].includes(k))act('nextGoal');
      if(['ArrowUp','ArrowDown','KeyK'].includes(k))act('rate');
      return
    }
    if(e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible')&&!document.body.classList.contains('keys')&&['Enter','Space'].includes(k)){
      e.target.click();return
    }
    document.body.classList.add('keys');document.activeElement?.blur();
    if(['ArrowUp','KeyW','ArrowDown','KeyS'].includes(k)){
      const delta=['KeyW','ArrowUp'].includes(k)?-1:1;
      if(screen==='newSeason'&&cursor<clubs.length){
        const cols=getComputedStyle($('.club-grid')).gridTemplateColumns.split(' ').length;
        const next=cursor+delta*cols;
        select(next>=clubs.length?clubs.length:next<0?-1:next)
      }else select(cursor+delta)
    }
    else if(['ArrowLeft','KeyA','ArrowRight','KeyD'].includes(k)){
      const delta=['KeyA','ArrowLeft'].includes(k)?-1:1;
      if(screen==='setup')adjust(cursor,delta);
      if(screen==='hub')turnPage(delta);
      if(screen==='newSeason'){
        if(cursor<clubs.length)select((cursor+delta+clubs.length)%clubs.length);
        else if(cursor<clubs.length+2)adjust(cursor-clubs.length+2,delta);
        else select(cursor===clubs.length+2?cursor+1:cursor-1)
      }
      if(screen==='roster'){audio.sound('move');changeSide(1-rosterSide)}
    }else if(['Enter','NumpadEnter','KeyJ','Space'].includes(k)){
      if(screen==='newSeason'&&cursor<clubs.length+2){select(-1);return}
      const action=list()[cursor]?.dataset.do;
      act(action||(screen==='setup'?'first':'back'))
    }
  });
  window.addEventListener('keyup',e=>down.delete(e.code));
  const lost=()=>{resetKeys();if(screen==='play')pause();else if(screen==='replay'&&!replay.paused)toggleReplay()};
  window.addEventListener('blur',lost);document.addEventListener('visibilitychange',()=>{if(document.hidden)lost()});
  const stick={x:0,y:0,id:null};
  const pad=$('#stick');
  function steer(e){
    if(e.pointerId!==stick.id)return;
    const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    const scale=Math.max(Math.hypot(x,y),r.width*.23);
    stick.x=Math.abs(x/scale)<.22?0:x/scale;stick.y=Math.abs(y/scale)<.22?0:y/scale;
    pad.firstChild.style.transform='translate('+stick.x*r.width*.26+'px,'+stick.y*r.height*.26+'px)'
  }
  pad.onpointerdown=e=>{stick.id=e.pointerId;pad.setPointerCapture(e.pointerId);steer(e)};
  pad.onpointermove=steer;pad.onlostpointercapture=()=>{stick.id=null;stick.x=stick.y=0;pad.firstChild.style.transform=''};
  all('#touch button').forEach(el=>{
    const code=bind[el.dataset.key][0];
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);pressed.add(code);down.add(code);el.classList.add('pressed')};
    el.onlostpointercapture=()=>{down.delete(code);el.classList.remove('pressed')}
  });
  function input(){
    const held=name=>bind[name].some(k=>down.has(k)),tap=name=>bind[name].some(k=>pressed.has(k));
    return {x:stick.x+held('right')-held('left'),y:stick.y+held('down')-held('up'),
      shoot:tap('shoot'),held:held('shoot'),pass:tap('pass'),call:tap('call'),dash:tap('dash'),feint:tap('feint')}
  }
  let last=performance.now(),buffer=0;
  const dt=Season.dt;
  function frame(now){
    const elapsed=Math.min(.075,(now-last)/1000);last=now;
    if(screen==='play'){
      buffer+=elapsed;
      while(buffer>=dt&&screen==='play'){
        const active=match.phase==='play'&&match.freeze<=0;
        session.tick(input());buffer-=dt;
        if(active||match.phase==='goal')pressed.clear()
      }
      special-=elapsed;signalTime-=elapsed;comboTime-=elapsed;view.paint(match,elapsed);hud()
    }else{
      buffer=0;
      if(screen==='replay')advanceReplay(elapsed)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
})();
