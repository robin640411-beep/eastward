import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {Game} from '../dist/engine.js';import {BIOMES,biomeAt,tripPose,lightingAt,enemyLayout,isRoadBlockingEncounter,passByEncounterPose} from '../dist/journey-view-model.js';
const read=p=>JSON.parse(readFileSync(new URL('../dist/'+p,import.meta.url)));const d={assets:read('assets/manifest.json'),catalog:read('data/npc-catalog.json'),oracles:read('data/oracles.json'),events:read('data/events.json'),buildings:read('data/building-events.json'),traits:read('data/traits.json'),encounters:read('assets/encounters.json')};
test('approaching imagery predicts the actual seeded encounter without spending or rerolling',()=>{for(let seed=1;seed<=100;seed++){const g=new Game(d);g.start({seed});g.depart();const before=structuredClone(g.s),preview=g.previewArrival();assert.deepEqual(g.s,before);g.s.travel.preview=preview;assert.deepEqual(g.previewArrival(),preview);g.arrive();assert.deepEqual(g.s.current,preview.current);assert.deepEqual(g.s.battle,preview.battle);assert.equal(g.s.minutes,preview.minutes);assert.equal(g.s.progress,preview.progress);}});
test('final boss preview preserves the selected opponent and final resource settlement',()=>{const g=new Game(d);g.start({seed:12});g.s.progress=99;g.depart();const preview=g.previewArrival();assert.equal(preview.ending,null);assert(preview.battle.finalBoss);assert.equal(preview.battle.enemies[0].bossId,g.s.finalBoss.id);assert.equal(g.s.progress,99);g.arrive();assert.deepEqual(g.s.battle,preview.battle);assert.equal(g.s.progress,100)});
test('camera reveals event before stopping and its last pose matches the stopped pose',()=>{const before=tripPose(.999),stop=tripPose(1);assert(Math.abs(before.zoom-stop.zoom)<.00001);assert(Math.abs(before.carX-stop.carX)<.001);assert(Math.abs(before.eventX-stop.eventX)<.01);assert.equal(stop.speed,0);assert(tripPose(.8).eventX*tripPose(.8).zoom<384);assert(tripPose(0).eventX>384);for(let i=1;i<=100;i++){assert(tripPose(i/100).zoom<=tripPose((i-1)/100).zoom);assert(tripPose(i/100).eventX<=tripPose((i-1)/100).eventX)}});
test('ten-region routes draw from twenty landscapes and lighting remains continuous',()=>{assert.equal(new Set(Array.from({length:100},(_,i)=>biomeAt(i+1,0).index)).size,10);assert.equal(BIOMES.length,20);assert(lightingAt(720).light-lightingAt(0).light>.7);assert.notEqual(lightingAt(1080).sky,lightingAt(720).sky);assert(Math.abs(lightingAt(1439.999).light-lightingAt(0).light)<.0001);assert.equal(biomeAt(100,123).index,9)});
test('enemy targeting shares centered positions with the rendered enemy sprites',()=>{for(const n of [1,2,3]){const layout=enemyLayout(n);assert.equal(layout.reduce((v,l)=>v+l.cx,0)/n,192);for(const l of layout){assert(l.cx-l.w/2>=0);assert(l.cx+l.w/2<=384)}}});

test('finished encounters stay visible on the road and cars drive straight past roadside sites or swerve downward around roadblocks',()=>{
 const g=new Game(d);
 g.start({seed:77});
 g.depart();
 g.arrive();
 if(g.s.battle)g.finishCombat(true);
 g.s.current.event.options=[];
 g.s.current.dialogue=false;
 g.s.current.building=false;
 const finishedId=g.s.current.event.id;
 g.finishEvent();
 assert.equal(g.s.mode,'ready');
 assert.equal(g.s.current,null);
 assert(g.s.passedEncounter,'finished encounter must remain stored so it does not vanish while stopped');
 assert.equal(g.s.passedEncounter.event.id,finishedId);

 // On departure, passedEncounter hands off cleanly to travel.departingEncounter without perturbing previewArrival
 g.s.party[0].st=20;
 assert(g.depart());
 assert.equal(g.s.passedEncounter,undefined);
 assert.equal(g.s.travel.departingEncounter.event.id,finishedId);
 const beforePreview=structuredClone(g.s);
 const preview=g.previewArrival();
 assert.deepEqual(g.s,beforePreview);
 g.arrive();
 assert.deepEqual(g.s.current,preview.current);

 // Roadside building / crate -> not blocking -> car drives straight forward (detourY === 0)
 const crateCur={event:{id:'road_011',title:'未拆封補給箱'}};
 const gasCur={event:{id:'road_001',title:'加油站'},building:true};
 assert.equal(isRoadBlockingEncounter(crateCur,d.encounters.road_011,d.assets.facilities),false);
 assert.equal(isRoadBlockingEncounter(gasCur,d.encounters.road_001,d.assets.facilities),false);
 for(let delta=0;delta<=130;delta+=5){
  const p=passByEncounterPose(delta,false);
  assert.equal(p.detourY,0,'Non-blocking roadside encounter must not trigger downward detour');
  if(delta>0){
   const prev=passByEncounterPose(delta-5,false);
   assert(p.eventX*p.zoom<prev.eventX*prev.zoom,'Departing encounter must move strictly leftward on screen');
   assert(p.carX>=prev.carX,'Player car must move forward');
  }
 }
 assert.equal(passByEncounterPose(0,false).eventX,210);
 assert.equal(passByEncounterPose(125,false).visible,false);

 // Roadblock / rocks / fallen tree -> blocking -> car swerves downward onto lower lane (+16px) and merges back smoothly
 for(const id of ['road_054','road_055','road_072','road_092']){
  const cur={event:{id,title:d.encounters[id].title}};
  assert.equal(isRoadBlockingEncounter(cur,d.encounters[id],d.assets.facilities),true,`${id} should be detected as road-blocking`);
 }
 assert.equal(passByEncounterPose(0,true).detourY,0);
 assert(passByEncounterPose(10,true).detourY>0&&passByEncounterPose(10,true).detourY<16);
 assert.equal(passByEncounterPose(50,true).detourY,16);
 assert(passByEncounterPose(105,true).detourY>0&&passByEncounterPose(105,true).detourY<16);
 assert.equal(passByEncounterPose(125,true).detourY,0);
});
