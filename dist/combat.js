import {battleFrame,frameEffects} from './motion-model.js';
import {actionVisual} from './battle-presentation.js';
import {appendMessage} from './automatic-journey.js';
import {rollBattleAuthorQuip} from './storybook.js';
import {
 ALIEN_VEHICLE_MODS,
 MAX_ALIEN_MODS,
 PASSENGER_REPAIR_COST,
 weaponSkillFor,
 driverVehicleSkill,
 initEnemyShields,
 attackElementsFor,
 applyShieldHit,
 FOLLOWUP_LINES,
 COVER_LINES
} from './dual-combat.js';

const safePick=(game,arr)=>arr?.length?arr[Math.abs((game.roll(arr.length)||1)-1)%arr.length]:null;
const hasVehicleWeapon=(vStats,battle=null)=>{
 if(!vStats?.weapon||vStats.weapon.bonus<=0||vStats.weapon.style==='ram')return false;
 if(battle?.empJammed>0&&!vStats.weapon.alien)return false;
 return true;
};

// In both character and vehicle combat, every awake traveller commits one command per round!
// In vehicle combat, the Driver is ordered first (piloting/firing/ramming), followed by Passengers (leaning out windows / PSI / emergency repair).
export function installCombat(Game,{learned,POWERS,ITEMS,clamp,display}) {
 const battleRoster=game=>{
  const awake=game.alive().filter(p=>!p.asleep);
  if(game.s.battle?.mode==='vehicle'){
   const drv=game.driver();
   if(drv&&awake.some(p=>p.id===drv.id)){
    return [drv.id,...awake.filter(p=>p.id!==drv.id).map(p=>p.id)];
   }
  }
  return awake.map(p=>p.id);
 };

 const begin=Game.prototype.beginCombat;
 Game.prototype.beginCombat=function(...args){
  begin.apply(this,args);
  const b=this.s.battle;
  if(b){
   b.orders={};
   b.guardIds=[];
   b.roster=battleRoster(this);
   b.startMsgId=this.s.messageSerial||0;
   b.empJammed=0;
   b.tractorLocked=0;
   b.phaseShield=(b.mode==='vehicle'&&(this.s.vehicle?.alienMods||[]).includes('phase_shield'))?6:0;
   for(const e of b.enemies||[]){
    if(e.maxShield==null)initEnemyShields(e,b.mode);
   }
  }
 };

 Game.prototype.commandActor=function(){
  const b=this.s.battle;if(!b)return null;
  b.orders??={};b.roster??=battleRoster(this);
  return this.alive().find(p=>b.roster.includes(p.id)&&!p.asleep&&!b.orders[p.id]);
 };

 Game.prototype.applyVehicleLoss=function(){
  const v=this.s.vehicle,vStats=this.vehicleStats(),losses=[];
  const gunIdx=v.mods.indexOf('gun');
  if(gunIdx>=0||hasVehicleWeapon(vStats))losses.push('weapon');
  const armorIdx=v.mods.indexOf('armor');
  if(armorIdx>=0||vStats.armor>0)losses.push('armor');
  if(v.hp>3)losses.push('hull');
  if(!losses.length||this.roll()>35)return '';
  const pick=safePick(this,losses);
  if(pick==='weapon'){
   if(gunIdx>=0){v.mods.splice(gunIdx,1);return ' 車載機槍被打飛了！';}
   v.weaponDamaged=true;return ' 車載武器受損失效，只能改為車體衝撞！';
  }
  if(pick==='armor'){
   if(armorIdx>=0){v.mods.splice(armorIdx,1);return ' 外掛裝甲板被轟落一塊！';}
   v.armorDamaged=(v.armorDamaged||0)+1;return ' 車身裝甲凹陷剝落（裝甲 −1）！';
  }
  const shock=Math.min(v.hp-1,2+(this.roll(2)%2));
  v.hp=Math.max(1,v.hp-shock);
  return ` 底盤結構受創，車況額外下降 ${shock} 點！`;
 };

 Game.prototype.enemyAvailablePowers=function(e){
  const race=e?.npc?.race||e?.psiRace;
  if(!race||!POWERS[race]||!(e.esp>0))return [];
  const lvl=e.psiLevel||e.npc?.level||1;
  const b=this.s.battle;
  return POWERS[race]
   .map(([name,type],i)=>({id:i,name,type,level:[1,3,5][i],cost:[3,4,7][i],psiRace:race}))
   .filter(pw=>lvl>=pw.level&&e.esp>=pw.cost)
   .filter(pw=>pw.type!=='heal'||b?.enemies?.some(x=>x.hp>0&&x.hp<=x.maxHp*0.75))
   .filter(pw=>pw.type!=='shield'||!b?.enemyShield);
 };

 Game.prototype.enemyCastPsi=function(e,power){
  const b=this.s.battle;if(!b||!power||e.esp<power.cost)return false;
  e.esp-=power.cost;
  const psyche=e.psyche||(e.npc?this.stat(e.npc,'psyche'):5);
  this.lastEnemyCommand={type:'psi',power:power.id,psiRace:power.psiRace||e.npc?.race||e.psiRace||'alien'};
  b.roundEnemyPsi=true;
  if(power.type==='heal'){
   const ally=b.enemies.filter(x=>x.hp>0).sort((a,z)=>a.hp/a.maxHp-z.hp/z.maxHp)[0]||e;
   this.actionTarget=ally.id;
   const gain=Math.min(ally.maxHp-ally.hp,psyche+5);
   ally.hp+=gain;
   this.log(e.name,`施放超能力「${power.name}」，${ally.id===e.id?'自身':ally.name}恢復 ${gain} 點生命。`);
  }else if(power.type==='shield'){
   this.actionTarget=e.id;
   b.enemyShield=2;
   this.log(e.name,`施放超能力「${power.name}」，展開敵方精神屏障！`);
  }else if(power.type==='burst'){
   const targets=this.alive();
   this.actionTarget=targets[0]?.id||null;
   this.log(e.name,`施放超能力「${power.name}」，精神風暴席捲全隊！`);
   for(const q of targets){
    const dmg=Math.max(1,Math.floor(psyche*0.85)+1-Math.floor(this.stat(q,'psyche')/2)-(b.shield||0));
    this.hurt(q,dmg,['psi','attack']);
   }
  }else{
   const target=this.pick(this.alive());if(!target)return true;
   this.actionTarget=target.id;
   const dmg=Math.max(1,psyche+(power.type==='strike'?2:0)-Math.floor(this.stat(target,'psyche')/2)-(b.shield||0));
   if(power.type==='stun'){target.st=Math.max(0,target.st-2);target.startled=true;}
   this.log(e.name,`施放超能力「${power.name}」${power.type==='stun'?'震懾心神':''}！`);
   this.hurt(target,dmg,['psi','attack']);
  }
  this.checkAlive();
  return true;
 };

 const applyHullDamage=(game,b,rawDmg)=>{
  let dmg=Math.max(0,rawDmg),shieldNote='';
  if(b.phaseShield>0&&dmg>0){
   const absorbed=Math.min(b.phaseShield,dmg);
   b.phaseShield-=absorbed;
   dmg-=absorbed;
   shieldNote=`（相位護盾吸收 ${absorbed} 點）`;
  }
  if(b.shield>0&&dmg>0){
   dmg=Math.max(0,dmg-b.shield);
  }
  game.s.vehicle.hp=Math.max(0,game.s.vehicle.hp-dmg);
  return {dmg,shieldNote};
 };

 Game.prototype.enemyAction=function(e){
  const b=this.s.battle;if(!b||e.hp<=0)return;
  if(e.stun>0){
   e.stun--;
   return;
  }
  if(e.dazed){
   e.dazed=false;
   if(this.roll()<=45){
    b.roundMissed=true;
    this.log(e.name,'受沙塵干擾視線，攻擊偏離落空！');
    return;
   }
  }
  if(b.mode==='vehicle'){
   this.actionTarget='vehicle';
   const vStats=this.vehicleStats(),armor=vStats.armor/2,mech=this.alive().some(q=>q.profession==='mechanic')?1:0;
   const guarding=b.guardIds.includes(this.driver()?.id);
   const baseDamage=Math.max(1,e.attack-Math.floor(armor*2)-mech-(guarding?3:0));

   if(e.alienCraft){
    const hasPhaseShield=(this.s.vehicle.alienMods||[]).includes('phase_shield');
    if(e.specialMove&&this.roll()<=42){
     if(e.specialMove==='tractor_beam'){
      e.attackStyle='tractor';
      if(guarding){
       this.log(e.name,`降下反重力【牽引光束】，但被我方急甩尾驚險掙脫！`);
       return;
      }
      b.tractorLocked=2;
      const {dmg,shieldNote}=applyHullDamage(this,b,Math.max(1,baseDamage-1));
      this.log(e.name,`射出紫綠色【牽引光束】死死鎖住我方車體！造成 ${dmg} 傷害${shieldNote}，並大幅壓制脫離速度！`);
      this.checkAlive();
      return;
     }
     if(e.specialMove==='emp_pulse'){
      e.attackStyle='overload';
      const {dmg,shieldNote}=applyHullDamage(this,b,baseDamage);
      if(hasPhaseShield){
       this.log(e.name,`釋放【EMP 電磁脈衝】造成 ${dmg} 傷害${shieldNote}，相位偏折護盾成功擋下了電路癱瘓！`);
      }else{
       b.empJammed=2;
       this.log(e.name,`釋放【EMP 電磁脈衝】席捲車身！我方受到 ${dmg} 傷害${shieldNote}，傳統車載武器被癱瘓 1 回合（可由乘客緊急搶修解除）！`);
      }
      this.checkAlive();
      return;
     }
     // plasma_volley / prism_lance
     e.attackStyle=e.alienCraft==='alien_prism_cruiser'?'crystal':'beam';
     const {dmg,shieldNote}=applyHullDamage(this,b,baseDamage+2);
     const lossMsg=dmg>0?this.applyVehicleLoss():'';
     this.log(e.name,`蓄能發射高出力【異星光束齊射】！我方${vStats.name}受到 ${dmg} 傷害${shieldNote}。${lossMsg}`);
     this.checkAlive();
     return;
    }
    e.attackStyle=e.alienCraft==='alien_prism_cruiser'?'crystal':e.alienCraft==='alien_mothership_pod'?'aurora':'beam';
    const {dmg,shieldNote}=applyHullDamage(this,b,baseDamage);
    const lossMsg=dmg>0?this.applyVehicleLoss():'';
    this.log(e.name,`從半空掃射異星電漿砲！我方${vStats.name}受到 ${dmg} 傷害${shieldNote}。${lossMsg}`);
    this.checkAlive();
    return;
   }

   const eHasWeapon=e.hasWeapon??(['armored','bus','rover'].includes(e.vehicle));
   e.attackStyle=eHasWeapon?(['armored','bus'].includes(e.vehicle)?'cannon':'burst_fire'):'ram';
   const {dmg:damage,shieldNote}=applyHullDamage(this,b,baseDamage);
   const lossMsg=damage>0?this.applyVehicleLoss():'';
   if(eHasWeapon){
    this.log(e.name,`以車載武器開火！我方${vStats.name}受到 ${damage} 傷害${shieldNote}。${lossMsg}`);
   }else{
    const recoil=Math.max(1,2+Math.floor(vStats.armor/2));
    e.hp=Math.max(0,e.hp-recoil);
    this.log(e.name,`沒有武裝，直接加速猛撞我方車身！我方受到 ${damage} 傷害${shieldNote}，敵車也因互撞自損 ${recoil} 點。${lossMsg}`);
   }
  }
  else {
   // Enemies & bosses in character battles can unleash psychic powers when roll > threshold
   if(!b.sleepAttack&&(e.esp||0)>=3){
    const powers=this.enemyAvailablePowers(e);
    const threshold=e.bossId?52:68;
    if(powers.length&&this.roll()>threshold){
     const chosen=this.pick(powers);
     if(this.enemyCastPsi(e,chosen))return;
    }
   }
   let target=this.pick(this.alive());if(!target)return;
   this.actionTarget=target.id;
   let attack=e.attack;
   if(e.npc){
    const n=e.npc,ranged=ITEMS[n.gear.武器]?.ranged;
    if(this.roll()>90-(ranged&&n.flaw==='unsteady'?10:0)){b.roundMissed=true;this.log(e.name,'攻擊落空。');return;}
    attack+=(n.profession==='soldier'?1:0)-(n.flaw==='weak_grip'&&!ranged?1:0)-(n.flaw==='timid'&&b.round===1?1:0);
    if(n.profession==='hunter'&&!e.hunterUsed&&target.race!=='synth'){attack+=2;e.hunterUsed=true;}
   }
   let damage=Math.max(1,attack-Math.floor(this.stat(target,'defense')/2)-(b.guardIds.includes(target.id)?2:0)-(b.shield||0));
   if(target.profession==='guard'&&b.watchId===target.id&&!target.asleep&&!b.guardUsed.includes(target.id)){damage=Math.max(0,damage-3);b.guardUsed.push(target.id);}
   if(target.profession==='scout'&&(b.ambush||b.sleepAttack)&&!target.asleep&&b.round===1)damage=Math.max(0,damage-2);

   // Companion Cover Block (挺身擋刀): healthy awake ally intercepts dangerous blow on endangered teammate!
   if(damage>=2&&target.hp-damage<=Math.floor(target.maxHp*0.3)&&!b.coverUsedThisRound){
    const candidates=this.alive().filter(q=>q.id!==target.id&&!q.asleep&&q.hp>Math.max(6,Math.floor(q.maxHp*0.5)));
    if(candidates.length){
     const protector=candidates.sort((a,z)=>((z.profession==='guard'?20:0)+this.stat(z,'defense'))-((a.profession==='guard'?20:0)+this.stat(a,'defense')))[0];
     const coverChance=protector.profession==='guard'?75:protector.profession==='soldier'?52:35;
     if(this.roll()<=coverChance){
      b.coverUsedThisRound=true;
      this.actionTarget=protector.id;
      const reduced=Math.max(1,Math.ceil(damage*0.5));
      const bark=safePick(this,COVER_LINES);
      protector.hp=Math.max(0,protector.hp-reduced);
      this.log(display(protector),`${bark} 挺身衝到${display(target)}身前擋下猛擊（減傷承受 ${reduced} 點）！`);
      this.checkAlive();
      return;
     }
    }
   }
   this.hurt(target,damage,['physical','attack']);
  }
  this.checkAlive();
 };

 Game.prototype.partyFollowUp=function(ally,enemy){
  const b=this.s.battle;
  if(!b||!ally||!enemy||ally.hp<=0||enemy.hp<=0)return;
  this.actionTarget=enemy.id;
  const isVeh=b.mode==='vehicle';
  const baseAtk=Math.max(2,Math.floor(this.stat(ally,'attack')*0.75)+1-Math.floor((enemy.defense||0)/3));
  const dmg=enemy.broken?Math.ceil(baseAtk*1.5):baseAtk;
  enemy.hp=Math.max(0,enemy.hp-dmg);
  const bark=safePick(this,FOLLOWUP_LINES);
  const modeNote=isVeh?'探出車窗補上一記追擊':'抓住破綻衝上前連攜追擊';
  this.log(display(ally),`${bark} ${modeNote}，對${enemy.name}追加 ${dmg} 傷害！`);
 };

 Game.prototype.enemyTurn=function(){const b=this.s.battle;if(!b)return;b.guardIds??=[];for(const e of b.enemies){this.enemyAction(e);if(this.s.mode==='ending')break;}if(this.s.battle){b.roster=battleRoster(this);b.orders={};}};

 Game.prototype.combatRound=function(command){
  const b=this.s.battle;if(!b||this.s.mode!=='combat')return false;
  const p=this.commandActor();
  if(p){
   if(!['attack','defend','escape','medicine','psi','skill','repair'].includes(command.type))return false;
   const isDriverVeh=b.mode==='vehicle'&&p.id===this.driver()?.id;
   if(command.type==='psi'){
    const pow=learned(p).find(x=>x.id===Number(command.power));
    if(!pow||p.esp<pow.cost)return false;
   }
   if(command.type==='skill'){
    const cost=isDriverVeh?driverVehicleSkill(hasVehicleWeapon(this.vehicleStats(),b)).cost:weaponSkillFor(p).cost;
    if(p.st<cost)return false;
   }
   if(command.type==='repair'){
    if(b.mode!=='vehicle'||p.st<PASSENGER_REPAIR_COST)return false;
   }
   if(command.type==='medicine'&&this.s.resources.medicine<=Object.values(b.orders).filter(c=>c.type==='medicine').length)return false;
   const allies=['medicine'].includes(command.type)||(command.type==='psi'&&learned(p).find(x=>x.id===Number(command.power))?.type==='heal');
   const noTargetNeeded=['defend','escape','repair'].includes(command.type)||(command.type==='skill'&&!isDriverVeh&&weaponSkillFor(p).aoe);
   if(command.target&&!noTargetNeeded&&!(allies?this.alive():b.enemies.filter(e=>e.hp>0)).some(q=>q.id===command.target))return false;
   b.orders[p.id]={...command};
   if(this.commandActor())return true;
  }

  b.guardIds=[];b.roundEnemyPsi=false;b.roundMissed=false;b.followUpUsedThisRound=false;b.coverUsedThisRound=false;
  const turns=[
   ...this.alive().filter(q=>b.orders[q.id]).map(q=>({unit:q,ally:true,speed:this.stat(q,'speed')})),
   ...b.enemies.filter(e=>e.hp>0).map(e=>({unit:e,ally:false,speed:e.speed}))
  ].map((t,i)=>({...t,tie:this.roll(100),index:i})).sort((a,z)=>z.speed-a.speed||z.tie-a.tie||a.index-z.index);

  for(const t of turns){
   if(t.unit.hp<=0)continue;
   if(t.ally){
    if(t.unit.asleep)continue;
    b.lastBreakVictimId=null;
    b.lastAttackVictimId=null;
    const cmd=b.orders[t.unit.id];
    this.partyAction(t.unit,cmd);
    // Companion Follow-up Synergy (順手追擊): guaranteed on BREAK, or 32% chance on active attack/skill
    if(!b.followUpUsedThisRound&&['attack','skill','psi'].includes(cmd?.type)){
     const victimId=b.lastBreakVictimId||b.lastAttackVictimId;
     const victim=victimId&&b.enemies.find(e=>e.id===victimId&&e.hp>0);
     const helpers=this.alive().filter(q=>q.id!==t.unit.id&&!q.asleep&&q.hp>0);
     if(victim&&helpers.length&&(b.lastBreakVictimId||this.roll()<=32)){
      b.followUpUsedThisRound=true;
      const helper=safePick(this,helpers);
      if(helper)this.partyFollowUp(helper,victim,{type:'followup',target:victim.id});
     }
    }
   }else{
    this.enemyAction(t.unit);
   }

   if(this.s.battle!==b||this.s.mode==='ending')return true;
   if(b.enemies.every(e=>e.hp<=0)){
    const region=Math.max(1,Math.min(10,Math.floor(((this.s.progress||1)-1)/10)+1));
    const scav=this.alive().some(q=>q.profession==='scavenger')?1:0;
    const defeatedAlienCraft=b.mode==='vehicle'&&b.enemies.some(e=>e.alienCraft);
    const scrap=2+Math.floor(region/3)+scav+(defeatedAlienCraft?2:0);
    this.add('scrap',scrap);
    let loot=`戰鬥勝利：我方擊敗了所有敵人，獲得 ${scrap} 信用點${defeatedAlienCraft?'（含異星懸賞紀錄）':''}。`;
    if(defeatedAlienCraft){
     this.s.vehicle.alienMods??=[];
     const unowned=Object.keys(ALIEN_VEHICLE_MODS).filter(k=>!this.s.vehicle.alienMods.includes(k));
     if(unowned.length&&this.s.vehicle.alienMods.length<MAX_ALIEN_MODS&&this.roll()<=55){
      const pickedMod=safePick(this,unowned);
      this.s.vehicle.alienMods.push(pickedMod);
      loot+=` ✦ 從外星載具殘骸中擄獲黑科技外掛：【${ALIEN_VEHICLE_MODS[pickedMod].name}】並直接裝上車！`;
     }
    }
    const dropRoll=this.roll();
    if(dropRoll<=25){
     if(dropRoll<=10){this.add('medicine',1);loot+=' 另搜出 1 份藥品。';}
     else if(dropRoll<=18){const extraScrap=2+Math.floor(region/4);this.add('scrap',extraScrap);loot+=` 另搜出 ${extraScrap} 信用點。`;}
     else{const eq=this.oracle('equipment').value;if(ITEMS[eq]){this.s.inventory.push(eq);loot+=` 另繳獲裝備：${ITEMS[eq].name}！`;}}
    }
    const winQuip=rollBattleAuthorQuip(this.s,'win');
    this.log('戰鬥結束（我方勝利）',loot);
    if(winQuip)appendMessage(this.s,'作者吐槽',winQuip,null,'author');
    this.s.notice=loot;
    this.finishCombat(true);return true;
   }
   if(b.mode==='vehicle'&&this.s.vehicle.hp<=0){
    const msg='車戰失利：我方車輛失去行駛能力，敵方趁機揚長而去。';
    this.log('戰鬥結束（車輛受損）',msg);
    this.s.notice=msg;
    this.finishCombat(false);return true;
   }
  }
  this.s.notice=this.s.logs.slice(0,Math.min(turns.length+1,5)).reverse().map(l=>l.title+'：'+l.text).join('\n');
  const lowHp=this.alive().some(q=>q.hp<=Math.max(6,Math.floor(q.maxHp*0.28)));
  const roundQuip=rollBattleAuthorQuip(this.s,'round',{enemyPsi:b.roundEnemyPsi,missed:b.roundMissed,lowHp});
  if(roundQuip)appendMessage(this.s,'作者吐槽',roundQuip,null,'author');
  if(b.enemyShield>0)b.enemyShield--;
  if(b.empJammed>0)b.empJammed--;
  if(b.tractorLocked>0)b.tractorLocked--;
  for(const foe of b.enemies){
   if(foe.hp>0&&foe.broken){
    if(foe.breakFresh)foe.breakFresh=false;
    else if((foe.stun||0)<=0){
     foe.broken=false;
     if(foe.maxShield>0)foe.shield=foe.maxShield;
    }
   }
  }
  if(b.round%3===0)this.s.minutes+=5;b.round++;b.orders={};b.roster=battleRoster(this);return true;
 };

 Game.prototype.partyAction=function(p,c){
  const b=this.s.battle;
  let e=b.enemies.find(e=>e.id===c.target&&e.hp>0)||b.enemies.find(e=>e.hp>0);
  if(!e&&!['medicine','repair','defend','escape'].includes(c.type))return;
  const vStats=this.vehicleStats(),isVeh=b.mode==='vehicle',isDriver=isVeh&&p.id===this.driver()?.id;
  const actorLabel=isDriver?vStats.name:display(p);
  const target=this.alive().find(q=>q.id===c.target)||this.alive().slice().sort((a,z)=>a.hp/a.maxHp-z.hp/z.maxHp)[0];
  this.actionTarget=c.type==='repair'?'vehicle':(c.type==='medicine'||c.type==='psi'&&learned(p).find(x=>x.id===Number(c.power))?.type==='heal')?target?.id:e?.id;

  if(c.type==='defend'){
   b.guardIds.push(p.id);
   if(isDriver&&b.tractorLocked>0){
    b.tractorLocked=0;
    this.log(actorLabel,'猛打方向盤急甩尾，甩脫了外星牽引光束鎖定並降低下一次受擊傷害！');
   }else{
    this.log(actorLabel,isDriver?'急打方向盤閃避甩尾，降低下一次受擊傷害。':isVeh?'在座位上壓低身姿掩護戒備。':'採取防禦姿態。');
   }
   return;
  }

  if(c.type==='repair'&&isVeh){
   if(p.st<PASSENGER_REPAIR_COST)return;
   p.st-=PASSENGER_REPAIR_COST;
   this.actionTarget='vehicle';
   const bonus=['mechanic','engineer'].includes(p.profession)?4:p.profession==='electrician'?2:0;
   const gain=Math.min(this.s.vehicle.maxHp-this.s.vehicle.hp,5+bonus);
   this.s.vehicle.hp+=gain;
   const extra=[];
   if(b.empJammed>0){b.empJammed=0;extra.push('排除 EMP 癱瘓');}
   if(this.s.vehicle.weaponDamaged&&['mechanic','engineer'].includes(p.profession)){this.s.vehicle.weaponDamaged=false;extra.push('修復受損車載武器');}
   this.log(display(p),`消耗 ${PASSENGER_REPAIR_COST} 體力在顛簸車廂內緊急搶修，車況恢復 ${gain} 點${extra.length?'，並'+extra.join('、'):''}！`);
   return;
  }

  const gearSum=key=>Object.values(p.gear||{}).reduce((s,id)=>s+(ITEMS[id]?.[key]||0),0);
  if(c.type==='escape'){
   const alienMods=this.s.vehicle?.alienMods||[];
   const gravBonus=isVeh&&alienMods.includes('grav_thruster')?20:0;
   const tractorPenalty=isVeh&&b.tractorLocked>0?25:0;
   const chance=clamp(45+this.stat(p,'speed')*2+gravBonus-tractorPenalty+(b.mode==='character'&&p.race==='mimic'?15:0)+(b.mode==='character'?gearSum('escapeBonus'):0)-(b.mode==='character'&&p.flaw==='noisy'?10:0),5,95);
   if(this.roll()<=chance){
    const foes=b.enemies.filter(x=>x.hp>0).map(x=>x.name).join('、')||'敵人';
    const escQuip=rollBattleAuthorQuip(this.s,'escape');
    const msg=isVeh?`我方撤離：${vStats.name}猛踩油門甩開了${foes}，成功脫離追逐！`:`我方撤離：${display(p)}抓準空檔帶著隊伍成功逃離戰鬥，甩開了${foes}。`;
    this.log('戰鬥結束（我方逃跑）',msg);
    this.s.notice=msg+(escQuip?'\n'+escQuip:'');
    if(escQuip)appendMessage(this.s,'作者吐槽',escQuip);
    this.finishCombat(false);
   }else{
    this.log(actorLabel,isVeh?(b.tractorLocked>0?'遭外星牽引光束吸住車尾，加速甩開失敗！':'試圖加速甩開敵方載具，但被死死咬住（逃跑失敗）！'):'試圖逃離戰鬥，但被敵人截住了退路（逃跑失敗）！');
   }
   return;
  }

  if(c.type==='medicine'){
   if(this.s.resources.medicine<1)return;
   this.add('medicine',-1);
   target.hp=clamp(target.hp+8+(p.profession==='medic'?2:0)+(p.profession==='chemist'?1:0)+gearSum('healBonus')-(target.flaw==='slow_healing'?1:0),0,target.maxHp);
   this.log(display(p),`為${display(target)}使用藥品。`);
   return;
  }

  const shieldCut=b.enemyShield?1:0;
  if(c.type==='psi'){
   const power=learned(p).find(x=>x.id===Number(c.power));if(!power||p.esp<power.cost)return;
   p.esp-=power.cost;
   const psiBonus=p.profession==='researcher'?1:0;
   if(power.type==='heal'){
    target.hp=clamp(target.hp+this.stat(p,'psyche')+5+psiBonus,0,target.maxHp);
    this.log(power.name,display(target)+'恢復生命。');
   }else if(power.type==='shield'){
    b.shield=3;
    this.log(power.name,isVeh?'在車體外展開超能力防護屏障！':'展開隊伍屏障。');
   }else{
    const elems=attackElementsFor(p,c,power);
    const notes=[];
    for(const enemy of power.type==='burst'?b.enemies.filter(x=>x.hp>0):[e]){
     const wasBroken=!!enemy.broken;
     let d=Math.max(1,this.stat(p,'psyche')+(power.type==='burst'?3:2)+psiBonus-shieldCut);
     if(wasBroken)d=Math.ceil(d*1.5);
     const sh=applyShieldHit(enemy,elems,1);
     if(sh.triggeredBreak){d+=2;b.lastBreakVictimId=enemy.id;}
     enemy.hp=Math.max(0,enemy.hp-d);
     if(power.type==='stun')enemy.stun=Math.max(enemy.stun||0,1);
     b.lastAttackVictimId=enemy.id;
     if(sh.text)notes.push(sh.text.trim());
    }
    this.log(power.name,`${isVeh?'隔著車窗轟出超能力，':''}擊中了敵人。${notes.length?' '+notes.join(' '):''}`);
   }
   return;
  }

  // VEHICLE COMBAT: Driver vs Passenger!
  if(isVeh){
   const alienMods=this.s.vehicle?.alienMods||[];
   const hasGrav=alienMods.includes('grav_thruster');
   const hasHook=alienMods.includes('tractor_hook')||(vStats.weapon?.style==='blade'&&!this.s.vehicle.weaponDamaged);
   const enemyArmor=e.armor??e.defense??0;

   // A) Driver controls the vehicle (mounted weapon OR chassis ram, plus Driver Stunt skill!)
   if(isDriver){
    const armed=hasVehicleWeapon(vStats,b);
    let stuntMult=1,stuntBreak=1,stuntLabel='';
    if(c.type==='skill'){
     const ds=driverVehicleSkill(armed);
     if(p.st<ds.cost)return;
     p.st-=ds.cost;
     stuntMult=1.45;
     stuntBreak=2;
     stuntLabel=`施展【${ds.name}】，`;
    }

    // Low-altitude UFO flight check against unarmed ramming
    if(!armed&&e.flying&&!hasGrav&&!hasHook){
     e.hp=Math.max(0,e.hp-1);
     this.log(vStats.name,`${e.name}懸浮在低空，普通車頭撞不到本體（僅擦傷 1 點）！請讓乘客探窗射擊、放超能力，或裝備車載武器／魚叉！`);
     return;
    }

    if(armed){
     if(c.type!=='skill'&&this.roll()>92){b.roundMissed=true;this.log(vStats.name,`${vStats.weapon.name}開火落空！`);return;}
     const raw=Math.max(2,Math.round((vStats.weapon.bonus+Math.floor(this.stat(p,'attack')/2)-Math.floor(enemyArmor/2))*stuntMult));
     let dmg=e.broken?Math.ceil(raw*1.5):raw;
     let subMsg='';
     if(e.flying&&hasHook){
      e.flying=false;
      e.stun=Math.max(e.stun||0,1);
      dmg+=2;
      subMsg+=' ✦牽引鉤咬住低空飛船，硬生生將它拽落路面！';
     }
     const sh=applyShieldHit(e,vStats.weapon.alien?['shot','shock','psi']:['shot','blunt'],stuntBreak);
     if(sh.triggeredBreak){dmg+=2;b.lastBreakVictimId=e.id;}
     e.hp=Math.max(0,e.hp-dmg);
     b.lastAttackVictimId=e.id;
     if(e.hp>0&&this.roll()<=30){
      if(e.hasWeapon&&!e.alienCraft){e.hasWeapon=false;e.attackStyle='ram';subMsg+=' 擊毀了敵車武裝，對方只能改用衝撞！';}
      else if(enemyArmor>0){e.armor=Math.max(0,enemyArmor-1);e.defense=e.armor;subMsg+=' 打穿敵方裝甲（裝甲 −1）！';}
      else{e.hp=Math.max(0,e.hp-2);subMsg+=' 擊中動力核心引發爆燃（額外 −2）！';}
     }
     this.log(vStats.name,`${stuntLabel}以${vStats.weapon.name}開火，對${e.name}造成 ${dmg} 傷害。${sh.text}${subMsg}`);
    }else{
     const raw=Math.max(2,Math.round((3+vStats.armor+Math.floor(this.stat(p,'attack')/3)-Math.floor(enemyArmor/2))*stuntMult));
     let dmg=e.broken?Math.ceil(raw*1.5):raw;
     let airNote='';
     if(e.flying&&hasGrav){airNote='反重力推進器噴發躍起，凌空狠撞飛船！';}
     else if(e.flying&&hasHook){e.flying=false;airNote='甩出牽引鉤將飛船扯下來迎頭猛撞！';}
     const sh=applyShieldHit(e,['blunt'],stuntBreak);
     if(sh.triggeredBreak){dmg+=2;b.lastBreakVictimId=e.id;}
     e.hp=Math.max(0,e.hp-dmg);
     b.lastAttackVictimId=e.id;
     if(e.hp>0&&enemyArmor>0&&this.roll()<=35){e.armor=Math.max(0,enemyArmor-1);e.defense=e.armor;}
     const selfDmg=Math.max(1,2+Math.floor(enemyArmor/2)-Math.floor(vStats.armor/3)-(c.type==='skill'?1:0));
     this.s.vehicle.hp=Math.max(0,this.s.vehicle.hp-selfDmg);
     let armorMsg='';
     if(vStats.armor>0&&this.roll()<=30){
      const idx=this.s.vehicle.mods.indexOf('armor');
      if(idx>=0){this.s.vehicle.mods.splice(idx,1);armorMsg=' 互撞震落一塊外掛裝甲板！';}
      else{this.s.vehicle.armorDamaged=(this.s.vehicle.armorDamaged||0)+1;armorMsg=' 互撞造成我方裝甲受損（裝甲 −1）！';}
     }
     this.log(vStats.name,`${stuntLabel}${airNote||'沒有車載武器，直接加速衝撞'+e.name+'！'}造成 ${dmg} 傷害，我方車體也因互撞受損 ${selfDmg} 點。${sh.text}${armorMsg}`);
    }
    return;
   }

   // B) Passenger leans out the car window to shoot / use weapon skill against enemy cars & UFOs!
   const ranged=!!ITEMS[p.gear?.武器]?.ranged;
   const sk=c.type==='skill'?weaponSkillFor(p):null;
   if(sk){
    if(p.st<sk.cost)return;
    p.st-=sk.cost;
   }else if(this.roll()>90-(ranged&&p.flaw==='unsteady'?10:0)){
    b.roundMissed=true;
    this.log(display(p),'探出車窗開火落空！');
    return;
   }
   const elems=attackElementsFor(p,c);
   const targets=sk?.aoe?b.enemies.filter(x=>x.hp>0):[e];
   let totalDmg=0,notes='';
   for(const foe of targets){
    const foeArmor=foe.armor??foe.defense??0;
    const flyPenalty=foe.flying&&!ranged&&!elems.includes('shock')?0.65:1;
    let raw=Math.max(1,Math.round((this.stat(p,'attack')-Math.floor(foeArmor/2)+(ranged?1:0))*(sk?.mult||1)*(sk?.hits||1)*flyPenalty));
    if(foe.broken)raw=Math.ceil(raw*1.5);
    if(foe.flying&&hasHook){foe.flying=false;raw+=2;notes+=' ✦將低空飛船拽落路面！';}
    const sh=applyShieldHit(foe,elems,sk?.shieldBreak||1,sk?.forceShieldChip||0);
    if(sh.triggeredBreak){raw+=2;b.lastBreakVictimId=foe.id;}
    foe.hp=Math.max(0,foe.hp-raw);
    b.lastAttackVictimId=foe.id;
    totalDmg+=raw;
    if(sh.text)notes+=' '+sh.text.trim();
   }
   const winAct=sk?`探出車窗施展戰技【${sk.name}】`:ranged?'探出車窗精準射擊':'探出車窗揮擊／投擲破片';
   this.log(display(p),`${winAct}，對${sk?.aoe?'敵方車隊':e.name}造成 ${totalDmg} 傷害！${notes}`);
   return;
  }

  // CHARACTER COMBAT: Normal Attack & Stamina Weapon Skills + Weakness Shields / BREAK!
  const ranged=!!ITEMS[p.gear.武器]?.ranged;
  const sk=c.type==='skill'?weaponSkillFor(p):null;
  if(sk){
   if(p.st<sk.cost)return;
   p.st-=sk.cost;
  }else if(this.roll()>90-(ranged&&p.flaw==='unsteady'?10:0)){
   b.roundMissed=true;
   this.log(display(p),'攻擊落空。');
   return;
  }

  const elems=attackElementsFor(p,c);
  const targets=sk?.aoe?b.enemies.filter(x=>x.hp>0):[e];
  const hitCount=sk?.hits||1;
  const logs=[];

  for(const foe of targets){
   const isMachine=!!(foe.machine??this.d.assets.enemies[foe.key]?.machine);
   const baseDef=sk?.ignoreAllDef?0:Math.max(0,(foe.defense||0)-(sk?.ignoreDef||0)-(p.profession==='demolition'&&(foe.defense>=2||isMachine)?1:0));
   let perHit=Math.max(1,this.stat(p,'attack')-baseDef)+(p.profession==='soldier'?1:0)-(p.flaw==='weak_grip'&&!ranged?1:0)-(p.flaw==='timid'&&b.round===1?1:0)-(p.startled?1:0)-shieldCut;
   if(isMachine)perHit+=gearSum('vsMachine')+({engineer:2,hacker:2,electrician:1}[p.profession]||0);
   if(p.profession==='hunter'&&!b.usedHunter.includes(p.id)&&!isMachine){perHit+=2;b.usedHunter.push(p.id);}
   if(foe.npc?.race==='chitin')perHit--;
   perHit=Math.max(1,Math.round(perHit*(sk?.mult||1)));

   let foeTotal=0,shNote='';
   for(let h=0;h<hitCount;h++){
    if(foe.hp<=0)break;
    const wasBroken=!!foe.broken;
    let d=wasBroken?Math.ceil(perHit*1.5):perHit;
    const sh=applyShieldHit(foe,elems,sk?.shieldBreak||1,h===0?(sk?.forceShieldChip||0):0);
    if(sh.triggeredBreak){d+=2;b.lastBreakVictimId=foe.id;}
    if(sh.text&&!shNote)shNote=sh.text;
    foe.hp=Math.max(0,foe.hp-Math.max(0,d));
    foeTotal+=Math.max(0,d);
   }
   if(sk?.shredDef&&foe.hp>0){
    foe.defense=Math.max(0,(foe.defense||0)-sk.shredDef);
    shNote+=` （敵防禦 −${sk.shredDef}）`;
   }
   if(sk?.daze&&foe.hp>0){
    foe.dazed=true;
    shNote+=' （目眩失準）';
   }
   if(sk?.stunChance&&foe.hp>0&&this.roll()<=sk.stunChance){
    foe.stun=Math.max(foe.stun||0,1);
    shNote+=' ⚡麻痺暈眩！';
   }
   b.lastAttackVictimId=foe.id;
   logs.push(`${foe.name} ${foeTotal} 傷害${foe.broken&&!shNote.includes('BREAK')?'【破防加成】':''}${shNote}`);
  }
  p.startled=false;
  if(sk){
   this.log(display(p),`施展戰技【${sk.name}】${hitCount>1?`（${hitCount} 連擊）`:''}，造成 ${logs.join('；')}！`);
  }else{
   const singleDmg=logs[0]||'';
   this.log(display(p),`對${singleDmg}。`.replace(' 。','。'));
  }
 };

 // Record the actual initiative sequence for the view, including skills, repairs, follow-ups, PSI, and alien craft.
 for(const [method,side] of [['partyAction','party'],['partyFollowUp','party'],['enemyAction','enemies']]){
  const action=Game.prototype[method];
  Game.prototype[method]=function(unit,arg2,arg3){
   if(!this.recordVisuals||!this.s.battle||unit.hp<=0)return action.call(this,unit,arg2,arg3);
   const command=method==='partyFollowUp'?(arg3||{type:'followup',target:arg2?.id}):arg2;
   this.visualSteps??=[];
   if(!this.visualSteps.length)this.visualStart=structuredClone(this.s);
   const b=this.s.battle,before=battleFrame(this.s,b),lastLog=this.s.logs[0],stunned=side==='enemies'&&unit.stun>0;
   const vStats=this.vehicleStats(),armedBefore=hasVehicleWeapon(vStats,b);
   const intended=command?.target||(side==='party'?b.enemies.find(e=>e.hp>0)?.id:null);
   this.actionTarget=null;
   if(side==='enemies')this.lastEnemyCommand=null;
   const result=action.call(this,unit,arg2,arg3),after=battleFrame(this.s,b),effects=frameEffects(before,after);
   const effCmd=side==='enemies'?this.lastEnemyCommand:command;
   const psiTuple=effCmd?.type==='psi'?POWERS[effCmd.psiRace||unit.race]?.[Number(effCmd.power)]:null;
   const power=psiTuple?{name:psiTuple[0],type:psiTuple[1]}:null;
   const kind=stunned?'stun':effCmd?.type||'attack';
   const visualUnit=effCmd?.psiRace?{...unit,race:effCmd.psiRace}:unit;
   const label=this.s.logs[0]!==lastLog?this.s.logs[0].text:stunned?'暫時無法行動。':'採取行動。';
   const vehStyle=armedBefore?vStats.weapon.style:'ram';
   const isDriverActor=side==='party'&&b.mode==='vehicle'&&unit.id===this.s.driver&&!['psi','medicine','repair','followup'].includes(kind);
   const stepName=side==='party'?(isDriverActor?vStats.name:display(unit)):unit.name;
   const isRanged=b.mode==='vehicle'
    ?(side==='party'?(isDriverActor?armedBefore:(kind==='psi'||!!ITEMS[unit.gear?.武器]?.ranged)):unit.attackStyle!=='ram')
    :(side==='party'&&(kind==='psi'||!!ITEMS[unit.gear?.武器]?.ranged));
   this.visualSteps.push({
    side,
    actor:unit.id,
    name:stepName,
    kind,
    power:power?.type,
    powerName:power?.name,
    visual:actionVisual(visualUnit,effCmd,{...b,vehicleGun:armedBefore,vehicleStyle:vehStyle},side,this.s.driver),
    ranged:isRanged,
    target:this.actionTarget||intended,
    effects,
    after,
    label
   });
   return result;
  };
 }

 // Inventory changes cannot bypass the turn or move characters out of a moving car.
 for(const method of ['dismiss','equip','useMedicine','replaceVehicle','recruit']){
  const original=Game.prototype[method];
  Game.prototype[method]=function(...args){
   if(!['ready','event'].includes(this.s.mode))return false;
   return original.apply(this,args);
  };
 }
}
