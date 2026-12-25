import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matchModel,clock,regions,hull} from './web/model.mjs';

const meta=JSON.parse(readFileSync('web/data/match.json'));
const data=readFileSync('web/data/frames.bin');
const m=matchModel(meta,data.buffer);

test('the packed coordinates use metres, correct axes and source frames',()=>{
  assert.equal(clock(m.last),'94:06');
  assert.equal(clock(73717),'49:08');
  assert.deepEqual(m.at(51,m.ball),[52.73,34.26]);
  assert.deepEqual(m.at(121027,m.ball),[82.41,39.34]);
  assert.deepEqual(m.at(121055,m.ball),[106.05,36.72]);
  assert.equal(m.at(53075,m.ball),null);
  assert.equal(m.at(0,m.ball),null);
});

test('charge each goal exactly on the event end even with an unobserved ball',()=>{
  let before=[0,0];
  for(const [frame,after] of [[12212,[1,0]],[53075,[1,1]],[73995,[2,1]],[115024,[2,2]],[121055,[3,2]]]){
    assert.deepEqual(m.score(frame-1),before);
    assert.deepEqual(m.score(frame),after);
    before=after;
  }
  assert.deepEqual(m.score(m.last),[3,2]);
});

test('all 24 shots seek to the build-up and the final attack has four tracked passes',()=>{
  assert.equal(m.shots.length,24);
  for(const e of m.shots)assert.equal(e.start-m.startOf(e),300);
  assert.deepEqual(m.recent(121027).map(e=>[e.from,e.to]),[[6,5],[5,3],[3,13],[13,12]]);
  assert.deepEqual(m.recent(120997).map(e=>e.from),[15,6,5,3]);
  assert.deepEqual(m.recent(120998).map(e=>e.from),[15,6,5,3,13]);
  assert.equal(m.recent(121500).length,0);
});

test('no estimates before play, cumulative totals agree with event counts',()=>{
  assert.deepEqual(m.stats(1),{home:null,passes:[0,0],attempts:[0,0]});
  assert.deepEqual(m.stats(73717).passes,[301,273]);
  assert.deepEqual(m.stats(m.last).passes,[543,421]);
  assert.deepEqual(m.stats(m.last).attempts,[13,11]);
  for(const team of [0,1]){
    const stats=m.players.map((p,i)=>p.team===team?m.playerStats(m.last,i):null).filter(Boolean);
    assert.equal(stats.reduce((n,s)=>n+s.passes,0),m.stats(m.last).passes[team]);
    assert.equal(stats.reduce((n,s)=>n+s.goals,0),m.score(m.last)[team]);
  }
});

test('a side swap is not a sprint and a substitute has no pre-entry movement',()=>{
  assert.equal(m.playerStats(m.half2,0).speed,null);
  assert.equal(m.playerStats(m.half2+1,0).speed,null);
  assert.equal(m.playerStats(m.half2-1,0).distance,m.playerStats(m.half2+9,0).distance);
  assert.equal(m.playerStats(95702,11).distance,0);
  assert.equal(m.playerStats(95702,11).speed,null);
  assert.equal(m.positions(95703).length,23);
  assert.equal(m.positions(95704).length,22);
});

test('nearest-player cells cover the field and each team hull encloses its outfielders',()=>{
  const players=m.positions(73717);
  let area=0;
  for(const p of regions(players)){
    const poly=p.polygon;
    for(const [i,[x,y]] of poly.entries()){
      const [a,b]=poly[(i+1)%poly.length];
      area+=(x*b-y*a)/2;
      for(const q of players)assert.ok(Math.hypot(x-p.x,y-p.y)<=Math.hypot(x-q.x,y-q.y)+1e-8);
    }
  }
  assert.ok(Math.abs(area-105*68)<1e-6);
  for(const team of [0,1]){
    const pts=players.filter(p=>p.team===team&&![11,25].includes(p.id));
    const edge=hull(pts);
    for(const [i,a] of edge.entries()){
      const b=edge[(i+1)%edge.length];
      for(const p of pts)assert.ok((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>=-1e-7);
    }
  }
});

test('each location owns one region even when players overlap',()=>{
  for(const [frame,shared] of [[4766,true],[11956,false]]){
    const players=m.positions(frame);
    const cells=regions(players);
    assert.equal(cells.length,new Set(players.map(p=>[p.x,p.y].join())).size);
    assert.equal(cells.some(c=>c.team===null),shared);
    let twiceArea=0;
    for(const {x,y,team,polygon} of cells){
      const present=players.filter(p=>p.x===x&&p.y===y);
      assert.equal(team,present.every(p=>p.team===present[0].team)?present[0].team:null);
      for(const [i,[a,b]] of polygon.entries()){
        const [c,d]=polygon[(i+1)%polygon.length];
        twiceArea+=a*d-b*c;
      }
    }
    assert.ok(Math.abs(twiceArea/2-105*68)<1e-6);
  }
});

test('truncated positions and empty events fail before replay',()=>{
  assert.throws(()=>matchModel(meta,data.buffer.slice(0,-1)));
  assert.throws(()=>matchModel({...meta,events:[]},data.buffer));
});
