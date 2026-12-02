// True discrete storybook page-flipping:
// 1. Author remarks ('作者吐槽', authorQuip, or standalone '（...）' lines) are NEVER glued beneath normal text;
//    every author remark is emitted as its own dedicated green page.
// 2. Long paragraphs or multi-line messages are paginated at sentence/line boundaries into discrete sub-pages
//    so every tap on the bottom-right ▼ button cleanly flips to a fresh page instead of scrolling text!
// 3. Strict read-then-choose guarantee: action/command buttons stay hidden (.choices-gated) until all pages
//    are flipped through AND read once.
let cursorId=0,lastSeenMaxId=0,batchFloorId=0,nextId=null,revealedKey=null,awaitingTap=false,oldTop=0,holdUntil=0,mounted=null,canContinue=false;

function messageKeyOf(el){
 const raw=el?.querySelector?.('[data-message-id]')?.dataset?.messageId;
 if(raw!==undefined&&raw!=='')return String(raw);
 const all=el?.querySelectorAll?.('[data-message-id]');
 if(all?.length){
  const last=all[all.length-1]?.dataset?.messageId;
  if(last!==undefined&&last!=='')return String(last);
 }
 return cursorId!==null&&cursorId!==undefined?String(cursorId):'0';
}

function visualUnits(str){
 let u=0;
 for(let i=0;i<str.length;i++)u+=str.charCodeAt(i)<=0x00ff?0.55:1;
 return u;
}

function splitParagraphSentences(para,maxUnits){
 if(visualUnits(para)<=maxUnits)return [para];
 const raw=para.match(/[^。！？；\n]+[。！？；]?[」』）》”]*/gu)||[para];
 const out=[];
 for(const seg of raw){
  const trimmed=seg.trim();
  if(!trimmed)continue;
  if(visualUnits(trimmed)<=maxUnits){
   out.push(trimmed);
  }else{
   const clauses=trimmed.match(/[^，、：\n]+[，、：]?[」』）》”]*/gu)||[trimmed];
   for(const cl of clauses)if(cl.trim())out.push(cl.trim());
  }
 }
 return out.length?out:[para];
}

export function paginateBlockText(text,{hasTitle=false,hasPortrait=false}={}){
 const rawLines=String(text||'').split('\n').map(l=>l.trim()).filter(Boolean);
 if(!rawLines.length)return [''];
 const charsPerLine=hasPortrait?18:22;
 const limitForPage=pageIdx=>(pageIdx===0&&hasTitle)?4:5;

 const pages=[];
 let curParas=[];
 let curLines=0;

 const lineCost=str=>Math.max(1,Math.ceil(visualUnits(str)/charsPerLine));
 const flush=()=>{
  if(curParas.length){
   pages.push(curParas.join('\n'));
   curParas=[];
   curLines=0;
  }
 };

 for(const para of rawLines){
  const budgetLines=limitForPage(pages.length);
  const pLines=lineCost(para);
  if(curLines+pLines<=budgetLines){
   curParas.push(para);
   curLines+=pLines;
   continue;
  }
  if(pLines<=limitForPage(pages.length+(curParas.length?1:0))&&curParas.length){
   flush();
   curParas.push(para);
   curLines=pLines;
   continue;
  }
  // Paragraph itself is longer than remaining space -> split cleanly by sentences!
  const sentences=splitParagraphSentences(para,charsPerLine*limitForPage(pages.length));
  let curJoined='';
  for(const sent of sentences){
   const candidate=curJoined?curJoined+sent:sent;
   const prevLines=curJoined?lineCost(curJoined):0;
   const candLines=lineCost(candidate);
   const maxAllowed=limitForPage(pages.length);
   if(curLines-prevLines+candLines<=maxAllowed){
    if(curJoined)curParas[curParas.length-1]=candidate;
    else curParas.push(candidate);
    curLines=curLines-prevLines+candLines;
    curJoined=candidate;
   }else{
    flush();
    curParas.push(sent);
    curLines=lineCost(sent);
    curJoined=sent;
   }
  }
 }
 flush();
 return pages.length?pages:[''];
}

function isStandaloneAuthorLine(line){
 const s=String(line||'').trim();
 return s.length>=4&&s.startsWith('（')&&s.endsWith('）');
}

export function expandStoryPages(rawMessages){
 const list=(rawMessages||[]).filter(Boolean);
 const pages=[];
 for(const m of list){
  const baseId=m.id;
  // 1. Standalone '作者吐槽' message -> dedicated green author page(s), never merged onto previous message!
  if(m.title==='作者吐槽'||m.speakerKind==='author'){
   const chunks=paginateBlockText(m.text,{hasTitle:false,hasPortrait:false});
   chunks.forEach((txt,idx)=>{
    pages.push({
     ...m,
     id:idx===0?baseId:`${baseId}__p${idx}`,
     baseId,
     title:'',
     text:txt,
     personId:null,
     speakerKind:'author',
     authorNotes:[]
    });
   });
   continue;
  }

  // 2. Split any embedded standalone '（...）' author lines inside m.text into separate green pages!
  const rawLines=String(m.text||'').split('\n').map(l=>l.trim()).filter(Boolean);
  const runs=[];
  for(const line of rawLines){
   const kind=isStandaloneAuthorLine(line)?'author':'body';
   if(runs.length&&runs[runs.length-1].kind===kind)runs[runs.length-1].lines.push(line);
   else runs.push({kind,lines:[line]});
  }
  if(!runs.length)runs.push({kind:'body',lines:['']});

  let emittedCount=0;
  runs.forEach((run,runIdx)=>{
   if(run.kind==='author'){
    // Each standalone '（...）' remark becomes its own green page
    run.lines.forEach((aLine,aIdx)=>{
     const chunks=paginateBlockText(aLine,{hasTitle:false,hasPortrait:false});
     chunks.forEach((txt,cIdx)=>{
      const pid=emittedCount===0?baseId:`${baseId}__aside_${runIdx}_${aIdx}_${cIdx}`;
      emittedCount++;
      pages.push({
       ...m,
       id:pid,
       baseId,
       title:'',
       text:txt,
       personId:null,
       speakerKind:'author',
       authorNotes:[],
       authorQuip:''
      });
     });
    });
   }else{
    const blockText=run.lines.join('\n');
    const chunks=paginateBlockText(blockText,{hasTitle:!!m.title,hasPortrait:!!m.personId});
    chunks.forEach((txt,cIdx)=>{
     const pid=emittedCount===0?baseId:`${baseId}__p${emittedCount}`;
     emittedCount++;
     pages.push({
      ...m,
      id:pid,
      baseId,
      title:m.title,
      text:txt,
      authorNotes:[],
      authorQuip:''
     });
    });
   }
  });

  // 3. Explicit m.authorQuip (e.g. from originPages) -> dedicated green page right after main text!
  if(m.authorQuip){
   const qChunks=paginateBlockText(m.authorQuip,{hasTitle:false,hasPortrait:false});
   qChunks.forEach((txt,qIdx)=>{
    pages.push({
     id:`${baseId}__author${qIdx?'_'+qIdx:''}`,
     baseId,
     title:'',
     text:txt,
     personId:null,
     speakerKind:'author',
     authorNotes:[]
    });
   });
  }
 }
 return pages;
}

export function hasPendingNextMessage(){
 return nextId!==null;
}

export function isScrollOverflow(el=mounted){
 if(!el)return false;
 return el.scrollHeight-el.clientHeight-el.scrollTop>8;
}

export function hasMessageOverflow(el=mounted){
 return isScrollOverflow(el)||hasPendingNextMessage()||awaitingTap;
}

export function syncOverflowCue(el=mounted){
 if(!el||(mounted&&el!==mounted))return;
 const win=el.closest?.('.message-window');
 if(!win)return;
 const curKey=messageKeyOf(el);
 const pending=hasPendingNextMessage();
 const overflow=isScrollOverflow(el);
 // Once the final page has been read (no overflow, no next page, and not awaiting tap),
 // lock choices revealed for this exact page key so showing buttons never re-triggers overflow deadlock.
 if(!pending&&!overflow&&!awaitingTap)revealedKey=curKey;
 const gateChoices=pending||awaitingTap||(overflow&&revealedKey!==curKey);
 const more=pending||overflow||awaitingTap;
 win.classList.toggle('has-more-text',more);
 win.classList.toggle('choices-gated',gateChoices);
 win.classList.toggle('can-continue',!more&&canContinue);
}

export function setContinueCue(flag){
 canContinue=!!flag;
 syncOverflowCue();
}

export function selectVisibleMessage(rawMessages,{battle=false,prologue=false,transient=false}={}){
 const expanded=expandStoryPages(rawMessages);
 if(!expanded.length){
  if(!transient)nextId=null;
  return {current:null,hasNext:false,pageIndex:1,pageTotal:1};
 }
 // Transient animation frames must NEVER clobber cursorId, nextId, revealedKey, or awaitingTap!
 if(transient){
  return {current:expanded[expanded.length-1],hasNext:false,pageIndex:1,pageTotal:1};
 }
 let idx=expanded.findIndex(m=>String(m.id)===String(cursorId));
 if(idx>=0&&idx<expanded.length-1&&String(expanded[idx].id)===revealedKey){
  idx+=1;
  revealedKey=null;
 }
 if(idx<0){
  if(prologue){
   idx=0;
  }else if(lastSeenMaxId>0){
   const firstUnread=expanded.findIndex(m=>(typeof m.baseId==='number'&&m.baseId>lastSeenMaxId)||(typeof m.baseId==='string'&&String(m.id)!==revealedKey));
   idx=firstUnread>=0?firstUnread:expanded.length-1;
  }else{
   idx=expanded.length-1;
  }
 }
 const cur=expanded[idx];
 cursorId=cur.id;
 if(typeof cur.baseId==='number')lastSeenMaxId=Math.max(lastSeenMaxId,cur.baseId);
 nextId=idx<expanded.length-1?expanded[idx+1].id:null;

 // Compute clean batch pageIndex / pageTotal for the active stop/sequence
 let batchStart=0;
 if(!prologue&&batchFloorId>0){
  const found=expanded.findIndex(m=>(typeof m.baseId==='number'&&m.baseId>batchFloorId)||typeof m.baseId==='string');
  batchStart=found>=0&&found<=idx?found:idx;
 }else if(!prologue&&batchFloorId===0){
  batchStart=idx;
 }
 const pageIndex=Math.max(1,idx-batchStart+1);
 const pageTotal=Math.max(pageIndex,expanded.length-batchStart);

 return {current:cur,hasNext:nextId!==null,pageIndex,pageTotal};
}

export function advanceManualPage(el=mounted){
 if(el&&isScrollOverflow(el)){
  const step=Math.max(60,el.clientHeight);
  el.scrollTop=Math.min(el.scrollHeight-el.clientHeight,el.scrollTop+step);
  oldTop=el.scrollTop;
  syncOverflowCue(el);
  if(!hasMessageOverflow(el))holdUntil=performance.now()+900;
  return 'scrolled';
 }
 if(nextId!==null){
  cursorId=nextId;
  nextId=null;
  revealedKey=null;
  oldTop=0;
  if(el)el.scrollTop=0;
  holdUntil=performance.now()+900;
  return 'next';
 }
 // When waiting for the player to finish reading the final page, one tap reveals the buttons cleanly.
 if(awaitingTap){
  awaitingTap=false;
  if(el){
   revealedKey=messageKeyOf(el);
   syncOverflowCue(el);
  }
  holdUntil=performance.now()+900;
  return 'unlocked';
 }
 // Safety net: if the user taps when already on the final page, unconditionally unlock any gated choices.
 if(el){
  const win=el.closest?.('.message-window');
  revealedKey=messageKeyOf(el);
  if(win?.classList?.contains?.('choices-gated')){
   win.classList.toggle('choices-gated',false);
   win.classList.toggle('has-more-text',false);
   return 'unlocked';
  }
 }
 return false;
}

export function stopMessageScroll(){
 if(mounted)oldTop=mounted.scrollTop;
 mounted=null;
}

export function resetMessageScroll(){
 stopMessageScroll();cursorId=0;lastSeenMaxId=0;batchFloorId=0;nextId=null;revealedKey=null;awaitingTap=false;oldTop=0;holdUntil=0;canContinue=false;
}

export function focusMessagesAfter(serial=0,{waitForTap=false}={}){
 stopMessageScroll();
 cursorId=0;
 lastSeenMaxId=Number(serial)||0;
 batchFloorId=Number(serial)||0;
 nextId=null;
 revealedKey=null;
 awaitingTap=!!waitForTap;
 oldTop=0;
}

export function isMessageReadingPaused(){
 return hasMessageOverflow()||performance.now()<holdUntil;
}

export function mountMessageScroll(el,{transient=false,continuable=false,battle=false,keepRevealed=false,hasCommands=false}={}){
 if(!el)return;
 stopMessageScroll();
 mounted=el;
 canContinue=battle?false:!!continuable;
 if(transient){
  // Do NOT clear nextId or awaitingTap during transient scene transitions / battle beat animations!
  el.scrollTop=0;
  oldTop=0;
  const win=el.closest?.('.message-window');
  if(win){win.classList.toggle('has-more-text',false);win.classList.toggle('choices-gated',false);win.classList.toggle('can-continue',false);}
  return;
 }
 const win=el.closest?.('.message-window');
 const curKey=messageKeyOf(el);
 if(!hasCommands||keepRevealed){
  awaitingTap=false;
  if(keepRevealed)revealedKey=curKey;
  else if(!isScrollOverflow(el)&&!hasPendingNextMessage())revealedKey=curKey;
  if(win)win.classList.toggle('choices-gated',false);
 }else if(win&&(awaitingTap||revealedKey!==curKey||hasPendingNextMessage())){
  // Any unread page, new prompt, encounter cue, or unrevealed message with buttons MUST wait until read & tapped!
  awaitingTap=true;
  win.classList.toggle('choices-gated',true);
 }
 el.scrollTop=Math.min(oldTop,Math.max(0,el.scrollHeight-el.clientHeight));
 oldTop=el.scrollTop;
 syncOverflowCue(el);
 globalThis.requestAnimationFrame?.(()=>syncOverflowCue(el));
 el.addEventListener('scroll',()=>{oldTop=el.scrollTop;syncOverflowCue(el);},{passive:true});
}
