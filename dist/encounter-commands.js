import {npcFavorInfo} from './npc-runtime.js';
import {rolledNpcVignette} from './storybook.js';
import {siteDescriptor,powerSpecialist} from './deep-exploration.js';
// Storybook-first choices: keep Page 1 concise (<= 4 choices) by rolling 1 situational NPC vignette.
export function encounterCommands(g,display){const s=g.s,c=s?.current,commands=[];if(s?.mode!=='event'||!c)return commands;
 const add=(label,action,args='',style='',disabled=false)=>commands.push({label,action,args,style,disabled});
 const site=siteDescriptor(s),bFrame=s.frames?.at(-1),inDeepBuilding=bFrame?.kind==='building';
 if(c.dialogue){
  const p=c.npc,favor=npcFavorInfo(p),vignette=rolledNpcVignette(s,p,favor);
  add('上前攀談 · 5 分鐘','talk');
  if(c.begRequest&&!c.charityGiven){
   const req=c.begRequest;
   const canGive=req.kind==='medicine'?s.resources.medicine>=req.amount:req.kind==='fuel'?g.availableFuel()>=req.amount:req.kind==='scrap'?s.resources.scrap>=req.amount:s.inventory.length>=req.amount;
   add(`施捨對方 · ${req.label}`,'giveCharity','','',!canGive);
  }else if(vignette){
   add(vignette.label,vignette.action,'',vignette.style||'',!!vignette.disabled);
  }
  add('交換隨身物資','panel','shop','',!c.service);
  if(!c.finalGate&&!c.building)add(s.offerVehicle?'保留原車並離開':'道別並回到車上','finish','','primary');
  // Page 2+: secondary & morality actions (recruit, rob, steal, attack merchant/NPC)
  if(c.begRequest&&!c.charityGiven&&vignette)add(vignette.label,vignette.action,'',vignette.style||'',!!vignette.disabled);
  add(g.canRecruit()?'邀請上車同行':s.party.length>=4?'隊伍已滿 · 4 人':'車內沒有空位','recruit','','',!g.canRecruit());
  add(c.stoleFromNpc?'已行竊過':'順手偷竊','stealNpc','','',!!c.stoleFromNpc);
  add('威脅打劫','robNpc','','danger');
  add(c.service?'攻擊商人（可洗劫貨架）':'拔武動手','attackNpc','','danger');
  for(const a of g.traitActions())add(a.label,'trait',a.id,'special-command');
  if(c.inside&&!c.explored&&!c.event.options?.length)add(site.layer2Button,'explore','','',(s.stop||0)>0&&(g.actor()?.st||0)<1);
  if(s.offerVehicle)add('查看發現的車輛','panel','offer','primary');
  if(s.party.filter(q=>q.hp>0&&!q.asleep).length>1)add('由 '+g.actor().name+' 交涉 · 換人','cycleActor','','quiet');
  return commands;
 }
 for(const o of g.options()){const cost=Object.entries(g.optionCosts(g.preparedOption(o))).map(([k,v])=>' · '+v+' '+({fuel:'汽油',scrap:'廢料',medicine:'藥品',stamina:'體力'}[k]||k)).join('');add(o.label+cost,'choose',o.id,o.deepMeta?.kind==='layer2_spec'||(o.deepMeta?.kind==='layer3_core'&&o.deepMeta?.specialistName)?'special-command':'',!g.canChoose(o));}
 if(c.carePending)return commands;
 if(!c.building&&c.event.options?.length&&c.event.reward_alternative){
  const specialist=g.rewardSpecialist();
  if(specialist){
   const label=c.event.reward_alternative==='locksmith'?'開鎖取出裝備':'繞過門禁取出裝備';
   add(specialist.name+' · '+label+'（5 分鐘）','choose','reward_specialist');
   return commands;
  }
 }
 if(!c.rewardReceipt)for(const a of g.traitActions())add(a.label,'trait',a.id,'special-command');
 // Deep Layer 2 -> Power Restoration & Layer 3 Core Gate!
 if(inDeepBuilding&&!bFrame.powerLit){
  const tech=powerSpecialist(g);
  if(tech)add(`💡 ${tech.name} · 接通深層照明電源（5 分鐘）`,'restoreSitePower','','special-command');
 }
 if(c.inside&&!c.explored&&!c.event.options?.length){
  add(site.layer2Button,'explore','primary','primary',(s.stop||0)>0&&(g.actor()?.st||0)<1);
 }
 if(inDeepBuilding&&!c.event.options?.length&&(bFrame.depth||2)<3&&!bFrame.coreExplored){
  add(site.layer3Button,'exploreDeepCore','','primary',(g.actor()?.st||0)<2);
 }
 if(s.offerVehicle)add('查看發現的車輛','panel','offer','primary');
 if(!c.finalGate&&!c.building&&!c.event.options?.length&&(c.service||s.offerVehicle||(c.inside&&!c.explored)||(inDeepBuilding&&(bFrame.depth||2)<3&&!bFrame.coreExplored))){
  add(s.offerVehicle?'保留原車並離開':inDeepBuilding?'見好就收，回到車上':'回到車上','finish','',c.inside&&!c.explored?'':'');
 }else if(inDeepBuilding&&!c.event.options?.length&&((bFrame.depth||2)>=3||bFrame.coreExplored)){
  add('帶著發現回到車上','finish','','primary');
 }
 if(!c.rewardReceipt&&s.party.filter(p=>p.hp>0&&!p.asleep).length>1&&commands.length)add('由 '+g.actor().name+' 行動 · 換人','cycleActor','','quiet');
 return commands;
}
