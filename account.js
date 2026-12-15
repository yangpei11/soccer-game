'use strict';
// The public and offline builds only offer a handoff to the hosted edition.
// Only the hosted edition contains the data-cloud flag and accepts passwords.
function leagueAccount({getSeason,switchSeason,report,exportSave}){
  const hosted=document.documentElement.hasAttribute('data-cloud');
  const {url,pages}=LeagueCloud;
  const box=document.createElement('dialog');
  box.id='accountBox';box.setAttribute('aria-labelledby','accountTitle');
  document.querySelector('#arena').append(box);
  const badge=document.querySelector('#account span');
  const find=selector=>box.querySelector(selector);
  let user=null,guest=null,transfer=null,waiting=false,receiving=false;
  const label=s=>Football.clubs[s.club].name+' · 已踢 '+s.results.length+' 轮'+(s.pending?' · 比赛中':'');
  const primary=(text,action)=>'<button class="arcade action" type="button" data-account="'+action+'">'+text+'</button>';
  const minor=(text,action)=>'<button class="minor" type="button" data-account="'+action+'">'+text+'</button>';
  const status='<p role="status"></p>';
  function message(text){find('[role=status]').textContent=text}
  function panel(title,body){
    box.innerHTML='<header><h2 id="accountTitle">'+title+'</h2><button aria-label="关闭" data-account="close">×</button></header>'+
      '<section>'+body+'</section>';
    if(!box.open)box.showModal();
    box.scrollTop=0
  }
  function update(text){
    badge.textContent=user?user.name+(user.conflict?' · 存档冲突':user.pending?' · 待同步':''):'登录 / 注册';
    report(text);
    if(box.open&&find('[data-info]'))find('[data-info]').textContent=text
  }
  function form(register=false){
    panel(register?'注册球员':'球员登录',
      '<form><label>用户名<input name="username" autocomplete="username" required maxlength="32" placeholder="2–16 个汉字、字母、数字或下划线"></label>'+
      '<label>密码<input name="password" type="password" autocomplete="'+(register?'new':'current')+'-password" required minlength="8" maxlength="128" placeholder="至少 8 个字符"></label>'+
      (register?'<label>确认密码<input name="repeat" type="password" autocomplete="new-password" required maxlength="128" placeholder="再输入一次密码"></label>'+
        '<p>请使用游戏专用密码。未绑定邮箱，忘记密码将无法找回进度。</p>':
        '<p>登录后自动读取联赛，暂停和赛后自动保存。</p>')+
      status+'<button class="arcade action" type="submit">'+(register?'注册并登录':'登录')+'</button></form>'+
      (register?minor('已有账号，去登录','login'):minor('没有账号？注册球员','register')));
    const el=find('form');
    el.onsubmit=async e=>{
      e.preventDefault();
      if(waiting||receiving)return;
      const data=new FormData(el);
      if(register&&data.get('password')!==data.get('repeat')){message('两次输入的密码不一致');return}
      waiting=true;
      box.querySelectorAll('button,input').forEach(b=>b.disabled=true);
      message(register?'正在创建云存档…':'正在读取联赛…');
      try{
        const account=await LeagueCloud.login(data.get('username'),data.get('password'),register,update);
        const current=account.initial?Season.parse(account.initial):null;
        guest=getSeason();
        user=account;
        switchSeason(current,user.status);
        update(user.status);
        if(user.conflict)resolveConflict();
        else if(!current&&(transfer||guest))offerGuest();
        else{
          box.close();
          if(user.pending)user.retry()
        }
      }catch(err){
        message(err instanceof TypeError||err.name==='TimeoutError'?'连接失败，请检查网络后重试':err.status||/^(用户名|密码|请使用)/.test(err.message)?err.message:'读取失败，原有存档已保留')
      }finally{
        waiting=false;
        el.querySelectorAll('input[type=password]').forEach(input=>input.value='');
        box.querySelectorAll('button,input').forEach(b=>b.disabled=false)
      }
    };
    if(receiving)message('正在接收本机联赛…');
    if(!matchMedia('(pointer: coarse)').matches)el.elements.username.focus()
  }
  function offerGuest(){
    panel('带上已有联赛',
      '<p><strong>'+label(transfer||guest)+'</strong></p><p>这个账号还没有云存档。要复制这份进度吗？原来的游客存档会保留。</p>'+
      primary('复制到云端','copy')+minor('先不复制','close'))
  }
  function resolveConflict(){
    const cloud=Season.parse(user.conflict.text);
    panel('选择联赛进度','<p>另一台设备已保存，自动上传已暂停。</p>'+
      '<p>云端　<strong>'+label(cloud)+'</strong><br>本机　<strong>'+label(getSeason())+'</strong></p>'+
      primary('读取云端进度','useRemote')+minor('用本机覆盖云端','useLocal')+minor('先导出本机备份','export'))
  }
  function manage(){
    if(user.conflict){resolveConflict();return}
    const s=getSeason();
    panel('联赛云存档','<p><strong id="playerName"></strong></p><p>'+(s?label(s):'还没有联赛')+'</p>'+
      '<p data-info></p>'+status+
      (!s&&(guest||transfer)?primary('复制游客存档','offer'):user.pending?primary('重新同步','retry'):primary('返回游戏','close'))+
      (s&&user.pending?minor('导出备份','export'):'')+minor('退出登录','logout'));
    find('#playerName').textContent=user.name;
    find('[data-info]').textContent=user.status
  }
  function show(){
    if(hosted){if(user)manage();else form();return}
    if(!getSeason()){location.assign(url+'/?login');return}
    panel('联赛云存档','<p>即将在云存档版登录或注册。</p><p><strong>'+label(getSeason())+'</strong></p>'+
      '<p>可把游客联赛带到新页面，登录后再决定是否上传。请保留此页面直到转移完成。</p>'+status+
      primary('带上本机联赛','transfer')+minor('仅登录或注册','visit'))
  }
  function sendGuest(){
    const snapshot=JSON.stringify(getSeason());
    const target=window.open(url+'/?login&transfer','_blank');
    if(!target){message('请允许打开新标签页，或导出备份后在云存档版导入。');return}
    function receive(e){
      if(e.origin!==url||e.source!==target||e.data!=='league-ready')return;
      target.postMessage({type:'league-copy',snapshot},url);
      window.removeEventListener('message',receive);
      box.close()
    }
    window.addEventListener('message',receive);
    setTimeout(()=>window.removeEventListener('message',receive),60000)
  }
  function receiveGuest(){
    receiving=true;
    function finish(text){
      receiving=false;
      window.removeEventListener('message',receive);
      window.opener=null;
      if(box.open&&find('form'))message(text)
    }
    function receive(e){
      if(e.source!==window.opener||![pages,'null'].includes(e.origin)||e.data?.type!=='league-copy')return;
      try{
        const text=e.data.snapshot;
        if(typeof text!=='string'||text.length>8000000)throw Error();
        transfer=Season.parse(text);
        finish('已带上本机联赛，登录后可确认复制。')
      }catch{finish('无法读取本机联赛，请改用导入备份。')}
    }
    window.addEventListener('message',receive);
    // The readiness signal is public. Only the opener sends any save data.
    window.opener?.postMessage('league-ready','*');
    setTimeout(()=>{if(receiving)finish('未收到联赛，可登录后再导入 JSON 备份。')},5000)
  }
  box.addEventListener('cancel',e=>{if(waiting)e.preventDefault()});
  box.addEventListener('close',()=>{if(!box.open)box.replaceChildren()});
  box.addEventListener('click',e=>{
    if(waiting)return;
    const action=e.target.closest('button')?.dataset.account;
    switch(action){
      case 'close':box.close();break;
      case 'login':form();break;
      case 'register':form(true);break;
      case 'visit':location.assign(url+'/?login');break;
      case 'transfer':sendGuest();break;
      case 'offer':offerGuest();break;
      case 'copy':{
        const copy=Season.parse(JSON.stringify(transfer||guest));
        switchSeason(copy,'正在同步…');box.close();user.save(JSON.stringify(copy));break
      }
      case 'retry':box.close();user.retry();break;
      case 'export':exportSave();break;
      case 'useRemote':{
        const other=Season.parse(user.conflict.text);
        user.resolve(false);switchSeason(other,user.status);box.close();break
      }
      case 'useLocal':user.resolve(true);box.close();break;
      case 'logout':
        if(user.working){message('正在同步，请稍后再退出。');return}
        if(user.pending&&!window.confirm('进度尚未上传，建议先导出备份。仍要退出登录吗？'))return;
        user.close();user=null;transfer=null;badge.textContent='登录 / 注册';
        switchSeason(guest,guest?'已读取本地存档':'');guest=null;box.close();break
    }
  });
  window.addEventListener('online',()=>{if(user?.pending&&!user.conflict)user.retry()});
  window.addEventListener('beforeunload',e=>{
    if(user?.pending){e.preventDefault();e.returnValue=true}
  });
  const params=new URLSearchParams(location.search);
  if(hosted&&params.has('login')){
    if(params.has('transfer'))receiveGuest();
    history.replaceState(null,'',location.pathname);form()
  }
  return {show,get open(){return box.open},get current(){return user}}
}
