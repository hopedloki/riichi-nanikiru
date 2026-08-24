/**
 * shanten.js —— 向听数与有效进张计算
 *
 * 「向听数」（シャンテン数）表示一副牌距离「听牌」还需要多少次有效换牌。
 * 约定：
 *   - 向听数 = 0  表示已听牌（再进一张有效牌即可和牌）
 *   - 向听数 = -1 表示已和牌（14 张完整牌型）
 *   - 向听数 = n  表示还需 n 次有效进张才能听牌
 *
 * 本模块同时处理三种牌型的向听数，取其中最小者：
 *   1. 标准型（面子手）：4 面子 + 1 雀头
 *   2. 七对子
 *   3. 国士无双
 */

import { isNumberTile, cloneCounts } from './tiles.js';
import { isWin } from './agari.js';

// ============================== 标准型向听数 ==============================

/**
 * 计算标准型（4 面子 + 1 雀头）向听数。
 *
 * 核心公式：向听数 = 8 - 2×面子数 - 搭子数 - 雀头数
 *   - 一副完整和牌 = 4 面子 + 1 雀头，从零开始共需 10 张「有效牌」，
 *     而当前已有的面子/搭子/雀头会相应抵扣；
 *   - 8 = 10 - 2（13 张牌相对 14 张的基准偏移），配合 -1 的和牌约定，
 *     使 4 面子+1 雀头时结果为 -1。
 *
 * 算法：递归枚举「面子 / 搭子 / 雀头 / 浮牌」的组合，取最小向听数。
 * 递归过程中通过上限约束剪枝：
 *   - 面子最多 4 组
 *   - 面子 + 搭子 最多 4 组（搭子最终都要补成面子）
 *   - 雀头最多 1 组
 *
 * @param {number[]} counts 34 长度计数数组（任意张数，通常 13 或 14 张）
 * @returns {number} 标准型向听数（-1 ~ 8）
 */
export function calcStandardShanten(counts) {
  let best = 8;

  /**
   * 深度优先搜索。
   * @param {number} idx    当前扫描到的牌编号（之前的牌已全部处理）
   * @param {number} melds  已取出的面子数
   * @param {number} taatsu 已取出的搭子数（对子/两面/嵌张/边张，差 1 张成面子）
   * @param {number} pair   是否已取出雀头（0 或 1）
   */
  function dfs(idx, melds, taatsu, pair) {
    // 找到下一个还有牌的位置
    while (idx < 34 && counts[idx] === 0) idx++;
    if (idx >= 34) {
      // 所有牌处理完毕，计算本分支的向听数
      const shanten = 8 - 2 * melds - taatsu - pair;
      if (shanten < best) best = shanten;
      return;
    }

    // 1) 取刻子（3 张相同）
    // 约束：面子+搭子总数 ≤ 4（搭子最终都要补成面子，超过 4 组无法构成和牌）
    if (melds + taatsu < 4 && counts[idx] >= 3) {
      counts[idx] -= 3;
      dfs(idx, melds + 1, taatsu, pair);
      counts[idx] += 3;
    }

    // 2) 取顺子（同花色连续三张）
    if (melds + taatsu < 4 && isNumberTile(idx) && idx % 9 <= 6 &&
        counts[idx] >= 1 && counts[idx + 1] >= 1 && counts[idx + 2] >= 1) {
      counts[idx]--;
      counts[idx + 1]--;
      counts[idx + 2]--;
      dfs(idx, melds + 1, taatsu, pair);
      counts[idx]++;
      counts[idx + 1]++;
      counts[idx + 2]++;
    }

    // 3) 取雀头（对子作为最终的头）
    if (pair === 0 && counts[idx] >= 2) {
      counts[idx] -= 2;
      dfs(idx, melds, taatsu, 1);
      counts[idx] += 2;
    }

    // 4) 取对子搭子（差 1 张成刻子）
    if (melds + taatsu < 4 && counts[idx] >= 2) {
      counts[idx] -= 2;
      dfs(idx, melds, taatsu + 1, pair);
      counts[idx] += 2;
    }

    // 5) 取两面/边张搭子（idx 与 idx+1，差 1 张成顺子）
    if (melds + taatsu < 4 && isNumberTile(idx) && idx % 9 <= 7 &&
        counts[idx] >= 1 && counts[idx + 1] >= 1) {
      counts[idx]--;
      counts[idx + 1]--;
      dfs(idx, melds, taatsu + 1, pair);
      counts[idx]++;
      counts[idx + 1]++;
    }

    // 6) 取嵌张搭子（idx 与 idx+2，差中间 1 张成顺子）
    if (melds + taatsu < 4 && isNumberTile(idx) && idx % 9 <= 6 &&
        counts[idx] >= 1 && counts[idx + 2] >= 1) {
      counts[idx]--;
      counts[idx + 2]--;
      dfs(idx, melds, taatsu + 1, pair);
      counts[idx]++;
      counts[idx + 2]++;
    }

    // 7) 把这张牌当作浮牌跳过
    dfs(idx + 1, melds, taatsu, pair);
  }

  dfs(0, 0, 0, 0);
  return best;
}

// ============================== 七对子向听数 ==============================

/**
 * 计算七对子向听数。
 * 天凤规则：4 张同种牌可拆成 2 组对子（如 11112233445566m 是七对子和牌），
 * 因此对子数按「4 张 = 2 对」计数，向听数 = 6 - 对子数。
 * 注：种类数不构成约束（4 张拆 2 对后种类可以少于 7）。
 *
 * @param {number[]} counts
 * @returns {number}
 */
export function calcChiitoiShanten(counts) {
  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] === 2 || counts[i] === 3) pairs += 1;
    if (counts[i] === 4) pairs += 2;
  }
  return 6 - pairs;
}

// ============================== 国士无双向听数 ==============================

/** 国士无双的 13 种幺九牌 */
const KOKUSHI = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

/**
 * 计算国士无双向听数。
 * 公式：向听数 = 13 - 已有幺九种类数 - (是否已有对子 ? 1 : 0)
 *
 * @param {number[]} counts
 * @returns {number}
 */
export function calcKokushiShanten(counts) {
  let kinds = 0;
  let hasPair = false;
  for (const t of KOKUSHI) {
    if (counts[t] > 0) kinds++;
    if (counts[t] >= 2) hasPair = true;
  }
  return 13 - kinds - (hasPair ? 1 : 0);
}

// ============================== 综合向听数 ==============================

/**
 * 向听数计算结果缓存（memoization）。
 * 切牌建议 / 有效进张会高频调用 calcShanten（同一手牌多次计算），
 * 用 counts 序列化字符串作为 key 缓存结果，避免重复 DFS。
 * 限制缓存条数，防止长期运行内存膨胀。
 */
const shantenCache = new Map();
const SHANTEN_CACHE_MAX = 5000;

/**
 * 计算一副牌的综合向听数（三种牌型取最小）。
 *
 * @param {number[]} counts 34 长度计数数组
 * @returns {number} 向听数（-1 表示已和牌）
 */
export function calcShanten(counts) {
  const key = counts.join(',');
  const cached = shantenCache.get(key);
  if (cached !== undefined) return cached;

  const std = calcStandardShanten(counts);
  const chi = calcChiitoiShanten(counts);
  const koku = calcKokushiShanten(counts);
  const result = Math.min(std, chi, koku);

  if (shantenCache.size >= SHANTEN_CACHE_MAX) shantenCache.clear();
  shantenCache.set(key, result);
  return result;
}

/**
 * 计算向听数并返回各牌型明细（供界面展示）。
 *
 * @param {number[]} counts
 * @returns {{ shanten: number, standard: number, chiitoi: number, kokushi: number }}
 */
export function calcShantenDetail(counts) {
  const standard = calcStandardShanten(counts);
  const chiitoi = calcChiitoiShanten(counts);
  const kokushi = calcKokushiShanten(counts);
  return {
    shanten: Math.min(standard, chiitoi, kokushi),
    standard,
    chiitoi,
    kokushi,
  };
}

// ============================== 听牌与进张 ==============================

/**
 * 计算一副 13 张牌听牌时的所有「和牌张」（待ち牌）。
 * 返回对象数组 [{ tile, remaining }]，tile 为牌编号，remaining 为该牌在
 * 剩余牌墙中的数量（按每张牌 4 枚、扣除手牌后计算）。
 *
 * 仅当 hand 已经听牌（向听数 0）时结果非空。
 *
 * @param {number[]} counts 13 张牌
 * @returns {Array<{ tile: number, remaining: number }>}
 */
export function getTenpaiWaits(counts) {
  const waits = [];
  // 克隆输入，避免修改调用方的数组（无副作用）
  const work = cloneCounts(counts);
  for (let t = 0; t < 34; t++) {
    if (work[t] >= 4) continue;         // 该牌已用完
    work[t]++;
    if (isWin(work)) {
      // remaining = 牌墙中剩余张数（4 张总数 - 手中已有张数）
      waits.push({ tile: t, remaining: 4 - (work[t] - 1) });
    }
    work[t]--;
  }
  return waits;
}

/**
 * 计算一副牌的「有效进张」（有効牌）——即摸到后能使向听数下降的牌。
 *
 * @param {number[]} counts 牌（通常 13 张，或切牌后的 13 张）
 * @returns {{ count: number, tiles: Array<{ tile: number, remaining: number }> }}
 *          count 为有效进张的总枚数，tiles 为明细
 */
export function calcUkeire(counts) {
  const base = calcShanten(counts);
  const tiles = [];
  let total = 0;
  // 克隆输入，避免修改调用方的数组（无副作用）
  const work = cloneCounts(counts);
  for (let t = 0; t < 34; t++) {
    if (work[t] >= 4) continue;
    work[t]++;
    if (calcShanten(work) < base) {
      const remaining = 4 - (work[t] - 1);   // 牌墙剩余张数
      total += remaining;
      tiles.push({ tile: t, remaining });
    }
    work[t]--;
  }
  return { count: total, tiles };
}
