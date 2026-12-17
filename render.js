'use strict';
const Graphics=(()=>{
  const {W,POST,BAR,BOX,DRIVE,SPECIAL,clamp}=Football;
  const ink='#081533',white='#fffef5',gold='#ffde29',skin='#ffbf83',shade='#d56441',round=Math.round;
  const ice='#53fff7',violet='#712dff';
  const coast=new Image();coast.src='assets/coast.png';
  const make=(w,h)=>{const el=document.createElement('canvas');el.width=w;el.height=h;return el};
  function box(c,x,y,w,h,color){
    c.fillStyle=color;c.fillRect(round(x),round(y),round(w),round(h))
  }
  function oval(c,x,y,w,h,col){
    c.fillStyle=col;for(let i=-h;i<=h;i++){
      const span=round(w*Math.sqrt(1-(i/(h+.45))**2));c.fillRect(round(x)-span,round(y)+i,span*2+1,1)
    }
  }
  function line(c,x,y,u,v,s,col){
    const steps=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v)))||1;
    const offset=Math.floor(s/2);
    c.fillStyle=col;
    for(let i=0;i<=steps;i++)c.fillRect(round(x+(u-x)*i/steps)-offset,round(y+(v-y)*i/steps)-offset,s,s)
  }
  function pattern(c,x,y,rows,palette){
    rows.forEach((row,j)=>{for(let i=0;i<row.length;i++){const col=palette[row[i]];if(col)box(c,x+i,y+j,1,1,col)}})
  }
  const head=[
    '    XX    X  X   ',
    '  X XhX XXhXXhX  ',
    '  XhXhhXhhhhhhXX ',
    ' XXhhhhlhhhlhhhhX',
    ' XhhlllhhllhhhhX ',
    'XXhhhhhhhhhXXhXX ',
    ' XhXXbbbbbbbXXX  ',
    'XhhXbbBBBBBBBBX  ',
    ' XhXXhhXssXsssX  ',
    ' XhhXhxsXXsXsxX  ',
    '  XhxxsswwXswXX  ',
    '  XxsxsswwXswsX  ',
    '   XXxsssssssssX ',
    '    XxxssswssXX  ',
    '     XXxxsssX    ',
    '       XXXXX     '];
  const hair=[['#1a2360','#405cb4'],['#6d2d22','#b65b30'],['#2f1942','#793e86'],['#b65315','#ffad32'],['#121e4b','#2647a3'],
    ['#42233b','#a24a75'],['#71320f','#ca861f'],['#183240','#267272'],['#351b55','#6c4eb9'],['#693c1b','#f3aa32'],['#111f51','#3b5ca7']];
  function athlete(c,p,club,t=0,celebrate=false,depth=0){
    const id=p.id===Football.STRIKER?10:p.id===Football.STRIKER-1?9:p.id,dir=p.dir||1;
    const main=id?club.kit:'#14ad82',dark=id?club.dark:'#07546a',trim=id?club.trim:'#84ffba';
    const running=p.speed>12,slide=p.slide>0,dive=p.dive>0&&!p.id,down=p.stun>0,air=p.z>0;
    const kick=p.kick>0,sprinting=p.dash>0;
    const volley=p.volley&&kick&&!celebrate&&!down&&!slide;
    const swing=volley?clamp((.25-p.kick)/.16,0,1):0;
    const stride=running?Math.sin(p.run):0,bob=running?Math.abs(stride)*2:Math.sin(t*3+id)*.55;
    c.save();c.scale(dir,1);
    if(p.impact){
      const swirl=p.impact.type==='curve',f=clamp((1.5-p.stun)/(swirl?.94:.68),0,1);
      c.translate(0,-9);c.rotate(p.impact.sign*Math.PI*(swirl?6.5:4.5)*(1-(1-f)**1.6));c.translate(0,14)
    }else if(down){c.translate(-2,-6);c.rotate(p.stun>.43?Math.PI*.6:Math.PI*.49);c.translate(0,13)}
    if(p.carry){
      c.translate(0,-12);c.rotate(-(p.carry.fly?.77:.3)*Math.min(1,p.carry.progress*5));c.translate(0,12)
    }
    if(p.feint)c.rotate(.31*p.feint.lean);
    if(dive){
      const tilt=Math.min(1,p.dive/.13);
      c.translate(0,-10*tilt);c.rotate(1.17*tilt);c.translate(0,14*tilt)
    }
    if(slide)c.translate(-3,1);
    const y=slide?-6:volley?-14:-14+round(bob),lean=slide?-5:volley?-5+round(6*swing):running?(sprinting?5:3):0;
    const limb=(x1,y1,x2,y2,col)=>{line(c,x1,y1,x2,y2,5,ink);line(c,x1,y1,x2,y2,3,col)};
    function leg(sign){
      let kneeX=sign*3+stride*sign*4,footX=sign*4+sign*stride*5,footY=-2;
      let kneeY=y+6;
      if(running){kneeX+=2;footX=sign*stride*9-2;footY-=Math.max(0,-stride*sign*6)}
      if(air||celebrate){kneeX=sign*5+1;footX=sign*6-1;footY-=sign>0?6:3;kneeY-=sign>0?4:0}
      if(p.feint){footX=sign*10;footY-=Math.max(0,sign*p.feint.lean*6);kneeX=sign*6}
      if(slide){
        const reach=Football.slideReach(p)/Math.max(1,p.speed);
        footX=sign>0?1+Math.abs(p.vx)*reach:6;
        footY=sign>0?-2+p.vy*reach*depth:-2;
        kneeX=sign>0?footX*.5:2;kneeY=sign>0?-3+footY*.5:-4
      }
      if(kick&&sign>0){kneeX=6;kneeY=y+1;footX=12;footY=y+(air?-4:3)}
      if(volley){
        if(sign>0){
          // Meet the incoming ball on either side, then swing through towards goal.
          const {dx,dy,z}=p.volley;
          footX=clamp(dir*dx,-15,15)*(1-swing)+14*swing;
          footY=clamp(dy*depth-z-6,-25,-6)*(1-swing)-17*swing-7*Math.sin(swing*Math.PI);
          kneeX=footX*.6+2;kneeY=(footY+y)*.5-4
        }else {kneeX=-4;kneeY=-8;footX=-7;footY=-2}
      }
      limb(sign*2,y+1,kneeX,kneeY,shade);limb(kneeX,kneeY,footX,footY,white);
      box(c,kneeX-1,kneeY,3,2,main);box(c,footX-2,footY-1,7,4,ink);box(c,footX+4,footY,2,2,ink);
      box(c,footX,footY,3,1,'#657699');box(c,footX+1,footY+2,3,1,main)
    }
    function arm(sign){
      const side=sign>0?1:-1;
      let dy=celebrate||dive?-9:air?0:running?4-sign*stride*3:6;
      let dx=side*(running?6:7)-stride*4,elbow=side*6-stride*3;
      if(kick||slide||air){dx=sign*10;elbow=sign*7}
      if(volley){dx=sign*13;dy=sign>0?3:-6;elbow=sign*8}
      if(p.carry){dx=12;dy=2+sign*4;elbow=6}
      const x=lean+dx,y1=y-5;
      limb(lean+side*3,y-6,lean+elbow,y1+dy*.65,dark);
      limb(lean+elbow,y1+dy*.65,x,y1+dy,skin);
      box(c,x-1,y1+dy-1,3,3,id?skin:white);
      box(c,lean+side*4-1,y-6,3,2,trim)
    }
    arm(1);leg(-1);leg(1);
    box(c,-5,y-3,11,7,ink);box(c,-4,y-2,9,4,id?white:dark);
    box(c,-4,y+1,3,1,'#8791c0');box(c,0,y+2,1,2,ink);box(c,3,y,1,2,main);
    limb(0,y-2,lean,y-7,main);
    for(let j=0;j<8;j++){
      const x=round(lean*(1-j/8));
      box(c,x-5,y-8+j,11,1,ink);box(c,x-4,y-8+j,9,1,dark);box(c,x-2,y-8+j,7,1,main)
    }
    box(c,lean+2,y-6,2,4,white);box(c,lean-2,y-7,4,2,trim);box(c,lean,y-7,3,1,white);
    arm(-1);
    const hx=lean+(kick?-2:0),hy=y-22;
    if(id===10||sprinting){
      line(c,hx-5,hy+7,hx-13,hy+(running?5:10),2,club.band);
      line(c,hx-5,hy+7,hx-11,hy+(running?9:13),2,club.band)
    }
    const [h,l]=hair[id];
    const colors={X:ink,h,l,B:id===10?'#ff7770':trim,b:id===10?club.band:dark,s:skin,x:shade,w:white};
    pattern(c,hx-8,hy,head,colors);
    if(id===1||id===6)box(c,hx-2,hy+2,6,2,h);
    if(id===2||id===8){box(c,hx-9,hy+1,4,6,ink);box(c,hx-8,hy+2,4,4,h)}
    if(id===3||id===9)box(c,hx-4,hy+1,6,2,l);
    if(down){
      box(c,hx,hy+10,5,2,skin);box(c,hx,hy+10,3,1,ink);
      if(!p.impact)for(let i=0;i<3;i++)box(c,hx+Math.cos(t*9+i*2)*8,hy-3+Math.sin(t*9+i*2),2,2,gold)
    }
    if(celebrate||p.charge>.23)box(c,hx+2,hy+13,3,2,'#a61c26');
    c.restore()
  }
  function portrait(canvas,team,dir,id=Football.STRIKER){
    const c=canvas.getContext('2d');c.clearRect(0,0,42,42);c.save();c.translate(dir>0?19:23,39);
    oval(c,0,-1,12,2,'#0005');athlete(c,{id,dir,speed:48,run:1.15},team);
    c.restore()
  }
  const scores=['0111010001100011000101110','0010001100001000010001110','1111000001011101000011111','1111000001001100000111110','1000110001111110000100001','1111110000111100000111110','0111010000111101000101110','1111100001000100010000100','0111010001011101000101110','0111010001011110000101110'];
  function printCode(c,str,x,y,col){
    const code={P:'1111010001111101000010000',G:'0111110000100111000101111',K:'1000110010111001001010001'};
    [...str].forEach((digit,i)=>{
      [...(code[digit]||scores[+digit])].forEach((b,j)=>{if(+b)box(c,x+i*6+j%5,y+Math.floor(j/5),1,1,col)})
    })
  }
  const border=300,pitches=new Map();
  function pitchFor(H){
    if(pitches.has(H))return pitches.get(H);
    const M=H/2,pitchTop=H===Football.H?108:128,pitchBottom=453,turfTop=pitchTop-12;
    const depth=(pitchBottom-pitchTop)/H;
    const groundY=y=>pitchTop+y*depth,scale=y=>.898+.172*y/H;
    const field=make(W+border*2,pitchBottom+8-turfTop);
    const c=field.getContext('2d');let seed=72;
    const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
    box(c,0,0,field.width,field.height,'#25974c');
    for(let k=-5;k<27;k++)box(c,border+k*W/22,0,Math.ceil(W/22),field.height,(k%2?'#3dba54':'#4dc655'));
    for(let j=0;j<field.width*field.height*.079;j++){
      let x=rand()*field.width,y=rand()*field.height;
      box(c,x,y,1+rand()*3,1,rand()>.43?'#c3f4473b':'#00694b31');
      if(rand()<.08)box(c,x+1,y-1,1,1,'#fff65550')
    }
    for(let i=0;i<10;i++)box(c,0,i*35,field.width,35,'rgba(1,78,63,'+(9-i)*.011+')');
    c.translate(border,pitchTop-turfTop);c.scale(1,depth);
    c.strokeStyle='#ecffcb';c.lineWidth=2.3;
    c.strokeRect(0,0,W,H);c.beginPath();c.moveTo(W/2,0);c.lineTo(W/2,H);
    c.moveTo(W/2+102,M);c.arc(W/2,M,102,0,Math.PI*2);c.stroke();
    function spot(x){c.fillStyle='#f3ffd9';c.fillRect(x-2,M-3,5,6)}
    spot(W/2);
    for(const s of [0,1]){
      c.save();if(s){c.translate(W,0);c.scale(-1,1)}
      c.strokeRect(0,M-BOX.halfWidth,BOX.depth,2*BOX.halfWidth);c.strokeRect(0,M-95,64,190);
      spot(129);
      c.beginPath();c.arc(129,M,102,-.88,.88);c.stroke();
      c.beginPath();c.arc(0,0,17,0,Math.PI/2);c.stroke();
      c.beginPath();c.arc(0,H,17,-Math.PI/2,0);c.stroke();
      c.restore()
    }
    const pitch={H,M,pitchTop,turfTop,depth,scale,groundY,field};
    pitches.set(H,pitch);
    return pitch
  }
  class View{
    constructor(canvas){
      this.c=canvas.getContext('2d',{alpha:false});this.c.imageSmoothingEnabled=false;
      this.width=canvas.width;this.height=canvas.height;this.center=canvas.width/2;
      this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.camera=W/2;this.zoom=1;this.fx=[];this.shake=0;this.trail=[];this.rings=[];this.t=0;
    }
    emit(e,p,m){
      if(e==='kickoff'){this.camera=W/2;this.zoom=1;this.fx.length=this.trail.length=this.rings.length=0;return}
      if(e==='goal'){
        this.shake=7;this.burst(m.ball,60,gold,145);
        if(m.ball.dribbles>=2&&!this.reduce){
          this.burst(m.hero,40,'#6ffaff',112);
          this.rings.push({x:m.hero.x,y:m.hero.y,z:0,age:0,col:gold,ground:true})
        }
        return
      }
      if(!p||typeof p!=='object')return;
      if(e==='dribble'&&!this.reduce){
        const col=m.streak.count>=3?gold:'#63fff2';
        this.burst(p,16,col,86);
        this.rings.push({x:p.x,y:p.y,z:0,age:0,col,ground:true})
      }
      if(e==='special'){this.shake=5;this.burst(m.ball,26,m.clubs[p.team].glow,120)}
      if(e==='volley'){
        const {x,y,z}=m.ball;
        this.trail.length=0;
        this.trail.push({x,y,z,life:.235});
        this.shake=4;
        this.rings.push({x,y,z,age:0,volley:p.dir});
        if(!this.reduce)this.burst(m.ball,18,ice,108)
      }
      if(e==='drive'){this.shake=2;this.burst(m.ball,17,'#ff991a',88)}
      if(e==='feint')this.burst(p,9,'#de9cff',50);
      if(e==='launch'||e==='keeperFly'||e==='shock'){
        this.shake=e==='launch'?4:6;
        const col=m.ball.magic?m.clubs[m.ball.last.team].glow:'#ff991a';
        this.burst(p,23,col,118);
        this.rings.push({x:p.x,y:p.y,z:p.z,age:0,col,ground:e==='shock'})
      }
      if(e==='keeperSlide'||e==='keeperFly'||e==='save'||e==='parry')this.trail.length=0;
      if(e==='keeperSlide')this.burst(p,14,'#bcff64',55);
      if(e==='hit'||e==='save'){this.shake=3;this.burst(p,13,gold,90)}
      if(e==='slide'||e==='dash')this.burst(p,6,'#d2ee8b',39);
      if(e==='shot'||e==='pass')this.burst(m.ball,e==='pass'?4:10,white,56);
    }
    burst(p,n,col,speed){
      for(let i=0;i<n;i++)this.fx.push({x:p.x,y:p.y,z:p.z,vx:(Math.random()-.5)*speed*2,vz:Math.random()*speed,age:0,col:i%3?col:white})
    }
    X(x,y){return round(this.center+(x-this.camera)*this.pitch.scale(y)*this.zoom)}
    stadium(){
      const {H,pitchTop,turfTop,depth,scale,field}=this.pitch;
      const c=this.c;
      const pan=clamp((this.camera-W/2)*.22,-80,80);
      if(coast.naturalWidth)c.drawImage(coast,round(-80-pan),-35,this.width+160,159);
      else box(c,0,0,this.width,turfTop,'#54cbff');
      for(let j=0;j<field.height;j++){
        const r=scale((j+turfTop-pitchTop)/depth)*this.zoom;
        c.drawImage(field,0,j,field.width,1,round(this.center-(border+this.camera)*r),turfTop+j,round(field.width*r),1)
      }
      for(const x of [0,W]){
        for(const y of [0,H]){
          const px=this.X(x,y),py=this.pitch.groundY(y),d=x?-1:1;
          line(c,px,py,px,py-21,2,ink);line(c,px,py,px,py-21,1,white);
          for(let i=0;i<9;i++)box(c,px+d*i,py-21+i*.43,1,8-i,'#ff5721')
        }
      }
    }
    net(x,front){
      const {M}=this.pitch;
      const c=this.c,side=x?1:-1;
      const y0=round(this.pitch.groundY(M-POST)),y1=round(this.pitch.groundY(M+POST));
      const x0=this.X(x,M-POST),x1=this.X(x,M+POST);
      const a=x0+side*32,b=x1+side*32;
      const rod=(x,y,u,v)=>{line(c,x,y,u,v,4,'#0c465f');line(c,x,y,u,v,3,'#bbdbed');line(c,x,y-1,u,v-1,1,white)};
      if(!front){
        c.fillStyle='#113c5860';c.beginPath();c.moveTo(x0,y0);c.lineTo(a,y0);c.lineTo(b,y1);c.lineTo(x1,y1);c.fill();
        const net='#effffdbd';
        for(let i=0;i<=12;i++){
          const t=i/12,px=a+(b-a)*t,py=y0+(y1-y0)*t;
          line(c,px,py,px-side*7,py-BAR+2,1,net);line(c,px-side*7,py-BAR+2,px-side*32,py-BAR,1,net)
        }
        for(let i=0;i<=8;i++){
          const dx=side*7*i/8,dy=(BAR-2)*i/8;
          line(c,a-dx,y0-dy,b-dx,y1-dy,1,net);line(c,a-dx,y0-dy,x0,y0-dy,1,net)
        }
        for(let j=0;j<5;j++){
          const dx=side*5*j;
          line(c,x0+dx,y0-BAR,x1+dx,y1-BAR,1,net)
        }
        rod(a,y0,a-side*7,y0-BAR+2);rod(b,y1,b-side*7,y1-BAR+2);
        rod(a-side*7,y0-BAR+2,b-side*7,y1-BAR+2);rod(x0,y0,x0,y0-BAR);
        rod(x0,y0-BAR,a-side*7,y0-BAR+2)
      }else{
        for(let j=1;j<8;j++){
          const dx=side*7*j/8,dy=(BAR-2)*j/8;
          line(c,b-dx,y1-dy,x1,y1-dy,1,'#ffffff97')
        }
        for(let j=0;j<6;j++)line(c,x1+side*5*j,y1-BAR,x1+side*6*j,y1,1,'#ffffff97');
        rod(b-side*7,y1-BAR+2,x1,y1-BAR);
        rod(x1,y1,x1,y1-BAR);rod(x0,y0-BAR,x1,y1-BAR)
      }
    }
    player(p,m){
      const c=this.c,x=this.X(p.x+(p.carry?.offset||0),p.y),y=round(this.pitch.groundY(p.y));
      const club=m.kits[p.team],selected=m.hero===p;
      const win=m.phase==='goal'&&m.scorer===p.team;
      const up=win?Math.abs(Math.sin(this.t*9+p.id))*14:p.z;
      const col=p.team?'#ff8872':gold;
      if(x< -40||x>this.width+40)return;
      if(selected){
        oval(c,x,y,15,4,ink);oval(c,x,y,14,3,col);oval(c,x,y,11,2,'#2e9c49')
      }
      oval(c,x,y,11,2,'#06413799');
      if((p.dash&&p.speed>55||p.slide)&&!p.stun)for(let j=0;j<4;j++){
        const off=(this.t*96+j*11)%28;box(c,x-p.dir*(9+off),y-j*3,5,1,'#ffffcbc4')
      }
      const cy=round(y-up);
      if(!this.reduce&&(p.feint&&p.feint.time>.12||selected&&m.streak.count>=2&&p.dash&&p.speed>55)){
        for(let j=2;j>=1;j--){
          c.save();c.globalAlpha=.17*(3-j);
          c.translate(x-p.vx*.032*j*this.zoom,cy-p.vy*.032*j*this.pitch.depth);
          athlete(c,p,club,this.t,false,this.pitch.depth);c.restore()
        }
      }
      c.save();c.translate(x,cy);athlete(c,p,club,this.t,win,this.pitch.depth);c.restore();
      if(!selected&&m.ball.owner===p&&m.phase==='play'&&!p.stun&&!p.fooled&&!p.read){
        const digits=String(p.profile.number),w=digits.length*6-1;
        box(c,x-(w+6)/2,cy-49,w+6,9,ink);
        printCode(c,digits,x-w/2,cy-47,p.team?'#ffa496':'#8afaff')
      }
      if(m.cross?.carrier===m.hero&&m.cross?.receiver===p&&m.ball.owner===m.hero){
        const top=cy-51+round(Math.sin(this.t*8)*2);
        for(let i=0;i<7;i++)box(c,x-7+i,top+i,15-2*i,2,ink);
        for(let i=0;i<5;i++)box(c,x-5+i,top+i+1,11-2*i,1,'#6cff9c')
      }
      if(p.fooled||p.read){
        const tint=p.fooled?gold:'#56ffff';
        box(c,x-3,cy-52,6,13,ink);box(c,x-1,cy-51,2,6,tint);box(c,x-1,cy-43,2,2,tint)
      }
      if(p.impact){
        for(let i=0;i<3;i++){
          const a=this.t*8+i*Math.PI*2/3,px=x+Math.cos(a)*13,py=cy-31+Math.sin(a)*4;
          box(c,px-3,py-1,7,3,'#a66106');box(c,px-1,py-3,3,7,gold);box(c,px-3,py,7,1,gold);box(c,px,py-1,1,2,white)
        }
        if(p.impact.type==='bolt')for(let i=0;i<4;i++){
          const px=x-21+i*13+Math.sin(i+this.t*29)*5,py=cy-14+Math.cos(i+this.t*30)*7;
          line(c,px,py-8,px-3,py,2,gold);line(c,px-3,py,px+3,py-2,2,white);line(c,px+3,py-2,px,py+6,2,gold)
        }
      }
      if(selected&&!win){
        const top=cy-(p.impact?55:p.slide||p.stun?29:52);
        box(c,x-9,top,18,9,ink);box(c,x-8,top+1,16,7,col);
        printCode(c,(1+p.team)+'P',x-5,top+2,ink);
        for(let i=0;i<4;i++)box(c,x-3+i,top+9+i,7-2*i,1,ink);
        for(let i=0;i<2;i++)box(c,x-1+i,top+9+i,3-2*i,1,col);
        if(p.charge>.04){
          const ready=m.sides[p.team].power>=100,end=ready?SPECIAL:.79;
          const width=ready?46:38,cut=round(width*DRIVE/end),left=x-width/2;
          box(c,left-2,y+6,width+4,9,ink);
          box(c,left,y+8,cut,5,'#417ba0');box(c,left+cut,y+8,width-cut,5,'#993813');
          const fill=Math.min(width,round(width*p.charge/end));
          box(c,left,y+8,fill,5,p.charge<DRIVE?'#7cefff':'#ff8924');
          box(c,left+cut,y+8,1,5,ink);
          box(c,left+fill-1,y+7,2,7,white)
          if(ready)box(c,left+width,y+6,3,9,gold)
        }else if(p.dash||p.sprintCD){
          box(c,x-11,y+6,22,4,ink);
          const fill=p.dash?p.dash/Football.SPRINT:1-p.sprintCD/Football.COOLDOWN;
          box(c,x-10,y+7,20*fill,2,p.dash?'#55ffab':'#6decff')
        }
      }
    }
    volleyTrail(life){
      const c=this.c;
      const points=this.trail.map(pt=>{
        const r=clamp(pt.life/life,0,1);
        return {x:this.X(pt.x,pt.y),y:this.pitch.groundY(pt.y)-pt.z-6,r,
          wave:Math.sin(r*11-this.t*24)*(1-r)*16}
      });
      // Draw each ribbon all the way across so seams never cut the white core.
      for(const [width,col,side] of [[14,violet,0],[11,ice,0],[5,white,0],[2,ice,1],[2,white,-1]]){
        for(let i=1;i<points.length;i++){
          const a=points[i-1],b=points[i];
          c.globalAlpha=b.r;
          line(c,a.x,a.y+side*a.wave,b.x,b.y+side*b.wave,Math.ceil(width*b.r),col)
        }
      }
      c.globalAlpha=1
    }
    ball(b,m,dt){
      const c=this.c,x=this.X(b.x,b.y),y=round(this.pitch.groundY(b.y)),cy=round(y-b.z-6);
      if(!b.owner)oval(c,x,y,6,2,'#064438ad');
      const drive=b.tier==='drive',volley=b.tier==='volley',life=(b.magic||volley)?.235:drive?.19:.135;
      if(dt>0&&m.phase==='play'&&m.freeze<=0){
        if(!b.owner&&!m.block)this.trail.push({x:b.x,y:b.y,z:b.z,life});
        else this.trail.length=0;
        for(const pt of this.trail)pt.life-=dt;
        this.trail=this.trail.filter(pt=>pt.life>0)
      }
      const color=drive||b.owner?.charge>=DRIVE?'#ff861f':m.clubs[b.last.team].glow;
      if(volley&&!m.block)this.volleyTrail(life);
      else if(!b.owner&&!m.block){
        let last=null;
        for(const pt of this.trail){
          const r=Math.min(1,pt.life/life),px=this.X(pt.x,pt.y),py=this.pitch.groundY(pt.y)-pt.z-6;
          c.globalAlpha=r*(b.magic?1:.56);
          if(last&&b.magic){
            const spark=b.magic==='bolt'?Math.sin(pt.x*.5)*6:0;
            const flare=b.magic==='fire'?-Math.abs(Math.sin(pt.x)*12):0;
            const w=Math.max(1,round(r*18));
            line(c,last.x,last.y,px,py+spark+flare,w,color);
            line(c,last.x,last.y,px,py+spark,Math.ceil(w*.5),b.magic==='fire'?gold:white);
            box(c,px,py+Math.sin(pt.x)*16,3,2,white);
            if(b.magic==='curve')box(c,px,py+Math.cos(r*16+this.t*23)*14,6,2,color);
          }else if(drive&&last){
            line(c,last.x,last.y,px,py,Math.ceil(r*11),color);line(c,last.x,last.y,px,py,Math.ceil(r*5),gold)
          }else oval(c,px,py,round(r*5),round(r*5),b.magic?color:white);
          last={x:px,y:py+(b.magic==='bolt'?Math.sin(pt.x*.5)*6:0)}
        }
        c.globalAlpha=1
      }
      if(!m.block&&volley){
        oval(c,x,cy,11,11,violet);oval(c,x,cy,10,10,ice);oval(c,x,cy,8,8,white)
      }else if(!m.block&&(b.magic||b.owner?.charge>=DRIVE)){
        const r=10+round(Math.sin(this.t*36)*2);oval(c,x,cy,r,r,color);oval(c,x,cy,r-2,r-2,white);
        for(let i=0;i<9;i++){
          const a=this.t*13+2.42*i;
          line(c,x+Math.cos(a)*10,cy+Math.sin(a)*10,x+Math.cos(a)*(13+i%4),cy+Math.sin(a)*(13+i%4),2,i%2?white:color)
        }
      }
      oval(c,x,cy,7,7,ink);oval(c,x,cy,6,6,'#b4c8e4');oval(c,x-1,cy-1,5,5,white);
      oval(c,x,cy,2,2,ink);
      for(let i=0;i<5;i++){
        const a=i*Math.PI*.4+b.spin;
        box(c,x+Math.cos(a)*5-1,cy+Math.sin(a)*5-1,3,3,ink)
      }
      box(c,x-3,cy-3,2,2,white);
    }
    minimap(m){
      const c=this.c;
      box(c,0,461,this.width,4,'#107b43');box(c,0,465,this.width,9,'#14663e');
      box(c,0,474,this.width,30,'#081944');box(c,0,474,this.width,1,'#56c2e5');
      c.save();c.translate(this.center-91,this.height-56);
      box(c,0,0,182,56,ink);box(c,3,3,176,50,'#99c6db');box(c,4,4,174,48,'#19465b');
      box(c,91,4,1,48,'#6991ac');box(c,4,15,15,26,'#486a83');box(c,163,15,15,26,'#486a83');
      for(const p of [...m.players,m.ball]){
        const x=6+170*p.x/W,y=6+44*p.y/m.H,ball=p===m.ball;
        box(c,x-3,y-3,7,7,ink);
        box(c,x-2,y-2,5,5,ball?white:m.kits[p.team].trim);
        if(p===m.hero){box(c,x-3,y-6,7,2,gold);box(c,x-1,y-4,3,1,gold)}
      }
      c.restore();
    }
    volleyImpact(ring){
      const c=this.c,f=clamp(ring.age/.43,0,1),spread=this.reduce?0:1-(1-f)**3;
      c.save();
      c.translate(this.X(ring.x,ring.y),round(this.pitch.groundY(ring.y)-ring.z-6));
      c.scale(ring.volley,1);
      c.globalAlpha=1-f*f;
      // Two tapered arcs follow the boot upwards, with a star of impact sparks.
      for(let j=0;j<2;j++){
        const r=17+spread*33+j*9;
        for(let i=0;i<40;i++){
          const a=1.88-i*.075-spread*.75;
          const w=Math.ceil(Math.sin(i*Math.PI/40)*(j?2:5));
          const x=Math.cos(a)*r,y=Math.sin(a)*r*.78;
          const u=Math.cos(a-.075)*r,v=Math.sin(a-.075)*r*.78;
          line(c,x,y,u,v,w+2,violet);line(c,x,y,u,v,w,j?white:ice)
        }
      }
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6-.25,dx=Math.cos(a),dy=Math.sin(a);
        const start=10+32*spread,end=start+(i%3?9:22)*(1-f);
        line(c,dx*start,dy*start,dx*end,dy*end,3,i%2?violet:ice);
        line(c,dx*start,dy*start,dx*end,dy*end,1,white)
      }
      c.restore()
    }
    impacts(dt){
      const c=this.c;
      for(const ring of this.rings){
        ring.age+=dt;
        if(ring.volley)continue;
        const f=clamp(ring.age/(ring.ground?.38:.22),0,1);
        const x=this.X(ring.x,ring.y),y=this.pitch.groundY(ring.y)-ring.z-(ring.ground?0:16);
        const r=ring.ground?68*(1-(1-f)**3):9+24*f;
        c.globalAlpha=1-f*f;
        const steps=ring.ground?32:12;
        for(let i=0;i<steps;i++){
          const a=i*Math.PI*2/steps,b=a+(ring.ground?Math.PI*2/steps:0);
          const rx=ring.ground?r*this.pitch.scale(ring.y)*this.zoom:r,ry=ring.ground?r*this.pitch.depth:r;
          const inner=ring.ground?1:.5+.3*f;
          line(c,x+Math.cos(a)*rx*inner,y+Math.sin(a)*ry*inner,x+Math.cos(b)*rx,y+Math.sin(b)*ry,3,i%2?white:ring.col)
        }
        c.globalAlpha=1
      }
      this.rings=this.rings.filter(r=>r.age<(r.volley?.43:r.ground?.38:.22))
    }
    paint(m,dt,replay=false){
      this.pitch=pitchFor(m.H);
      const c=this.c,b=m.ball;
      this.t+=dt;
      // Keep the fixed forward in view even when play moves to the opposite end.
      const hx=replay?b.x:m.hero.x,span=Math.abs(hx-b.x);
      const fit=Math.min(1,(this.width-136)/Math.max(1,span));
      this.zoom+=(fit-this.zoom)*(1-Math.exp(-dt*6));
      this.zoom=Math.min(this.zoom,fit+.035);
      const edge=Math.min(W/2,(this.center-50)/this.zoom),limit=(this.center-60)/this.zoom;
      const focus=b.x+clamp((b.owner?.vx||b.vx)*.28,-64,64);
      const target=clamp(clamp(focus,hx-limit,hx+limit),edge,W-edge);
      this.camera+=(target-this.camera)*(1-Math.exp(-dt*4.7));
      const margin=(this.center-44)/this.zoom;
      this.camera=clamp(this.camera,Math.max(hx,b.x)-margin,Math.min(hx,b.x)+margin);
      this.shake=Math.max(0,this.shake-20*dt);
      c.save();
      if(this.shake&&!this.reduce)c.translate(round(this.shake*Math.sin(this.t*115)),round(this.shake*Math.sin(this.t*139)));
      this.stadium();
      this.net(0,false);this.net(W,false);
      for(const ring of this.rings)if(ring.volley)this.volleyImpact(ring);
      const list=m.players.slice().sort((a,b)=>a.y-b.y);
      for(const p of list)this.player(p,m);
      this.ball(b,m,dt);
      this.net(0,true);this.net(W,true);
      this.impacts(dt);
      for(const pt of this.fx){
        pt.x+=pt.vx*dt;pt.z+=pt.vz*dt;pt.vz-=190*dt;pt.age+=dt;
        box(c,this.X(pt.x,pt.y),this.pitch.groundY(pt.y)-pt.z,3,2,pt.col)
      }
      this.fx=this.fx.filter(pt=>pt.z>=0&&pt.age<1);
      c.restore();
      if(m.phase==='goal'&&!this.reduce)for(let n=0;n<128;n++){
        const x=(n*367+Math.sin(this.t*5+n)*15)%this.width,y=((2.25-m.delay)*250-n*3+1048)%524;
        box(c,x,y,3,2+n%4,[gold,white,'#ff4823','#3be4ff'][n%4])
      }
      this.minimap(m)
    }
  }
  return {View,portrait}
})();
