export const teams=['Home','Away'];
export const isGoal=e=>e.type==='SHOT'&&e.sub.endsWith('-GOAL');
export function clock(frame,fps=25) {
  const s=Math.floor(frame/fps);
  return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');
}
export function outcome(e) {
  if(isGoal(e))return 'Goal';
  if(e.sub.includes('SAVED'))return 'Saved';
  return e.sub.includes('BLOCKED')?'Blocked':'Off target';
}
export function matchModel(meta,buffer) {
  const {fps,first,last,half2,players,events}=meta;
  const stride=2*(players.length+1);
  if(fps!==25||!(first<half2&&half2<last)||buffer.byteLength!==(last-first+1)*stride*2||
    players.length<22||!players.every(p=>Number.isInteger(p.id)&&[0,1].includes(p.team))||
    !events.length||!events.every(e=>Number.isInteger(e.start)&&Number.isInteger(e.end)&&
      [0,1].includes(e.team)&&typeof e.type==='string'&&typeof e.sub==='string'&&
      (e.from==null||Number.isInteger(e.from))))throw Error('Invalid tracking or events');
  const packed=new DataView(buffer);
  const shots=events.filter(e=>e.type==='SHOT').sort((a,b)=>a.start-b.start);
  const goals=shots.filter(isGoal);
  if(!goals.length)throw Error('Missing goal events');
  const startOf=e=>Math.max(e.start>=half2?half2:first,e.start-12*fps);
  const ball=players.length;
  function at(frame,i) {
    if(frame<first||frame>last||i<0||i>ball)return null;
    const offset=2*((frame-first)*stride+2*i);
    const x=packed.getInt16(offset,true),y=packed.getInt16(offset+2,true);
    return x===-32768||y===-32768?null:[x/100,y/100];
  }
  function positions(frame) {
    return players.flatMap((p,i)=>{
      const xy=at(frame,i);
      return xy?[{...p,i,x:xy[0],y:xy[1]}]:[];
    });
  }
  function score(frame) {
    const goalsFor=[0,0];
    for(const goal of goals)if(goal.end<=frame)goalsFor[goal.team]++;
    return goalsFor;
  }
  const actions=events.filter(e=>['PASS','RECOVERY','SHOT','BALL OUT','BALL LOST','SET PIECE'].includes(e.type))
    .sort((a,b)=>a.start-b.start);
  const passes=actions.filter(e=>e.type==='PASS');
  function recent(frame){
    const since=Math.max(frame-12*fps,frame>=half2?half2:first);
    return passes.filter(e=>e.start>=since&&e.end<=frame)
      .map(e=>({...e,a:at(e.start,ball),b:at(e.end,ball)}))
      .filter(e=>e.a&&e.b);
  }
  const control=[];
  for(let i=0;i<actions.length;i++){
    const e=actions[i];
    if(!['PASS','RECOVERY','SET PIECE','SHOT'].includes(e.type))continue;
    const until=e.type==='SHOT'?e.end:e.start+fps*8;
    const stop=Math.min(until,actions[i+1]?.start??last,e.start<half2?half2:last);
    if(stop>e.start)control.push({start:e.start,stop,team:e.team});
  }
  function stats(frame) {
    const time=[0,0],passes=[0,0],attempts=[0,0];
    for(const e of control){
      if(e.start>frame)break;
      time[e.team]+=Math.min(e.stop,frame)-e.start;
    }
    for(const e of actions){
      if(e.start>frame)break;
      if(e.type==='PASS')passes[e.team]++;
      if(e.type==='SHOT')attempts[e.team]++;
    }
    return {home:time[0]+time[1]?Math.round(100*time[0]/(time[0]+time[1])):null,passes,attempts};
  }
  const step=10, distances=new Map();
  function movement(i,a,b) {
    if(a<half2&&b>=half2||a>=b)return null;
    const p=at(a,i),q=at(b,i);
    if(!p||!q)return null;
    const d=Math.hypot(p[0]-q[0],p[1]-q[1]);
    return d*fps/(b-a)<=12?d:null;
  }
  function playerStats(frame,i){
    if(!distances.has(i)){
      const sums=new Float64Array(Math.floor((last-first)/step)+1);
      for(let k=1;k<sums.length;k++){
        const end=first+k*step;
        sums[k]=sums[k-1]+(movement(i,end-step,end)??0);
      }
      distances.set(i,sums);
    }
    const distance=distances.get(i)[Math.floor((frame-first)/step)];
    const d=movement(i,frame-step,frame);
    let passes=0,shots=0,goals=0;
    for(const e of actions){
      if(e.start>frame)break;
      if(e.from!==players[i].id||e.team!==players[i].team)continue;
      if(e.type==='PASS')passes++;
      if(e.type==='SHOT')shots++;
      if(isGoal(e)&&e.end<=frame)goals++;
    }
    return {distance,speed:d===null?null:d*fps/step*3.6,passes,shots,goals};
  }
  return {...meta,at,positions,ball,shots,goals,startOf,score,stats,playerStats,recent};
}

export function hull(points) {
  const sorted=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y);
  if(points.length<3)return sorted;
  function side(list){
    const edge=[];
    for(const p of list){
      while(edge.length>1){
        const [a,b]=edge.slice(-2);
        if((b.x-a.x)*(p.y-a.y)>(b.y-a.y)*(p.x-a.x))break;
        edge.pop();
      }
      edge.push(p);
    }
    return edge.slice(0,-1);
  }
  return [...side(sorted),...side(sorted.reverse())];
}

export function regions(points){
  const sites=new Map();
  for(const {x,y,team} of points){
    const key=x+','+y;
    const site=sites.get(key);
    if(!site)sites.set(key,{x,y,team});
    else if(site.team!==team)site.team=null;
  }
  const unique=[...sites.values()];
  return unique.map(p=>({...p,polygon:territory(p,unique)}));
}

function territory(p,points){
  let polygon=[[0,0],[105,0],[105,68],[0,68]];
  for(const q of points){
    if(p===q)continue;
    const dx=q.x-p.x, dy=q.y-p.y;
    const signed=([x,y])=>(x-(p.x+q.x)/2)*dx+(y-(p.y+q.y)/2)*dy;
    const next=[];
    for(let i=0;i<polygon.length;i++){
      const a=polygon[i],b=polygon[(i+1)%polygon.length];
      const u=signed(a),v=signed(b);
      if(u<=0)next.push(a);
      if((u>0)!==(v>0))next.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)));
    }
    polygon=next;
  }
  return polygon;
}
