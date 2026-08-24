/**
 * advice.js —— 切牌练习的错误诊断与建议生成（规则引擎）
 *
 * 根据答题时的结构化数据（手牌、用户切牌、最优切牌），
 * 诊断用户的错误类型并生成针对性的建议文案。
 *
 * 错误类型（按严重程度优先级）：
 *   1. 向听退步：切牌后向听数比最优选择更差
 *   2. 切了关键雀头：切掉后手牌无对子
 *   3. 进张损失：向听数相同但有效进张更少（细分：搭子/端张/通用）
 *   4. 牌效相同但切了搭子牌：应保留搭子、切孤张
 *   5. 该切无役字牌：字牌中只有役牌（三元/自风/场风）有保留价值
 *   6. 该保留役牌（最优/用户切了役牌）
 *   7. 染手方向：手牌偏向单一花色时切掉了该花色牌
 *
 * ── 文案风格约束（源自 stop-slop，GitHub: hardikpandya/stop-slop）──
 *   1. 不用「记住」「关键」「值得注意的是」等 meta 提示语
 *   2. 不用破折号「——」；短句直接陈述
 *   3. 不写金句（切牌第一原则之类）；具体数字代替口号
 *   4. 不用空泛承诺（"长期下来牌效会提升"之类）
 *   5. 不用 emoji；不用感叹号堆砌
 *   6. 多用「你」，把读者放进场景
 *   7. 句长有变化，避免每句同样长度
 *
 * 每种错误类型提供多个句式变体，按手牌哈希确定性轮换，避免文案单调。
 * 本模块不依赖 uni-app API，可独立单元测试。
 * 若未来要升级为 LLM 点评（方案 B），只需替换 generateAdvice 的内部实现。
 */

import { TILE_NAMES, isNumberTile, isHonor, isWind, suitRank } from './tiles.js';

// ============================== 牌型特征分析 ==============================

/**
 * 判断某张牌是否为「孤张」（浮牌）：
 * - 数牌：同花色 ±1、±2 范围内无任何牌，且自身不成对
 * - 字牌：只要不成对即为孤张（字牌无相邻，只能靠对子/刻子组合）
 *
 * @param {number[]} counts 34 长度计数数组
 * @param {number} tile 牌编号
 * @returns {boolean}
 */
export function isFloatingTile(counts, tile) {
  if (counts[tile] >= 2) return false; // 对子/刻子不是孤张
  if (isHonor(tile)) return true;      // 单张字牌必为孤张
  const r = suitRank(tile);            // 花色内序号 0~8
  const base = tile - r;               // 同花色的基准编号
  for (let d = -2; d <= 2; d++) {
    if (d === 0) continue;
    const nr = r + d;
    if (nr < 0 || nr > 8) continue;
    if (counts[base + nr] > 0) return false;
  }
  return true;
}

/**
 * 判断字牌是否为「无役字牌」。
 * - 三元牌（31~33）本身是役牌，有保留价值
 * - 风牌：若等于自风或场风则为役牌，否则无役
 *
 * @param {number} tile 牌编号
 * @param {number} [seatWind] 自风（27~30），未设置时视为无
 * @param {number} [roundWind] 场风（27~30），未设置时视为无
 * @returns {boolean}
 */
export function isValuelessHonor(tile, seatWind, roundWind) {
  if (!isWind(tile)) return false;
  if (seatWind !== undefined && tile === seatWind) return false; // 自风役牌
  if (roundWind !== undefined && tile === roundWind) return false; // 场风役牌
  return true;
}

/**
 * 判断某张牌是否为「役牌」（三元牌 / 自风 / 场风）。
 *
 * @param {number} tile 牌编号
 * @param {number} [seatWind] 自风（27~30）
 * @param {number} [roundWind] 场风（27~30）
 * @returns {boolean}
 */
export function isYakuhai(tile, seatWind, roundWind) {
  if (tile >= 31 && tile <= 33) return true; // 白/發/中
  if (seatWind !== undefined && tile === seatWind) return true;
  if (roundWind !== undefined && tile === roundWind) return true;
  return false;
}

/** 役牌名称（供建议文案使用，已含「役牌」二字） */
function yakuhaiName(tile, seatWind, roundWind) {
  if (tile >= 31 && tile <= 33) return '役牌';
  if (tile === seatWind) return '自风役牌';
  if (tile === roundWind) return '场风役牌';
  return '役牌';
}

/**
 * 计算一张牌的「搭子潜力」：与手牌中其他牌可组成的搭子方式数。
 * 计分：对子 +1；与相邻牌（±1）成两面/边张 +1；与隔一张（±2）成嵌张 +1。
 * 潜力越高说明这张牌被切掉的「机会成本」越大。
 *
 * @param {number[]} counts 34 长度计数数组
 * @param {number} tile 牌编号
 * @returns {number} 0~5 的潜力分
 */
export function taatsuPotential(counts, tile) {
  let score = 0;
  if (counts[tile] >= 2) score += 1; // 对子潜力
  if (isNumberTile(tile)) {
    const r = suitRank(tile);
    const base = tile - r;
    // 两面 / 边张
    if (r > 0 && counts[base + r - 1] > 0) score += 1;
    if (r < 8 && counts[base + r + 1] > 0) score += 1;
    // 嵌张
    if (r > 1 && counts[base + r - 2] > 0) score += 1;
    if (r < 7 && counts[base + r + 2] > 0) score += 1;
  }
  return score;
}

/** 判断是否为端张（数牌 1 或 9） */
function isTerminal(tile) {
  if (!isNumberTile(tile)) return false;
  const r = suitRank(tile);
  return r === 0 || r === 8;
}

/** 统计手牌中的对子数（4 张算 2 对） */
function countPairs(counts) {
  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] === 2 || counts[i] === 3) pairs += 1;
    if (counts[i] === 4) pairs += 2;
  }
  return pairs;
}

/** 统计数牌最多的花色张数（染手检测） */
function maxSuitCount(counts) {
  let max = 0;
  let suit = -1;
  for (let s = 0; s < 3; s++) {
    let n = 0;
    for (let r = 0; r < 9; r++) n += counts[s * 9 + r];
    if (n > max) {
      max = n;
      suit = s;
    }
  }
  return { count: max, suit };
}

// ============================== 句式变体 ==============================

/**
 * 从多个句式变体中确定性选择一个（同一手牌 + 同一选择 → 同一句式）。
 * 不同手牌/选择会轮换到不同变体，避免文案单调。
 */
function pick(seed, variants) {
  let h = 0;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return variants[h % variants.length];
}

// ============================== 建议生成 ==============================

/**
 * 生成切牌练习的个性化建议文案。
 *
 * @param {number[]} counts 当前 14 张手牌计数数组
 * @param {number} userTile 用户选择的切牌
 * @param {{ shanten: number, ukeire: number }} userResult 用户切牌后的结果
 * @param {{ discard: number, shanten: number, ukeire: number }} bestResult 最优切牌结果
 * @param {number} [seatWind] 自风（27~30），可选
 * @param {number} [roundWind] 场风（27~30），可选
 * @returns {string} 建议文案
 */
export function generateAdvice(counts, userTile, userResult, bestResult, seatWind, roundWind) {
  const bestTile = bestResult.discard;
  const name = (t) => TILE_NAMES[t];
  const seed = `${counts.join(',')}|${userTile}`;

  // ========== 1. 向听退步（最严重错误） ==========
  if (userResult.shanten > bestResult.shanten) {
    const step = userResult.shanten - bestResult.shanten;
    return pick(seed, [
      `切「${name(userTile)}」后向听数从 ${bestResult.shanten} 退到 ${userResult.shanten}` +
        `（倒退${step}向听）。最优切「${name(bestTile)}」可以保持${bestResult.shanten}向听。`,
      `向听数从 ${bestResult.shanten} 退到 ${userResult.shanten}（倒退${step}向听），` +
        `「${name(userTile)}」这张切错了。这时该切「${name(bestTile)}」，向听数才能停在${bestResult.shanten}。`,
    ]);
  }

  // ========== 2. 切了关键雀头（切掉后手牌无对子） ==========
  {
    // 切掉 userTile 后是否还有对子
    const after = counts.slice();
    after[userTile]--;
    if (counts[userTile] >= 2 && countPairs(after) === 0) {
      return pick(seed, [
        `「${name(userTile)}」是手牌唯一的对子。和牌必须有雀头，` +
          `切掉它之后 14 张牌里没有对子可用。先切孤张，对子留到最后。`,
        `手牌只剩「${name(userTile)}」这一对能做雀头。` +
          `切掉后没有对子，和牌无从谈起。浮牌可以晚点切，对子要先保住。`,
      ]);
    }
  }

  // ========== 3. 进张损失（向听数相同，进张更少） ==========
  if (userResult.ukeire < bestResult.ukeire) {
    const diff = bestResult.ukeire - userResult.ukeire;
    const userPot = taatsuPotential(counts, userTile);
    const bestPot = taatsuPotential(counts, bestTile);

    // 3a. 细分原因：搭子 vs 孤张
    if (bestPot < userPot && userPot > 0) {
      return pick(seed, [
        `两者向听数相同，但切「${name(bestTile)}」比切「${name(userTile)}」多 ${diff} 枚进张。` +
          `「${name(userTile)}」在搭子里（潜力 ${userPot}），` +
          `「${name(bestTile)}」是孤张（潜力 ${bestPot}）。孤张该先走。`,
        `进张差 ${diff} 枚。「${name(userTile)}」在搭子里（潜力 ${userPot}），` +
          `「${name(bestTile)}」只是孤张（潜力 ${bestPot}）。` +
          `孤张切了随时能补，搭子切了进张就没了。`,
      ]);
    }
    // 3b. 端张 vs 中张
    if (isTerminal(bestTile) && !isTerminal(userTile)) {
      return pick(seed, [
        `两者向听数相同，但切「${name(bestTile)}」比切「${name(userTile)}」多 ${diff} 枚进张。` +
          `「${name(bestTile)}」是端张（1/9），搭子形态只有 2 种，` +
          `「${name(userTile)}」是中张，摸牌面更宽。端张先切。`,
        `多出的 ${diff} 枚进张来自端张处理。「${name(bestTile)}」是 1/9 端张，` +
          `只能搭 2 种形态；「${name(userTile)}」是中张，怎么摸都有戏。端张先走。`,
      ]);
    }
    // 3c. 通用
    return pick(seed, [
      `两者向听数相同，但切「${name(bestTile)}」有 ${bestResult.ukeire} 枚进张，` +
        `切「${name(userTile)}」只有 ${userResult.ukeire} 枚（差 ${diff} 枚）。` +
        `向听数一样时，选进张多的走法。`,
      `牌效差距：切「${name(bestTile)}」${bestResult.ukeire} 枚进张，` +
        `切「${name(userTile)}」${userResult.ukeire} 枚（差 ${diff} 枚）。` +
        `同向听数下，进张面宽的更优。`,
    ]);
  }

  // ========== 4. 牌效相同，但用户切了搭子牌 ==========
  if (taatsuPotential(counts, userTile) > 0 && isFloatingTile(counts, bestTile)) {
    return pick(seed, [
      `这次两者牌效相同，但「${name(userTile)}」在搭子里，「${name(bestTile)}」是孤张。` +
        `手牌只需要 5 组结构（4 面子加 1 雀头），多余的浮牌才是该切的对象。`,
      `结果一样，但「${name(userTile)}」在搭子里，「${name(bestTile)}」是浮牌。` +
        `按五搭子理论，先切浮牌，搭子留着等进张。`,
    ]);
  }

  // ========== 5. 最优牌是无役字牌 ==========
  if (isValuelessHonor(bestTile, seatWind, roundWind)) {
    return pick(seed, [
      `「${name(bestTile)}」是无役字牌（非三元牌且非自风/场风），` +
        `不能组成顺子、价值最低，这类牌在牌效上优先切掉。`,
      `无役字牌（如「${name(bestTile)}」）只能碰或杠成刻子，` +
        `做顺子用不上，价值在所有牌里最低。先切它。`,
    ]);
  }

  // ========== 6. 最优牌是役牌（牌效相同，保留役牌可多 1 番） ==========
  if (isYakuhai(bestTile, seatWind, roundWind)) {
    const ykName = yakuhaiName(bestTile, seatWind, roundWind);
    return pick(seed, [
      `「${name(bestTile)}」是${ykName}，保留它可以让和牌多 1 番。` +
        `牌效相同时，优先保留役牌（刻子/雀头都能算番）。`,
      `同样牌效下留「${name(bestTile)}」。它是${ykName}，和牌白赚 1 番。` +
        `牌效之外，役的分数也要算。`,
    ]);
  }

  // ========== 7. 用户切了役牌（应保留） ==========
  if (isYakuhai(userTile, seatWind, roundWind)) {
    const ykName = yakuhaiName(userTile, seatWind, roundWind);
    return pick(seed, [
      `「${name(userTile)}」是${ykName}，保留它可以让和牌多 1 番。` +
        `牌效相同时，应优先保留役牌。`,
      `你切掉的「${name(userTile)}」是${ykName}，和牌时自带 1 番。` +
        `牌效差距不大时，役牌不该先走。`,
    ]);
  }

  // ========== 8. 染手方向（单一花色 ≥ 8 张，切掉了该花色牌） ==========
  const { count: suitCount, suit } = maxSuitCount(counts);
  if (suitCount >= 8 && isNumberTile(userTile) && Math.floor(userTile / 9) === suit) {
    const suitName = ['万', '筒', '索'][suit];
    return pick(seed, [
      `手牌已有 ${suitCount} 张${suitName}子，清一色/混一色值得冲。` +
        `「${name(userTile)}」是${suitName}子，先切其他花色的浮牌，${suitName}子保持集中。`,
      `${suitCount} 张${suitName}子在手，染手方向明确。` +
        `切「${name(userTile)}」会削弱它，其他花色的浮牌才是该走的。`,
    ]);
  }

  // ========== 9. 兜底 ==========
  return pick(seed, [
    `最优切「${name(bestTile)}」（${bestResult.shanten}向听，进张${bestResult.ukeire}枚）。` +
      `对照你选的「${name(userTile)}」（${userResult.ukeire}枚进张），差在搭子保留上。`,
    `这手牌该切「${name(bestTile)}」，${bestResult.shanten}向听、${bestResult.ukeire}枚进张。` +
      `你选的「${name(userTile)}」进张少 ${bestResult.ukeire - userResult.ukeire} 枚。`,
    `答案是「${name(bestTile)}」，${bestResult.shanten}向听 ${bestResult.ukeire} 枚进张。` +
      `同一向听数下，进张差就是搭子留没留对的差别。`,
  ]);
}
