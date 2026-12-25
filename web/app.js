import {matchModel,teams,clock,outcome} from './model.mjs';
import {renderer} from './pitch.mjs';
import {icon} from './icons.mjs';
import {openClip} from './clip.mjs';

const $=id=>document.getElementById(id);
const dot=team=>'<b class="'+(team?'red':'blue')+'"></b>';
const speed=v=>v===null?'Unavailable':v.toFixed(1)+' km/h';
const km=v=>(v/1000).toFixed(2)+' km';
const hints={
  pitch:'Select a player to inspect speed, distance and passes.',
  shape:'The outline joins the outermost outfield players on each team.',
  space:'Regions show the nearest team. White marks opposing players at the same position.',
  heat:'Time spent at each position so far. Red marks the most frequent areas.'
};
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
$('notes').onclick=()=>$('about').showModal();

function start(m){
  const canvas=$('pitch'),seek=$('seek'),draw=renderer(m);
  const state={selected:null,mode:'pitch',trails:true};
  let frame=m.goals[2]?.start-266||m.first,playing=false,tick,previous,remainder=0,choices=[];
  seek.min=m.first;seek.max=m.last;
  $('total').textContent=clock(m.last);
  const percent=f=>100*(f-m.first)/(m.last-m.first)+'%';
  $('rail').innerHTML=m.goals.map(e=>'<b class="'+(e.team?'red':'blue')+'" style="left:'+percent(e.end)+'"></b>').join('')+
    '<span style="left:'+percent(m.half2)+'">HT</span>';

  function cueShot(shot){
    const from=frame;
    select(null);
    jump(m.startOf(shot));
    if(frame===from||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const cue=document.createElement('i');
    cue.style.left=percent(Math.min(from,frame));
    cue.style.width=100*Math.abs(frame-from)/(m.last-m.first)+'%';
    cue.style.transformOrigin=from<frame?'left':'right';
    $('rail').append(cue);
    const sweep=cue.animate([
      {transform:'scaleX(0)'},{transform:'scaleX(1)',offset:.58,opacity:1},{opacity:0}
    ],{duration:550,easing:'ease-out'});
    sweep.onfinish=()=>cue.remove();
  }
  function moments(){
    choices=$('filter').selectedIndex?m.shots:m.goals;
    $('list').innerHTML=choices.map(e=>'<button><time>'+clock(e.start)+'</time>'+dot(e.team)+'<span>'+teams[e.team]+' #'+e.from+'</span><em>'+outcome(e)+'</em><i>'+icon('chevron')+'</i></button>').join('');
    [...$('list').children].forEach((button,i)=>button.onclick=()=>cueShot(choices[i]));
    markEvent();
    const selected=$('list').querySelector('[aria-current]');
    $('list').scrollTop=selected?selected.offsetTop-$('list').firstChild.offsetTop-40:0;
  }
  function markEvent(){
    choices.forEach((e,i)=>{
      const active=frame>=m.startOf(e)&&frame<=e.end+3*m.fps;
      const b=$('list').children[i];
      if(active)b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    });
  }
  function details(){
    const i=state.selected;
    if(i===null)return;
    const p=m.players[i],s=m.playerStats(frame,i);
    $('name').innerHTML=dot(p.team)+' '+teams[p.team]+' #'+p.id;
    const values={'Speed':speed(s.speed),'Distance':km(s.distance),'Passes':s.passes,'Shots':s.shots};
    $('metrics').innerHTML=Object.entries(values).map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join('');
    $('heat').textContent=state.mode==='heat'?'Back to pitch':'Show heatmap';
  }
  function paint(){
    draw(canvas,frame,state);
    if(state.passes&&state.mode!=='heat'){
      const passes=m.recent(frame);
      const chain=passes.map(e=>teams[e.team]+' '+e.from+' to '+e.to).join(' · ');
      $('help').textContent='Last 12 seconds · '+(chain||'No tracked passes');
    }else $('help').textContent=hints[state.mode];
    const time=clock(frame);
    $('half').textContent=frame<m.half2?'1st half':'2nd half';
    $('time').textContent=$('clock').textContent=time;
    $('score').textContent=m.score(frame).join(' : ');
    $('ball').textContent=m.at(frame,m.ball)?'Ball':'Ball untracked';
    seek.value=frame;seek.style.setProperty('--pct',percent(frame));seek.setAttribute('aria-valuetext',time);
    $('asof').textContent='Through '+time;
    const {home,passes,attempts}=m.stats(frame);
    $('home').textContent=home===null?'N/A':home+'%';
    $('away').textContent=home===null?'N/A':100-home+'%';
    $('split').classList.toggle('empty',home===null);
    $('split').firstElementChild.style.width=(home??0)+'%';
    for(const i of [0,1]){$('p'+i).textContent=passes[i];$('s'+i).textContent=attempts[i]}
    $('export').disabled=frame>m.last-m.fps;
    details();markEvent();
  }
  function jump(next){
    $('rail').querySelector('i')?.remove();
    pause();frame=Math.min(m.last,Math.max(m.first,next));paint();
  }
  function pause(){
    cancelAnimationFrame(tick);playing=false;
    $('play').innerHTML=icon('play');$('play').setAttribute('aria-label','Play');
  }
  function advance(now){
    const elapsed=Math.max(0,now-previous);previous=now;
    remainder+=elapsed*m.fps*Number($('rate').value)/1000;
    if(remainder>=1){
      frame=Math.min(m.last,frame+Math.floor(remainder));
      remainder%=1;paint();
    }
    if(frame>=m.last)pause();
    else tick=requestAnimationFrame(advance);
  }
  $('play').onclick=()=>{
    if(playing)return pause();
    if(frame===m.last)frame=m.first;
    playing=true;previous=performance.now();remainder=0;
    $('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','Pause');
    tick=requestAnimationFrame(advance);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  $('previous').onclick=()=>jump(frame-10*m.fps);
  $('forward').onclick=()=>jump(frame+10*m.fps);
  seek.oninput=()=>jump(Number(seek.value));
  $('filter').onchange=moments;
  $('notes').onclick=()=>{pause();$('about').showModal()};
  $('export').onclick=()=>{
    pause();
    openClip({start:frame,end:Math.min(m.last,frame+16*m.fps-1),fps:m.fps,name:'touchline-'+frame,
      draw:(target,f)=>draw(target,f,state,true)});
  };

  function view(mode){
    if(mode==='heat'&&state.selected===null){
      const active=m.positions(frame);
      const nearest=m.at(frame,m.ball);
      if(nearest)active.sort((a,b)=>Math.hypot(a.x-nearest[0],a.y-nearest[1])-Math.hypot(b.x-nearest[0],b.y-nearest[1]));
      state.selected=active[0]?.i??0;
    }
    state.mode=mode;
    $('person').hidden=state.selected===null;$('stats').hidden=!$('person').hidden;
    for(const b of $('modes').children)b.setAttribute('aria-pressed',b.dataset.view===mode);
    $('passes').disabled=$('trails').disabled=mode==='heat';
    paint();
  }
  function select(i){
    state.selected=i;
    view(i===null&&state.mode==='heat'?'pitch':state.mode);
  }
  for(const b of $('modes').children)b.onclick=()=>view(b.dataset.view);
  for(const key of ['trails','passes'])$(key).onclick=()=>{
    state[key]=!state[key];$(key).setAttribute('aria-pressed',state[key]);paint();
  };
  $('heat').onclick=()=>view(state.mode==='heat'?'pitch':'heat');
  $('closePlayer').onclick=()=>select(null);
  canvas.onclick=e=>{
    const rect=canvas.getBoundingClientRect();
    const x=(e.clientX-rect.left)*114/rect.width-4.5,y=(e.clientY-rect.top)*74/rect.height-3;
    const distance=p=>Math.hypot(p.x-x,p.y-y);
    const p=m.positions(frame).sort((a,b)=>distance(a)-distance(b))[0];
    select(p&&distance(p)<Math.max(2.3,1800/rect.width)&&state.selected!==p.i?p.i:null);
  };

  function page(roster){
    pause();
    $('roster').hidden=!roster;$('board').hidden=roster;$('modes').hidden=roster;$('export').hidden=roster;
    $(roster?'replay':'table').removeAttribute('aria-current');
    $(roster?'table':'replay').setAttribute('aria-current','page');
    if(roster){
      $('help').textContent='Select a player number to inspect their position on the pitch.';
      $('rosterTime').textContent='Through '+clock(frame)+' · Select a player to return to the replay.';
      $('tables').innerHTML=teams.map((team,k)=>{
        const rows=m.players.map((p,i)=>{
          if(p.team!==k)return '';
          const s=m.playerStats(frame,i);
          return '<tr><td><button data-player="'+i+'" aria-label="'+team+' player '+p.id+'">'+dot(k)+' #'+p.id+'</button></td><td>'+km(s.distance)+'</td><td>'+speed(s.speed)+'</td><td>'+s.passes+'</td><td>'+s.shots+'</td></tr>';
        }).join('');
        return '<table><thead><tr><th>'+team+'</th><th>Distance</th><th>Speed</th><th>Passes</th><th>Shots</th></tr></thead><tbody>'+rows+'</tbody></table>';
      }).join('');
      $('tables').querySelectorAll('button').forEach(b=>b.onclick=()=>{page(false);select(Number(b.dataset.player))});
    }else view(state.mode);
    window.scrollTo(0,0);
  }
  $('table').onclick=()=>page(true);
  $('back').onclick=$('replay').onclick=()=>page(false);
  $('workspace').hidden=false;$('loading').hidden=true;
  function resize(){
    if(!canvas.clientWidth)return;
    canvas.width=Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio));
    canvas.height=Math.round(canvas.width*74/114);paint();
  }
  moments();view('pitch');resize();
  new ResizeObserver(resize).observe(canvas);
}
async function load(){
  $('retry').hidden=true;
  $('message').textContent='Loading match…';
  try{
    const [meta,frames]=await Promise.all(['match.json','frames.bin'].map(file=>fetch('data/'+file)));
    if(!meta.ok||!frames.ok)throw Error('Missing match file');
    start(matchModel(await meta.json(),await frames.arrayBuffer()));
  }catch(error){
    $('workspace').hidden=true;$('loading').hidden=false;
    $('message').textContent='Match data unavailable. Check the local files and try again.';
    $('retry').hidden=false;console.error(error);
  }
}
$('retry').onclick=load;
load();
