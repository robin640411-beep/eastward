// Multi-Layer Deep Exploration System (第 1 層表層入口 -> 第 2 層內部迴廊／夾層 -> 第 3 層封鎖核心)
// Covers Crashed Alien Spaceships, Alien Obsidian Citadels, Bio-Spire Domes, Warp Relays,
// Pre-War Fallout Bunkers, Flooded Subway Stations, Observatories, Crystal Parks, and Roadside Buildings.
import { ALIEN_VEHICLE_MODS, MAX_ALIEN_MODS } from './dual-combat.js';
import { CONSUMABLES } from './consumables-catalog.js';
import { XP_REWARDS } from './xp-boss-catalog.js';
import { appendMessage } from './automatic-journey.js';
import { partyLabel, heroShortName } from './storybook.js';

export const EXPLORATION_SITES = Object.freeze({
  crashed_ark: {
    id: 'crashed_ark',
    alien: true,
    exterior: 'sites/ext_crashed_ark.png',
    layer1Interior: 'sites/int_alien_corridor.png',
    layer2Interior: 'sites/int_alien_corridor.png',
    layer3Interior: 'sites/int_alien_core.png',
    enterButton: '踏入外星飛船艙門',
    layer2Button: '🔦 深入飛船中層艙廊 · 15 分鐘 · 1 體力',
    layer3Button: '🗝️ 開啟母艦反應核心（第 3 層）· 20 分鐘 · 2 體力',
    effect: 'signal',
  },
  alien_citadel: {
    id: 'alien_citadel',
    alien: true,
    exterior: 'sites/ext_alien_citadel.png',
    layer1Interior: 'sites/int_alien_sanctum.png',
    layer2Interior: 'sites/int_alien_corridor.png',
    layer3Interior: 'sites/int_alien_sanctum.png',
    enterButton: '走進異星光幕拱門',
    layer2Button: '🔦 踏上尖塔中層迴廊 · 15 分鐘 · 1 體力',
    layer3Button: '🗝️ 登上黑曜共鳴中樞（第 3 層）· 20 分鐘 · 2 體力',
    effect: 'glint',
  },
  bio_spire: {
    id: 'bio_spire',
    alien: true,
    exterior: 'sites/ext_bio_spire.png',
    layer1Interior: 'sites/int_bio_chamber.png',
    layer2Interior: 'sites/int_bio_chamber.png',
    layer3Interior: 'sites/int_alien_core.png',
    enterButton: '穿過感應生物膜門',
    layer2Button: '🔦 鑽入下層菌脈培養室 · 15 分鐘 · 1 體力',
    layer3Button: '🗝️ 進入母株孵化核心（第 3 層）· 20 分鐘 · 2 體力',
    effect: 'spores',
  },
  warp_relay: {
    id: 'warp_relay',
    alien: true,
    exterior: 'sites/ext_warp_relay.png',
    layer1Interior: 'sites/int_alien_sanctum.png',
    layer2Interior: 'sites/int_alien_corridor.png',
    layer3Interior: 'sites/int_alien_core.png',
    enterButton: '走下信標基座大廳',
    layer2Button: '🔦 深入地底諧振迴廊 · 15 分鐘 · 1 體力',
    layer3Button: '🗝️ 踏入星軌折躍核心（第 3 層）· 20 分鐘 · 2 體力',
    effect: 'signal',
  },
  fallout_bunker: {
    id: 'fallout_bunker',
    alien: false,
    exterior: 'sites/ext_fallout_bunker.png',
    layer1Interior: 'sites/int_bunker_vault.png',
    layer2Interior: 'sites/int_bunker_vault.png',
    layer3Interior: 'sites/int_bunker_vault.png',
    enterButton: '拉開掩體防爆門進入',
    layer2Button: '🔦 走下掩體 B2 生活區 · 15 分鐘 · 1 體力',
    layer3Button: '🗝️ 轉開 B3 最高機密金庫（第 3 層）· 20 分鐘 · 2 體力',
    effect: 'motes',
  },
  sunken_subway: {
    id: 'sunken_subway',
    alien: false,
    exterior: 'sites/ext_sunken_subway.png',
    layer1Interior: 'sites/int_subway_tunnel.png',
    layer2Interior: 'sites/int_subway_tunnel.png',
    layer3Interior: 'sites/int_bunker_vault.png',
    enterButton: '順著地鐵階梯往下走',
    layer2Button: '🔦 沿著地下月台往軌道深處走 · 15 分鐘 · 1 體力',
    layer3Button: '🗝️ 進入封存末班車與機房（第 3 層）· 20 分鐘 · 2 體力',
    effect: 'drip',
  },
  observatory: {
    id: 'observatory',
    alien: false,
    exterior: 'sites/ext_observatory.png',
    layer1Interior: 'sites/int_observatory_hall.png',
    layer2Interior: 'sites/int_bunker_vault.png',
    layer3Interior: 'sites/int_alien_sanctum.png',
    enterButton: '推開觀測站圓頂門',
    layer2Button: '🔦 下樓查看深空解碼機房 · 15 分鐘 · 1 體力',
    layer3Button: '🗝️ 打開地底第一類接觸密室（第 3 層）· 20 分鐘 · 2 體力',
    effect: 'signal',
  },
  amusement_ruin: {
    id: 'amusement_ruin',
    alien: true,
    exterior: 'sites/ext_amusement_ruin.png',
    layer1Interior: 'sites/int_crystal_palace.png',
    layer2Interior: 'sites/int_crystal_palace.png',
    layer3Interior: 'sites/int_alien_core.png',
    enterButton: '走進水晶封存的樂園拱門',
    layer2Button: '🔦 穿過鏡宮往地下設施走 · 15 分鐘 · 1 體力',
    layer3Button: '🗝️ 觸及摩天輪地底記憶母晶（第 3 層）· 20 分鐘 · 2 體力',
    effect: 'glint',
  },
});

const DEFAULT_SITE = {
  id: 'standard',
  alien: false,
  exterior: null,
  layer1Interior: null,
  layer2Interior: null,
  layer3Interior: null,
  enterButton: '下車進入建築',
  layer2Button: '🔦 往建築深處走（第 2 層）· 15 分鐘 · 1 體力',
  layer3Button: '🗝️ 推開最深處的封鎖暗門（第 3 層）· 20 分鐘 · 2 體力',
  effect: 'motes',
};

export function activeSiteKind(state) {
  if (!state) return null;
  const cur = state.current?.siteKind || state.current?.event?.siteKind;
  if (cur && EXPLORATION_SITES[cur]) return cur;
  const bFrame = state.frames?.at(-1);
  if (bFrame?.kind === 'building') {
    const pk = bFrame.siteKind || bFrame.parent?.event?.siteKind;
    if (pk && EXPLORATION_SITES[pk]) return pk;
  }
  return null;
}

export function siteDescriptor(state) {
  const k = activeSiteKind(state);
  return (k && EXPLORATION_SITES[k]) || DEFAULT_SITE;
}

export function currentExplorationDepth(state) {
  const bFrame = state?.frames?.at(-1);
  if (bFrame?.kind === 'building') return bFrame.depth || 2;
  if (state?.current?.inside) return 1;
  return 0;
}

export function siteExteriorImage(current) {
  const k = current?.siteKind || current?.event?.siteKind;
  return k && EXPLORATION_SITES[k] ? EXPLORATION_SITES[k].exterior : null;
}

export function siteInteriorImage(state) {
  const k = activeSiteKind(state);
  if (!k || !EXPLORATION_SITES[k]) return null;
  const spec = EXPLORATION_SITES[k];
  const depth = currentExplorationDepth(state);
  if (depth >= 3) return spec.layer3Interior || spec.layer2Interior;
  if (depth === 2) return spec.layer2Interior || spec.layer1Interior;
  return spec.layer1Interior;
}

const DEEP_QUIPS = [
  '（說真的，看到外星飛船或黑漆漆的地下室沒鎖就往最裡面鑽，這種好奇心連我都替他們捏把汗。）',
  '（十年前大家都在往外逃，十年後只有這群人打著手電筒往最深處摸進去。）',
  '（我原本只想寫一段平淡的路邊停靠，誰知道他們硬是把一棟建築翻得像考古現場一樣徹底。）',
  '（手電筒光束晃過去的時候，連正在寫這頁故事的我都不自覺屏住了呼吸。）',
];

const COMPANION_DEEP_WHISPERS = [
  ['壓低聲音環顧四周：「聽見了嗎？牆壁裡好像還有能量在流動……跟緊一點。」'],
  ['用手電筒照向腳邊：「這裡的灰塵十年沒人踩過了，我們大概是災變後第一批走進來的人。」'],
  ['輕輕碰了碰冰冷的艙壁：「這種材質根本不是地球工藝，真虧我們敢一路走到這裡。」'],
  ['小聲提醒：「先記住來時的轉角，要是有什麼不對勁，我們拿了東西就立刻撤。」'],
];

const LAYER2_SCENARIOS = {
  crashed_ark: [
    {
      title: '中層無重力標本迴廊',
      text: '穿過氣密虹膜門後，{party}踏進外星飛船的中層肋骨長廊。這裡的人工重力時強時弱，幾枚半透明的異星儲存膠囊正靜靜漂浮在半空中。',
      specialist: { jobs: ['researcher', 'hacker', 'engineer'], label: '✦ 專長解碼：安全卸下懸浮儲存膠囊', reward: 'equip_and_scrap', result: '憑藉專業知識精準解除力場鎖，將裡頭完好的高階裝備與異星零件穩穩收進背包！' },
      options: [
        { id: 'net_pod', label: '抓準漂浮軌跡撈取膠囊', stat: 'speed', diff: 48, win: 'supplies_scrap', lose: 'scrap_only', text: '{party}伸手去撈擦過頭頂的發光膠囊。' },
        { id: 'siphon_cell', label: '抽取走廊壁龕的備用燃料電池', free: 'fuel_4', text: '{party}將轉接管插進飛船能量槽，順利轉換出四點高純度燃料。' },
      ],
    },
    {
      title: '外星乘員休眠艙段',
      text: '飛船第二層整齊排列著數十具早已排空的銀紫色休眠艙，唯獨角落一具維修櫃閃著柔和琥珀光，旁邊的全息日誌仍在循環播放降臨當天的航行軌跡。',
      specialist: { jobs: ['locksmith', 'scavenger', 'mechanic', 'electrician', 'hacker'], label: '✦ 專長拆解：無損打開異星維修櫃', reward: 'consumable_and_scrap', result: '三兩下摸清異星卡榫與電磁鎖結構，櫃門滑開，露出保存完好的補給與合金板！' },
      options: [
        { id: 'watch_holo', label: '完整看完航行日誌並取走備品', free: 'history_scrap', text: '全息影像顯示這艘船並非戰艦，而是當年負責採集地球生態樣本的方舟分艦。' },
        { id: 'pry_locker', label: '用力撬開卡住的儲物格', stat: 'attack', diff: 48, win: 'equip_only', lose: 'minor_shock', text: '{party}架起撬棍試圖打開半開的異星儲物格。' },
      ],
    },
  ],
  alien_citadel: [
    {
      title: '中層折光稜鏡迴廊',
      text: '沿著無聲浮空階梯來到尖塔第 2 層，四周黑曜石牆面如鏡子般映出無數個{party}的倒影，中央石台擺著三枚正在共鳴的琥珀音叉。',
      specialist: { jobs: ['historian', 'researcher', 'performer'], label: '✦ 專長調律：依諧振頻率敲響音叉', reward: 'party_esp_and_gear', result: '清脆的泛音在塔內層層迴盪，全隊精神力瞬間充盈，暗格也隨之滑開！' },
      options: [
        { id: 'sync_mind', label: '閉目順著共鳴調整呼吸', stat: 'psyche', diff: 46, win: 'party_heal_history', lose: 'scrap_only', text: '溫潤的音波拂過腦海，連日趕路的緊繃感消散大半。' },
        { id: 'gather_dust', label: '收集石台邊緣凝結的星塵結晶', free: 'scrap_4', text: '{party}小心翼翼把高價值的星塵結晶掃進袋子裡。' },
      ],
    },
  ],
  bio_spire: [
    {
      title: '下層螢光菌脈溫室',
      text: '順著螺旋坡道走進穹頂下層，巨大的透明培養柱裡漂浮著發光水母狀孢子體，空氣溫暖濕潤，地面流淌著清澈的營養泉液。',
      specialist: { jobs: ['medic', 'chemist', 'researcher'], label: '✦ 專長提煉：萃取高純度異星活性藥劑', reward: 'meds_and_consumable', result: '熟練分離出最溫和的再生酵素，一口氣裝滿急救藥與能量補給！' },
      options: [
        { id: 'bottle_dew', label: '裝取培養槽溢出的再生凝露', free: 'med_2', text: '{party}用空瓶接滿兩份清涼發光的醫療凝露。' },
        { id: 'reach_pod', label: '伸手取出花苞包裹的金屬匣', stat: 'speed', diff: 48, win: 'equip_only', lose: 'minor_shock', text: '{party}趁巨大螢光花瓣舒張的瞬間探手進去。' },
      ],
    },
  ],
  warp_relay: [
    {
      title: '地底空間諧振迴廊',
      text: '信標殿地底第 2 層佈滿懸浮導電環，每走一步腳下都會泛起水波般的藍光，牆邊整齊插著一排尚未耗盡的外星電漿電容。',
      specialist: { jobs: ['electrician', 'engineer', 'hacker'], label: '✦ 專長引流：安全卸下滿載電漿電容', reward: 'fuel_and_scrap', result: '精準切斷迴路負載，將異星電容完美轉化為車體結構焊補能量與精密零件！' },
      options: [
        { id: 'pull_cap', label: '戴上手套拔出兩枚穩定電容', stat: 'defense', diff: 48, win: 'fuel_and_scrap', lose: 'scrap_only', text: '伴隨著清脆的洩壓聲，電容順利脫離插槽。' },
        { id: 'read_glyph', label: '拓印牆上的星門座標碑文', free: 'history_scrap', text: '碑文記載著東方盡頭那座主星門的古老編號。' },
      ],
    },
  ],
  fallout_bunker: [
    {
      title: '掩體 B2 戰備生活區',
      text: '走下厚重的混凝土地下階梯，B2 層的空氣意外乾燥。長桌上還擺著吃到一半的罐頭與西洋棋盤，牆邊則是鎖著的軍需配給室。',
      specialist: { jobs: ['locksmith', 'soldier', 'scavenger'], label: '✦ 專長開鎖：打開軍需配給室鐵門', reward: 'equip_and_consumable', result: '咔噠一聲轉開轉盤鎖，配給架上的口糧與裝備原封不動地躺在眼前！' },
      options: [
        { id: 'pantry', label: '清點生活區儲藏櫃的乾糧與藥品', free: 'consumable_and_med', text: '{party}翻出保存良好的真空口糧與急救包！' },
        { id: 'radio_desk', label: '翻閱值班軍官留下的手寫值勤簿', free: 'history_scrap', text: '值勤簿最後一頁寫著十年前各地避難所失聯前的最後通話紀錄。' },
      ],
    },
  ],
  sunken_subway: [
    {
      title: '幽暗地下月台與軌道層',
      text: '手電筒光束刺破地下月台的黑暗，一列十年前未能發車的不鏽鋼地鐵靜靜停在軌道上，第三節車廂裡隱約反射著金屬箱的光澤。',
      specialist: { jobs: ['locksmith', 'mechanic', 'courier'], label: '✦ 專長破門：拉開地鐵駕駛室與押運櫃', reward: 'equip_and_scrap', result: '熟門熟路釋放車門氣壓閥，在列車長室裡發現一整套完好裝備與零件！' },
      options: [
        { id: 'search_car', label: '走進車廂搜尋遺落的行囊與補給', free: 'supplies_scrap', text: '{party}在座椅行李架上清出不少實用的旅行物資。' },
        { id: 'ads_wall', label: '細讀月台燈箱上貼滿的災變剪報', free: 'history_scrap', text: '泛黃海報與留言拼湊出當年人們撤往東方的路線。' },
      ],
    },
  ],
  observatory: [
    {
      title: '地下深空訊號解碼室',
      text: '圓頂下方的地下機房堆滿磁帶盤與星圖穿孔卡，一台老式綠光螢幕居然靠著地熱電池維持待機，上面閃爍著一串來自木星軌道外的訊號。',
      specialist: { jobs: ['hacker', 'researcher', 'historian'], label: '✦ 專長破譯：解讀深空第一類接觸原始碼', reward: 'history_and_gear', result: '螢幕跳出被封存的真相檔案，同時自動彈出了機櫃底部的精密防護裝備！' },
      options: [
        { id: 'print_log', label: '列印觀測站最後一晚的紀錄紙帶', free: 'history_scrap', text: '紙帶記錄著外星船團降臨前三個月，天文學家們發現的異常引力波。' },
        { id: 'spare_parts', label: '搜集機房備品櫃的精密零件與耗材', free: 'fuel_4', text: '{party}將備用電容模組與車用強化金屬件收進背包。' },
      ],
    },
  ],
  amusement_ruin: [
    {
      title: '紫晶折射鏡宮地下道',
      text: '穿過被琥珀水晶半封的旋轉木馬後，{party}順著員工通道走進地下維修廊。牆上的水晶像錄影帶一樣，反覆映出十年前小丑遞氣球給孩子的畫面。',
      specialist: { jobs: ['performer', 'diplomat', 'medic'], label: '✦ 專長安撫：順著殘影指引打開員工保險箱', reward: 'consumable_and_gear', result: '看懂了殘影裡園長比出的手勢密碼，順利打開地底紀念金庫！' },
      options: [
        { id: 'vending_vault', label: '搬開碎晶清點地下倉庫的飲料與補給', free: 'consumable_and_med', text: '地下恆溫庫裡竟然還留著整箱沒壞的能量飲與急救盒！' },
        { id: 'crystal_shard', label: '拾取自然剝落的共鳴紫晶與園方日誌', free: 'history_scrap', text: '{party}收好閃亮的紫晶碎片，並讀完了樂園最後一天的廣播稿。' },
      ],
    },
  ],
};

// Layer 3 Core Mysteries: the deepest truth & highest non-combat reward at the bottom of a site!
const LAYER3_CORE_SCENARIOS = {
  crashed_ark: {
    title: '最深處 · 母艦反重力反應中樞',
    text: '推開最後一道厚重的虹膜閘門，眼前豁然開朗——一顆金青交織的反重力核心正懸浮在球形大廳中央，四周環繞著外星科技結晶與尚未拆封的艦載模組！',
    specialist: { jobs: ['mechanic', 'engineer', 'hacker', 'researcher'], label: '✦ 核心拆裝：安全卸下母艦外星黑科技模組', reward: 'alien_mod_jackpot' },
    options: [
      { id: 'core_attune', label: '啟動中樞轉換台提取外星武裝與能源', reward: 'alien_or_gear_plus_xp' },
      { id: 'core_archive', label: '下載母艦核心資料庫的「東方樂園」座標檔案', reward: 'lore_xp_jackpot' },
    ],
  },
  alien_citadel: {
    title: '最深處 · 黑曜尖塔星門聖所',
    text: '升降光梯停在尖塔最頂端的無重力聖所，一道直通雲霄的光柱中央漂浮著古老的異星遺物匣，低沉和弦聲讓每個人的超能力與感官都清晰到了極點。',
    specialist: { jobs: ['researcher', 'historian', 'diplomat'], label: '✦ 聖所共鳴：解開異星符文封印迎取秘寶', reward: 'alien_or_gear_plus_xp' },
    options: [
      { id: 'sanctum_gift', label: '伸手接下光柱中懸浮的異星遺物', reward: 'gear_and_full_esp' },
      { id: 'sanctum_truth', label: '凝視光柱中心記錄的十年佔領真相', reward: 'lore_xp_jackpot' },
    ],
  },
  bio_spire: {
    title: '最深處 · 螢光母株生命泉心',
    text: '穹頂最底層是一座靜謐如夢境的地下湖，巨大的發光母株將根系浸在甘泉裡，水面漂浮著散發金色微光的生命果實與前代探險家遺留的防水裝備箱。',
    specialist: { jobs: ['medic', 'chemist', 'hunter'], label: '✦ 生命採集：完美採收母株甘露與遺留裝備', reward: 'full_party_restore_and_gear' },
    options: [
      { id: 'drink_spring', label: '飲用清澈甘泉並打撈防水裝備箱', reward: 'full_party_restore_and_gear' },
      { id: 'record_eco', label: '採集母株樣本並記錄外星淨化生態真相', reward: 'lore_xp_jackpot' },
    ],
  },
  warp_relay: {
    title: '最深處 · 星軌折躍控制核心',
    text: '地底最深處的控制室裡，微縮星圖正投射出整片大陸的公路網，控制台插槽上嵌著一枚閃爍紫電的外星車載增幅核心！',
    specialist: { jobs: ['electrician', 'mechanic', 'engineer', 'hacker'], label: '✦ 精密拔除：將外星增幅核心改裝為車載黑科技', reward: 'alien_mod_jackpot' },
    options: [
      { id: 'take_relay_mod', label: '解除鎖定取下控制台核心與高階裝備', reward: 'alien_or_gear_plus_xp' },
      { id: 'read_east_map', label: '讀取星軌網路中關於東方終點的完整紀錄', reward: 'lore_xp_jackpot' },
    ],
  },
  fallout_bunker: {
    title: '最深處 · B3 最高機密地下電台金庫',
    text: '轉開沉重的圓形金庫門，裡面是一間時間停滯在十年前的秘密指揮電台！桌上擺著未發出的最後通電稿，防潮槍櫃裡則鎖著精良的戰前特種裝備與軍用補給。',
    specialist: { jobs: ['locksmith', 'soldier', 'demolition', 'hacker'], label: '✦ 專長開啟：無損打開特種軍械櫃與機密保險箱', reward: 'gear_fuel_consumable_xp' },
    options: [
      { id: 'open_armory', label: '用現場鑰匙打開戰備補給櫃與軍械箱', reward: 'gear_fuel_consumable_xp' },
      { id: 'broadcast_log', label: '播放秘密電台最後一捲錄音並收好備用物資', reward: 'lore_xp_jackpot' },
    ],
  },
  sunken_subway: {
    title: '最深處 · 封存專列與地下配電秘庫',
    text: '穿過積水隧道盡頭的檢修門，竟然停著一節當年專門運送科研器材的裝甲專列！車廂密封完好，裡頭整齊碼放著高強度裝甲板材與特製裝備箱。',
    specialist: { jobs: ['mechanic', 'locksmith', 'scavenger', 'courier'], label: '✦ 專長開廂：開啟裝甲專列密封貨艙', reward: 'gear_fuel_consumable_xp' },
    options: [
      { id: 'claim_cargo', label: '搬開鉛封清點專列裡的裝備與板材', reward: 'gear_fuel_consumable_xp' },
      { id: 'read_manifest', label: '翻閱押車日誌揭開當年東遷專列的秘密', reward: 'lore_xp_jackpot' },
    ],
  },
  observatory: {
    title: '最深處 · 地底深空接觸密室',
    text: '暗門後的恆溫密室裡，保存著十年前人類天文學家與外星先遣訊號第一次對話的完整譯本，以及一只用來保護觀測員的特製防護裝備箱！',
    specialist: { jobs: ['researcher', 'historian', 'hacker'], label: '✦ 完整解讀：破譯接觸譯本並開啟防護裝備箱', reward: 'lore_xp_jackpot' },
    options: [
      { id: 'take_astro_gear', label: '取出觀測員特製裝備與高能電池', reward: 'gear_fuel_consumable_xp' },
      { id: 'study_contact', label: '細讀第一次接觸譯本，理解東方樂園的由來', reward: 'lore_xp_jackpot' },
    ],
  },
  amusement_ruin: {
    title: '最深處 · 摩天輪地底記憶母晶室',
    text: '在樂園地底最深處，一顆溫暖如夕陽的巨大琥珀母晶包裹著舊時代的音樂盒，叮咚旋律迴盪在洞窟裡，母晶下方散落著晶化淬鍊出的奇異裝備與補給。',
    specialist: { jobs: ['performer', 'medic', 'diplomat', 'researcher'], label: '✦ 心靈共鳴：傾聽記憶母晶並領受結晶秘寶', reward: 'full_party_restore_and_gear' },
    options: [
      { id: 'gather_relic', label: '拾起母晶淬鍊出的裝備並讓全隊沐浴暖光', reward: 'full_party_restore_and_gear' },
      { id: 'listen_memory', label: '靜靜聽完音樂盒封存的舊世界記憶', reward: 'lore_xp_jackpot' },
    ],
  },
  standard: {
    title: '最深處 · 塵封的地下暗室',
    text: '移開後方的舊貨架後，{party}發現了一扇從未被外人注意到的地下室暗門！門後的小房間保存著原屋主在災變前夜精心藏好的保命行囊與手記。',
    specialist: { jobs: ['locksmith', 'scavenger', 'historian', 'scout'], label: '✦ 專長搜查：找出暗室夾層裡的全部私房珍藏', reward: 'gear_fuel_consumable_xp' },
    options: [
      { id: 'claim_stash', label: '清點屋主留下的裝備箱與備用補給', reward: 'gear_fuel_consumable_xp' },
      { id: 'read_diary', label: '讀完桌上的皮面日記並收下旅途盤纏', reward: 'lore_xp_jackpot' },
    ],
  },
};

const CORE_LORE_ENTRIES = [
  '【深層探索秘辛】從外星方舟分艦的航行日誌得知，所謂「佔領軍」其實只是自動化的拓荒工程網，而東方的異常綠洲正是十年前第一枚生態種子的甦醒地。',
  '【深層探索秘辛】地下掩體的最後通電記錄著：十年前並非所有城市都毀於戰火，有一支由科學家與平民組成的車隊成功穿過了東方封鎖線，並留下信標指引後來者。',
  '【深層探索秘辛】異星共鳴碑文顯示，地球人類與各族裔在接觸星門輻射後覺醒的 ESP 超能力，其實是開啟東方古老中樞的「活體鑰匙」。',
  '【深層探索秘辛】深空觀測站的譯本揭露：外星母艦早在降臨前十年就曾向地球發送過避險座標，而那個座標指向的正是公路盡頭的東方。',
];

export function powerSpecialist(game) {
  return game.alive().find(p => !p.asleep && ['electrician', 'mechanic', 'engineer'].includes(p.profession)) || null;
}

export function scoutDepthHint(game) {
  const scout = game.alive().find(p => !p.asleep && p.profession === 'scout');
  if (!scout) return '';
  const sk = activeSiteKind(game.s);
  const depth = currentExplorationDepth(game.s);
  if (depth === 1) {
    return sk && EXPLORATION_SITES[sk]?.alien
      ? `（偵察直覺 · ${scout.name}貼著艙壁傾聽：「裡面沒有伏兵，但下層有很強的異星能源反應！」）`
      : `（偵察直覺 · ${scout.name}打量腳印：「灰塵很厚沒人來過，往裡面走應該能翻到好東西。」）`;
  }
  if (depth === 2) {
    return `（偵察直覺 · ${scout.name}指著最裡面的封鎖門：「門後就是整座設施的核心了，沒有殺氣，值得進去一看！」）`;
  }
  return '';
}

function grantConsumable(s, id, count = 1) {
  if (!CONSUMABLES[id]) return '';
  s.consumables ??= {};
  s.consumables[id] = (s.consumables[id] || 0) + count;
  return `${CONSUMABLES[id].name} ×${count}`;
}

function applyLayer2Reward(game, code, ITEMS) {
  const s = game.s;
  const cids = Object.keys(CONSUMABLES);
  const pickCons = () => cids[Math.abs((game.roll(cids.length) || 1) - 1) % cids.length];
  if (code === 'equip_and_scrap') {
    const eq = game.oracle('equipment').value;
    if (ITEMS[eq]) s.inventory.push(eq);
    game.add('scrap', 3);
    return `獲得裝備【${ITEMS[eq]?.name || '精良裝備'}】與 3 信用點！`;
  }
  if (code === 'consumable_and_scrap') {
    const cName = grantConsumable(s, pickCons(), 1);
    game.add('scrap', 3);
    return `獲得補給【${cName}】與 3 信用點！`;
  }
  if (code === 'party_esp_and_gear') {
    for (const p of game.alive()) p.esp = Math.min(p.maxEsp, p.esp + 6);
    const eq = game.oracle('equipment').value;
    if (ITEMS[eq]) s.inventory.push(eq);
    return `全隊恢復 6 點 ESP，並取得【${ITEMS[eq]?.name || '秘藏裝備'}】！`;
  }
  if (code === 'meds_and_consumable') {
    game.add('medicine', 2);
    const cName = grantConsumable(s, pickCons(), 1);
    return `獲得 2 份急救藥品與【${cName}】！`;
  }
  if (code === 'fuel_and_scrap') {
    s.vehicle.hp = Math.min(s.vehicle.maxHp, s.vehicle.hp + 6);
    game.add('scrap', 5);
    return '修復 6 點車況並兌入 5 信用點！';
  }
  if (code === 'equip_and_consumable' || code === 'consumable_and_gear') {
    const eq = game.oracle('equipment').value;
    if (ITEMS[eq]) s.inventory.push(eq);
    const cName = grantConsumable(s, pickCons(), 1);
    return `取得【${ITEMS[eq]?.name || '裝備'}】與【${cName}】！`;
  }
  if (code === 'history_and_gear') {
    const eq = game.oracle('equipment').value;
    if (ITEMS[eq]) s.inventory.push(eq);
    const lore = CORE_LORE_ENTRIES[Math.abs((game.roll(CORE_LORE_ENTRIES.length) || 1) - 1) % CORE_LORE_ENTRIES.length];
    if (!s.history.includes(lore)) s.history.push(lore);
    return `破譯珍貴歷史檔案，並取得【${ITEMS[eq]?.name || '裝備'}】！`;
  }
  if (code === 'supplies_scrap') {
    game.add('scrap', 4);
    const cName = grantConsumable(s, 'energy_gel', 1);
    return `清出 4 信用點與【${cName}】。`;
  }
  if (code === 'fuel_4') {
    game.add('scrap', 4);
    s.vehicle.hp = Math.min(s.vehicle.maxHp, s.vehicle.hp + 4);
    return '順利取得 4 信用點，並補強 4 點車況。';
  }
  if (code === 'history_scrap') {
    game.add('scrap', 2);
    const h = game.oracle('world_history')?.value;
    if (h && !s.history.includes(h)) s.history.push(h);
    return '記錄下珍貴的舊日線索，並進帳 2 信用點。';
  }
  if (code === 'equip_only') {
    const eq = game.oracle('equipment').value;
    if (ITEMS[eq]) s.inventory.push(eq);
    return `成功取出【${ITEMS[eq]?.name || '裝備'}】！`;
  }
  if (code === 'minor_shock') {
    const a = game.actor();
    if (a) a.hp = Math.max(1, a.hp - 2);
    game.add('scrap', 2);
    return '被殘留靜電電了一下（生命 −2），不過還是摸出了 2 信用點。';
  }
  if (code === 'party_heal_history') {
    for (const p of game.alive()) p.hp = Math.min(p.maxHp, p.hp + 5);
    const h = game.oracle('world_history')?.value;
    if (h && !s.history.includes(h)) s.history.push(h);
    return '全隊恢復 5 點生命，腦海裡也多了一段古老記憶。';
  }
  if (code === 'scrap_4') {
    game.add('scrap', 4);
    return '收穫 4 信用點！';
  }
  if (code === 'med_2') {
    game.add('medicine', 2);
    return '裝滿 2 份醫療藥品！';
  }
  if (code === 'consumable_and_med') {
    game.add('medicine', 1);
    const cName = grantConsumable(s, pickCons(), 1);
    return `找到 1 份藥品與【${cName}】！`;
  }
  game.add('scrap', 2);
  return '搜出 2 信用點。';
}

function applyCoreReward(game, code, ITEMS) {
  const s = game.s;
  const km = s.totalKm || s.route?.totalKm || 1000;
  const xpGain = km >= 3000 ? 16 : 0;
  const parts = [];

  if (code === 'alien_mod_jackpot' || code === 'alien_or_gear_plus_xp') {
    s.vehicle.alienMods ??= [];
    const unowned = Object.keys(ALIEN_VEHICLE_MODS).filter(k => !s.vehicle.alienMods.includes(k));
    if (unowned.length && s.vehicle.alienMods.length < MAX_ALIEN_MODS && (code === 'alien_mod_jackpot' || game.roll() <= 65)) {
      const modId = unowned[Math.abs((game.roll(unowned.length) || 1) - 1) % unowned.length];
      s.vehicle.alienMods.push(modId);
      parts.push(`✦ 擄獲外星黑科技車載外掛【${ALIEN_VEHICLE_MODS[modId].name}】`);
    } else {
      const eq = game.oracle('equipment').value;
      if (ITEMS[eq]) {
        s.inventory.push(eq);
        parts.push(`取得高階裝備【${ITEMS[eq].name}】`);
      }
    }
    game.add('scrap', 5);
    s.vehicle.hp = Math.min(s.vehicle.maxHp, s.vehicle.hp + 6);
    parts.push('信用點 +5、車況修復 +6');
  } else if (code === 'gear_and_full_esp') {
    const eq = game.oracle('equipment').value;
    if (ITEMS[eq]) {
      s.inventory.push(eq);
      parts.push(`取得秘藏裝備【${ITEMS[eq].name}】`);
    }
    for (const p of game.alive()) p.esp = p.maxEsp;
    parts.push('全隊 ESP 完全充滿');
  } else if (code === 'full_party_restore_and_gear') {
    for (const p of game.alive()) {
      p.hp = p.maxHp;
      p.st = Math.min(p.maxSt, p.st + 6);
      p.esp = Math.min(p.maxEsp, p.esp + 6);
    }
    const eq = game.oracle('equipment').value;
    if (ITEMS[eq]) s.inventory.push(eq);
    parts.push(`全隊生命全滿、體力與精神大幅恢復，並獲得【${ITEMS[eq]?.name || '秘寶'}】`);
  } else if (code === 'gear_fuel_consumable_xp') {
    const eq = game.oracle('equipment').value;
    if (ITEMS[eq]) s.inventory.push(eq);
    game.add('scrap', 5);
    s.vehicle.hp = Math.min(s.vehicle.maxHp, s.vehicle.hp + 6);
    const cName = grantConsumable(s, 'stew_can', 1);
    parts.push(`獲得【${ITEMS[eq]?.name || '精良裝備'}】、${cName}、車況修復 +6、信用點 +5`);
  } else {
    // lore_xp_jackpot
    const lore = CORE_LORE_ENTRIES[Math.abs((game.roll(CORE_LORE_ENTRIES.length) || 1) - 1) % CORE_LORE_ENTRIES.length];
    if (!s.history.includes(lore)) s.history.push(lore);
    game.add('scrap', 4);
    game.add('medicine', 1);
    const cName = grantConsumable(s, 'psi_tonic', 1);
    parts.push(`揭開一段深層世界秘辛（已記入旅途手記）、獲得 ${cName}、藥品 +1、信用點 +4`);
  }

  if (xpGain > 0 && typeof game.grantPartyXp === 'function') {
    game.grantPartyXp(xpGain + (code === 'lore_xp_jackpot' ? 6 : 0), '深層核心探索');
    parts.push(`探索經驗 +${xpGain + (code === 'lore_xp_jackpot' ? 6 : 0)}`);
  }
  return parts.join(' · ') + '！';
}

export function installDeepExploration(Game, { ITEMS, display, clone }) {
  // Enhance enterBuilding with site-appropriate flavor & Scout sixth-sense hint
  const origEnter = Game.prototype.enterBuilding;
  Game.prototype.enterBuilding = function () {
    const c = this.s.current;
    const sk = c?.event?.siteKind;
    const ok = origEnter.call(this);
    if (ok && this.s.current && !this.s.battle) {
      if (sk) this.s.current.siteKind = sk;
      const hint = scoutDepthHint(this);
      if (hint) this.s.notice = (this.s.notice ? this.s.notice + '\n' : '') + hint;
    }
    return ok;
  };

  // Upgrade exploreBuilding (Layer 1 -> Layer 2)
  const origExplore = Game.prototype.exploreBuilding;
  Game.prototype.exploreBuilding = function () {
    const c = this.s.current;
    if (this.s.mode !== 'event' || !c?.inside || c.explored || c.event.options?.length) return false;
    const sk = c.siteKind || c.event?.siteKind || null;
    const realStop = (this.s.stop || 0) > 0;
    const actor = this.actor();
    if (realStop && actor) {
      if (actor.st < 1) {
        this.tell(`${display(actor)}體力已經見底，沒力氣再往深處摸索了。`);
        return false;
      }
      actor.st = Math.max(0, actor.st - 1);
      this.s.minutes += 15;
    }

    if (sk && LAYER2_SCENARIOS[sk]) {
      c.explored = true;
      const pool = LAYER2_SCENARIOS[sk];
      const sc = pool[Math.abs((this.roll(pool.length) || 1) - 1) % pool.length];
      const placeTitle = c.place?.name || c.event?.title || '未知構造體';
      const parentCopy = clone(c);
      this.s.frames.push({
        kind: 'building',
        depth: 2,
        siteKind: sk,
        powerLit: false,
        coreExplored: false,
        count: 1,
        scene: this.buildingScene(c.event),
        parent: parentCopy,
      });

      const opts = [];
      const specAlly = sc.specialist && this.alive().find(p => !p.asleep && sc.specialist.jobs.includes(p.profession));
      if (specAlly) {
        opts.push({
          id: 'deep2_spec',
          label: `${specAlly.name} · ${sc.specialist.label}`,
          requires: [],
          effects: [],
          deepMeta: { kind: 'layer2_spec', reward: sc.specialist.reward, result: sc.specialist.result, specialistName: display(specAlly) },
        });
      }
      for (const o of sc.options) {
        opts.push({
          id: 'deep2_' + o.id,
          label: o.label,
          requires: [],
          effects: [],
          deepMeta: { kind: 'layer2_opt', ...o },
        });
      }

      let body = sc.text.replaceAll('{party}', partyLabel(this.s)).replaceAll('{hero}', heroShortName(this.s));
      if (this.roll(100) <= 35) {
        body += '\n' + DEEP_QUIPS[Math.abs((this.roll(DEEP_QUIPS.length) || 1) - 1) % DEEP_QUIPS.length];
      }
      const evId = `deep2_${sk}_${this.s.serial}`;
      const evTitle = `${placeTitle} · ${sc.title}`;
      this.s.current = {
        instance: ++this.s.serial,
        siteKind: sk,
        deepLayer: 2,
        place: c.place ? { ...c.place, inherited: true } : null,
        event: {
          id: evId,
          title: evTitle,
          text: body,
          siteKind: sk,
          options: opts,
        },
        resolved: false,
        building: false,
        inside: true,
        frame: 'building',
      };
      this.s.notice = body;
      this.s.journeyFlow ??= {};
      this.s.journeyFlow.sceneKey = [this.s.stop, this.s.current.instance, evId, true].join(':');
      this.s.journeyFlow.notice = body;
      appendMessage(this.s, evTitle, body, null, 'event');
      this.maybeAppendDeepWhisper();
      return true;
    }

    // Standard building Layer 2: uses classic building-events.json + sets depth: 2 so Layer 3 Core is unlocked afterward!
    const ok = origExplore.call(this);
    if (ok) {
      const f = this.s.frames.at(-1);
      if (f?.kind === 'building') {
        f.depth = 2;
        f.powerLit = false;
        f.coreExplored = false;
      }
    }
    return ok;
  };

  Game.prototype.maybeAppendDeepWhisper = function () {
    const companions = this.alive().filter(p => p.id !== this.s.protagonistId && !p.asleep);
    if (companions.length && this.roll(100) <= 55) {
      const speaker = companions[Math.abs((this.roll(companions.length) || 1) - 1) % companions.length];
      const line = COMPANION_DEEP_WHISPERS[Math.abs((this.roll(COMPANION_DEEP_WHISPERS.length) || 1) - 1) % COMPANION_DEEP_WHISPERS.length][0];
      appendMessage(this.s, display(speaker), line, speaker.id, 'party');
    }
  };

  // Electrician / Mechanic / Engineer: wire up backup power to illuminate dark interior!
  Game.prototype.restoreSitePower = function () {
    const bFrame = this.s.frames?.at(-1);
    const tech = powerSpecialist(this);
    if (this.s.mode !== 'event' || bFrame?.kind !== 'building' || bFrame.powerLit || !tech) return false;
    bFrame.powerLit = true;
    this.s.minutes += 5;
    this.add('scrap', 1);
    if ((this.s.totalKm || 1000) >= 3000 && typeof this.grantPartyXp === 'function') {
      this.grantPartyXp(5, '修復深層照明');
    }
    const alien = !!(bFrame.siteKind && EXPLORATION_SITES[bFrame.siteKind]?.alien);
    const msg = alien
      ? `${display(tech)}跨接了艙壁旁的異星能量導管——嗡的一聲，整座深層艙室亮起了清澈的幽藍照明光帶，暗處細節一覽無遺（順手取得 1 信用點，深層檢定大幅提升）！`
      : `${display(tech)}打開配電箱接通備用迴路——啪嚓一聲，天花板的日光燈管閃了兩下後重新亮起，驅散了整層樓的陰暗（順手取得 1 信用點，深層檢定大幅提升）！`;
    this.log('接通深層照明', msg);
    this.s.notice = msg;
    appendMessage(this.s, '深層照明恢復', msg, tech.id, 'party');
    return true;
  };

  // Layer 2 -> Layer 3 (The Core Truth / Deepest Chamber!)
  Game.prototype.exploreDeepCore = function () {
    const bFrame = this.s.frames?.at(-1);
    const c = this.s.current;
    if (this.s.mode !== 'event' || bFrame?.kind !== 'building' || (bFrame.depth || 2) >= 3 || bFrame.coreExplored) return false;
    if (c?.event?.options?.length || c?.dialogue) return false;
    const actor = this.actor();
    if (!actor || actor.st < 2) {
      this.tell('體力不足 2 點，無法強行推開最深處的封鎖門。');
      return false;
    }
    actor.st = Math.max(0, actor.st - 2);
    this.s.minutes += 20;
    bFrame.depth = 3;
    bFrame.coreExplored = true;

    const sk = bFrame.siteKind || activeSiteKind(this.s) || 'standard';
    const core = LAYER3_CORE_SCENARIOS[sk] || LAYER3_CORE_SCENARIOS.standard;
    const placeTitle = bFrame.parent?.place?.name || bFrame.parent?.event?.title || '廢墟深處';

    const opts = [];
    const specAlly = core.specialist && this.alive().find(p => !p.asleep && core.specialist.jobs.includes(p.profession));
    if (specAlly) {
      opts.push({
        id: 'deep3_spec',
        label: `${specAlly.name} · ${core.specialist.label}`,
        requires: [],
        effects: [],
        deepMeta: { kind: 'layer3_core', reward: core.specialist.reward, specialistName: display(specAlly) },
      });
    }
    for (const o of core.options) {
      opts.push({
        id: 'deep3_' + o.id,
        label: o.label,
        requires: [],
        effects: [],
        deepMeta: { kind: 'layer3_core', reward: o.reward },
      });
    }

    let body = core.text.replaceAll('{party}', partyLabel(this.s)).replaceAll('{hero}', heroShortName(this.s));
    if (this.roll(100) <= 40) {
      body += '\n' + DEEP_QUIPS[Math.abs((this.roll(DEEP_QUIPS.length) || 1) - 1) % DEEP_QUIPS.length];
    }
    const evId = `deep3_${sk}_${this.s.serial}`;
    const evTitle = `${placeTitle} · ${core.title}`;
    this.s.current = {
      instance: ++this.s.serial,
      siteKind: sk === 'standard' ? null : sk,
      deepLayer: 3,
      place: bFrame.parent?.place ? { ...bFrame.parent.place, inherited: true } : null,
      event: {
        id: evId,
        title: evTitle,
        text: body,
        siteKind: sk === 'standard' ? undefined : sk,
        options: opts,
      },
      resolved: false,
      building: false,
      inside: true,
      frame: 'building',
    };
    this.s.notice = body;
    this.s.journeyFlow ??= {};
    this.s.journeyFlow.sceneKey = [this.s.stop, this.s.current.instance, evId, true].join(':');
    this.s.journeyFlow.notice = body;
    appendMessage(this.s, evTitle, body, null, 'event');
    this.maybeAppendDeepWhisper();
    return true;
  };

  // Intercept custom deep2_* and deep3_* option choices seamlessly!
  const origChoose = Game.prototype.choose;
  Game.prototype.choose = function (id) {
    const c = this.s.current;
    const opt = c?.event?.options?.find(o => o.id === id);
    if (this.s.mode === 'event' && c && !c.building && opt?.deepMeta) {
      const m = opt.deepMeta;
      c.event.options = [];
      const bFrame = this.s.frames?.at(-1);
      const litBonus = bFrame?.powerLit ? 15 : 0;
      let summary = '';
      if (m.kind === 'layer2_spec') {
        const gainText = applyLayer2Reward(this, m.reward, ITEMS);
        summary = `${m.specialistName}${m.result}\n${gainText}`;
      } else if (m.kind === 'layer2_opt') {
        const lead = (m.text || '').replaceAll('{party}', partyLabel(this.s)).replaceAll('{hero}', heroShortName(this.s));
        if (m.free) {
          summary = `${lead}\n${applyLayer2Reward(this, m.free, ITEMS)}`;
        } else {
          const a = this.actor();
          const score = this.roll(100) + (a ? this.stat(a, m.stat || 'psyche') * 3 : 0) + litBonus;
          const won = score >= (m.diff || 48);
          summary = `${lead}\n${applyLayer2Reward(this, won ? m.win : m.lose, ITEMS)}`;
        }
      } else if (m.kind === 'layer3_core') {
        const prefix = m.specialistName ? `${m.specialistName}展現專業身手，完美解開了核心機關！` : `${partyLabel(this.s)}在最深處完成了探索！`;
        summary = `${prefix}\n${applyCoreReward(this, m.reward, ITEMS)}`;
      }
      const hint = bFrame?.depth === 2 && !bFrame.coreExplored ? scoutDepthHint(this) : '';
      if (hint) summary += '\n' + hint;
      this.log(c.event.title, summary);
      this.s.notice = summary;
      return true;
    }
    return origChoose.call(this, id);
  };
}
