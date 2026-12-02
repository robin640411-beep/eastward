// Single-event storybook page-flipping: shows one event at a time, scrolls long text, then flips to next event.
// Strict read-then-choose guarantee: whenever action/command buttons exist on a newly shown message/prompt/cue,
// they stay hidden (.choices-gated) until all pages & scroll overflow are read AND the player taps once.
let cursorId=0,lastSeenMaxId=0,nextId=null,revealedKey=null,awaitingTap=false,oldTop=0,holdUntil=0,mounted=null,canContinue=false;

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
 // Once a final page has been read to the bottom (no overflow, no next page, and not awaiting tap),
 // lock choices revealed for this exact message key so showing buttons can never re-trigger overflow deadlock!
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
 const list=(rawMessages||[]).filter(Boolean);
 if(!list.length){
  if(!transient)nextId=null;
  return {current:null,hasNext:false};
 }
 // Merge standalone '作者吐槽' entries onto the preceding event so there is never a second yellow title for snark.
 const merged=[];
 for(const m of list){
  if(m.title==='作者吐槽'&&merged.length){
   const prev=merged[merged.length-1];
   merged[merged.length-1]={...prev,authorNotes:[...(prev.authorNotes||[]),m.text]};
  }else if(m.title==='作者吐槽'){
   merged.push({...m,title:'',authorNotes:[m.text],text:''});
  }else{
   merged.push({...m,authorNotes:[]});
  }
 }
 // Transient animation frames must NEVER clobber cursorId, nextId, revealedKey, or awaitingTap!
 if(transient){
  return {current:merged[merged.length-1],hasNext:false};
 }
 if(battle){
  const cur=merged[merged.length-1];
  cursorId=cur.id;
  if(typeof cur.id==='number')lastSeenMaxId=Math.max(lastSeenMaxId,cur.id);
  nextId=null;
  return {current:cur,hasNext:false};
 }
 let idx=merged.findIndex(m=>String(m.id)===String(cursorId));
 if(idx>=0&&idx<merged.length-1&&String(merged[idx].id)===revealedKey){
  idx+=1;
  revealedKey=null;
 }
 if(idx<0){
  if(prologue){
   idx=0;
  }else if(lastSeenMaxId>0){
   const firstUnread=merged.findIndex(m=>(typeof m.id==='number'&&m.id>lastSeenMaxId)||(typeof m.id==='string'&&String(m.id)!==revealedKey));
   idx=firstUnread>=0?firstUnread:merged.length-1;
  }else{
   idx=merged.length-1;
  }
 }
 const cur=merged[idx];
 cursorId=cur.id;
 if(typeof cur.id==='number')lastSeenMaxId=Math.max(lastSeenMaxId,cur.id);
 nextId=idx<merged.length-1?merged[idx+1].id:null;
 return {current:cur,hasNext:nextId!==null};
}

export function advanceManualPage(el=mounted){
 if(el&&isScrollOverflow(el)){
  const step=Math.max(52,el.clientHeight-24);
  el.scrollTop=Math.min(el.scrollHeight-el.clientHeight,el.scrollTop+step);
  oldTop=el.scrollTop;
  syncOverflowCue(el);
  if(!hasMessageOverflow(el))holdUntil=performance.now()+900;
  return 'scrolled';
 }
 if(nextId!==null){
  cursorId=nextId;
  if(typeof cursorId==='number')lastSeenMaxId=Math.max(lastSeenMaxId,cursorId);
  nextId=null;
  revealedKey=null;
  oldTop=0;
  if(el)el.scrollTop=0;
  holdUntil=performance.now()+900;
  return 'next';
 }
 // When waiting for the player to finish reading a message/prompt/cue, one tap after reading reveals the buttons cleanly.
 if(awaitingTap){
  awaitingTap=false;
  if(el){
   revealedKey=messageKeyOf(el);
   syncOverflowCue(el);
  }
  holdUntil=performance.now()+900;
  return 'unlocked';
 }
 // Safety net: if the user taps when already at the bottom of the final page,
 // unconditionally unlock any gated choices so no browser rounding can ever deadlock.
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
 stopMessageScroll();cursorId=0;lastSeenMaxId=0;nextId=null;revealedKey=null;awaitingTap=false;oldTop=0;holdUntil=0;canContinue=false;
}

export function focusMessagesAfter(serial=0,{waitForTap=false}={}){
 stopMessageScroll();
 cursorId=0;
 lastSeenMaxId=Number(serial)||0;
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
  el.scrollTop=Math.max(0,el.scrollHeight-el.clientHeight);
  oldTop=el.scrollTop;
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
