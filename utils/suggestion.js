/**
 * suggestion.js —— 最优切牌建议
 *
 * 输入 14 张牌（13 张手牌 + 1 张摸牌），逐一尝试切掉每张牌，
 * 计算切牌后的向听数与有效进张数，从而推荐最优切牌。
 *
 * 评判标准（优先级从高到低）：
 *   1. 切牌后向听数越小越好（先保证不倒退向听）
 *   2. 相同向听数下，有效进张数越多越好（牌效最高）
 */

import { calcShanten, calcUkeire } from './shanten.js';
import { cloneCounts, handSize } from './tiles.js';

/**
 * 计算所有切牌候选及其结果，按优劣排序。
 *
 * @param {number[]} counts 34 长度计数数组（应为 14 张）
 * @returns {Array<{
 *   discard: number,        // 建议切掉的牌编号
 *   shanten: number,        // 切牌后的向听数
 *   ukeire: number,         // 有效进张总枚数
 *   ukeireTiles: Array<{ tile:number, remaining:number }>, // 进张明细
 * }>} 已按「向听数升序、进张降序」排序的候选列表
 */
export function suggestDiscard(counts) {
  const results = [];
  const tried = new Set();

  for (let d = 0; d < 34; d++) {
    if (counts[d] === 0) continue;
    // 同一种牌只试一次（切掉任意一张同名牌结果相同）
    if (tried.has(d)) continue;
    tried.add(d);

    const after = cloneCounts(counts);
    after[d]--;

    const shanten = calcShanten(after);
    const ukeire = calcUkeire(after);

    results.push({
      discard: d,
      shanten,
      ukeire: ukeire.count,
      ukeireTiles: ukeire.tiles,
    });
  }

  // 排序：向听数升序，其次进张数降序，最后牌编号升序（保证稳定）
  results.sort((a, b) =>
    a.shanten - b.shanten || b.ukeire - a.ukeire || a.discard - b.discard
  );

  return results;
}

/**
 * 便捷封装：返回最优切牌建议（即排序后的第一项）。
 *
 * @param {number[]} counts 14 张牌
 * @returns {null | object} 最优切牌，或手牌张数不是 14 时返回 null
 */
export function bestDiscard(counts) {
  if (handSize(counts) !== 14) return null;
  const list = suggestDiscard(counts);
  return list.length > 0 ? list[0] : null;
}
