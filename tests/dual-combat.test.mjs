import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Game } from '../dist/engine.js';
import {
  ALIEN_CRAFT_CATALOG,
  ALIEN_CRAFT_IDS,
  ALIEN_VEHICLE_MODS,
  WEAPON_SKILLS,
  weaponSkillFor,
  applyShieldHit,
  formatShieldTag,
} from '../dist/dual-combat.js';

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

function freshGame(seed = 101) {
  const g = new Game(d);
  g.start({ seed, totalKm: 3000 });
  while (g.s.mode === 'prologue') g.advancePrologue();
  return g;
}

test('all 5 alien craft pixel-art PNGs exist with valid 160x72 PNG headers and spawn in vehicle combat', () => {
  assert.equal(ALIEN_CRAFT_IDS.length, 5);
  for (const id of ALIEN_CRAFT_IDS) {
    const craft = ALIEN_CRAFT_CATALOG[id];
    const p = path.join(rootDir, 'dist/assets', craft.image);
    assert.ok(fs.existsSync(p), `missing ${p}`);
    const buf = fs.readFileSync(p);
    assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(buf.readUInt32BE(16), 160);
    assert.equal(buf.readUInt32BE(20), 72);
  }

  let sawAlien = false;
  let sawFlying = false;
  for (let seed = 1; seed <= 30; seed++) {
    const g = freshGame(seed);
    g.s.progress = 150;
    g.beginCombat('vehicle');
    for (const e of g.s.battle.enemies) {
      if (e.alienCraft) {
        sawAlien = true;
        if (e.flying) sawFlying = true;
      }
    }
  }
  assert.ok(sawAlien, 'expected alien craft to appear in highway vehicle chases');
  assert.ok(sawFlying, 'expected low-altitude flying UFOs to appear in vehicle chases');
});

test('low-altitude UFO resists plain bumper ramming, takes full ranged passenger fire, and gets yanked down by harpoon/tractor_hook', () => {
  const g = freshGame(202);
  g.s.vehicle = { model: 'van', starterId: 'coupe', hp: 30, maxHp: 30, mods: ['seat'], alienMods: [] };
  const gunner = g.person('alien', 'soldier');
  gunner.gear.武器 = 'pistol';
  g.s.party.push(gunner);

  g.beginCombat('vehicle');
  const ufo = {
    id: 'e0',
    key: 'drone',
    name: '反重力偵察飛碟 · 巡邏機',
    alienCraft: 'alien_ufo',
    vehicle: 'rover',
    flying: true,
    hover: true,
    hasWeapon: true,
    hp: 40,
    maxHp: 40,
    armor: 2,
    defense: 2,
    attack: 6,
    speed: 5,
    shield: 1,
    maxShield: 1,
    weaknesses: ['shot', 'psi'],
    broken: false,
    stun: 0,
  };
  g.s.battle.enemies = [ufo];
  g.roll = () => 50;

  // 1. Unarmed car bumper only grazes flying UFO for 1 damage
  g.partyAction(g.driver(), { type: 'attack', target: 'e0' });
  assert.equal(ufo.hp, 39, 'plain bumper ram only grazes low-altitude UFO for 1 dmg');
  assert.equal(ufo.flying, true);

  // 2. Passenger leans out window with pistol -> hits weakness ('shot'), shatters shield -> BREAK!
  g.partyAction(gunner, { type: 'attack', target: 'e0' });
  assert.ok(ufo.hp <= 34, `passenger window shot deals full + break damage (hp=${ufo.hp})`);
  assert.equal(ufo.broken, true, 'passenger shot broke UFO weakness shield');

  // 3. Tractor hook yanks flying UFO down to ground level!
  ufo.flying = true;
  g.s.vehicle.alienMods = ['plasma_turret', 'tractor_hook'];
  g.partyAction(g.driver(), { type: 'attack', target: 'e0' });
  assert.equal(ufo.flying, false, 'tractor_hook yanks flying UFO down out of the air');
});

test('passenger emergency repair restores vehicle HP and clears EMP jam, and alien craft salvage grants black-tech mods', () => {
  const g = freshGame(303);
  g.s.vehicle = { model: 'van', starterId: 'salvager', hp: 14, maxHp: 36, mods: ['gun'], alienMods: [] };
  const mech = g.person('synth', 'mechanic');
  mech.st = 10;
  g.s.party.push(mech);

  g.beginCombat('vehicle');
  g.s.battle.empJammed = 2;
  g.s.battle.enemies = [{
    id: 'e0',
    key: 'sentinel',
    name: '三足機械獵殺機 · 哨兵',
    alienCraft: 'alien_strider',
    vehicle: 'rover',
    flying: false,
    hasWeapon: true,
    specialMove: 'emp_pulse',
    hp: 4,
    maxHp: 30,
    armor: 1,
    defense: 1,
    attack: 6,
    speed: 1,
    shield: 1,
    maxShield: 1,
    weaknesses: ['blunt', 'shock'],
    broken: false,
    stun: 0,
  }];

  // Mechanic passenger repairs vehicle & clears EMP jam
  g.partyAction(mech, { type: 'repair' });
  assert.equal(g.s.vehicle.hp, 23, 'mechanic restores 5 + 4 = 9 vehicle HP');
  assert.equal(g.s.battle.empJammed, 0, 'emergency repair clears EMP jam');
  assert.equal(mech.st, 8, 'emergency repair costs 2 ST');

  // Defeating alien craft in combatRound salvages an alien black-tech mod!
  g.roll = () => 20; // <= 55 triggers alien mod salvage
  assert.equal(g.combatRound({ type: 'attack', target: 'e0' }), true); // driver order
  assert.equal(g.combatRound({ type: 'attack', target: 'e0' }), true); // passenger order resolves round
  assert.equal(g.s.vehicle.alienMods.length, 1, 'salvaged 1 alien black-tech mod onto vehicle');
  assert.ok(ALIEN_VEHICLE_MODS[g.s.vehicle.alienMods[0]]);

  // Replacing vehicle carries detachable alien black-tech mods over
  const kept = g.s.vehicle.alienMods[0];
  g.s.mode = 'ready';
  g.s.offerVehicle = { model: 'pickup', hp: 30, maxHp: 30, fuel: 10 };
  assert.equal(g.replaceVehicle(), true);
  assert.deepEqual(g.s.vehicle.alienMods, [kept]);
});

test('character combat weakness shields trigger BREAK, stamina weapon skills execute, and companions perform follow-ups and cover blocks', () => {
  const g = freshGame(404);
  const hero = g.s.party[0];
  hero.gear.武器 = 'club';
  hero.st = 12;
  const guardAlly = g.person('chitin', 'guard');
  guardAlly.hp = guardAlly.maxHp = 30;
  guardAlly.gear.武器 = 'pistol';
  g.s.party.push(guardAlly);
  g.recordVisuals = true;

  g.beginCombat('character');
  const drone = {
    id: 'e0',
    key: 'drone',
    name: '巡邏機',
    machine: true,
    hp: 60,
    maxHp: 60,
    attack: 12,
    defense: 3,
    speed: 1,
    shield: 2,
    maxShield: 2,
    weaknesses: ['shock', 'blunt'],
    broken: false,
    stun: 0,
  };
  g.s.battle.enemies = [drone];
  assert.match(formatShieldTag(drone), /🛡◆◆/);

  // Hero uses club Stamina Skill '碎甲重擊' (shieldBreak: 2, blunt) -> immediately shatters 2-pip shield -> BREAK + guaranteed companion follow-up!
  g.roll = () => 10;
  const clubSkill = weaponSkillFor(hero);
  assert.equal(clubSkill.name, '碎甲重擊');
  g.combatRound({ type: 'skill', target: 'e0' });
  g.combatRound({ type: 'defend' });

  assert.equal(drone.broken, true, '2-pip shield shattered into BREAK');
  assert.match(formatShieldTag(drone), /破防/);
  assert.equal(hero.st, 10, 'spent 2 ST on weapon skill');
  assert.ok(g.visualSteps.some(s => s.kind === 'followup' && s.actor === guardAlly.id), 'companion executed animated follow-up beat on BREAK');

  // Verify all 13 weapon entries have valid stamina skills
  assert.equal(Object.keys(WEAPON_SKILLS).length, 13);

  // Verify Companion Cover Block (挺身擋刀) when hero is in danger (hp - dmg <= 30% maxHp)
  drone.stun = 0;
  drone.broken = false;
  hero.hp = 6;
  hero.maxHp = 24;
  g.s.battle.coverUsedThisRound = false;
  g.pick = arr => arr[0];
  const guardBefore = guardAlly.hp;
  g.enemyAction(drone);
  assert.equal(hero.hp, 6, 'endangered hero was protected from hit');
  assert.ok(guardAlly.hp < guardBefore, 'guard companion intercepted blow at reduced damage');
});
