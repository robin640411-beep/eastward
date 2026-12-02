import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Game, display } from '../dist/engine.js';
import { encounterCommands } from '../dist/encounter-commands.js';
import { automaticDecision } from '../dist/automatic-journey.js';
import {
  EXPLORATION_SITES,
  currentExplorationDepth,
  siteExteriorImage,
  siteInteriorImage,
} from '../dist/deep-exploration.js';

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

function fresh(seed = 808) {
  const g = new Game(d);
  g.start({ seed, totalKm: 3000 });
  while (g.s.mode === 'prologue') g.advancePrologue();
  g.s.stop = 1;
  g.s.frames = [{ kind: 'road', count: 1, scene: null }];
  return g;
}

test('all 8 exploration site families have valid 203x142 exteriors and 256x160 interiors, and 320 road events are explorable', () => {
  for (const [id, site] of Object.entries(EXPLORATION_SITES)) {
    for (const [field, expectedW, expectedH] of [
      ['exterior', 203, 142],
      ['layer1Interior', 256, 160],
      ['layer2Interior', 256, 160],
      ['layer3Interior', 256, 160],
    ]) {
      const rel = site[field];
      const full = path.join(rootDir, 'dist/assets', rel);
      assert.ok(fs.existsSync(full), `${id}.${field} missing: ${full}`);
      const buf = fs.readFileSync(full);
      assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      assert.equal(buf.readUInt32BE(16), expectedW);
      assert.equal(buf.readUInt32BE(20), expectedH);
    }
  }

  let totalBuildings = 0;
  const siteCounts = {};
  for (const cat of d.d12Events.categories) {
    for (const ev of cat.events) {
      if (ev.building) totalBuildings++;
      if (ev.siteKind) siteCounts[ev.siteKind] = (siteCounts[ev.siteKind] || 0) + 1;
    }
  }
  assert.ok(totalBuildings >= 300, `expected >= 300 explorable road events, got ${totalBuildings}`);
  assert.ok(siteCounts.crashed_ark >= 30, 'expected crashed alien spaceships across road categories');
  assert.ok(siteCounts.alien_citadel >= 20, 'expected alien obsidian citadels across road categories');
  assert.ok(siteCounts.bio_spire >= 20, 'expected alien bio-domes across road categories');
});

test('3-layer alien spaceship exploration progresses Layer 1 -> Layer 2 -> Power Restore -> Layer 3 Core -> Return to Car', () => {
  const g = fresh(909);
  g.s.vehicle = { model: 'van', starterId: 'salvager', hp: 36, maxHp: 36, mods: ['seat', 'seat'], alienMods: [] };
  const scout = g.person('human', 'scout');
  const hacker = g.person('synth', 'hacker');
  const electrician = g.person('alien', 'electrician');
  g.s.party.push(scout, hacker, electrician);

  // Find a crashed_ark event in cat_05
  const arkEvent = structuredClone(d.d12Events.categories[4].events.find(e => e.siteKind === 'crashed_ark'));
  assert.ok(arkEvent);
  g.s.mode = 'event';
  g.s.current = {
    instance: ++g.s.serial,
    event: arkEvent,
    building: true,
    entered: false,
    resolved: false,
    frame: 'road',
  };

  // Roadside exterior check
  assert.equal(siteExteriorImage(g.s.current), 'sites/ext_crashed_ark.png');
  assert.match(g.options()[0].label, /外星飛船/);

  // Enter Layer 1
  assert.equal(g.choose('enter'), true);
  assert.equal(currentExplorationDepth(g.s), 1);
  assert.equal(siteInteriorImage(g.s), 'sites/int_alien_corridor.png');
  assert.match(g.s.notice, /偵察直覺/, 'scout companion provides sixth-sense hint upon entry');

  // Resolve Layer 1 option -> unlocks Layer 2 button
  const l1Opt = g.options()[0];
  assert.equal(g.choose(l1Opt.id), true);
  assert.equal(automaticDecision(g), 'wait', 'waits for player to decide Layer 2 vs return');
  let cmds = encounterCommands(g, display);
  assert.ok(cmds.some(c => c.action === 'explore' && c.label.includes('15 分鐘')));

  // Advance to Layer 2 (spends 15 min & 1 ST)
  const minBeforeL2 = g.s.minutes;
  const stBeforeL2 = g.actor().st;
  assert.equal(g.exploreBuilding(), true);
  assert.equal(currentExplorationDepth(g.s), 2);
  assert.equal(g.s.minutes, minBeforeL2 + 15);
  assert.equal(g.actor().st, stBeforeL2 - 1);

  // Specialist option unlocked on Layer 2 because hacker/electrician is in party!
  const specOpt2 = g.options().find(o => o.id === 'deep2_spec');
  assert.ok(specOpt2, 'expected non-combat specialist option on Layer 2');
  assert.equal(g.choose('deep2_spec'), true);

  // At Layer 2 after resolving options: waits for Layer 3 Core / Power Restore / Return!
  assert.equal(automaticDecision(g), 'wait');
  cmds = encounterCommands(g, display);
  assert.ok(cmds.some(c => c.action === 'restoreSitePower'), 'electrician offers power restoration');
  assert.ok(cmds.some(c => c.action === 'exploreDeepCore'), 'Layer 3 Core door is offered');

  // Restore deep lighting power (+5 min, illuminates room!)
  assert.equal(g.restoreSitePower(), true);
  assert.equal(g.s.frames.at(-1).powerLit, true);

  // Advance to Layer 3 Core (+20 min, -2 ST)
  const minBeforeL3 = g.s.minutes;
  assert.equal(g.exploreDeepCore(), true);
  assert.equal(currentExplorationDepth(g.s), 3);
  assert.equal(siteInteriorImage(g.s), 'sites/int_alien_core.png');
  assert.equal(g.s.minutes, minBeforeL3 + 20);

  // Choose specialist jackpot on Layer 3 Core -> salvages alien black-tech vehicle mod + XP!
  assert.ok(g.options().some(o => o.id === 'deep3_spec'));
  assert.equal(g.choose('deep3_spec'), true);
  assert.equal(g.s.vehicle.alienMods.length, 1, 'salvaged alien black-tech vehicle mod from mothership core');

  // Finish Layer 3 -> returns cleanly to car outside, then finishes road stop!
  g.finishEvent();
  assert.equal(currentExplorationDepth(g.s), 0);
  g.finishEvent();
  assert.equal(g.s.mode, 'ready');
});

test('standard roadside buildings also support Layer 2 -> Layer 3 hidden basement exploration', () => {
  const g = fresh(515);
  const locksmith = g.person('human', 'locksmith');
  g.s.vehicle = { model: 'van', hp: 30, maxHp: 30, mods: [], alienMods: [] };
  g.s.party.push(locksmith);

  const whEvent = structuredClone(d.d12Events.categories[2].events[0]); // 物流廢棄倉庫
  g.s.mode = 'event';
  g.s.current = { instance: ++g.s.serial, event: whEvent, building: true, entered: false, resolved: false, frame: 'road' };

  assert.equal(g.enterBuilding(), true);
  assert.equal(g.choose('leave'), true); // finish Layer 1 options
  assert.equal(g.exploreBuilding(), true); // enter Layer 2
  assert.equal(currentExplorationDepth(g.s), 2);
  // Clear any Layer 2 options
  if (g.options().length) {
    const affordable = g.options().find(o => g.canChoose(o));
    if (affordable) g.choose(affordable.id);
  }
  if (!g.s.battle && !g.s.current.dialogue) {
    assert.equal(g.exploreDeepCore(), true);
    assert.equal(currentExplorationDepth(g.s), 3);
    assert.match(g.s.current.event.title, /最深處/);
  }
});
