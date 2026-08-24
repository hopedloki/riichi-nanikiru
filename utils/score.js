/**
 * score.js —— 符数与精确得点计算（日麻标准规则）
 *
 * 符数（フー）由以下部分累加，最终切り上げ到 10 的倍数（七对子固定 25 符）：
 *   - 基础符 20
 *   - 门清荣和 +10（门清且荣和）
 *   - 自摸 +2（非平和时；平和自摸不加符）
 *   - 面子符：暗刻 中张 4 / 幺九 8（本项目无副露/杠模型，刻子一律按暗刻）
 *   - 雀头符：役牌（三元/自风/场风）+2，连风 +4
 *   - 听牌形：单骑 / 嵌张 / 边张 +2，两面 / 双碰 0
 *   - 副露平和形（食断平）固定 30 符
 *   - 七对子固定 25 符；役满不计符
 *
 * 得点规则：
 *   - 基础点 = 符 × 2^(番+2)，上限 2000（满贯）
 *   - 子家荣和 = 基础点×4，切り上げ到 100
 *   - 子家自摸 = 子家各付基础点、庄家付基础点×2（各切り上げ到 100）
 *   - 庄家荣和 = 基础点×6；庄家自摸 = 子家各付基础点×2
 *   - 满贯以上按等级固定：满贯 / 跳满 / 倍满 / 三倍满 / 役满
 */

import { decompose } from './agari.js';
import { TILE_NAMES, isNumberTile, isDragon } from './tiles.js';

// ============================== 工具 ==============================

/** 中张（2~8 的数牌）判断 */
function isSimpleNum(t) {
  if (!isNumberTile(t)) return false;
  const r = t % 9;
  return r >= 1 && r <= 7;
}

/** 幺九牌判断（1/9/字牌） */
function isTerminalHonor(t) {
  return !isSimpleNum(t);
}

/** 役牌判断（含自风/场风） */
function isYakuhai(t, seatWind, roundWind) {
  if (isDragon(t)) return true;
  if (seatWind !== undefined && t === seatWind) return true;
  if (roundWind !== undefined && t === roundWind) return true;
  return false;
}

/** 顺子成员的和牌听牌形：嵌张/边张/两面 */
function waitShapeInSequence(seqStart, winTile) {
  const r = seqStart % 9;        // 顺子起始 rank（0~6）
  const offset = winTile - seqStart; // 和牌张在顺子内的偏移（0/1/2）
  if (offset === 1) return 'kanchan';        // 嵌张（如 13 听 2）
  if (r === 0 && offset === 2) return 'penchan'; // [1,2,3] 听 3（边张）
  if (r === 6 && offset === 0) return 'penchan'; // [7,8,9] 听 7（边张）
  return 'ryanmen';                            // 两面
}

// ============================== 符数计算 ==============================

/**
 * 计算一副 14 张和牌的符数与明细。
 *
 * @param {number[]} counts 34 长度计数数组（14 张，含和牌张）
 * @param {number|null} winTile 和牌张编号（决定听牌形），不传或 null 时按两面计
 * @param {object} opt { tsumo, menzen, seatWind, roundWind }
 * @returns {null | { fu: number, han: number, parts: Array<{name:string, fu:number}> }}
 *          null 表示非和牌或役满（役满不计符）
 */
export function calcFu(counts, winTile, opt = {}) {
  const { tsumo = false, menzen = true, seatWind, roundWind } = opt;

  const decomps = decompose(counts);
  if (decomps.length === 0) return null;

  // 国士无双：役满不计符
  if (decomps.some((d) => d.type === 'kokushi')) {
    return { fu: 0, parts: [{ name: '役满（不计符）', fu: 0 }] };
  }

  // 七对子优先：与标准型双解时（如 11223344556677m 也可拆平和），
  // 七对子 2 番 × 25 符通常优于标准型解释，按日麻「最有利解释」取七对子
  if (decomps.some((d) => d.type === 'chiitoi')) {
    return { fu: 25, parts: [{ name: '七对子', fu: 25 }] };
  }

  // 逐标准型分解计算符数，取最大
  let best = null;
  for (const d of decomps) {
    const result = calcFuStandard(counts, d, winTile, { tsumo, menzen, seatWind, roundWind });
    if (result && (!best || result.fu > best.fu)) best = result;
  }
  return best;
}

/** 标准型（4 面子 + 1 雀头）符数 */
function calcFuStandard(counts, decomp, winTile, { tsumo, menzen, seatWind, roundWind }) {
  const parts = [];
  const add = (name, fu) => { if (fu > 0) parts.push({ name, fu }); };
  let fu = 20; // 基础符
  parts.push({ name: '基础符', fu: 20 });

  const { pair, melds } = decomp;
  const seqs = melds.filter((m) => m.type === 'sequence').map((m) => m.tile);
  const trips = melds.filter((m) => m.type === 'triplet').map((m) => m.tile);

  // 平和判定：门清 + 4 顺子 + 无役雀头
  const valuelessPair =
    !isYakuhai(pair, seatWind, roundWind);
  const isPinfu = menzen && seqs.length === 4 && valuelessPair;

  // 副露平和形（食断平）：非门清 + 4 顺子 + 无役雀头 → 30 符
  if (!menzen && seqs.length === 4 && valuelessPair) {
    return { fu: 30, parts: [{ name: '食断平（副露平和形）', fu: 30 }] };
  }

  // 门清荣和 +10
  if (menzen && !tsumo) {
    fu += 10;
    add('门清荣和', 10);
  }

  // 自摸 +2（平和自摸不加符）
  if (tsumo && !isPinfu) {
    fu += 2;
    add('自摸', 2);
  }

  // 面子符（无副露模型，刻子一律按暗刻）
  for (const t of trips) {
    const f = isSimpleNum(t) ? 4 : 8; // 暗刻：中张 4 / 幺九 8
    fu += f;
    add(`暗刻 ${TILE_NAMES[t]}`, f);
  }

  // 雀头符
  if (isYakuhai(pair, seatWind, roundWind)) {
    let f = 2;
    // 连风雀头（自风 = 场风）+4
    if (seatWind !== undefined && roundWind !== undefined && seatWind === roundWind && pair === seatWind) {
      f = 4;
    }
    fu += f;
    add(`雀头·役牌`, f);
  }

  // 听牌形（需要和牌张；未提供按两面 0 符）
  if (winTile !== null && winTile !== undefined) {
    if (winTile === pair) {
      // 对子：有其他对子 → 双碰 0；否则单骑 +2
      const otherPair = counts.some((n, i) => i !== pair && n === 2);
      if (!otherPair) {
        fu += 2;
        add('单骑', 2);
      }
    } else {
      const inSeq = seqs.find((s) => winTile >= s && winTile <= s + 2);
      if (inSeq !== undefined) {
        const shape = waitShapeInSequence(inSeq, winTile);
        if (shape === 'kanchan') {
          fu += 2;
          add('嵌张', 2);
        } else if (shape === 'penchan') {
          fu += 2;
          add('边张', 2);
        }
      }
      // winTile 是刻子成员（counts[winTile] >= 3）→ 双碰，0 符
    }
  }

  // 符数切り上げ到 10 的倍数（30 符以上时；20/25 保持）
  if (fu > 25) fu = Math.ceil(fu / 10) * 10;
  // 非门清平和自摸：22 → 切り上げ 30
  if (!menzen && seqs.length === 4 && valuelessPair) fu = 30;

  return { fu, parts };
}

// ============================== 得点计算 ==============================

/**
 * 计算得点。
 *
 * @param {number} han 番数（不含役满）
 * @param {number} fu 符数（役满时传 0）
 * @param {number} yakumanCount 役满数量（0 表示非役满）
 * @returns {{ han:number, fu:number, level:string, base:number,
 *             points:{ childRon:number, childTsumo:[number,number],
 *                      dealerRon:number, dealerTsumo:number } }}
 */
export function calcScore(han, fu, yakumanCount = 0) {
  // 役满等级
  if (yakumanCount > 0) {
    const m = yakumanCount; // 役满倍数（双倍役满 ×2）
    return {
      han, fu: 0, level: m > 1 ? `${m}倍役满` : '役满',
      base: 8000 * m,
      points: {
        childRon: 32000 * m,
        childTsumo: [8000 * m, 16000 * m],
        dealerRon: 48000 * m,
        dealerTsumo: 16000 * m,
      },
    };
  }

  // 满贯等级判定
  let level = '通常';
  let mult = 1; // 满贯倍数
  if (han >= 13) { level = '役满'; mult = 4; }
  else if (han >= 11) { level = '三倍满'; mult = 3; }
  else if (han >= 8) { level = '倍满'; mult = 2; }
  else if (han >= 6) { level = '跳满'; mult = 1.5; }
  else if (han === 5 || (han === 4 && fu >= 40) || (han === 3 && fu >= 70)) {
    level = '满贯';
    mult = 1;
  }

  if (level !== '通常') {
    const ron = 8000 * mult;
    const tsumoChild = 2000 * mult;
    const tsumoDealer = 4000 * mult;
    return {
      han, fu, level,
      base: 2000 * mult,
      points: {
        childRon: Math.round(ron),
        childTsumo: [Math.round(tsumoChild), Math.round(tsumoDealer)],
        dealerRon: Math.round(ron * 1.5),
        dealerTsumo: Math.round(tsumoDealer),
      },
    };
  }

  // 基础点 = 符 × 2^(番+2)，上限 2000
  let base = fu * Math.pow(2, han + 2);
  if (base >= 2000) {
    // 超过满贯线按满贯
    return {
      han, fu, level: '满贯', base: 2000,
      points: {
        childRon: 8000,
        childTsumo: [2000, 4000],
        dealerRon: 12000,
        dealerTsumo: 4000,
      },
    };
  }
  base = Math.floor(base);

  const ceil100 = (n) => Math.ceil(n / 100) * 100;

  return {
    han, fu, level,
    base,
    points: {
      childRon: ceil100(base * 4),
      childTsumo: [ceil100(base), ceil100(base * 2)],
      dealerRon: ceil100(base * 6),
      dealerTsumo: ceil100(base * 2),
    },
  };
}
