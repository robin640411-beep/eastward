import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Game, display } from '../dist/engine.js';
import { syncMessageContext } from '../dist/automatic-journey.js';
import {
  selectVisibleMessage,
  mountMessageScroll,
  advanceManualPage,
  focusMessagesAfter,
  resetMessageScroll,
} from '../dist/message-scroll.js';

const rootDir = path.resolve(import.meta.dirname, '..');
const json = p => JSON.parse(fs.readFileSync(path.join(rootDir, 'dist', p), 'utf8'));
const d = {
  assets: json('assets/manifest.json'),
  catalog: json('data/npc-catalog.json'),
  oracles: json('data/oracles.json'),
  events: json('data/events.json'),
  d12Events: json('data/d12-events.json'),
  buildings: json('data/building-events.json'),
  traits: json('data/traits.json'),
};

function makeDomMock(messageId, { scrollHeight = 120, clientHeight = 180 } = {}) {
  const win = {
    classes: new Set(),
    classList: {
      contains: k => win.classes.has(k),
      toggle(k, v) {
        if (v) win.classes.add(k);
        else win.classes.delete(k);
      },
    },
  };
  const el = {
    scrollTop: 0,
    clientHeight,
    scrollHeight,
    isConnected: true,
    dataset: {},
    querySelector: () => ({ dataset: { messageId: String(messageId) } }),
    querySelectorAll: () => [{ dataset: { messageId: String(messageId) } }],
    closest: () => win,
    addEventListener: () => {},
  };
  return { win, el };
}

test('CSS hides both .message-commands and .message-actions whenever .choices-gated is active', () => {
  const css = fs.readFileSync(path.join(rootDir, 'dist/portrait-layout.css'), 'utf8');
  assert.match(css, /\.message-window\.choices-gated\s+\.message-commands/);
  assert.match(css, /\.message-window\.choices-gated\s+\.message-actions/);
  assert.match(css, /\.message-window\.choices-gated\s+\.choice-pagination/);
  assert.match(css, /\.message-window\.has-more-text\s+\.manual-continue-cue/);
});

test('multi-page messages + travel prompts keep buttons gated across every page until final tap', () => {
  resetMessageScroll();
  const pages = [
    { id: 10, title: '廢棄倉庫', text: '翻找完畢。' },
    { id: 11, title: '同伴低語', text: '外頭好像起霧了。' },
    { id: 'prompt:midnightRest:2:1440', title: '午夜時分', text: '時針已經跨過午夜 12 點，要停車休息嗎？' },
  ];
  focusMessagesAfter(9, { waitForTap: true });

  // Page 1 (id=10): buttons MUST be gated
  let sel = selectVisibleMessage(pages);
  assert.equal(sel.current.id, 10);
  assert.equal(sel.hasNext, true);
  let m1 = makeDomMock(sel.current.id);
  mountMessageScroll(m1.el, { hasCommands: true });
  assert.equal(m1.win.classes.has('choices-gated'), true, 'gated on Page 1');

  // Tap 1 -> flips to Page 2 (id=11): buttons MUST STILL be gated!
  assert.equal(advanceManualPage(m1.el), 'next');
  sel = selectVisibleMessage(pages);
  assert.equal(sel.current.id, 11);
  assert.equal(sel.hasNext, true);
  let m2 = makeDomMock(sel.current.id);
  mountMessageScroll(m2.el, { hasCommands: true });
  assert.equal(m2.win.classes.has('choices-gated'), true, 'gated on Page 2');

  // Tap 2 -> flips to Midnight Prompt (Page 3): buttons MUST STILL be gated while reading prompt!
  assert.equal(advanceManualPage(m2.el), 'next');
  sel = selectVisibleMessage(pages);
  assert.equal(sel.current.id, 'prompt:midnightRest:2:1440');
  assert.equal(sel.hasNext, false);
  let m3 = makeDomMock(sel.current.id);
  mountMessageScroll(m3.el, { hasCommands: true });
  assert.equal(m3.win.classes.has('choices-gated'), true, 'gated while reading Midnight Prompt');

  // Tap 3 -> unlocks Midnight Rest buttons!
  assert.equal(advanceManualPage(m3.el), 'unlocked');
  assert.equal(m3.win.classes.has('choices-gated'), false, 'buttons finally revealed after reading prompt');
  resetMessageScroll();
});

test('appending a new prompt after an already-revealed message automatically advances and gates buttons', () => {
  resetMessageScroll();
  const initial = [{ id: 20, title: '停靠片刻', text: '這次停靠已結束。' }];
  focusMessagesAfter(19, { waitForTap: true });
  let sel = selectVisibleMessage(initial);
  let m1 = makeDomMock(sel.current.id);
  mountMessageScroll(m1.el, { hasCommands: true });
  assert.equal(advanceManualPage(m1.el), 'unlocked');
  assert.equal(m1.win.classes.has('choices-gated'), false);

  // Now a fatigue/vehicle prompt appears without focusMessagesAfter being called
  const withPrompt = [...initial, { id: 'prompt:rest:3:600', title: '疲勞警訊', text: '體力只剩 3。' }];
  sel = selectVisibleMessage(withPrompt);
  assert.equal(sel.current.id, 'prompt:rest:3:600', 'advances automatically past already-read message');
  let m2 = makeDomMock(sel.current.id);
  mountMessageScroll(m2.el, { hasCommands: true });
  assert.equal(m2.win.classes.has('choices-gated'), true, 'new prompt gates its action buttons');
  resetMessageScroll();
});

test('encounter cue reading phase gates ackEncounter button through scroll overflow and tap', () => {
  resetMessageScroll();
  const { win, el } = makeDomMock('cue:5:reading', { scrollHeight: 280, clientHeight: 150 });
  mountMessageScroll(el, { hasCommands: true });
  assert.equal(win.classes.has('choices-gated'), true, 'ackEncounter button hidden initially');

  // Tap 1 scrolls down long encounter threat text — button stays hidden at bottom until read!
  assert.equal(advanceManualPage(el), 'scrolled');
  assert.equal(win.classes.has('choices-gated'), true, 'button stays hidden right after scrolling to bottom');

  // Tap 2 reveals ackEncounter button!
  assert.equal(advanceManualPage(el), 'unlocked');
  assert.equal(win.classes.has('choices-gated'), false, 'ackEncounter button revealed after reading');
  resetMessageScroll();
});

test('transient playback never wipes awaitingTap or cursorId for post-animation messages', () => {
  resetMessageScroll();
  const msgs = [{ id: 31, title: '戰鬥勝利', text: '擊退了攔路敵人！' }];
  focusMessagesAfter(30, { waitForTap: true });

  // Simulate transient animation frame during playChange
  const tr = selectVisibleMessage([{ id: 'transient', title: '戰況', text: '揮棒命中！' }], { transient: true });
  assert.equal(tr.current.id, 'transient');
  const trDom = makeDomMock('transient');
  mountMessageScroll(trDom.el, { transient: true });

  // Now playChange finishes and renders real post-combat message #31
  const real = selectVisibleMessage(msgs);
  assert.equal(real.current.id, 31);
  const realDom = makeDomMock(31);
  mountMessageScroll(realDom.el, { hasCommands: true });
  assert.equal(realDom.win.classes.has('choices-gated'), true, 'post-animation message still gates buttons properly');
  resetMessageScroll();
});

test('repeated notices across different stops or battles are never swallowed by syncMessageContext, and deep exploration orders room before whisper', () => {
  const g = new Game(d);
  g.start({ seed: 717, totalKm: 3000 });
  while (g.s.mode === 'prologue') g.advancePrologue();
  const ally = g.person('alien', 'hacker');
  g.s.vehicle = { model: 'van', hp: 30, maxHp: 30, mods: [], alienMods: [] };
  g.s.party.push(ally);

  // Stop 1 notice
  g.s.stop = 1;
  g.s.mode = 'ready';
  g.s.notice = '這段休息平安度過。';
  syncMessageContext(g, display);
  const idStop1 = g.s.messages.at(-1).id;

  // Drive to Stop 2, then receive identical notice -> MUST create a new message ID (not swallowed by Stop 1!)
  g.log('向東行駛', '又走過 30 公里。');
  g.s.stop = 2;
  g.s.journeyFlow.notice = '';
  g.s.notice = '這段休息平安度過。';
  syncMessageContext(g, display);
  const idStop2 = g.s.messages.at(-1).id;
  assert.ok(idStop2 > idStop1, 'identical notice at a new stop creates a fresh message entry');

  // Deep exploration Layer 2 puts room description BEFORE any companion whisper
  const arkEvent = structuredClone(d.d12Events.categories[4].events.find(e => e.siteKind === 'crashed_ark'));
  g.s.mode = 'event';
  g.s.frames = [{ kind: 'road', count: 1, scene: null }];
  g.s.current = { instance: ++g.s.serial, event: arkEvent, building: true, entered: false, resolved: false, frame: 'road' };
  g.enterBuilding();
  g.choose(g.options()[0].id);
  const beforeDeepSerial = g.s.messageSerial;
  g.roll = () => 10; // Ensure companion whisper triggers (<= 55)
  assert.equal(g.exploreBuilding(), true);
  syncMessageContext(g, display);
  const newMsgs = g.s.messages.filter(m => m.id > beforeDeepSerial);
  assert.ok(newMsgs.length >= 2, 'expected room description + companion whisper');
  assert.match(newMsgs[0].title, /中層|休眠/, 'Page 1 is always the room description, never the whisper');
  assert.equal(newMsgs[1].personId, ally.id, 'Page 2 is the companion whisper');
});
