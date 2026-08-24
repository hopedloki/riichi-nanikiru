/**
 * agari.js —— 和牌（荣和/自摸）判定与牌型分解
 *
 * 一副 14 张的牌若能构成合法和牌，必须满足以下三种牌型之一：
 *   1. 标准型（面子手）：4 组面子（顺子或刻子）+ 1 组雀头（对子）
 *   2. 七对子（チートイツ）：7 组不同的对子
 *   3. 国士无双（コクシムソウ）：13 种幺九牌各至少一张 + 其中一种成对
 *
 * 本模块提供：
 *   - isWin(counts)     判断 14 张牌是否和牌
 *   - decompose(counts) 返回所有可行的分解（供役种判定时枚举最优解）
 */

import { emptyCounts, cloneCounts, isNumberTile, handSize } from './tiles.js';

// ============================== 标准型分解 ==============================

/**
 * 枚举标准型（4 面子 + 1 雀头）的所有分解方式。
 *
 * 算法：先固定雀头（对子），再从剩余牌中递归地取出 4 组面子。
 * 由于同一副牌可能存在多种拆法（例如「2万3万4万5万6万」既可拆成 234+56、
 * 也可拆成 345+26 等），返回所有可能的分解结果，供役种判定时取最高番。
 *
 * @param {number[]} counts 34 长度计数数组（应为 14 张）
 * @returns {Array<{ pair: number, melds: Array<{ type: 'triplet'|'sequence', tile: number }> }>}
 */
export function decomposeStandard(counts) {
  const results = [];

  // 依次尝试每一种牌作为雀头
  for (let pair = 0; pair < 34; pair++) {
    if (counts[pair] < 2) continue;

    const rest = cloneCounts(counts);
    rest[pair] -= 2;

    const melds = [];

    // 递归地从剩余牌中取出面子（刻子 / 顺子）
    function rec() {
      // 找到当前第一张非零牌
      let i = 0;
      while (i < 34 && rest[i] === 0) i++;

      if (i === 34) {
        // 所有牌都已用完，且恰好组成 4 组面子 → 合法分解
        if (melds.length === 4) {
          results.push({
            pair,
            melds: melds.map((m) => ({ type: m.type, tile: m.tile })),
          });
        }
        return;
      }

      // 已经凑满 4 面子但仍有剩余牌，说明此分支无效
      if (melds.length >= 4) return;

      // 尝试取刻子（3 张相同）
      if (rest[i] >= 3) {
        rest[i] -= 3;
        melds.push({ type: 'triplet', tile: i });
        rec();
        melds.pop();
        rest[i] += 3;
      }

      // 尝试取顺子（同花色连续三张，要求 i 不是字牌且 i+2 不越花色界）
      if (isNumberTile(i) && i % 9 <= 6 && rest[i] >= 1 && rest[i + 1] >= 1 && rest[i + 2] >= 1) {
        rest[i]--;
        rest[i + 1]--;
        rest[i + 2]--;
        melds.push({ type: 'sequence', tile: i });
        rec();
        melds.pop();
        rest[i]++;
        rest[i + 1]++;
        rest[i + 2]++;
      }
    }

    rec();
  }

  return results;
}

// ============================== 七对子判定 ==============================

/**
 * 判断是否为七对子（7 组对子）。
 * 天凤规则：4 张同种牌可拆成 2 组对子（如 11112233445566m 是七对子），
 * 因此种类数不构成约束，只要求对子数恰好为 7。
 *
 * @param {number[]} counts
 * @returns {boolean}
 */
export function isChiitoi(counts) {
  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    // 4 张同种牌可以拆成 2 对
    if (counts[i] === 2) pairs += 1;
    if (counts[i] === 3) pairs += 1;
    if (counts[i] === 4) pairs += 2;
  }
  return pairs === 7;
}

// ============================== 国士无双判定 ==============================

/** 国士无双所需的 13 种幺九牌编号：1万9万 1筒9筒 1索9索 + 7 种字牌 */
export const KOKUSHI_TILES = [
  0, 8,          // 1万 9万
  9, 17,         // 1筒 9筒
  18, 26,        // 1索 9索
  27, 28, 29, 30, 31, 32, 33, // 东南西北白发中
];

/**
 * 判断是否为国士无双（13 种幺九牌各至少一张 + 其中一种成对）。
 *
 * @param {number[]} counts
 * @returns {number} 若为国士无双返回成对的那张牌编号，否则返回 -1
 */
export function isKokushi(counts) {
  let kinds = 0;
  let pair = -1;
  for (const t of KOKUSHI_TILES) {
    if (counts[t] === 0) return -1;   // 缺一种幺九牌 → 不构成国士
    kinds++;
    if (counts[t] >= 2) {
      if (pair !== -1) return -1;     // 出现两对，不合法
      pair = t;
    }
  }
  // 还必须确认没有多余的非幺九牌
  if (handSize(counts) !== 14) return -1;
  return pair;
}

// ============================== 汇总：和牌判定与分解 ==============================

/**
 * 判断 14 张牌是否和牌。
 *
 * @param {number[]} counts 34 长度计数数组
 * @returns {boolean}
 */
export function isWin(counts) {
  if (handSize(counts) !== 14) return false;
  if (decomposeStandard(counts).length > 0) return true;
  if (isChiitoi(counts)) return true;
  if (isKokushi(counts) !== -1) return true;
  return false;
}

/**
 * 返回一副 14 张牌的所有可行分解（用于役种判定枚举最优）。
 * 返回值为对象数组，每项结构：
 *   - 标准型：{ type: 'standard', pair, melds }
 *   - 七对子：{ type: 'chiitoi' }
 *   - 国士无双：{ type: 'kokushi', pair }
 *
 * 若牌数不是 14 或无法和牌，返回空数组。
 *
 * @param {number[]} counts
 * @returns {Array<object>}
 */
export function decompose(counts) {
  if (handSize(counts) !== 14) return [];

  const results = [];
  for (const d of decomposeStandard(counts)) {
    results.push({ type: 'standard', pair: d.pair, melds: d.melds });
  }
  if (isChiitoi(counts)) {
    results.push({ type: 'chiitoi' });
  }
  const kokuPair = isKokushi(counts);
  if (kokuPair !== -1) {
    results.push({ type: 'kokushi', pair: kokuPair });
  }
  return results;
}
