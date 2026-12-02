import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {lightingAt,BIOMES} from '../dist/journey-view-model.js';
import {
 lightingMood,
 sunShadowVector,
 drawCastShadow,
 drawIndoorShadow,
 drawInteriorLighting,
 drawRoadDepthAndWetness,
 drawAtmosphereGrade,
 drawRoadsideEmissions,
 drawEncounterEmissions,
 drawPlayerVehicleLights
} from '../dist/lighting-effects.js';

const assets=JSON.parse(fs.readFileSync(new URL('../dist/assets/manifest.json',import.meta.url),'utf8'));

function mockCanvasCtx(){
 const rects=[],fills=[];
 return {
  rects,
  fills,
  globalAlpha:1,
  fillStyle:'#000',
  save(){},
  restore(){},
  translate(){},
  scale(){},
  beginPath(){},
  moveTo(x,y){assert(Number.isFinite(x)&&Number.isFinite(y));},
  lineTo(x,y){assert(Number.isFinite(x)&&Number.isFinite(y));},
  closePath(){},
  fill(){fills.push(this.fillStyle);},
  fillRect(x,y,w,h){
   assert(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(w)&&Number.isFinite(h),'Non-finite rect');
   rects.push({x,y,w,h,style:this.fillStyle,alpha:this.globalAlpha});
  },
  createLinearGradient(x0,y0,x1,y1){
   assert([x0,y0,x1,y1].every(Number.isFinite));
   return {addColorStop(s,c){assert(s>=0&&s<=1&&typeof c==='string');}};
  }
 };
}

test('sun shadow direction shifts from morning left to noon centered to evening right and softens in storms',()=>{
 const morning=lightingAt(7*60),noon=lightingAt(12*60),evening=lightingAt(17*60);
 const vMorn=sunShadowVector(morning,lightingMood(morning,[],0));
 const vNoon=sunShadowVector(noon,lightingMood(noon,[],0));
 const vEve=sunShadowVector(evening,lightingMood(evening,[],0));
 assert(vMorn.skew<-0.2,'Morning East sun should cast shadow toward the left');
 assert(Math.abs(vNoon.skew)<0.1,'Noon sun should cast nearly vertical shadow');
 assert(vEve.skew>0.2,'Evening West sun should cast shadow toward the right');

 const clearNoon=sunShadowVector(noon,lightingMood(noon,[],0));
 const stormNoon=sunShadowVector(noon,lightingMood(noon,[{kind:'rain',density:1}],1));
 assert(stormNoon.opacity<clearNoon.opacity,'Heavy storm/rain should soften cast shadows');
});

test('day/night and heavy storm govern streetlights, selective building windows, billboards, neon signs and headlights',()=>{
 const dayLight=lightingAt(12*60);
 const dayMood=lightingMood(dayLight,[],0);
 assert.equal(dayMood.nightGlow,0,'Bright clear noon should keep streetlights and neon off');

 const nightLight=lightingAt(23*60);
 const nightRainMood=lightingMood(nightLight,[{kind:'rain',density:0.85}],0.8);
 assert(nightRainMood.nightGlow>0.9,'Midnight should turn on streetlights, windows and neon');
 assert(nightRainMood.wetness>0.7,'Rainstorm should activate wet-asphalt reflections');

 // Dark heavy storm during daytime also dimly activates lights
 const stormDayMood=lightingMood(dayLight,[{kind:'rain',density:0.9}],0.9);
 assert(stormDayMood.nightGlow>0.1,'Heavy dark daytime storm should dimly activate road lights');

 // Render across all 20 biomes at night + rain without invalid geometry
 for(const b of BIOMES){
  const ctx=mockCanvasCtx();
  drawRoadDepthAndWetness(ctx,{width:384,travel:500,seconds:12,light:nightLight,mood:nightRainMood});
  drawAtmosphereGrade(ctx,{width:384,top:0,height:240,light:nightLight,mood:nightRainMood,soft:false});
  drawRoadsideEmissions(ctx,{seed:445,region:{...b,index:2},travel:600,seconds:12,assets,mood:nightRainMood,soft:false});
  drawEncounterEmissions(ctx,{
   current:{instance:3,event:{id:'cat_01_001',title:'紅鐵皮加油站'},place:{name:'星落加油站',nameRoll:7}},
   encounterArt:{kind:'gas'},
   x:210,zoom:0.84,assets,seed:445,seconds:12,mood:nightRainMood,soft:false
  });
  drawPlayerVehicleLights(ctx,{carX:24,carW:190,zoom:0.84,vehicle:{model:'sedan',mods:['lamp']},mood:nightRainMood,driving:true});
  assert(ctx.rects.length>20,'Should emit crisp pixel lights, windows, neon bars, and wet reflections for '+b.id);
 }

 // Clear noon emits zero night roadside lights
 const noonCtx=mockCanvasCtx();
 drawRoadsideEmissions(noonCtx,{seed:445,region:{id:'city',index:1},travel:600,seconds:12,assets,mood:dayMood,soft:false});
 assert.equal(noonCtx.rects.length,0);
});

test('all 16 interiors render dynamic volumetric light shafts, 3D corner AO, indoor cast shadows, and right-facing characters',()=>{
 const stdScenes=['warehouse','clinic','garage','shop','hotel','laboratory','ruin','nest'];
 const siteIds=['crashed_ark','alien_citadel','bio_spire','warp_relay','fallout_bunker','sunken_subway','observatory','amusement_ruin'];

 for(const sceneKind of stdScenes){
  const ctx=mockCanvasCtx();
  drawInteriorLighting(ctx,{width:384,top:0,height:240,roomY:0,roomH:240,sceneKind,siteId:null,alien:false,depth:1,powerLit:false,seconds:4.5,soft:false});
  drawIndoorShadow(ctx,{x:48,y:157,width:32,height:49,ground:206},192);
  assert(ctx.fills.length>=1,`Expected volumetric light cone fill for ${sceneKind}`);
  assert(ctx.rects.length>=8,`Expected AO + floor pools + motes + 3D character shadow for ${sceneKind}`);
 }

 for(const siteId of siteIds){
  for(const depth of [1,2,3]){
   const ctx=mockCanvasCtx();
   drawInteriorLighting(ctx,{width:384,top:0,height:240,roomY:0,roomH:240,sceneKind:'warehouse',siteId,alien:true,depth,powerLit:depth===3,seconds:7.2,soft:false});
   assert(ctx.fills.length>=1,`Expected volumetric shafts for ${siteId} depth ${depth}`);
   assert(ctx.rects.length>=5,`Expected light pools & AO for ${siteId} depth ${depth}`);
  }
 }

 // Verify dedicated observatory & crystal palace (蒼穹封存樂園) interiors exist and are non-trivial 256x160 PNGs
 for(const file of ['int_observatory_hall.png','int_crystal_palace.png','int_alien_sanctum.png','int_alien_corridor.png','int_alien_core.png','int_bio_chamber.png','int_bunker_vault.png','int_subway_tunnel.png']){
  const buf=fs.readFileSync(new URL('../dist/assets/sites/'+file,import.meta.url));
  assert.equal(buf.readUInt32BE(16),256);
  assert.equal(buf.readUInt32BE(20),160);
  assert(buf.length>1400,`${file} should contain detailed 3D shaded pixel geometry (got ${buf.length} bytes)`);
 }

 // Verify canonical character SVGs orient both boots 3/4 RIGHT (->) without splayed left duck-toes
 const sampleSvg=fs.readFileSync(new URL('../dist/assets/characters/human_driver.svg',import.meta.url),'utf8');
 assert(sampleSvg.includes('32,89 31,92 18,92'),'Back boot should point right rather than left');
 assert(!sampleSvg.includes('11,92 11,88'),'Left-pointing duck-foot must be gone');
});
