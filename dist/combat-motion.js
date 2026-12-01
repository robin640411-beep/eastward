// Dynamic 16-bit JRPG combat choreography:
// - Anticipation crouch + dash lunge + dust kick on attacks
// - High-frequency hit shake + knockback + pixel flash on damage
// - Quick sidestep dodge + afterimage ghost + snap-back on misses
// - Guard brace + deflection sparks on 0-damage / blocked hits
// - Impact-scaled stage camera micro-shake on heavy / PSI / Boss hits
import {IMPACT_MS,BEAT_MS} from './battle-presentation.js';

const clamp01=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{n=clamp01(n);return n*n*(3-2*n);};

export function isMissBeat(beat){
 if(!beat)return false;
 const anyDamage=(beat.effects||[]).some(f=>f.amount<0);
 return !anyDamage&&/落空|未命中|閃避|閃開|\bmiss\b/i.test(beat.label||'');
}

export function captionTopPercent(enemy,lane){
 // Position the floating HP plate cleanly above the enemy's head without overlapping top-left round badge.
 if(!lane)return 18;
 const headY=lane.cy-lane.h*0.5;
 const pct=((headY-34)/240)*100;
 return Math.max(13,Math.min(34,Math.round(pct*10)/10));
}

export function stageCameraShake(beat,ageSec,soft=false){
 if(soft||!beat||!Number.isFinite(ageSec))return {dx:0,dy:0};
 const sinceMs=ageSec*1000-IMPACT_MS;
 if(sinceMs<0||sinceMs>210)return {dx:0,dy:0};
 const totalDmg=(beat.effects||[]).reduce((s,f)=>s+(f.amount<0?Math.abs(f.amount):0),0);
 if(totalDmg<=0)return {dx:0,dy:0};
 const heavy=beat.kind==='psi'||totalDmg>=10||beat.visual?.shape==='cannon'||beat.visual?.shape==='slam';
 const amp=(heavy?4.2:2.4)*(1-sinceMs/210);
 const dx=Math.round(Math.sin(sinceMs*0.19)*amp);
 const dy=Math.round(Math.cos(sinceMs*0.27)*amp*0.65);
 return {dx:dx||0,dy:dy||0};
}

export function enemyCombatMotion({enemy,index=0,lane,beat,ageSec,actorAnchorX=null,victimAnchorX=null,clock=0,soft=false}){
 const floating=['drone','wing','swarm','wraith'].includes(enemy?.key)||['fallen_angel','mini_drone_matriarch','mid_crystal_archon'].includes(enemy?.bossId);
 // Organic idle breathing / hover bob
 const idlePhase=clock*(floating?2.9:2.0)+index*1.35;
 const idleY=soft?0:Math.round(Math.sin(idlePhase)*(floating?3.2:1.2));
 const idleSquash=soft?0:Math.sin(idlePhase)*0.022;

 const base={
  dx:0,
  dy:idleY,
  scaleX:1-idleSquash,
  scaleY:1+idleSquash,
  hitFlash:false,
  psiCharge:false,
  dustKick:0,
  dodgeGhost:null,
  guardSpark:false
 };

 if(!beat||!Number.isFinite(ageSec)||ageSec<0||ageSec>BEAT_MS/1000||soft)return base;

 const ms=ageSec*1000,since=ms-IMPACT_MS;
 const isActor=beat.side==='enemies'&&beat.actor===enemy.id&&['attack','psi'].includes(beat.kind);
 const dmgEntry=(beat.effects||[]).find(f=>f.side==='enemies'&&f.id===enemy.id&&f.amount<0);
 const isTargetedByParty=beat.side==='party'&&(beat.target===enemy.id||!!dmgEntry);
 const missedThis=isTargetedByParty&&!dmgEntry&&isMissBeat(beat);
 const guardedThis=isTargetedByParty&&!dmgEntry&&!missedThis&&since>=0&&since<240&&(beat.effects||[]).some(f=>f.side==='enemies'&&f.id===enemy.id&&f.amount===0);

 // 1. Enemy is attacking: anticipation crouch -> forward dash lunge -> smooth settle
 if(isActor){
  const dir=(victimAnchorX??lane.cx)>=lane.cx?1:-1;
  if(ms<210){
   const w=smooth(ms/210);
   base.dx=Math.round(-dir*5*w);
   base.dy+=Math.round(3*w);
   base.scaleX=1+0.07*w;
   base.scaleY=1-0.07*w;
   if(beat.kind==='psi')base.psiCharge=true;
  }else if(ms<540){
   const p=ms<IMPACT_MS?smooth((ms-210)/(IMPACT_MS-210)):1-smooth((ms-IMPACT_MS)/180);
   base.dx=Math.round(dir*16*p);
   base.dy+=Math.round(12*p);
   base.scaleX=1-0.05*p;
   base.scaleY=1+0.06*p;
   if(ms<IMPACT_MS+60&&!floating)base.dustKick=-dir*p;
  }
  return base;
 }

 // 2. Enemy is struck: high-frequency hit-shake + knockback + crisp 16-bit white hit flash
 if(dmgEntry&&since>=0&&since<320){
  const u=1-clamp01(since/320);
  const away=lane.cx>=(actorAnchorX??192)?1:-1;
  const shake=Math.sin(since*0.24)*7.5*u;
  const knock=away*9*Math.sin(clamp01(since/180)*Math.PI);
  base.dx=Math.round(shake+knock);
  base.dy+=Math.round(-5*Math.sin(clamp01(since/160)*Math.PI));
  base.scaleX=1+0.08*u;
  base.scaleY=1-0.07*u;
  base.hitFlash=since<95||(since>135&&since<175);
  if(!floating&&since<180)base.dustKick=away*u;
  return base;
 }

 // 3. Attack missed this enemy: snappy sidestep dodge + afterimage ghost + clean return to origin!
 if(missedThis&&ms>=250&&ms<=700){
  const dodgeDir=index%2===0?1:-1;
  // Fast snap out (250..380ms), brief hold (380..480ms), smooth slide back (480..700ms)
  const out=ms<380?smooth((ms-250)/130):ms<480?1:1-smooth((ms-480)/220);
  const offset=Math.round(dodgeDir*24*out);
  base.dx=offset;
  base.dy+=Math.round(-3*Math.sin(out*Math.PI));
  if(out>0.35){
   base.dodgeGhost={dx:Math.round(offset*0.42),dy:base.dy,alpha:0.34*out};
  }
  if(!floating&&ms<440)base.dustKick=-dodgeDir*out*0.8;
  return base;
 }

 // 4. Zero-damage / armored block
 if(guardedThis){
  const away=lane.cx>=(actorAnchorX??192)?1:-1;
  const u=1-since/240;
  base.dx=Math.round(away*3*u);
  base.guardSpark=true;
 }

 return base;
}
