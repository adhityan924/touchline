import {clock,hull,regions} from './model.mjs';

const kit=['#1759ed','#ea3942'];
const fieldWidth=114,fieldHeight=74;
const cap=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));

function circle(c,x,y,r,fill,stroke,width=.2){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function polygon(c,vertices,fill,stroke,width){
  c.beginPath();
  for(const [x,y] of vertices)c.lineTo(x,y);
  c.closePath();c.fillStyle=fill;c.fill();
  c.lineWidth=width;c.strokeStyle=stroke;c.stroke();
}

function paintGrass(){
  const canvas=document.createElement('canvas');
  canvas.width=2280;canvas.height=1480;
  const c=canvas.getContext('2d');
  c.scale(20,20);c.translate(4.5,3);
  c.fillStyle='#227347';c.fillRect(-5,-4,115,76);
  for(let i=0;i<14;i++){
    c.fillStyle=i%2?'#359557':'#308a50';c.fillRect(i*7.5,-3,7.5,74);
  }
  const light=c.createRadialGradient(51,24,6,51,24,70);
  light.addColorStop(0,'#aed4502b');light.addColorStop(.7,'#02625219');light.addColorStop(1,'#003a3599');
  c.fillStyle=light;c.fillRect(-5,-4,115,76);
  const texture=c.getImageData(0,0,canvas.width,canvas.height);
  for(let i=0;i<texture.data.length;i+=4){
    const v=(Math.random()-.5)*17;
    for(let k=0;k<3;k++)texture.data[i+k]+=v;
  }
  c.putImageData(texture,0,0);
  return canvas;
}

function lines(c){
  const chalk='#f5fff0cf';
  c.strokeStyle=chalk;c.lineWidth=.22;
  c.strokeRect(0,0,105,68);
  c.beginPath();c.moveTo(52.5,0);c.lineTo(52.5,68);c.stroke();
  circle(c,52.5,34,9.15,null,chalk,.22);circle(c,52.5,34,.34,chalk);
  for(const flip of [false,true]){
    c.save();
    if(flip){c.translate(105,68);c.rotate(Math.PI)}
    c.strokeRect(0,13.84,16.5,40.32);c.strokeRect(0,24.84,5.5,18.32);
    circle(c,11,34,.3,chalk);
    const cut=Math.acos(5.5/9.15);
    for(const [x,y,r,a,b] of [[11,34,9.15,-cut,cut],[0,0,1.05,0,Math.PI/2],[0,68,1.05,-Math.PI/2,0]]){
      c.beginPath();c.arc(x,y,r,a,b);c.stroke();
    }
    c.fillStyle='#10241f72';c.fillRect(-2.35,30.34,2.35,7.32);
    c.strokeStyle='#ffffff68';c.lineWidth=.08;
    for(let i=0;i<6;i++)c.strokeRect(-i*.4,30.34,.4,7.32);
    for(let i=0;i<17;i++)c.strokeRect(-2.35,30.34+i*.43,2.35,.43);
    c.strokeStyle='white';c.lineWidth=.24;c.strokeRect(-2.35,30.34,2.35,7.32);
    c.restore();
  }
}

function heatImage(model,frame,selected){
  const canvas=document.createElement('canvas');
  canvas.width=210;canvas.height=136;
  const c=canvas.getContext('2d'),density=new Float32Array(210*136);
  const bins=new Uint32Array(density.length);
  for(let f=model.first;f<=frame;f+=model.fps){
    const pos=model.at(f,selected);
    if(pos)bins[cap(Math.floor(pos[1]*2),0,135)*210+cap(Math.floor(pos[0]*2),0,209)]++;
  }
  bins.forEach((count,i)=>{
    if(!count)return;
    const x=i%210,y=Math.floor(i/210);
    for(let v=-12;v<=12;v++)for(let u=-12;u<=12;u++){
      if(x+u<0||x+u>209||y+v<0||y+v>135)continue;
      density[i+210*v+u]+=count*Math.exp(-(u*u+v*v)/42);
    }
  });
  const max=Math.max(...density),pixels=c.createImageData(210,136);
  if(max) density.forEach((val,i)=>{
    const t=Math.sqrt(val/max);
    pixels.data.set([255,Math.min(248,(1-t)*455+37),45,Math.min(240,t*365)],4*i);
  });
  c.putImageData(pixels,0,0);
  return canvas;
}

function trail(c,m,frame,i,seconds,color){
  const start=Math.max(frame-seconds*m.fps,frame>=m.half2?m.half2:m.first);
  let prev=m.at(frame,i);
  c.lineCap='round';c.strokeStyle=color;
  for(let f=frame-2;prev&&f>=start;f-=2){
    const p=m.at(f,i);
    if(!p||Math.hypot(p[0]-prev[0],p[1]-prev[1])>4)break;
    const t=(f-start)/(frame-start);
    c.lineWidth=.1+t*.62;c.globalAlpha=t*.95;
    c.beginPath();c.moveTo(...prev);c.lineTo(...p);c.stroke();prev=p;
  }
  c.globalAlpha=1;
}

function arrow(c,{a,b,team}){
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  if(length<.4)return;
  c.save();c.translate(...a);c.rotate(Math.atan2(dy,dx));
  c.beginPath();c.moveTo(0,0);c.lineTo(length-.6,0);
  c.strokeStyle='#142d3090';c.lineWidth=.65;c.stroke();
  c.strokeStyle='white';c.lineWidth=.33;c.stroke();
  circle(c,0,0,.51,kit[team],'white',.19);
  polygon(c,[[length,0],[length-1.45,-.78],[length-1.45,.78]],'white','white',.15);
  c.restore();
}

function marker(c,p,r,selected){
  if(selected)circle(c,p.x,p.y,r+.6,'#d2ff5266','#d2ff52',.32);
  c.shadowColor='#13251db3';c.shadowBlur=r*2;c.shadowOffsetY=r*1.3;
  circle(c,p.x,p.y,r,kit[p.team]);
  c.shadowColor='transparent';
  circle(c,p.x,p.y,r,null,'white',r*.14);
  c.font='720 '+(r*1.03)+'px Geist, sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='white';c.fillText(p.id,p.x,p.y+.07);
}

function football(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r);
  circle(c,0,0,1.39,'#fffffe70');
  circle(c,0,0,1,'white','#17232a',.13);
  for(let j=0;j<6;j++){
    const pts=Array.from({length:5},(_,i)=>{
      const a=i*2*Math.PI/5;
      return [Math.cos(a)*.3+(j?.81:0),Math.sin(a)*.3];
    });
    polygon(c,pts,'#152129','#152129',.05);c.rotate(2*Math.PI/5);
  }
  c.restore();
}

export function renderer(m){
  const grass=paintGrass();
  let heat,heatKey;
  return function draw(canvas,frame,state,clip=false){
    const c=canvas.getContext('2d'),{width:w,height:h}=canvas;
    const scale=Math.min(w/fieldWidth,h/fieldHeight);
    const points=m.positions(frame),ball=m.at(frame,m.ball);
    const {mode,selected,trails}=state;
    c.save();
    c.fillStyle='#10181b';c.fillRect(0,0,w,h);
    c.translate(w/2,h/2);c.scale(scale,scale);c.translate(-52.5,-34);
    c.drawImage(grass,-4.5,-3,114,74);
    if(mode==='heat'){
      const key=selected+'-'+Math.floor((frame-m.first)/m.fps);
      if(key!==heatKey){heatKey=key;heat=heatImage(m,frame,selected)}
      c.fillStyle='#0b292b88';c.fillRect(0,0,105,68);c.drawImage(heat,0,0,105,68);
    }
    if(mode==='space')for(const cell of regions(points)){
      polygon(c,cell.polygon,cell.team===null?'#ffffff33':kit[cell.team]+'77','#ffffff70',.12);
    }
    if(mode==='shape')for(const team of [0,1]){
      const edge=hull(points.filter(p=>p.team===team&&p.id!==(team?25:11)));
      if(edge.length>2)polygon(c,edge.map(p=>[p.x,p.y]),kit[team]+'55',kit[team],.36);
    }
    lines(c);
    if(trails&&mode!=='heat'){
      for(const p of points)trail(c,m,frame,p.i,selected===p.i?5:1.8,selected===p.i?'#dcff57':kit[p.team]);
      trail(c,m,frame,m.ball,1.3,'white');
    }
    if(state.passes&&mode!=='heat')for(const pass of m.recent(frame))arrow(c,pass);
    const r=clip?1.62:cap(14*114/canvas.clientWidth,1.58,2.8);
    for(const p of points){
      if(selected===p.i)continue;
      c.globalAlpha=mode==='heat'?.25:1;
      marker(c,p,r,false);
    }
    c.globalAlpha=1;
    const active=points.find(p=>p.i===selected);
    if(active)marker(c,active,r,true);
    if(ball)football(c,...ball,r*.61);
    c.restore();
    if(clip){
      c.fillStyle='white';c.textAlign='center';c.font='bold 25px Geist, sans-serif';
      c.fillText('HOME',90,h/2-50);c.fillText('AWAY',w-90,h/2-50);
      const score=m.score(frame);
      c.font='bold 58px Geist, sans-serif';c.fillText(score[0],90,h/2+23);c.fillText(score[1],w-90,h/2+23);
      c.font='24px Geist, sans-serif';c.fillText(clock(frame),90,h/2+77);
      c.fillText(frame<m.half2?'1st half':'2nd half',w-90,h/2+77);
      c.font='18px Geist, sans-serif';c.fillText('Metrica Sports',90,h-40);c.fillText('Touchline',w-90,h-40);
    }
  };
}
