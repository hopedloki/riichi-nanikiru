/**
 * yaku.js —— 和牌判断与役种（役）识别
 *
 * 给定一副 14 张的牌（以及若干游戏状态参数），判断是否和牌，并列出
 * 所有满足的役种及其番数，最终给出总番数。
 *
 * 役种分为两大类：
 *   1. 牌型役：仅由手牌组成决定（如断幺九、清一色、国士无双……）
 *   2. 状况役：由游戏过程/状态决定（如立直、自摸、海底摸月……），
 *      通过 options 参数传入。
 *
 * 由于同一副牌可能有多种拆法，本模块会枚举所有分解并取番数最高者，
 * 与真实计分「选择最有利解释」的规则一致。
 */

import { isSimple, isNumberTile, isHonor, isWind, isDragon } from './tiles.js';
import { decompose } from './agari.js';

// ============================== 常量 ==============================

/** 三元牌：白 31、發 32、中 33 */
const DRAGONS = [31, 32, 33];
/** 风牌：东 27、南 28、西 29、北 30 */
const WINDS = [27, 28, 29, 30];
/** 绿一色可用牌：2索3索4索6索8索 + 發（19,20,21,23,25,32） */
const GREEN = [19, 20, 21, 23, 25, 32];

/** 役满所对应的番数（便于统一按番数累加） */
const YAKUMAN = 13;
/** 双倍役满 */
const DOUBLE_YAKUMAN = 26;

// ============================== 工具 ==============================

/**
 * 判断一手牌（计数数组）是否全部为「中张牌」（2~8）。
 */
function allSimple(counts) {
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0 && !isSimple(i)) return false;
  }
  return true;
}

/**
 * 判断一手牌是否全部为字牌。
 */
function allHonor(counts) {
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0 && !isHonor(i)) return false;
  }
  return true;
}

/**
 * 判断一手牌是否全部为幺九牌（1、9、字牌）。
 */
function allTerminalHonor(counts) {
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0 && isSimple(i)) return false;
  }
  return true;
}

/**
 * 判断一手牌是否全部为老头牌（1、9，无字牌）。
 */
function allTerminal(counts) {
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0 && !isNumberTile(i)) return false; // 有字牌
    if (counts[i] > 0 && isSimple(i)) return false;       // 有中张
  }
  return true;
}

/**
 * 判断一手牌是否全部为绿一色用牌。
 */
function allGreen(counts) {
  const greenSet = new Set(GREEN);
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0 && !greenSet.has(i)) return false;
  }
  return true;
}

/**
 * 统计一手牌涉及到的数牌花色数量（0~3）。
 */
function numberSuits(counts) {
  const suits = new Set();
  for (let i = 0; i < 27; i++) {
    if (counts[i] > 0) suits.add(Math.floor(i / 9));
  }
  return suits.size;
}

/**
 * 判断牌是否含字牌。
 */
function hasHonor(counts) {
  for (let i = 27; i < 34; i++) {
    if (counts[i] > 0) return true;
  }
  return false;
}

// ============================== 标准型役种判定 ==============================

/**
 * 对一副标准型（4 面子 + 1 雀头）分解计算所有役种。
 *
 * @param {number[]} counts 完整 14 张手牌计数
 * @param {object} decomp 分解结果 { pair, melds }
 * @param {object} opt 游戏状态参数
 * @returns {{ yaku: Array<{name:string,han:number,yakuman:boolean}>, han:number }}
 */
function evaluateStandard(counts, decomp, opt) {
  const yaku = [];
  const { pair, melds } = decomp;

  const seqs = melds.filter((m) => m.type === 'sequence').map((m) => m.tile);
  const trips = melds.filter((m) => m.type === 'triplet').map((m) => m.tile);
  const seqSet = new Set(seqs);
  const tripSet = new Set(trips);
  const menzen = !!opt.menzen;

  const add = (name, han, yakuman = false) => yaku.push({ name, han, yakuman });

  // ---------- 役牌（三元牌 / 自风 / 场风） ----------
  for (const t of trips) {
    if (t === 31) add('役牌·白', 1);
    if (t === 32) add('役牌·發', 1);
    if (t === 33) add('役牌·中', 1);
    if (opt.seatWind !== undefined && t === opt.seatWind) add('役牌·自风', 1);
    if (opt.roundWind !== undefined && t === opt.roundWind) add('役牌·场风', 1);
  }

  // ---------- 断幺九 ----------
  if (allSimple(counts)) add('断幺九', 1);

  // ---------- 平和（门清限定） ----------
  if (menzen && seqs.length === 4 && isValuelessPair(pair, opt)) {
    add('平和', 1);
  }

  // ---------- 一气通贯 ----------
  if (hasIttsu(seqSet)) add('一气通贯', menzen ? 2 : 1);

  // ---------- 三色同顺 ----------
  if (hasSanshokuDoujun(seqSet)) add('三色同顺', menzen ? 2 : 1);

  // ---------- 三色同刻 ----------
  if (hasSanshokuDoukou(tripSet)) add('三色同刻', 2);

  // ---------- 三暗刻 / 四暗刻 ----------
  const ankouCount = trips.length; // 简化：把所有刻子视为暗刻
  if (ankouCount === 4) {
    add('四暗刻', YAKUMAN, true);
    // 若为单骑听牌，可视为双倍役满（此处按牌型无法判断听牌形式，按单倍处理）
  } else if (ankouCount === 3) {
    add('三暗刻', 2);
  }

  // ---------- 对对和 ----------
  if (trips.length === 4) add('对对和', 2);

  // ---------- 混一色 / 清一色 / 字一色 ----------
  const suits = numberSuits(counts);
  if (allHonor(counts)) {
    add('字一色', YAKUMAN, true);
  } else if (suits === 1 && hasHonor(counts)) {
    add('混一色', menzen ? 3 : 2);
  } else if (suits === 1 && !hasHonor(counts)) {
    add('清一色', menzen ? 6 : 5);
  }

  // ---------- 混老头 / 清老头 ----------
  if (allTerminalHonor(counts)) {
    if (hasHonor(counts)) add('混老头', 2);
    else add('清老头', YAKUMAN, true);
  }

  // ---------- 绿一色 ----------
  if (allGreen(counts)) add('绿一色', YAKUMAN, true);

  // ---------- 大小三元 ----------
  const dragonTrips = trips.filter((t) => t >= 31 && t <= 33).length;
  if (dragonTrips === 3) {
    add('大三元', YAKUMAN, true);
  } else if (dragonTrips === 2 && pair >= 31 && pair <= 33) {
    add('小三元', 2);
  }

  // ---------- 大小四喜 ----------
  const windTrips = trips.filter((t) => t >= 27 && t <= 30).length;
  if (windTrips === 4) {
    add('大四喜', DOUBLE_YAKUMAN, true);
  } else if (windTrips === 3 && pair >= 27 && pair <= 30) {
    add('小四喜', YAKUMAN, true);
  }

  // ---------- 九莲宝灯 ----------
  if (isChuuren(counts)) add('九莲宝灯', YAKUMAN, true);

  return { yaku, han: sumHan(yaku) };
}

// ---------- 标准型辅助判断 ----------

/** 判断雀头是否为「无役牌」雀头（非三元、非自风、非场风）——用于平和 */
function isValuelessPair(pair, opt) {
  if (pair >= 31 && pair <= 33) return false;             // 三元牌
  if (opt.seatWind !== undefined && pair === opt.seatWind) return false;
  if (opt.roundWind !== undefined && pair === opt.roundWind) return false;
  return true;
}

/** 一气通贯：某花色同时拥有 123、456、789 三组顺子 */
function hasIttsu(seqSet) {
  for (let s = 0; s < 3; s++) {
    if (seqSet.has(s * 9 + 0) && seqSet.has(s * 9 + 3) && seqSet.has(s * 9 + 6)) return true;
  }
  return false;
}

/** 三色同顺：三种花色拥有同号顺子（如 123万、123筒、123索） */
function hasSanshokuDoujun(seqSet) {
  for (let r = 0; r < 7; r++) {
    if (seqSet.has(r) && seqSet.has(9 + r) && seqSet.has(18 + r)) return true;
  }
  return false;
}

/** 三色同刻：三种花色拥有同号刻子 */
function hasSanshokuDoukou(tripSet) {
  for (let r = 0; r < 9; r++) {
    if (tripSet.has(r) && tripSet.has(9 + r) && tripSet.has(18 + r)) return true;
  }
  return false;
}

/** 九莲宝灯：单花色 1112345678999 + 任意同花色一张 */
function isChuuren(counts) {
  for (let s = 0; s < 3; s++) {
    // 该花色之外不能有牌
    let ok = true;
    for (let i = 0; i < 34; i++) {
      if (counts[i] > 0 && Math.floor(i / 9) !== s) { ok = false; break; }
    }
    if (!ok) continue;
    const base = s * 9;
    if (counts[base] >= 3 && counts[base + 8] >= 3) {
      let valid = true;
      for (let r = 1; r <= 7; r++) {
        if (counts[base + r] < 1) { valid = false; break; }
      }
      if (valid) return true;
    }
  }
  return false;
}

// ============================== 七对子役种判定 ==============================

/**
 * 对七对子牌型计算役种。
 */
function evaluateChiitoi(counts, opt) {
  const yaku = [];
  const add = (name, han, yakuman = false) => yaku.push({ name, han, yakuman });

  add('七对子', 2);
  if (allSimple(counts)) add('断幺九', 1);

  const suits = numberSuits(counts);
  if (allHonor(counts)) {
    add('字一色', YAKUMAN, true);
  } else if (suits === 1 && hasHonor(counts)) {
    add('混一色', 3);
  } else if (suits === 1 && !hasHonor(counts)) {
    add('清一色', 6);
  }

  if (allTerminalHonor(counts)) {
    if (hasHonor(counts)) add('混老头', 2);
    else add('清老头', YAKUMAN, true);
  }

  return { yaku, han: sumHan(yaku) };
}

// ============================== 国士无双役种判定 ==============================

/**
 * 对国士无双牌型计算役种。
 */
function evaluateKokushi(counts, opt) {
  const yaku = [{ name: '国士无双', han: YAKUMAN, yakuman: true }];
  return { yaku, han: sumHan(yaku) };
}

// ============================== 状况役 ==============================

/**
 * 附加「状况役」（依赖游戏过程，通过 options 传入）。
 */
function addSituational(yaku, opt) {
  const add = (name, han, yakuman = false) => yaku.push({ name, han, yakuman });

  // 双立直取代立直（真实规则二者互斥，双立直优先）
  if (opt.doubleRiichi) add('双立直', 2);
  else if (opt.riichi) add('立直', 1);
  if (opt.ippatsu) add('一发', 1);
  if (opt.menzen && opt.tsumo) add('门清自摸', 1);
  if (opt.rinshan) add('岭上开花', 1);
  if (opt.haitei) add('海底摸月', 1);
  if (opt.houtei) add('河底捞鱼', 1);
  if (opt.tenhou) add('天和', YAKUMAN, true);
  if (opt.chiihou) add('地和', YAKUMAN, true);
}

// ============================== 汇总 ==============================

/**
 * 计算番数总和。
 *
 * 真实日麻规则：役满（含双倍役满）单独结算，不与普通役叠加。
 * 若牌型中存在役满，总番数只计役满之和；否则计全部普通役之和。
 * 役种列表仍完整返回，便于界面展示所有命中的役。
 */
function sumHan(yaku) {
  let yakumanTotal = 0;
  let normalTotal = 0;
  for (const y of yaku) {
    if (y.yakuman) yakumanTotal += y.han;
    else normalTotal += y.han;
  }
  return yakumanTotal > 0 ? yakumanTotal : normalTotal;
}

/**
 * 判断一手 14 张牌是否和牌，并返回役种与番数。
 *
 * @param {number[]} counts 34 长度计数数组（14 张）
 * @param {object} options 游戏状态参数（全部可选）
 *   - menzen       门清（默认 true）
 *   - tsumo        自摸
 *   - riichi       立直
 *   - doubleRiichi 双立直
 *   - ippatsu      一发
 *   - rinshan      岭上开花
 *   - haitei       海底摸月
 *   - houtei       河底捞鱼
 *   - tenhou       天和
 *   - chiihou      地和
 *   - seatWind     自风（27~30）
 *   - roundWind    场风（27~30）
 * @returns {null | { isWin: true, yaku: Array<{name,han,yakuman}>, han:number }}
 */
export function judgeHand(counts, options = {}) {
  const opt = { menzen: true, ...options };

  const decomps = decompose(counts);
  if (decomps.length === 0) return null;

  // 枚举所有分解，取番数最高者
  let best = null;
  for (const d of decomps) {
    let r;
    if (d.type === 'standard') r = evaluateStandard(counts, d, opt);
    else if (d.type === 'chiitoi') r = evaluateChiitoi(counts, opt);
    else if (d.type === 'kokushi') r = evaluateKokushi(counts, opt);
    else continue;

    // 叠加状况役
    addSituational(r.yaku, opt);
    r.han = sumHan(r.yaku);

    if (!best || r.han > best.han) best = r;
  }

  // 过滤掉可能的重复役牌（若自风与场风相同，会叠加两次「役牌」，属正常）
  return {
    isWin: true,
    yaku: best.yaku,
    han: best.han,
  };
}
