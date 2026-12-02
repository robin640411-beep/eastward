import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {Game,ITEMS,JOB_STARTING_GEAR,RACE_STARTING_ACCESSORY,startingGearFor} from '../dist/engine.js';import {equipmentPreview,STATS} from '../dist/equipment-model.js';import {npcCombatArt} from '../dist/combat-art.js';
const read=p=>JSON.parse(readFileSync(new URL('../dist/'+p,import.meta.url)));const d={assets:read('assets/manifest.json'),catalog:read('data/npc-catalog.json'),oracles:read('data/oracles.json'),events:read('data/events.json'),buildings:read('data/building-events.json'),traits:read('data/traits.json')};
function fresh(){const g=new Game(d);g.start({seed:445});g.s.inventory=Object.keys(ITEMS);return g;}
test('equipment preview matches actual engine totals for all items, levels and speed flaw',()=>{for(const item of Object.keys(ITEMS))for(const level of [1,5,12]){const g=fresh(),p=g.actor();p.level=level;p.flaw='slow_reflex';const before=structuredClone(g.s),preview=equipmentPreview(g,p,item);assert.deepEqual(g.s,before,'preview must not change RNG, save or inventory');assert(g.equip(p.id,item));for(const row of preview.stats){assert.equal(g.stat(p,row.key),row.after);assert.equal(row.delta,row.after-row.before);}}});
test('weapon upgrade and downgrade show the replaced item rather than stacking bonuses',()=>{const g=fresh(),p=g.actor(),up=equipmentPreview(g,p,'shotgun');assert.equal(up.previous,'pistol');assert.deepEqual(up.stats.find(x=>x.key==='attack'),{key:'attack',name:'攻擊',before:9,after:11,delta:2});g.equip(p.id,'shotgun');assert.equal(equipmentPreview(g,p,'pistol').stats[0].delta,-2);assert(g.s.inventory.includes('pistol'));});
test('accessory comparison shows both the lost defense and gained psyche',()=>{const g=fresh(),p=g.actor();g.equip(p.id,'tools');const preview=equipmentPreview(g,p,'charm');assert.equal(preview.stats.find(x=>x.key==='defense').delta,-1);assert.equal(preview.stats.find(x=>x.key==='psyche').delta,2);assert.equal(preview.previous,'tools');});
test('empty slot, same item, absent inventory and duplicate copies are represented correctly',()=>{const g=fresh(),p=g.actor();p.gear.配件=null;assert.equal(equipmentPreview(g,p,'tools').previous,null);assert(equipmentPreview(g,p,'pistol').same);g.s.inventory=[];assert.equal(equipmentPreview(g,p,'shotgun').owned,false);g.s.inventory=['shotgun','shotgun'];g.equip(p.id,'shotgun');assert.deepEqual(g.s.inventory,['shotgun','pistol']);assert(equipmentPreview(g,p,'shotgun').same);});
test('selected companion comparison uses their own level, flaws and worn equipment',()=>{const g=fresh(),p=g.person('alien','medic');p.level=5;p.gear.配件='charm';g.s.party.push(p);const preview=equipmentPreview(g,p,'tools');assert.equal(preview.stats.find(x=>x.key==='psyche').before,14);assert.equal(preview.stats.find(x=>x.key==='psyche').after,12);assert.equal(g.actor().gear.配件,'silver_locket');});
test('ranged and melee flaws are visible without misrepresenting the four sheet attributes',()=>{const g=fresh(),p=g.actor();p.flaw='unsteady';assert(equipmentPreview(g,p,'pistol').notes.some(t=>t.includes('10')));p.flaw='weak_grip';assert(equipmentPreview(g,p,'club').notes.some(t=>t.includes('減少 1')));assert.equal(equipmentPreview(g,p,'pistol').stats[0].after,9);});
test('gear preview remains available while combat and driving prevent actual changes',()=>{for(const mode of ['combat','driving']){const g=fresh(),before=structuredClone(g.s);g.s.mode=mode;assert(equipmentPreview(g,g.actor(),'shotgun'));assert.equal(g.equip(g.actor().id,'shotgun'),false);assert.deepEqual(g.s.inventory,before.inventory);assert.deepEqual(g.actor().gear,before.party[0].gear);}});
test('profession determines weapon + armor, race determines accessory, all worn directly with empty starting bag',()=>{
 assert.equal(Object.keys(JOB_STARTING_GEAR).length,20);
 assert.equal(Object.keys(RACE_STARTING_ACCESSORY).length,12);
 for(const race of d.catalog.races.map(r=>r.id)){
  for(const job of d.catalog.professions.map(p=>p.id)){
   const g=new Game(d);
   g.start({seed:77,race,profession:job});
   const hero=g.actor();
   assert.deepEqual(g.s.inventory,[],'starting bag should not contain unequipped leftover gear');
   assert.equal(hero.gear.武器,JOB_STARTING_GEAR[job].武器);
   assert.equal(hero.gear.防具,JOB_STARTING_GEAR[job].防具);
   assert.equal(hero.gear.配件,RACE_STARTING_ACCESSORY[race]);
   assert.equal(ITEMS[hero.gear.武器].slot,'武器');
   assert.equal(ITEMS[hero.gear.防具].slot,'防具');
   assert.equal(ITEMS[hero.gear.配件].slot,'配件');
   const art=npcCombatArt(hero);
   assert.equal(art.weapon,ITEMS[hero.gear.武器].ranged?'pistol':'club');
  }
 }
 // Roadside NPCs also wear their profession + race equipment (and high-tier kit at Lv >= 7)
 const g=new Game(d);
 g.start({seed:99,race:'human',profession:'driver'});
 g.actor().level=9;
 const npc=g.person('crystal','soldier');
 assert.equal(npc.gear.武器,startingGearFor('crystal','soldier',npc.level>=7).武器);
 assert.equal(npc.gear.防具,startingGearFor('crystal','soldier',npc.level>=7).防具);
 assert.equal(npc.gear.配件,startingGearFor('crystal','soldier',npc.level>=7).配件);
});
