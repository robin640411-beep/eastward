// 16-bit HD-2D depth, weather-reactive directional shadows, wet-road reflections,
// glowing streetlights, selective lit building windows, floodlit billboards, and neon signs.
import {ROADSIDE_PROFILES,roadsideItems,roadsideTraffic,sceneryRandom} from './roadside-model.js';
import {ROAD_GROUND,groundedBox,propGround,groundMetric} from './scenery-ground.js';
import {clamp01} from './journey-view-model.js';

const NEON_PALETTES=[
 {core:'#fff0f8',tube:'#ff4fa3',glow:'rgba(255,79,163,',reflection:'#ff5eae'},
 {core:'#ebffff',tube:'#3df5ff',glow:'rgba(61,245,255,',reflection:'#4cf2ff'},
 {core:'#fff9e6',tube:'#ffb84d',glow:'rgba(255,184,77,',reflection:'#ffc266'},
 {core:'#f0ffe8',tube:'#7dff7a',glow:'rgba(125,255,122,',reflection:'#8aff87'},
 {core:'#f5ebff',tube:'#b96eff',glow:'rgba(185,110,255,',reflection:'#c485ff'}
];

function hash01(seed,a=0,b=0){
 let n=(Math.imul(seed|0,374761393)+Math.imul(a|0,668265263)+Math.imul(b|0,1442695041))|0;
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967296;
}

export function lightingMood(light,weatherLayers=[],storm=0){
 const lv=clamp01(light?.light??1),hour=light?.hour??12;
 const rainDensity=weatherLayers?.find?.(l=>l.kind==='rain')?.density||0;
 const snowDensity=weatherLayers?.find?.(l=>l.kind==='snow')?.density||0;
 const overcast=clamp01(Math.max(storm,rainDensity*.85,snowDensity*.45));
 // Lamps, windows and neon turn on at dusk/night/dawn AND dimly during dark heavy storms!
 const nightGlow=clamp01(Math.max((.78-lv)/.48,overcast>.65?(overcast-.55)*.85:0));
 const wetness=clamp01(Math.max(rainDensity,storm*.9));
 const golden=hour>=5.2&&hour<=8.2?1-Math.abs(hour-6.7)/1.5:hour>=15.8&&hour<=18.8?1-Math.abs(hour-17.3)/1.5:0;
 return {
  light:lv,
  hour,
  overcast,
  nightGlow,
  wetness,
  goldenHour:clamp01(golden)*(1-overcast*.75)
 };
}

// East is to the right (x=384), West is to the left (x=0).
// Morning sun in East -> shadows stretch left (skew < 0); afternoon sun in West -> shadows stretch right (skew > 0).
export function sunShadowVector(light,mood){
 const hour=light?.hour??12,overcast=mood?.overcast??0;
 const day=hour>=5.2&&hour<=18.8;
 if(day){
  const phase=(hour-5.2)/13.6; // 0 = dawn (East/right), 0.5 = noon, 1 = sunset (West/left)
  const sunDir=(phase-.5)*2;   // -1 morning -> shadow left, +1 evening -> shadow right
  const elevation=Math.sin(phase*Math.PI); // 0 at horizon, 1 at noon
  const skew=sunDir*(1.35-elevation*.95);
  const length=.35+(1-elevation)*.65;
  const opacity=(.16+elevation*.22)*(1-overcast*.62);
  return {skew,length,opacity,sharpness:1-overcast*.7};
 }
 // Moonlight casts subtle soft cool shadow
 const moonPhase=((hour+5.2)%24)/10.4;
 const skew=(clamp01(moonPhase)-.5)*1.1;
 return {skew,length:.55,opacity:.14*(1-overcast*.65),sharpness:.35};
}

export function drawCastShadow(ctx,asset,box,shadowVec,weight=1){
 if(!box||!shadowVec||shadowVec.opacity<=.01)return;
 const metric=groundMetric(asset),left=metric?metric[3]/metric[0]:.12,right=metric?metric[4]/metric[0]:.88;
 const baseX=box.x+box.width*left,baseW=Math.max(3,box.width*(right-left));
 const h=Math.min(22,Math.max(3,box.height*.16*shadowVec.length));
 const shift=shadowVec.skew*h*1.4;
 ctx.save();
 // Crisp contact ambient occlusion right under tires / foundations
 ctx.globalAlpha*=Math.min(.55,shadowVec.opacity*1.35*weight+.1);
 ctx.fillStyle='#0d1820';
 ctx.fillRect(Math.round(baseX),Math.round(box.ground-1),Math.round(baseW),2);
 // Directional slanted ground shadow
 ctx.globalAlpha*=.65;
 const bands=3;
 for(let i=0;i<bands;i++){
  const t=(i+1)/bands;
  const sy=Math.round(box.ground+i*Math.max(1,Math.round(h/bands)));
  const sx=Math.round(baseX+shift*t);
  const sw=Math.max(2,Math.round(baseW*(1-t*.18)));
  ctx.fillRect(sx,sy,sw,Math.max(1,Math.round(h/bands)));
 }
 ctx.restore();
}

export function drawRoadDepthAndWetness(ctx,{width=384,travel=0,seconds=0,light,mood}){
 // 1. 3D bevel & crown shading on asphalt (y=165..236)
 ctx.save();
 const topShade=ctx.createLinearGradient(0,165,0,236);
 topShade.addColorStop(0,'rgba(14,22,30,0.42)');
 topShade.addColorStop(0.18,'rgba(28,40,48,0.14)');
 topShade.addColorStop(0.58,'rgba(235,232,210,0.05)');
 topShade.addColorStop(1,'rgba(10,18,24,0.46)');
 ctx.fillStyle=topShade;
 ctx.fillRect(0,165,width,71);

 // Subtle sunlight / golden-hour specular sheen along road crown
 if(mood.goldenHour>.02||light.light>.75){
  const glintAlpha=mood.goldenHour>.02?mood.goldenHour*.16:(light.light-.75)*.18*(1-mood.overcast);
  if(glintAlpha>.005){
   ctx.fillStyle=mood.goldenHour>.02?`rgba(255,186,112,${glintAlpha})`:`rgba(246,240,210,${glintAlpha})`;
   ctx.fillRect(0,186,width,9);
   ctx.fillRect(0,210,width,4);
  }
 }

 // 2. Wet asphalt mirror sheen & puddle ripples during rain / storm
 if(mood.wetness>.04){
  const w=mood.wetness;
  const wetGrad=ctx.createLinearGradient(0,171,0,234);
  wetGrad.addColorStop(0,`rgba(18,30,42,${.32*w})`);
  wetGrad.addColorStop(0.45,`rgba(116,148,172,${.18*w})`);
  wetGrad.addColorStop(1,`rgba(14,24,34,${.38*w})`);
  ctx.fillStyle=wetGrad;
  ctx.fillRect(0,171,width,63);
  // Crisp horizontal wet-puddle highlight streaks scrolling with the road
  ctx.fillStyle=`rgba(182,212,232,${.22*w})`;
  for(let i=0;i<14;i++){
   const px=((i*67-travel*3.5)%430+430)%430-30;
   const py=177+(i*19)%52;
   const pw=12+(i%5)*7;
   ctx.fillRect(Math.round(px),py,pw,1);
  }
 }
 ctx.restore();
}

export function drawAtmosphereGrade(ctx,{width=384,top=0,height=240,light,mood,soft=false}){
 ctx.save();
 // 1. Storm / overcast cool slate depth tint
 if(mood.overcast>.05){
  ctx.fillStyle=`rgba(20,32,46,${mood.overcast*.24})`;
  ctx.fillRect(0,top,width,height);
 }
 // 2. Dawn / Sunset directional golden-amber slant & long horizon warmth
 if(mood.goldenHour>.02){
  const eastSun=(light?.hour??12)<12;
  const g=ctx.createLinearGradient(eastSun?width:0,top,eastSun?0:width,top+height);
  g.addColorStop(0,`rgba(255,164,88,${mood.goldenHour*.26})`);
  g.addColorStop(0.55,`rgba(232,122,90,${mood.goldenHour*.10})`);
  g.addColorStop(1,'rgba(42,28,52,0.08)');
  ctx.fillStyle=g;
  ctx.fillRect(0,top,width,height);
 }
 // 3. Dusk / Night indigo darkness (base #07152c tint + vertical depth gradient)
 const dark=(1-mood.light)*.76;
 if(dark>.01){
  ctx.globalAlpha=dark*.78;
  ctx.fillStyle='#07152c';
  ctx.fillRect(0,top,width,height);
  ctx.globalAlpha=1;
  const ng=ctx.createLinearGradient(0,top,0,top+height);
  ng.addColorStop(0,'rgba(7,16,34,0)');
  ng.addColorStop(0.62,`rgba(8,19,38,${dark*.18})`);
  ng.addColorStop(1,`rgba(4,10,22,${dark*.32})`);
  ctx.fillStyle=ng;
  ctx.fillRect(0,top,width,height);
 }
 // 4. Subtle edge vignette for 3D stage framing
 if(!soft){
  const vg=ctx.createLinearGradient(0,top,0,top+height);
  vg.addColorStop(0,'rgba(8,14,22,0.16)');
  vg.addColorStop(0.2,'rgba(8,14,22,0)');
  vg.addColorStop(0.84,'rgba(8,14,22,0)');
  vg.addColorStop(1,'rgba(6,11,18,0.24)');
  ctx.fillStyle=vg;
  ctx.fillRect(0,top,width,height);
 }
 ctx.restore();
}

function drawLightCone(ctx,x0,y0,xLeft,xRight,yBottom,rgb,alpha){
 if(alpha<=.01)return;
 ctx.save();
 const g=ctx.createLinearGradient(x0,y0,x0,yBottom);
 g.addColorStop(0,`rgba(${rgb},${alpha})`);
 g.addColorStop(0.6,`rgba(${rgb},${alpha*.42})`);
 g.addColorStop(1,`rgba(${rgb},0)`);
 ctx.fillStyle=g;
 ctx.beginPath();
 ctx.moveTo(Math.round(x0-2),Math.round(y0));
 ctx.lineTo(Math.round(x0+2),Math.round(y0));
 ctx.lineTo(Math.round(xRight),Math.round(yBottom));
 ctx.lineTo(Math.round(xLeft),Math.round(yBottom));
 ctx.closePath();
 ctx.fill();
 ctx.restore();
}

function drawWetStreak(ctx,cx,groundY,width,color,alpha){
 if(alpha<=.01)return;
 ctx.save();
 ctx.fillStyle=color;
 for(let row=0;row<5;row++){
  const w=Math.max(2,Math.round(width*(1-row*.16)));
  ctx.globalAlpha=alpha*(1-row*.18);
  ctx.fillRect(Math.round(cx-w/2+(row%2?1:-1)),Math.round(groundY+2+row*3),w,2);
 }
 ctx.restore();
}

function flickerFactor(seed,id,seconds,soft){
 if(soft)return 1;
 // Only ~1 in 5 wasteland lights/neon tubes has an occasional buzz flicker
 if(hash01(seed,id,99)<.78)return 1;
 const wave=Math.sin(seconds*19+id*3.7)+Math.sin(seconds*43+id*1.3);
 return wave>1.55?.38:wave>1.2?.75:1;
}

function drawBuildingWindows(ctx,box,kind,seed,itemId,glow,wetness,seconds,soft){
 // Window grid layout tailored per facility silhouette (normalized within box)
 const layouts={
  motel:{rows:[[.28,.40],[.54,.66]],cols:[.14,.30,.46,.62,.78],door:[.45,.72,.12,.22],neon:true},
  shop:{rows:[[.52,.68]],cols:[.16,.34,.62,.78],door:[.46,.58,.12,.34],neon:true},
  clinic:{rows:[[.32,.44],[.56,.68]],cols:[.18,.38,.60,.78],door:[.45,.68,.12,.25],cross:true},
  garage:{rows:[[.34,.46]],cols:[.16,.32,.68,.82],door:[.40,.54,.24,.38],neon:false},
  gas:{rows:[[.50,.66]],cols:[.20,.38,.66],door:[.48,.56,.12,.34],neon:true},
  warehouse:{rows:[[.28,.38]],cols:[.18,.38,.58,.78],door:[.42,.56,.18,.36],neon:false},
  checkpoint:{rows:[[.42,.55]],cols:[.26,.54],door:null,alert:true}
 };
 const cfg=layouts[kind]||layouts.shop;
 ctx.save();
 // Selective lit windows: 35%..65% of windows light up based on deterministic per-building seed!
 cfg.rows.forEach(([ry0,ry1],rIdx)=>{
  cfg.cols.forEach((cxNorm,cIdx)=>{
   const litRoll=hash01(seed,itemId*31+rIdx*7,cIdx*13);
   if(litRoll<.44)return; // Leave remaining windows dark for realistic lived-in contrast!
   const warm=litRoll<.84;
   const flick=litRoll>.93?flickerFactor(seed,itemId+cIdx,seconds,soft):1;
   const wx=Math.round(box.x+box.width*cxNorm),wy=Math.round(box.y+box.height*ry0);
   const ww=Math.max(3,Math.round(box.width*.09)),wh=Math.max(3,Math.round(box.height*(ry1-ry0)));
   const a=glow*flick;
   // Soft outer window bloom
   ctx.globalAlpha=a*.28;
   ctx.fillStyle=warm?'#ffbe66':'#6ce6ff';
   ctx.fillRect(wx-2,wy-2,ww+4,wh+4);
   // Lit glass pane
   ctx.globalAlpha=a*.92;
   ctx.fillStyle=warm?'#ffe39e':'#a8f2ff';
   ctx.fillRect(wx,wy,ww,wh);
   // Crisp 16-bit window frame muntin cross
   if(ww>=5&&wh>=5){
    ctx.globalAlpha=a*.55;
    ctx.fillStyle='#2a3942';
    ctx.fillRect(wx+Math.floor(ww/2),wy,1,wh);
    ctx.fillRect(wx,wy+Math.floor(wh/2),ww,1);
   }
  });
 });

 // Lit doorway spill on active-looking buildings
 if(cfg.door&&hash01(seed,itemId,55)>.35){
  const [dx,dy,dw,dh]=cfg.door;
  const rx=Math.round(box.x+box.width*dx),ry=Math.round(box.y+box.height*dy);
  const rw=Math.max(4,Math.round(box.width*dw)),rh=Math.max(5,Math.round(box.height*dh));
  ctx.globalAlpha=glow*.45;
  ctx.fillStyle='#ffd27d';
  ctx.fillRect(rx,ry,rw,rh);
  // Warm spill on ground in front of door
  ctx.globalAlpha=glow*.22;
  ctx.fillRect(rx-3,Math.round(box.ground-1),rw+6,3);
  if(wetness>.08)drawWetStreak(ctx,rx+rw/2,box.ground,rw+4,'#ffd27d',glow*wetness*.32);
 }

 // Rooftop / fascia neon sign on motels, shops, gas stations, or glowing cross on clinics!
 if(cfg.cross){
  const cx=Math.round(box.x+box.width*.5),cy=Math.round(box.y+box.height*.2);
  ctx.globalAlpha=glow*.35;ctx.fillStyle='#ff5c6c';ctx.fillRect(cx-5,cy-5,11,11);
  ctx.globalAlpha=glow*.95;ctx.fillStyle='#ff9aa4';
  ctx.fillRect(cx-3,cy-1,7,3);ctx.fillRect(cx-1,cy-3,3,7);
 }else if(cfg.alert){
  const pulse=soft?.8:.55+.45*Math.sin(seconds*5+itemId);
  const cx=Math.round(box.x+box.width*.5),cy=Math.round(box.y+box.height*.22);
  ctx.globalAlpha=glow*pulse*.4;ctx.fillStyle='#ff5247';ctx.fillRect(cx-6,cy-4,12,8);
  ctx.globalAlpha=glow*pulse*.95;ctx.fillStyle='#ffaa99';ctx.fillRect(cx-2,cy-2,4,4);
 }else if(cfg.neon&&hash01(seed,itemId,77)>.28){
  const pal=NEON_PALETTES[Math.floor(hash01(seed,itemId,88)*NEON_PALETTES.length)];
  const flick=flickerFactor(seed,itemId*13,seconds,soft);
  const nx=Math.round(box.x+box.width*.24),ny=Math.round(box.y+box.height*.17);
  const nw=Math.max(10,Math.round(box.width*.52)),nh=Math.max(4,Math.round(box.height*.09));
  drawNeonSignRect(ctx,nx,ny,nw,nh,pal,glow*flick,itemId);
  if(wetness>.08)drawWetStreak(ctx,nx+nw/2,box.ground,nw*.7,pal.reflection,glow*flick*wetness*.35);
 }
 ctx.restore();
}

export function drawNeonSignRect(ctx,x,y,w,h,pal,alpha,variantSeed=0){
 if(alpha<=.01)return;
 ctx.save();
 // 1. Outer atmospheric neon halo
 ctx.fillStyle=`${pal.glow}${(alpha*.26).toFixed(3)})`;
 ctx.fillRect(x-4,y-4,w+8,h+8);
 ctx.fillStyle=`${pal.glow}${(alpha*.44).toFixed(3)})`;
 ctx.fillRect(x-2,y-2,w+4,h+4);
 // 2. Dark backing housing
 ctx.globalAlpha=Math.min(1,alpha*.88);
 ctx.fillStyle='#161e2b';
 ctx.fillRect(x,y,w,h);
 // 3. Outer glowing neon border tube
 ctx.globalAlpha=alpha*.95;
 ctx.fillStyle=pal.tube;
 ctx.fillRect(x,y,w,1);
 ctx.fillRect(x,y+h-1,w,1);
 ctx.fillRect(x,y,1,h);
 ctx.fillRect(x+w-1,y,1,h);
 // 4. Stylized 16-bit neon lettering / icon bars inside
 ctx.fillStyle=pal.core;
 const innerY=y+Math.max(2,Math.floor(h*.35));
 const bars=Math.max(2,Math.min(5,Math.floor((w-6)/6)));
 for(let b=0;b<bars;b++){
  const bx=x+3+b*Math.floor((w-5)/bars);
  const bw=Math.max(2,Math.floor((w-8)/bars)-1);
  if((b+variantSeed)%3===0&&h>=7){
   ctx.fillStyle=NEON_PALETTES[(variantSeed+2)%NEON_PALETTES.length].tube;
   ctx.fillRect(bx,y+2,bw,h-4);
   ctx.fillStyle=pal.core;
  }else{
   ctx.fillRect(bx,innerY,bw,Math.max(1,Math.floor(h*.28)));
  }
 }
 ctx.restore();
}

function drawBillboardLight(ctx,box,variant,seed,itemId,glow,wetness,seconds,soft){
 const isNeon=variant>=4||hash01(seed,itemId,41)>.52;
 const flick=flickerFactor(seed,itemId*19,seconds,soft);
 const a=glow*flick;
 if(isNeon){
  const pal=NEON_PALETTES[Math.floor(hash01(seed,itemId,19)*NEON_PALETTES.length)];
  const sx=Math.round(box.x+box.width*.18),sy=Math.round(box.y+box.height*(variant>=4?.19:.31));
  const sw=Math.max(14,Math.round(box.width*.64)),sh=Math.max(7,Math.round(box.height*(variant>=4?.26:.22)));
  drawNeonSignRect(ctx,sx,sy,sw,sh,pal,a,itemId+variant);
  // Subtle neon ground spill
  ctx.save();
  ctx.globalAlpha=a*.18;
  ctx.fillStyle=pal.tube;
  ctx.fillRect(sx-2,Math.round(box.ground-2),sw+4,3);
  ctx.restore();
  if(wetness>.08)drawWetStreak(ctx,sx+sw/2,box.ground,sw*.75,pal.reflection,a*wetness*.38);
  return;
 }
 // Floodlit highway signboard: twin top spotlights casting warm cones across the board
 const sx=Math.round(box.x+box.width*.19),sy=Math.round(box.y+box.height*(variant===3?.23:.33));
 const sw=Math.max(14,Math.round(box.width*.62)),sh=Math.max(6,Math.round(box.height*(variant===3?.16:.21)));
 ctx.save();
 for(const f of [.28,.72]){
  const lx=Math.round(sx+sw*f);
  ctx.globalAlpha=a*.95;ctx.fillStyle='#fff2bd';
  ctx.fillRect(lx-1,sy-2,3,2);
  drawLightCone(ctx,lx,sy-1,lx-sw*.28,lx+sw*.28,sy+sh+2,'255,232,166',a*.38);
 }
 // Illuminated reflective text strip
 ctx.globalAlpha=a*.65;ctx.fillStyle='#f6e6b8';
 ctx.fillRect(sx+4,sy+Math.floor(sh*.42),Math.max(6,Math.round(sw*.55)),2);
 ctx.restore();
}

function drawStreetLampGlow(ctx,box,variant,seed,itemId,glow,wetness,seconds,soft){
 const flick=flickerFactor(seed,itemId*7,seconds,soft);
 const a=glow*flick;
 if(a<=.01)return;
 const solar=variant>=4;
 const rgb=solar?'185,235,255':'255,222,142';
 const bulbHex=solar?'#dff8ff':'#fff2bd';
 const haloHex=solar?'#6cd8ff':'#ffb84d';
 // Primary lamp head coordinate inside 112x112 lamp sprite
 const lx=Math.round(box.x+box.width*(solar?.52:.35));
 const ly=Math.round(box.y+box.height*(solar?.16:.15));
 ctx.save();
 // Lamp head halo + bright core
 ctx.globalAlpha=a*.42;ctx.fillStyle=haloHex;ctx.fillRect(lx-5,ly-4,10,8);
 ctx.globalAlpha=a*.98;ctx.fillStyle=bulbHex;ctx.fillRect(lx-2,ly-1,4,2);
 ctx.restore();
 // Volumetric cone down onto the road
 const spread=box.width*.46;
 drawLightCone(ctx,lx,ly+1,lx-spread,lx+spread,box.ground+8,rgb,a*.34);
 // Secondary dual-head arm on odd variants
 if(!solar&&variant%2){
  const rx=Math.round(box.x+box.width*.79),ry=Math.round(box.y+box.height*.24);
  ctx.save();
  ctx.globalAlpha=a*.38;ctx.fillStyle=haloHex;ctx.fillRect(rx-4,ry-3,8,6);
  ctx.globalAlpha=a*.95;ctx.fillStyle=bulbHex;ctx.fillRect(rx-2,ry-1,4,2);
  ctx.restore();
  drawLightCone(ctx,rx,ry+1,rx-spread*.75,rx+spread*.75,box.ground+8,rgb,a*.26);
 }
 // Bright pool of light on the asphalt
 ctx.save();
 ctx.globalAlpha=a*.26;ctx.fillStyle=haloHex;
 ctx.fillRect(Math.round(lx-spread*.85),Math.round(box.ground+1),Math.round(spread*1.7),5);
 ctx.globalAlpha=a*.42;ctx.fillStyle=bulbHex;
 ctx.fillRect(Math.round(lx-spread*.45),Math.round(box.ground+2),Math.round(spread*.9),2);
 ctx.restore();
 if(wetness>.06)drawWetStreak(ctx,lx,box.ground+2,spread*.9,haloHex,a*wetness*.45);
}

export function drawRoadsideEmissions(ctx,{seed,region,travel,seconds,assets,mood,soft=false}){
 const glow=mood?.nightGlow??0;
 if(glow<=.02)return;
 const p=ROADSIDE_PROFILES[region.id]||ROADSIDE_PROFILES.salt;
 const depth=item=>item.type==='building'?ROAD_GROUND.building:item.type==='vehicle'?ROAD_GROUND.parked:ROAD_GROUND.prop;
 const worldSeed=(seed|0)+(region.index||0)*997;
 for(const item of roadsideItems(seed,region,travel).sort((a,b)=>depth(a)-depth(b))){
  const {id:itemId,type,x,variant,scale}=item;
  if(type==='building'){
   const kind=p.facades[variant%p.facades.length],a=assets.facilities?.[kind];
   if(!a)continue;
   const w=(kind==='warehouse'?110:96)*scale,box=groundedBox(a,x,ROAD_GROUND.building,w);
   drawBuildingWindows(ctx,box,kind,worldSeed,itemId,glow,mood.wetness,seconds,soft);
  }else if(type==='lamp'){
   const size=91*scale,box=groundedBox({ground:propGround('lamp')},x,ROAD_GROUND.prop,size,size);
   drawStreetLampGlow(ctx,box,variant%6,worldSeed,itemId,glow,mood.wetness,seconds,soft);
  }else if(type==='sign'){
   const size=91*scale,box=groundedBox({ground:propGround('sign')},x,ROAD_GROUND.prop,size,size);
   drawBillboardLight(ctx,box,variant%6,worldSeed,itemId,glow,mood.wetness,seconds,soft);
  }else if(type==='shelter'&&variant%6===5){
   // Lit old twin gas pumps canopy
   const size=91*scale,box=groundedBox({ground:propGround('shelter')},x,ROAD_GROUND.prop,size,size);
   const cx=Math.round(box.x+box.width*.5),cy=Math.round(box.y+box.height*.42);
   drawLightCone(ctx,cx,cy,cx-box.width*.38,cx+box.width*.38,box.ground+4,'255,226,158',glow*.32);
  }else if(type==='tower'){
   // Red aviation warning beacon blinking atop tall towers at night
   const size=99*scale,box=groundedBox({ground:propGround('tower')},x,ROAD_GROUND.prop,size,size);
   const blink=soft?.85:.35+.65*Math.max(0,Math.sin(seconds*2.8+itemId));
   const bx=Math.round(box.x+box.width*.5),by=Math.round(box.y+box.height*.12);
   ctx.save();
   ctx.globalAlpha=glow*blink*.45;ctx.fillStyle='#ff3b30';ctx.fillRect(bx-4,by-4,8,8);
   ctx.globalAlpha=glow*blink*.95;ctx.fillStyle='#ffaba3';ctx.fillRect(bx-1,by-1,3,3);
   ctx.restore();
  }
 }
 // Oncoming traffic headlights (pointing left) & red taillights (trailing right)
 for(const car of roadsideTraffic(seed,region,travel,seconds)){
  const a=assets.vehicles?.[car.vehicle];if(!a)continue;
  const w=83,h=w*72/160,box=groundedBox(a,car.x,ROAD_GROUND.traffic,w,h);
  const hx=box.x+3,hy=box.y+h*.62,tx=box.x+w-4,ty=box.y+h*.58;
  ctx.save();
  // Headlight cone向左
  const g=ctx.createLinearGradient(hx,hy,hx-68,hy);
  g.addColorStop(0,`rgba(255,238,184,${glow*.52})`);
  g.addColorStop(1,'rgba(255,238,184,0)');
  ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(hx,hy-2);ctx.lineTo(hx-68,hy-14);ctx.lineTo(hx-68,hy+12);ctx.lineTo(hx,hy+3);ctx.closePath();ctx.fill();
  ctx.globalAlpha=glow*.95;ctx.fillStyle='#fff6cc';ctx.fillRect(Math.round(hx-1),Math.round(hy-1),3,3);
  // Red taillight
  ctx.globalAlpha=glow*.45;ctx.fillStyle='#ff3b30';ctx.fillRect(Math.round(tx-2),Math.round(ty-3),6,6);
  ctx.globalAlpha=glow*.95;ctx.fillStyle='#ff9d94';ctx.fillRect(Math.round(tx),Math.round(ty-1),2,2);
  ctx.restore();
 }
}

export function drawEncounterEmissions(ctx,{current,encounterArt,x,zoom=1,assets,seed=1,seconds=0,mood,soft=false}){
 const glow=mood?.nightGlow??0;
 if(!current?.event||glow<=.02||!encounterArt)return;
 ctx.save();
 ctx.translate(0,220*(1-zoom));
 ctx.scale(zoom,zoom);
 const facade=assets?.facilities?.[encounterArt.kind];
 if(facade){
  const box=groundedBox(facade,x,ROAD_GROUND.encounter,203);
  drawBuildingWindows(ctx,box,encounterArt.kind,seed+77,current.instance||1,glow,mood.wetness,seconds,soft);
 }
 // Named encounter signboard gets neon / warm sign trim at night!
 if(current.place&&!current.place.inherited){
  const pal=NEON_PALETTES[(current.place.nameRoll||0)%NEON_PALETTES.length];
  const sx=Math.round(x+8),sy=110,sw=187,sh=24;
  ctx.globalAlpha=glow*.28;ctx.fillStyle=pal.tube;ctx.fillRect(sx-3,sy-3,sw+6,sh+6);
  ctx.globalAlpha=glow*.9;ctx.fillStyle=pal.tube;
  ctx.fillRect(sx,sy,sw,2);ctx.fillRect(sx,sy+sh-1,sw,1);
  ctx.fillRect(sx,sy,2,sh);ctx.fillRect(sx+sw-2,sy,2,sh);
  drawLightCone(ctx,sx+sw/2,sy+sh,sx+16,sx+sw-16,ROAD_GROUND.encounter+2,'255,226,168',glow*.22);
 }
 ctx.restore();
}

export function drawPlayerVehicleLights(ctx,{carX,carW=190,ground=ROAD_GROUND.player,zoom=1,vehicle,mood, driving=false}){
 const glow=mood?.nightGlow??0;
 if(glow<=.02)return;
 const scale=carW/160,carH=carW*72/160;
 const frontX=(carX+carW-6)*zoom,headY=(ground-carH*.34)*zoom+220*(1-zoom);
 const rearX=(carX+8)*zoom,tailY=(ground-carH*.38)*zoom+220*(1-zoom);
 const groundScreenY=ground*zoom+220*(1-zoom);
 ctx.save();
 // 1. Dual layered volumetric headlight beam (far soft cone + bright inner beam)
 const beamEnd=384;
 const gOuter=ctx.createLinearGradient(frontX,headY,beamEnd,headY);
 gOuter.addColorStop(0,`rgba(255,232,168,${glow*.52})`);
 gOuter.addColorStop(0.55,`rgba(255,224,148,${glow*.24})`);
 gOuter.addColorStop(1,'rgba(255,224,148,0.02)');
 ctx.fillStyle=gOuter;
 ctx.beginPath();
 ctx.moveTo(frontX,headY-3);
 ctx.lineTo(beamEnd,headY-34);
 ctx.lineTo(beamEnd,headY+24);
 ctx.lineTo(frontX,headY+4);
 ctx.closePath();
 ctx.fill();

 const gInner=ctx.createLinearGradient(frontX,headY,Math.min(384,frontX+150),headY+8);
 gInner.addColorStop(0,`rgba(255,248,214,${glow*.65})`);
 gInner.addColorStop(1,'rgba(255,248,214,0)');
 ctx.fillStyle=gInner;
 ctx.beginPath();
 ctx.moveTo(frontX,headY-1);
 ctx.lineTo(Math.min(384,frontX+150),headY-11);
 ctx.lineTo(Math.min(384,frontX+150),headY+14);
 ctx.lineTo(frontX,headY+2);
 ctx.closePath();
 ctx.fill();

 // Optional roof spotlight ('lamp' mod)
 if(vehicle?.mods?.includes?.('lamp')){
  const roofX=(carX+carW*.48)*zoom,roofY=(ground-carH*.92)*zoom+220*(1-zoom);
  const gRoof=ctx.createLinearGradient(roofX,roofY,384,headY-12);
  gRoof.addColorStop(0,`rgba(205,244,255,${glow*.55})`);
  gRoof.addColorStop(1,'rgba(205,244,255,0)');
  ctx.fillStyle=gRoof;
  ctx.beginPath();ctx.moveTo(roofX,roofY-2);ctx.lineTo(384,roofY-28);ctx.lineTo(384,headY+6);ctx.lineTo(roofX,roofY+2);ctx.closePath();ctx.fill();
  ctx.globalAlpha=glow*.95;ctx.fillStyle='#e6fbff';ctx.fillRect(Math.round(roofX-1),Math.round(roofY-2),4,3);
 }

 // Bright headlamp lens pixel core
 ctx.globalAlpha=glow*.98;ctx.fillStyle='#fff6cf';
 ctx.fillRect(Math.round(frontX-3),Math.round(headY-2),4,4);
 // Road surface pool ahead of bumper
 ctx.globalAlpha=glow*.28;ctx.fillStyle='#ffe59e';
 ctx.fillRect(Math.round(frontX+4),Math.round(groundScreenY-2),Math.round(92*scale),4);

 // 2. Red rear taillight & brake glow (brighter when stopped!)
 const brakeBoost=driving?1:1.35;
 ctx.globalAlpha=Math.min(1,glow*.45*brakeBoost);ctx.fillStyle='#ff382e';
 ctx.fillRect(Math.round(rearX-5),Math.round(tailY-4),9,9);
 ctx.globalAlpha=Math.min(1,glow*.95);ctx.fillStyle='#ffaba3';
 ctx.fillRect(Math.round(rearX-1),Math.round(tailY-1),3,3);
 if(mood.wetness>.06){
  drawWetStreak(ctx,rearX,groundScreenY,10,'#ff4d42',glow*mood.wetness*.45);
  drawWetStreak(ctx,frontX+28,groundScreenY,26,'#ffe59e',glow*mood.wetness*.42);
 }
 ctx.restore();
}

const INTERIOR_SHAFTS={
 crashed_ark:[{x0:192,x1:192,w0:44,w1:124,col:'rgba(104,238,255,',mote:'#8ef6ff',pulse:true}],
 alien_citadel:[{x0:192,x1:192,w0:38,w1:118,col:'rgba(204,154,255,',mote:'#ecd4ff',pulse:true}],
 warp_relay:[{x0:192,x1:192,w0:42,w1:126,col:'rgba(138,224,255,',mote:'#9ef4ff',pulse:true}],
 bio_spire:[
  {x0:66,x1:66,w0:28,w1:68,col:'rgba(98,242,212,',mote:'#9effdf',pulse:true},
  {x0:192,x1:192,w0:52,w1:128,col:'rgba(242,138,224,',mote:'#ffb8f0',pulse:true},
  {x0:318,x1:318,w0:28,w1:68,col:'rgba(98,242,212,',mote:'#9effdf',pulse:true}
 ],
 fallout_bunker:[
  {x0:114,x1:114,w0:22,w1:96,col:'rgba(255,214,126,',mote:'#ffe8a8',flicker:true},
  {x0:270,x1:270,w0:22,w1:96,col:'rgba(255,214,126,',mote:'#ffe8a8',flicker:true}
 ],
 sunken_subway:[{x0:192,x1:192,w0:68,w1:142,col:'rgba(176,238,236,',mote:'#c8f6f2',flicker:true}],
 observatory:[{x0:204,x1:152,w0:46,w1:112,col:'rgba(178,218,255,',mote:'#dceeff',pulse:true}],
 amusement_ruin:[
  {x0:182,x1:206,w0:48,w1:124,col:'rgba(218,162,255,',mote:'#f2d4ff',pulse:true},
  {x0:188,x1:196,w0:22,w1:74,col:'rgba(255,228,176,',mote:'#fff0c4',pulse:false}
 ],
 warehouse:[{x0:190,x1:190,w0:42,w1:122,col:'rgba(255,222,158,',mote:'#ffe8b8',flicker:true}],
 clinic:[
  {x0:92,x1:92,w0:38,w1:92,col:'rgba(196,246,232,',mote:'#dcfff4',flicker:false},
  {x0:290,x1:290,w0:38,w1:92,col:'rgba(196,246,232,',mote:'#dcfff4',flicker:false}
 ],
 garage:[
  {x0:76,x1:76,w0:42,w1:98,col:'rgba(255,228,172,',mote:'#ffebb8',flicker:true},
  {x0:308,x1:308,w0:42,w1:98,col:'rgba(255,228,172,',mote:'#ffebb8',flicker:true}
 ],
 shop:[
  {x0:162,x1:202,w0:32,w1:76,col:'rgba(255,232,182,',mote:'#fff0c8',pulse:false},
  {x0:188,x1:188,w0:36,w1:96,col:'rgba(255,212,142,',mote:'#ffe2a6',flicker:false}
 ],
 hotel:[{x0:192,x1:192,w0:46,w1:126,col:'rgba(255,208,138,',mote:'#ffe0a8',pulse:true}],
 laboratory:[
  {x0:78,x1:78,w0:34,w1:84,col:'rgba(116,238,218,',mote:'#a8f8e8',pulse:true},
  {x0:298,x1:298,w0:34,w1:84,col:'rgba(164,174,252,',mote:'#d2d8ff',pulse:true}
 ],
 ruin:[{x0:192,x1:208,w0:66,w1:138,col:'rgba(232,236,204,',mote:'#f2f0d2',pulse:false}],
 nest:[
  {x0:36,x1:44,w0:24,w1:68,col:'rgba(156,236,168,',mote:'#b8f4be',pulse:true},
  {x0:348,x1:340,w0:24,w1:68,col:'rgba(156,236,168,',mote:'#b8f4be',pulse:true}
 ]
};

export function drawIndoorShadow(ctx,box,primaryLightX=192){
 if(!box)return;
 const cx=box.x+box.width*.5;
 const skew=Math.max(-1.1,Math.min(1.1,(cx-primaryLightX)/140));
 const baseX=box.x+box.width*.14,baseW=Math.max(6,box.width*.72);
 ctx.save();
 // Crisp contact ambient occlusion under boots
 ctx.globalAlpha=.46;ctx.fillStyle='#090d16';
 ctx.fillRect(Math.round(baseX),Math.round(box.ground-1),Math.round(baseW),3);
 // Soft 3-step 3D floor cast shadow pushed away from ceiling light
 for(let i=0;i<3;i++){
  const t=(i+1)/3;
  ctx.globalAlpha=.24*(1-i*.28);
  ctx.fillRect(
   Math.round(baseX+skew*9*t-2*(1-t)),
   Math.round(box.ground+1+i*2),
   Math.round(baseW*(1+.12*t)),
   2
  );
 }
 ctx.restore();
}

export function drawInteriorLighting(ctx,{width=384,top=0,height=240,roomY=0,roomH=240,sceneKind='warehouse',siteId=null,alien=false,depth=1,powerLit=false,seconds=0,soft=false}){
 const shafts=INTERIOR_SHAFTS[siteId]||INTERIOR_SHAFTS[sceneKind]||INTERIOR_SHAFTS.warehouse;
 const ceilingY=roomY+Math.round(roomH*.10);
 const floorTopY=roomY+Math.round(roomH*.62);
 const floorBotY=roomY+Math.round(roomH*.93);
 ctx.save();

 // 1. 3D architectural side-wall & corner ambient occlusion vignette
 const leftAO=ctx.createLinearGradient(0,0,58,0);
 leftAO.addColorStop(0,'rgba(5,8,16,0.46)');leftAO.addColorStop(1,'rgba(5,8,16,0)');
 ctx.fillStyle=leftAO;ctx.fillRect(0,top,58,height);

 const rightAO=ctx.createLinearGradient(width,0,width-58,0);
 rightAO.addColorStop(0,'rgba(5,8,16,0.46)');rightAO.addColorStop(1,'rgba(5,8,16,0)');
 ctx.fillStyle=rightAO;ctx.fillRect(width-58,top,58,height);

 const vertAO=ctx.createLinearGradient(0,top,0,top+height);
 vertAO.addColorStop(0,'rgba(6,10,18,0.34)');
 vertAO.addColorStop(0.22,'rgba(6,10,18,0)');
 vertAO.addColorStop(0.82,'rgba(6,10,18,0)');
 vertAO.addColorStop(1,'rgba(4,7,14,0.42)');
 ctx.fillStyle=vertAO;ctx.fillRect(0,top,width,height);

 // 2. Volumetric light shafts & floor specular pools
 const dimFactor=(depth>=2&&!powerLit)?0.48:(powerLit?1.25:1.0);
 for(let sIdx=0;sIdx<shafts.length;sIdx++){
  const sh=shafts[sIdx];
  let mod=1;
  if(!soft&&sh.pulse)mod=0.88+0.12*Math.sin(seconds*2.1+sIdx*1.4);
  if(!soft&&sh.flicker)mod=Math.sin(seconds*13.7+sIdx*3.1)>-0.92?0.96:0.74;
  const aCone=0.17*dimFactor*mod;
  const g=ctx.createLinearGradient(sh.x0,ceilingY,sh.x1,floorBotY);
  g.addColorStop(0,`${sh.col}${(aCone*1.25).toFixed(3)})`);
  g.addColorStop(0.65,`${sh.col}${(aCone*0.65).toFixed(3)})`);
  g.addColorStop(1,`${sh.col}0)`);
  ctx.fillStyle=g;
  ctx.beginPath();
  ctx.moveTo(sh.x0-sh.w0*.5,ceilingY);
  ctx.lineTo(sh.x0+sh.w0*.5,ceilingY);
  ctx.lineTo(sh.x1+sh.w1*.5,floorBotY);
  ctx.lineTo(sh.x1-sh.w1*.5,floorBotY);
  ctx.closePath();
  ctx.fill();

  // Floor bounce light pool
  ctx.fillStyle=`${sh.col}${(0.12*dimFactor*mod).toFixed(3)})`;
  ctx.fillRect(Math.round(sh.x1-sh.w1*.38),floorTopY+10,Math.round(sh.w1*.76),14);
  ctx.fillStyle=`${sh.col}${(0.09*dimFactor*mod).toFixed(3)})`;
  ctx.fillRect(Math.round(sh.x1-sh.w1*.22),floorTopY+14,Math.round(sh.w1*.44),7);

  // Floating dust / crystal / spore motes illuminated inside the light cone
  if(!soft){
   ctx.fillStyle=sh.mote;
   for(let m=0;m<5;m++){
    const u=((m*.21+seconds*.055+sIdx*.13)%1);
    const lx=sh.x0+(sh.x1-sh.x0)*u+Math.sin(seconds*1.3+m*2.1+sIdx)*(sh.w0*.28+u*14);
    const ly=ceilingY+10+u*(floorBotY-ceilingY-22);
    ctx.globalAlpha=0.52*dimFactor*Math.sin(u*Math.PI);
    ctx.fillRect(Math.round(lx),Math.round(ly),2,2);
   }
   ctx.globalAlpha=1;
  }
 }

 // 3. Deep-layer exploration darkness & right-pointing explorer flashlight cone (Layers 2 & 3)
 if(powerLit){
  const glowCol=alien?'rgba(108,242,255,0.12)':'rgba(255,226,162,0.12)';
  const rg=ctx.createLinearGradient(0,top,0,top+height);
  rg.addColorStop(0,'rgba(12,20,30,0.08)');rg.addColorStop(0.4,glowCol);rg.addColorStop(1,'rgba(8,14,22,0.14)');
  ctx.fillStyle=rg;ctx.fillRect(0,top,width,height);
 }else if(depth>=2){
  const darkAlpha=depth>=3?0.46:0.32;
  ctx.fillStyle=`rgba(5,9,18,${darkAlpha})`;
  ctx.fillRect(0,top,width,height);
  // Directional 16-bit flashlight beam sweeping RIGHTWARD from the explorer at x=72
  const sway=soft?0:Math.sin(seconds*1.9)*7;
  const beamGrad=ctx.createLinearGradient(70,172,348,148+sway);
  beamGrad.addColorStop(0,alien?'rgba(184,248,255,0.30)':'rgba(255,234,176,0.30)');
  beamGrad.addColorStop(0.65,alien?'rgba(140,236,255,0.14)':'rgba(255,224,152,0.14)');
  beamGrad.addColorStop(1,'rgba(255,224,152,0)');
  ctx.fillStyle=beamGrad;
  ctx.beginPath();
  ctx.moveTo(70,168);ctx.lineTo(348,98+sway);ctx.lineTo(364,196+sway);ctx.lineTo(70,176);
  ctx.closePath();ctx.fill();

  // Bright inner flashlight core + floor hit spot
  ctx.globalAlpha=.14;ctx.fillStyle='#fff9e4';
  ctx.beginPath();ctx.moveTo(70,170);ctx.lineTo(268,124+sway);ctx.lineTo(282,180+sway);ctx.lineTo(70,174);ctx.closePath();ctx.fill();
  ctx.globalAlpha=.16;ctx.fillStyle=alien?'#9ef6ff':'#ffe7a8';
  ctx.fillRect(168,186+Math.round(sway*.25),118,8);
  ctx.globalAlpha=1;
 }
 ctx.restore();
}
