'use strict';
const Art=(()=>{
  const icons={
    league:[18,'M0 5H5V14H7V1H12V14H14V8H18V16H0Z'],
    sound:[16,'M1 6H4V5H5V4H6V3H8V13H6V12H5V11H4V10H1Z M10 5H11V6H12V10H11V11H10Z M12 2H13V3H14V4H15V6H16V10H15V12H14V13H13V14H12V12H13V10H14V6H13V4H12Z'],
    mute:[16,'M1 6H4V5H5V4H6V3H8V13H6V12H5V11H4V10H1Z M10 5H12V7H14V5H16V7H14V9H16V11H14V9H12V11H10V9H12V7H10Z'],
    expand:[16,'M1 1H7V3H3V7H1Z M9 1H15V7H13V3H9Z M1 9H3V13H7V15H1Z M13 9H15V15H9V13H13Z'],
    collapse:[16,'M5 1H7V7H1V5H5Z M9 1H11V5H15V7H9Z M1 9H7V15H5V11H1Z M9 9H15V11H11V15H9Z'],
    pad:[22,'M2 4H4V3H18V4H20V6H21V10H22V14H21V15H18V14H17V13H16V12H6V13H5V14H4V15H1V14H0V10H1V6H2Z M5 5V7H3V9H5V11H7V9H9V7H7V5Z M13 8V10H15V8Z M16 6V8H18V6Z'],
    cup:[20,'M4 0H16V2H20V6H19V8H17V9H14V10H12V11H11V13H14V14H15V16H5V14H6V13H9V11H8V10H6V9H3V8H1V6H0V2H4Z M2 4V6H3V7H5V5H4V4Z M16 4V5H15V7H17V6H18V4Z M6 2H7V6H6Z'],
    book:[19,'M0 2H2V1H8V2H11V1H17V2H19V15H11V16H8V15H0Z M2 3V13H8V4H7V3Z M11 4V13H17V3H12V4Z M3 6H7V7H3Z M3 9H7V10H3Z M12 6H16V7H12Z M12 9H16V10H12Z'],
    pause:[16,'M3 2H7V14H3Z M9 2H13V14H9Z'],
    back:[16,'M1 7H3V5H5V3H7V1H9V4H7V6H5V7H15V9H5V10H7V12H9V15H7V13H5V11H3V9H1Z'],
    left:[12,'M1 7H3V5H5V3H7V1H10V15H7V13H5V11H3V9H1Z'],
    right:[12,'M11 7H9V5H7V3H5V1H2V15H5V13H7V11H9V9H11Z']
  };
  function drawIcons(root=document){
    root.querySelectorAll('[data-icon]').forEach(el=>{
      const [w,d]=icons[el.dataset.icon];
      el.innerHTML='<svg aria-hidden="true" viewBox="0 0 '+w+' 16" shape-rendering="crispEdges"><path fill-rule="evenodd" d="'+d+'"/></svg>';
    });
  }
  // Hand-lettered strokes in a 56-unit em square, with stepped arcade shading.
  const glyphs=[
    'M23 1H36L38 6H56V14H18V31L15 45L8 56H-2L6 40L0 43V32L8 28V24L1 20V9L8 14V6H25Z M23 15H32L31 19H54V26H42L41 31H56V39H45L56 54H44L36 43L26 54H13L27 39H18V31H32L33 26H28L26 29H17Z',
    'M5 3H51V40L56 37V51L51 55H46L41 50V12H15V36L12 48L8 55H-2L4 39Z M16 14H26L29 20L32 14H40L34 30L41 44V52H34L28 39L22 52H12L24 30Z',
    'M5 3H52V27H34V31H53V39H34V45H56L54 54H25L14 49L11 55H-1L6 43L8 30H19L17 41L24 44V27H5Z M16 12V19H41V12Z',
    'M0 4H20V12H15V21H20V29H15V39L21 37V46L0 54V44L6 42V29H1V21H6V12H0Z M32 1H41V10H48L44 2H53L56 10H57V18H41V23L43 28L48 21H57L48 35L57 45V56L41 40V50L37 55H24L21 48H32V40L21 46V36L29 32L21 21H30L32 24V18H21V10H32Z'
  ].map(d=>new Path2D(d));
  const letters={
    T:'11111001000010000100001000010000100',U:'10001100011000110001100011000101110',R:'11110100011000111110101001001010001',
    B:'11110100011000111110100011000111110',O:'01110100011000110001100011000101110',S:'01111100001000001110000010000111110',
    I:'11111001000010000100001000010011111',K:'10001100101010011000101001001010001',E:'11111100001000011110100001000011111'
  };
  function logo(canvas){
    const c=canvas.getContext('2d',{willReadFrequently:true});
    const navy='#070e39';
    c.save();c.translate(31,15);c.transform(1,0,-.202,1.16,0,0);
    const shapes=pos=>{const p=new Path2D();pos.forEach(i=>p.addPath(glyphs[i],new DOMMatrix().translate(i*62+(i>=2?14:0),0)));return p};
    const left=shapes([0,1]),right=shapes([2,3]),both=shapes([0,1,2,3]);
    const bolt=new Path2D('M131 -11H159L130 20H144L97 69L116 32H102Z');
    function paint(p,y,fill,out=0,color=navy){
      c.save();c.translate(0,y);if(out){c.strokeStyle=color;c.lineWidth=out;c.lineJoin='round';c.stroke(p)}
      c.fillStyle=fill;c.fill(p,'evenodd');c.restore();
    }
    const band=(...cols)=>{const g=c.createLinearGradient(0,0,0,56);cols.forEach(([n,col])=>g.addColorStop(n/56,col));return g};
    for(const [y,l] of [[8,-27],[17,-18],[26,-10],[44,-13]]){
      c.fillStyle=navy;c.fillRect(l,y,40,5);c.fillStyle='#fff87d';c.fillRect(l+2,y+1,34,2)
    }
    paint(both,5,navy,10);paint(both,0,navy,9);
    paint(both,4,'#ed4112',3);paint(both,2,'#ff7521',2);
    paint(left,0,band([0,'#fff'],[28,'#fff'],[29,'#a9e4ff'],[49,'#eaffff'],[52,'#74adff']),2.5);
    paint(right,0,band([0,'#fffec5'],[6,'#fff231'],[28,'#ffea05'],[29,'#ffaf03'],[49,'#ffcc00'],[53,'#ff8610']),2.5);
    paint(bolt,2,navy,6);paint(bolt,0,'#ff481b',3);
    paint(new Path2D('M134 -8H151L121 23H135L107 54L121 29H108Z'),0,'#fff62a');
    c.restore();
    c.transform(1,0,-.23,1,0,0);
    const ribbon=new Path2D('M65 86H308L294 97L303 106H57L68 96Z');
    paint(ribbon,2,navy,5);paint(ribbon,0,'#ec2428',4);
    c.fillStyle='#ff6430';c.fillRect(71,86,230,2);
    let x=80;
    for(const char of 'TURBO STRIKERS'){
      if(char===' '){ x+=8; continue }
      [...letters[char]].forEach((v,i)=>{if(+v){
        const a=x+i%5*2,b=89+Math.floor(i/5)*2;
        c.fillStyle=navy;c.fillRect(a+1,b+1,2,2);c.fillStyle='#fff';c.fillRect(a,b,2,2)
      }});x+=15
    }
    c.resetTransform();
    const data=c.getImageData(0,0,320,122);
    for(let i=3;i<data.data.length;i+=4)data.data[i]=data.data[i]>125?255:0;
    c.putImageData(data,0,0)
  }
  function sparks(canvas){
    const c=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stars=[[373,66],[563,45],[494,140],[602,128],[360,145],[310,185],[164,259],[231,331]];
    let last=0;
    function draw(ms){
      requestAnimationFrame(draw);
      if(canvas.parentNode.hidden||ms-last<45||reduced)return;
      last=ms;c.clearRect(0,0,640,360);
      for(let i=0;i<33;i++){
        const t=(ms/1400+i*.17654)%1,ax=157+Math.cos(i*9)*64,ay=245+Math.sin(i*9)*72;
        const x=Math.round(ax-t*(99+i*3)),y=Math.round(ay+t*(95-i*3.6));
        c.globalAlpha=1-t;c.fillStyle=i%2?'#fff931':'#fff';c.fillRect(x,y,2+Math.ceil(4*t),2)
      }
      c.globalAlpha=1;
      stars.forEach(([x,y],i)=>{
        const s=Math.round(5*Math.sin(i*27+ms/495)-1.3);
        if(s<1)return;
        c.fillStyle='#fff';c.fillRect(x-s,y,2*s+1,1);c.fillRect(x,y-s-1,1,2*s+3);
        if(s>2)c.fillRect(x-1,y-1,3,3)
      })
    }
    if(!reduced)requestAnimationFrame(draw)
  }
  return {drawIcons,logo,sparks};
})();
