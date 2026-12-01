import test from 'node:test';
import assert from 'node:assert/strict';
import { enemyLayout } from '../dist/journey-view-model.js';
import { IMPACT_MS } from '../dist/battle-presentation.js';
import {
  captionTopPercent,
  isMissBeat,
  stageCameraShake,
  enemyCombatMotion,
} from '../dist/combat-motion.js';

test('overhead HP plates sit cleanly above enemy heads for standard enemies and bosses', () => {
  const trio = enemyLayout(3, [{ scale: 0.9 }, { scale: 1.0 }, { scale: 1.15 }]);
  for (const lane of trio) {
    const pct = captionTopPercent({}, lane);
    const headPct = ((lane.cy - lane.h * 0.5) / 240) * 100;
    assert.ok(pct >= 13 && pct <= 34, `expected bounded top%, got ${pct}`);
    assert.ok(pct < headPct, `expected caption (${pct}%) above enemy head (${headPct}%)`);
  }

  const [bossLane] = enemyLayout(1, [{ boss: true }]);
  const bossPct = captionTopPercent({ boss: true }, bossLane);
  assert.ok(bossPct >= 13 && bossPct <= 20, `boss plate stays near upper headroom: ${bossPct}`);
  assert.ok(bossLane.cy + bossLane.h / 2 < 240, 'boss feet stay inside 240px battle viewport');
});

test('hit enemies shake, knock back, and trigger 16-bit hit-flash on impact', () => {
  const [lane] = enemyLayout(3, [{ scale: 1 }]);
  const enemy = { id: 'e1', key: 'soldier' };
  const beat = {
    side: 'party',
    kind: 'attack',
    actor: 'hero',
    target: 'e1',
    label: '命中 6',
    effects: [{ side: 'enemies', id: 'e1', amount: -6 }],
  };

  const atImpact = enemyCombatMotion({
    enemy,
    index: 0,
    lane,
    beat,
    ageSec: (IMPACT_MS + 40) / 1000,
    actorAnchorX: 60,
  });
  assert.equal(atImpact.hitFlash, true);
  assert.notEqual(atImpact.dx, 0);
  assert.ok(atImpact.scaleX > 1 && atImpact.scaleY < 1, 'squash on impact');

  const settled = enemyCombatMotion({
    enemy,
    index: 0,
    lane,
    beat,
    ageSec: (IMPACT_MS + 360) / 1000,
    actorAnchorX: 60,
  });
  assert.equal(settled.hitFlash, false);
  assert.equal(settled.dx, 0);
});

test('missed attacks make targeted enemy sidestep with afterimage and return to origin', () => {
  const lanes = enemyLayout(2, [{ scale: 1 }, { scale: 1 }]);
  const enemy = { id: 'e2', key: 'raider' };
  const beat = {
    side: 'party',
    kind: 'attack',
    actor: 'hero',
    target: 'e2',
    label: '攻擊落空！',
    effects: [],
  };
  assert.equal(isMissBeat(beat), true);

  const midDodge = enemyCombatMotion({
    enemy,
    index: 1,
    lane: lanes[1],
    beat,
    ageSec: 0.41,
  });
  assert.ok(Math.abs(midDodge.dx) >= 18, `expected brisk sidestep, got dx=${midDodge.dx}`);
  assert.ok(midDodge.dodgeGhost && midDodge.dodgeGhost.alpha > 0.1, 'expected translucent dodge afterimage');

  const returned = enemyCombatMotion({
    enemy,
    index: 1,
    lane: lanes[1],
    beat,
    ageSec: 0.72,
  });
  assert.equal(returned.dx, 0, 'enemy returns cleanly to original lane X');
  assert.equal(returned.dodgeGhost, null);
});

test('enemy attacks crouch in anticipation, lunge forward with dust, and charge PSI motes', () => {
  const [lane] = enemyLayout(1, [{ scale: 1 }]);
  const enemy = { id: 'e1', key: 'officer' };
  const psiBeat = {
    side: 'enemies',
    kind: 'psi',
    actor: 'e1',
    target: 'hero',
    label: '念動衝擊',
    effects: [{ side: 'party', id: 'hero', amount: -8 }],
  };

  const windup = enemyCombatMotion({
    enemy,
    index: 0,
    lane,
    beat: psiBeat,
    ageSec: 0.12,
    victimAnchorX: 96,
  });
  assert.equal(windup.psiCharge, true);
  assert.ok(windup.dy > 0 && windup.scaleY < 1, 'crouches during windup');

  const lunge = enemyCombatMotion({
    enemy,
    index: 0,
    lane,
    beat: psiBeat,
    ageSec: (IMPACT_MS - 10) / 1000,
    victimAnchorX: 96,
  });
  assert.ok(lunge.dy >= 8 && lunge.dx < 0, 'lunges forward toward target');
  assert.ok(lunge.dustKick !== 0, 'grounded attacker kicks up footwork dust');
});

test('stage camera micro-shake scales with impact weight and respects soft motion', () => {
  const lightBeat = {
    kind: 'attack',
    effects: [{ side: 'enemies', id: 'e1', amount: -4 }],
  };
  const heavyBeat = {
    kind: 'psi',
    visual: { shape: 'cannon' },
    effects: [{ side: 'enemies', id: 'e1', amount: -16 }],
  };
  const missBeat = {
    kind: 'attack',
    label: '未命中',
    effects: [],
  };

  const light = stageCameraShake(lightBeat, (IMPACT_MS + 35) / 1000, false);
  const heavy = stageCameraShake(heavyBeat, (IMPACT_MS + 35) / 1000, false);
  assert.ok(Math.hypot(heavy.dx, heavy.dy) >= Math.hypot(light.dx, light.dy));
  assert.ok(Math.hypot(heavy.dx, heavy.dy) > 0);
  assert.deepEqual(stageCameraShake(missBeat, (IMPACT_MS + 35) / 1000, false), { dx: 0, dy: 0 });
  assert.deepEqual(stageCameraShake(heavyBeat, (IMPACT_MS + 35) / 1000, true), { dx: 0, dy: 0 });
});
