// Dual-Combat System Expansion:
// 1. Alien Highway Vehicles & Low-Altitude UFOs + Salvaged Black-Tech Mods
// 2. Full-Crew Vehicle Chase Actions (Driver Stunt + Passenger Lean-Out Shot / PSI / Emergency Repair)
// 3. Character Combat Weakness Shields & BREAK System + Stamina Weapon Skills + Companion Follow-up & Cover

export const ALIEN_CRAFT_CATALOG = Object.freeze({
  alien_skiff: {
    id: 'alien_skiff',
    name: '外星磁浮掠奪艇',
    image: 'alien-craft/alien_skiff.png',
    flying: false,
    hover: true,
    armor: 2,
    hpBonus: 10,
    attackBonus: 1,
    speedBonus: 3,
    attackStyle: 'beam',
    specialMove: 'plasma_volley',
    minRegion: 1,
  },
  alien_ufo: {
    id: 'alien_ufo',
    name: '反重力偵察飛碟',
    image: 'alien-craft/alien_ufo.png',
    flying: true,
    hover: true,
    armor: 2,
    hpBonus: 12,
    attackBonus: 1,
    speedBonus: 4,
    attackStyle: 'beam',
    specialMove: 'tractor_beam',
    minRegion: 1,
  },
  alien_strider: {
    id: 'alien_strider',
    name: '三足機械獵殺機',
    image: 'alien-craft/alien_strider.png',
    flying: false,
    hover: false,
    armor: 4,
    hpBonus: 16,
    attackBonus: 2,
    speedBonus: 0,
    attackStyle: 'overload',
    specialMove: 'emp_pulse',
    minRegion: 2,
  },
  alien_prism_cruiser: {
    id: 'alien_prism_cruiser',
    name: '晶脈懸浮砲艇',
    image: 'alien-craft/alien_prism_cruiser.png',
    flying: true,
    hover: true,
    armor: 3,
    hpBonus: 18,
    attackBonus: 3,
    speedBonus: 2,
    attackStyle: 'crystal',
    specialMove: 'prism_lance',
    minRegion: 4,
  },
  alien_mothership_pod: {
    id: 'alien_mothership_pod',
    name: '星門攔截母艇',
    image: 'alien-craft/alien_mothership_pod.png',
    flying: true,
    hover: true,
    armor: 5,
    hpBonus: 24,
    attackBonus: 3,
    speedBonus: 1,
    attackStyle: 'aurora',
    specialMove: 'tractor_beam',
    minRegion: 6,
  },
});

export const ALIEN_CRAFT_IDS = Object.freeze(Object.keys(ALIEN_CRAFT_CATALOG));

export const ALIEN_VEHICLE_MODS = Object.freeze({
  plasma_turret: {
    id: 'plasma_turret',
    name: '外星電漿車頂砲',
    detail: '車載武器化為電漿光砲（傷害 +5，可直接轟擊低空飛碟）',
  },
  phase_shield: {
    id: 'phase_shield',
    name: '相位偏折護盾',
    detail: '每場車戰自動吸收 6 點車體傷害，並免疫 EMP 武器癱瘓',
  },
  grav_thruster: {
    id: 'grav_thruster',
    name: '反重力輔助推進器',
    detail: '車戰脫離率 +20%，且車體衝撞可躍起撞擊低空飛船',
  },
  tractor_hook: {
    id: 'tractor_hook',
    name: '磁軌牽引光束鉤',
    detail: '攻擊低空飛船時直接將其拽落地面破防，並額外 +2 傷害',
  },
});

export const MAX_ALIEN_MODS = 2;

export const WEAKNESS_LABELS = Object.freeze({
  blunt: { name: '鈍擊', short: '鈍' },
  slash: { name: '斬擊', short: '斬' },
  shot: { name: '射擊', short: '射' },
  shock: { name: '電擊', short: '電' },
  psi: { name: '靈能', short: '靈' },
});

export const WEAPON_ELEMENTS = Object.freeze({
  none: ['blunt'],
  club: ['blunt'],
  crowbar: ['blunt'],
  machete: ['slash'],
  vibro_blade: ['slash', 'shock'],
  pistol: ['shot'],
  crossbow: ['shot'],
  shotgun: ['shot', 'blunt'],
  arc_baton: ['shock', 'blunt'],
  plasma_cutter: ['slash', 'shock'],
  amber_rifle: ['shot', 'shock'],
  rail_sniper: ['shot', 'shock'],
  star_cannon: ['shot', 'psi'],
});

export const WEAPON_SKILLS = Object.freeze({
  none: {
    id: 'sand_kick',
    name: '揚沙重踢',
    cost: 2,
    mult: 1.25,
    shieldBreak: 1,
    daze: true,
    elements: ['blunt'],
    shape: 'impact',
    color: '#e5c08d',
    desc: '消耗 2 體力，踢起沙塵痛擊並使目標失準',
  },
  club: {
    id: 'armor_crush',
    name: '碎甲重擊',
    cost: 2,
    mult: 1.35,
    shieldBreak: 2,
    forceShieldChip: 1,
    elements: ['blunt'],
    shape: 'club',
    color: '#f0b868',
    desc: '消耗 2 體力，全力猛砸削去 2 格弱點護盾',
  },
  crowbar: {
    id: 'pry_smash',
    name: '破殼撬擊',
    cost: 2,
    mult: 1.35,
    shieldBreak: 2,
    shredDef: 1,
    elements: ['blunt'],
    shape: 'slam',
    color: '#deb782',
    desc: '消耗 2 體力，撬開護甲（敵防禦 -1）並強削護盾',
  },
  machete: {
    id: 'twin_slash',
    name: '疾風連斬',
    cost: 2,
    hits: 2,
    mult: 0.8,
    shieldBreak: 1,
    elements: ['slash'],
    shape: 'cross_slash',
    color: '#e2f1e8',
    desc: '消耗 2 體力，連續揮砍 2 次',
  },
  vibro_blade: {
    id: 'vibro_rend',
    name: '高頻裂斬',
    cost: 3,
    hits: 2,
    mult: 0.92,
    shieldBreak: 1,
    elements: ['slash', 'shock'],
    shape: 'cross_slash',
    color: '#a9e5ee',
    desc: '消耗 3 體力，帶電高頻二連斬',
  },
  pistol: {
    id: 'vital_shot',
    name: '要害點射',
    cost: 2,
    mult: 1.45,
    ignoreDef: 2,
    sureHit: true,
    shieldBreak: 1,
    elements: ['shot'],
    shape: 'bullet',
    color: '#ffd68a',
    desc: '消耗 2 體力，必中要害並無視部分防禦',
  },
  crossbow: {
    id: 'pin_bolt',
    name: '穿影釘射',
    cost: 2,
    mult: 1.4,
    ignoreDef: 2,
    sureHit: true,
    daze: true,
    shieldBreak: 1,
    elements: ['shot'],
    shape: 'shards',
    color: '#d9e3b8',
    desc: '消耗 2 體力，精準穿刺並牽制目標',
  },
  shotgun: {
    id: 'buckshot_sweep',
    name: '壓制散射',
    cost: 3,
    aoe: true,
    mult: 1.15,
    shieldBreak: 1,
    elements: ['shot', 'blunt'],
    shape: 'burst_fire',
    color: '#f3be7a',
    desc: '消耗 3 體力，散彈橫掃全體敵人',
  },
  arc_baton: {
    id: 'overvolt_strike',
    name: '高壓電擊',
    cost: 2,
    mult: 1.4,
    shieldBreak: 2,
    stunChance: 35,
    elements: ['shock', 'blunt'],
    shape: 'shock',
    color: '#8ce8ff',
    desc: '消耗 2 體力，強電流痛擊並有機率麻痺',
  },
  plasma_cutter: {
    id: 'melt_cleave',
    name: '熔甲切割',
    cost: 3,
    mult: 1.5,
    shredDef: 2,
    shieldBreak: 2,
    elements: ['slash', 'shock'],
    shape: 'saw',
    color: '#ff9be2',
    desc: '消耗 3 體力，熔穿外殼（敵防禦 -2）',
  },
  amber_rifle: {
    id: 'amber_volley',
    name: '琥珀連射',
    cost: 2,
    hits: 2,
    mult: 0.85,
    sureHit: true,
    shieldBreak: 1,
    elements: ['shot', 'shock'],
    shape: 'burst_fire',
    color: '#ffd07b',
    desc: '消耗 2 體力，必中琥珀脈衝二連射',
  },
  rail_sniper: {
    id: 'rail_pierce',
    name: '磁軌貫穿',
    cost: 3,
    mult: 1.75,
    ignoreAllDef: true,
    sureHit: true,
    shieldBreak: 2,
    elements: ['shot', 'shock'],
    shape: 'beam',
    color: '#9cf4ff',
    desc: '消耗 3 體力，超音速貫穿全數防禦',
  },
  star_cannon: {
    id: 'star_barrage',
    name: '星軌轟炸',
    cost: 3,
    aoe: true,
    mult: 1.35,
    shieldBreak: 2,
    elements: ['shot', 'psi'],
    shape: 'cannon',
    color: '#e5b8ff',
    desc: '消耗 3 體力，星軌重砲轟炸全體敵人',
  },
});

export function weaponSkillFor(person) {
  const w = person?.gear?.武器 || 'none';
  return WEAPON_SKILLS[w] || WEAPON_SKILLS.none;
}

export function driverVehicleSkill(armed) {
  return armed
    ? { id: 'full_salvo', name: '全彈齊射', cost: 2, shape: 'cannon', color: '#ffbe76' }
    : { id: 'nitro_ram', name: '氮氣猛撞', cost: 2, shape: 'ram', color: '#ff9f5a' };
}

export const PASSENGER_REPAIR_COST = 2;

export function enemyShieldProfile(enemy, mode = 'character') {
  if (mode === 'vehicle') {
    if (enemy.alienCraft) {
      const craft = ALIEN_CRAFT_CATALOG[enemy.alienCraft];
      const shields = craft?.minRegion >= 4 ? 2 : 1;
      return {
        maxShield: shields,
        weaknesses: craft?.flying ? ['shot', 'psi'] : ['blunt', 'shock'],
      };
    }
    return {
      maxShield: (enemy.armor || 0) >= 3 ? 2 : 1,
      weaknesses: ['blunt', 'shot'],
    };
  }

  if (enemy.bossId) {
    const tier = enemy.bossTier || 'final';
    const maxShield = tier === 'mini' ? 3 : tier === 'mid' ? 4 : 5;
    if (enemy.machine || ['zero_core', 'mini_drone_matriarch', 'mid_siege_walker'].includes(enemy.bossId)) {
      return { maxShield, weaknesses: ['shock', 'blunt'] };
    }
    if (['fallen_angel', 'mid_crystal_archon', 'mid_orbital_inquisitor', 'overseer'].includes(enemy.bossId)) {
      return { maxShield, weaknesses: ['psi', 'slash'] };
    }
    return { maxShield, weaknesses: ['shot', 'psi'] };
  }

  const key = enemy.key || 'raider';
  const maxShield = ['brute', 'sentinel', 'nest', 'crystal_golem', 'harvester', 'spore_giant', 'sand_worm'].includes(key) || (enemy.region || 1) >= 6 ? 2 : 1;

  if (enemy.machine || ['drone', 'turret', 'worker', 'mech_hound', 'harvester'].includes(key)) {
    return { maxShield, weaknesses: ['shock', 'blunt'] };
  }
  if (['soldier', 'sentinel', 'sniper', 'biker', 'crystal_golem'].includes(key) || enemy.npc?.race === 'chitin') {
    return { maxShield, weaknesses: ['blunt', 'psi'] };
  }
  if (['wraith', 'wing', 'lurker', 'parasite'].includes(key) || enemy.npc?.race === 'alien') {
    return { maxShield, weaknesses: ['psi', 'shot'] };
  }
  return { maxShield, weaknesses: ['slash', 'shot'] };
}

export function initEnemyShields(enemy, mode = 'character') {
  const prof = enemyShieldProfile(enemy, mode);
  enemy.maxShield = prof.maxShield;
  enemy.shield = prof.maxShield;
  enemy.weaknesses = prof.weaknesses;
  enemy.broken = false;
  return enemy;
}

export function formatShieldTag(enemy) {
  if (!enemy || enemy.hp <= 0) return '';
  if (enemy.broken) return '💥破防!';
  if (!(enemy.maxShield > 0)) return '';
  const pips = '◆'.repeat(Math.max(0, enemy.shield || 0)) + '◇'.repeat(Math.max(0, (enemy.maxShield || 0) - (enemy.shield || 0)));
  const wk = (enemy.weaknesses || []).map(w => WEAKNESS_LABELS[w]?.short || w).join('');
  return `🛡${pips}${wk ? ` 弱:${wk}` : ''}`;
}

export function attackElementsFor(person, command, psiPower = null) {
  if (command?.type === 'psi') {
    const race = person?.race || 'human';
    if (['synth', 'lumen', 'crystal'].includes(race)) return ['psi', 'shock'];
    if (['chitin', 'human'].includes(race) && psiPower?.type !== 'heal') return ['psi', 'blunt'];
    return ['psi'];
  }
  if (command?.type === 'skill') {
    return weaponSkillFor(person).elements;
  }
  const w = person?.gear?.武器 || 'none';
  return WEAPON_ELEMENTS[w] || ['blunt'];
}

export function applyShieldHit(enemy, elements = [], breakPower = 1, forceChip = 0) {
  if (!enemy || enemy.hp <= 0 || enemy.broken || !(enemy.shield > 0)) {
    return { hitWeakness: false, triggeredBreak: false, text: '' };
  }
  const hitWeakness = (enemy.weaknesses || []).some(w => elements.includes(w));
  const strip = hitWeakness ? Math.max(1, breakPower) : forceChip;
  if (strip <= 0) return { hitWeakness: false, triggeredBreak: false, text: '' };

  enemy.shield = Math.max(0, enemy.shield - strip);
  if (enemy.shield === 0) {
    enemy.broken = true;
    enemy.breakFresh = true;
    enemy.stun = Math.max(enemy.stun || 0, 1);
    return {
      hitWeakness,
      triggeredBreak: true,
      text: ' 💥擊碎護盾【BREAK 破防】（暈眩並持續至下回合承受傷害 ×1.5）！',
    };
  }
  return {
    hitWeakness,
    triggeredBreak: false,
    text: hitWeakness ? ` ✦命中弱點（護盾 −${strip}，剩 ${enemy.shield}）！` : ` （強行削弱護盾 −${strip}）`,
  };
}

export const FOLLOWUP_LINES = Object.freeze([
  '「還沒完呢，看我的！」',
  '「破綻那麼大，不補一下太沒禮貌了吧！」',
  '「順手買一送一！」',
  '「抓到節奏了，接招！」',
  '「這下看你往哪閃！」',
]);

export const COVER_LINES = Object.freeze([
  '「退後！這一下我來扛！」',
  '「小心側面——嘖，還好趕上了！」',
  '「別倒下啊，車錢你還沒分攤呢！」',
  '「躲我後面！」',
]);
