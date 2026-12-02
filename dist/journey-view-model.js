export const clamp01=n=>Math.max(0,Math.min(1,n));
export const ease=n=>{n=clamp01(n);return n*n*(3-2*n)};
export {BIOMES,biomeAt} from './route-runtime.js';
export function tripPose(progress){const u=clamp01(progress),approach=ease((u-.4)/.6);return {u,approach,zoom:1-.16*approach,carX:58-34*approach,carY:140,carW:190,eventX:600-390*approach,speed:u<.08?60*ease(u/.08):u<.72?60:60*(1-ease((u-.72)/.28))}}

const ROAD_BLOCKING_KINDS=new Set([
 'checkpoint','toll','rocks','pit','bridge','tunnel','ice','spikes','truck',
 'electric','fire','flood','vines','wreck','spores','explosion','mud','tree',
 'barrel','tires','container','convoy','ambulance','car','rescue','tanker',
 'motorcycle','bookvan','bus','chase','infected','beast','swarm','bandit','gunfight'
]);
const PURE_CREATURE_BLOCKERS=new Set(['infected','beast','swarm','bandit','gunfight']);
const SKY_WEATHER_KINDS=new Set(['fog','sand','acid','storm','dust','smoke','leak','engine']);
const ROADBLOCK_TITLE_RE=/路障|攔檢|攔路|封鎖|坍塌|坍方|落石|塌陷|坑洞|斷裂|巨樹|倒塌|傾倒|堵路|漫路|泥濘|結冰|尖鐵|收費站|車隊|車陣|橫在/;

export function isRoadBlockingEncounter(current,art=null,facilities=null){
 if(!current?.event)return false;
 const kind=art?.kind||'';
 if(current.building||(facilities&&kind&&kind!=='checkpoint'&&facilities[kind]))return false;
 if(SKY_WEATHER_KINDS.has(kind))return false;
 if(PURE_CREATURE_BLOCKERS.has(kind)&&current.combatCleared&&art?.empty)return false;
 if(ROAD_BLOCKING_KINDS.has(kind))return true;
 const title=String(current.event.title||'');
 if(ROADBLOCK_TITLE_RE.test(title))return true;
 if(current.event.categoryId==='cat_05'&&!current.entered)return true;
 return false;
}

export function passByEncounterPose(roadDelta,blocking=false){
 const d=Math.max(0,Number(roadDelta)||0);
 const eventX=210-d*3.7;
 const visible=eventX>-230;
 const zoom=0.84+0.16*ease((d-65)/65);
 const carX=24+34*ease(d/38);
 let detourY=0;
 if(blocking&&d>0&&d<122){
  if(d<20)detourY=16*ease(d/20);
  else if(d<=92)detourY=16;
  else detourY=16*(1-ease((d-92)/30));
 }
 return {eventX,visible,zoom,carX,detourY};
}
export function enemyLayout(count,enemies=[]){return Array.from({length:count},(_,i)=>{const e=enemies[i],scale=e?.scale||1;return {cx:192+(i-(count-1)/2)*105,cy:e?.bossId?146:142,w:e?.bossId?210:(count>2?80:106)*scale,h:e?.bossId?184:(count>2?103:132)*scale};})}
export function mixHex(a,b,t){const x=a.replace('#',''),y=b.replace('#','');return '#'+[0,2,4].map(i=>Math.round(parseInt(x.slice(i,i+2),16)*(1-t)+parseInt(y.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('')}
const keys=[{h:0,sky:'#091527',horizon:'#24354b',sun:'#c1d4dc',light:.22},{h:4,sky:'#112039',horizon:'#46425b',sun:'#c1cdda',light:.27},{h:6,sky:'#7a627c',horizon:'#e6a875',sun:'#f3c28d',light:.62},{h:8,sky:'#72a3b5',horizon:'#c3c9a4',sun:'#f4dfa3',light:1},{h:12,sky:'#70a9bd',horizon:'#d4d4ad',sun:'#ffe7a1',light:1},{h:16,sky:'#ad8a7b',horizon:'#ddad79',sun:'#f5bd77',light:.88},{h:18,sky:'#63516e',horizon:'#d78061',sun:'#f3a068',light:.53},{h:20,sky:'#15233c',horizon:'#38425b',sun:'#cedbd9',light:.25},{h:24,sky:'#091527',horizon:'#24354b',sun:'#c1d4dc',light:.22}];
export function lightingAt(minutes){const h=((minutes/60)%24+24)%24;let i=keys.findIndex((k,n)=>n<keys.length-1&&h>=k.h&&h<keys[n+1].h);if(i<0)i=0;const a=keys[i],b=keys[i+1],t=(h-a.h)/(b.h-a.h);return {sky:mixHex(a.sky,b.sky,t),horizon:mixHex(a.horizon,b.horizon,t),sun:mixHex(a.sun,b.sun,t),light:a.light+(b.light-a.light)*t,night:h<5||h>=19,hour:h}}
