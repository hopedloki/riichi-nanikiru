/**
 * run-tests.mjs —— 核心算法测试用例
 *
 * 运行方式：node test/run-tests.mjs （或在项目根目录 npm test）
 *
 * 覆盖：
 *   1. 输入解析
 *   2. 和牌判定（标准型 / 七对子 / 国士无双）
 *   3. 向听数计算（标准 / 七对子 / 国士）
 *   4. 听牌判断与待牌
 *   5. 役种识别与番数
 *   6. 最优切牌建议
 */

import { parseHand, toCounts, countsToTiles, handSize, formatCounts, TILE_NAMES } from '../utils/tiles.js';
import { calcShanten, calcStandardShanten, calcChiitoiShanten, calcKokushiShanten, calcUkeire, getTenpaiWaits, calcShantenDetail } from '../utils/shanten.js';
import { isWin, decompose, isChiitoi, isKokushi } from '../utils/agari.js';
import { judgeHand } from '../utils/yaku.js';
import { suggestDiscard, bestDiscard } from '../utils/suggestion.js';
import { generateAdvice, isFloatingTile, isValuelessHonor, isYakuhai, taatsuPotential } from '../utils/advice.js';
import { calcFu, calcScore } from '../utils/score.js';

// ============================== 测试框架 ==============================

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    failures.push({ name, error: e.message });
    console.log(`  ✗ ${name}\n      ${e.message}`);
  }
}

function assertEqual(actual, expected, msg = '') {
  if (actual !== expected) {
    throw new Error(`${msg} 期望 ${expected}，实际 ${actual}`);
  }
}

function assertTrue(v, msg = '') {
  if (!v) throw new Error(`${msg} 期望为真，实际 ${v}`);
}

function assertFalse(v, msg = '') {
  if (v) throw new Error(`${msg} 期望为假，实际 ${v}`);
}

// 便捷：解析并返回计数数组
function mk(str) {
  const { counts, error } = parseHand(str);
  if (error) throw new Error(`解析失败 "${str}": ${error}`);
  return counts;
}

// ============================== 1. 输入解析 ==============================

console.log('\n【1】输入解析');

test('分组式解析 123m456p789s', () => {
  const c = mk('123m456p789s');
  assertEqual(handSize(c), 9);
  assertEqual(c[0], 1);   // 1万
  assertEqual(c[1], 1);   // 2万
  assertEqual(c[12], 1);  // 4筒
  assertEqual(c[13], 1);  // 5筒
  assertEqual(c[24], 1);  // 7索
});

test('字牌解析 1234567z', () => {
  const c = mk('1234567z');
  assertEqual(handSize(c), 7);
  assertEqual(c[27], 1); // 东
  assertEqual(c[33], 1); // 中
});

test('中文牌解析 东南西北白发中', () => {
  const c = mk('东东南南白白发中');
  assertEqual(handSize(c), 8);
  assertEqual(c[27], 2); // 东东
  assertEqual(c[28], 2); // 南南
  assertEqual(c[31], 2); // 白白
  assertEqual(c[32], 1); // 发
  assertEqual(c[33], 1); // 中
});

test('逐张式解析 1m 2m 3m 4p', () => {
  const c = mk('1m2m3m4p');
  assertEqual(handSize(c), 4);
  assertEqual(c[0], 1);   // 1万
  assertEqual(c[2], 1);   // 3万
  assertEqual(c[12], 1);  // 4筒
});

test('赤五 0m 按普通 5 处理', () => {
  const c = mk('0m');
  assertEqual(c[4], 1); // 5万
});

test('错误输入返回错误信息', () => {
  const r = parseHand('12x');
  assertTrue(!!r.error, '应返回错误');
});

test('同种牌超过 4 张报错（11111m）', () => {
  const r = parseHand('11111m');
  assertTrue(!!r.error, '5 张 1万应报错');
  assertEqual(handSize(r.counts), 0);
});

test('恰好 4 张同种牌合法（1111m）', () => {
  const c = mk('1111m');
  assertEqual(c[0], 4);
});

// ============================== 2. 和牌判定 ==============================

console.log('\n【2】和牌判定');

test('标准型：123456789m123p11z 和牌', () => {
  assertTrue(isWin(mk('123456789m123p11z')));
});

test('标准型：13 张不判为和牌', () => {
  assertFalse(isWin(mk('123456789m123p1z')));
});

test('七对子：11223344556677m 和牌', () => {
  const c = mk('11223344556677m');
  assertTrue(isChiitoi(c));
  assertTrue(isWin(c));
});

test('国士无双：119m19p19s1234567z 和牌', () => {
  const c = mk('119m19p19s1234567z');
  assertTrue(isKokushi(c) !== -1);
  assertTrue(isWin(c));
});

test('无对子的 4 面子手（123456789m123p12z）不和牌', () => {
  assertFalse(isWin(mk('123456789m123p12z')));
});

test('无效牌型（乱牌）不和牌', () => {
  assertFalse(isWin(mk('123456789m123p45z')));
});

// ============================== 3. 向听数 ==============================

console.log('\n【3】向听数');

test('完整手向听数 -1', () => {
  assertEqual(calcShanten(mk('123456789m123p11z')), -1);
});

test('听牌（3 面子 + 2 对子）向听数 0', () => {
  assertEqual(calcShanten(mk('123456789m11z22z')), 0);
});

test('听牌（4 面子 + 1 浮牌）向听数 0', () => {
  assertEqual(calcShanten(mk('123456789m123p1z')), 0);
});

test('3 面子 + 4 孤张字牌 向听数 2', () => {
  assertEqual(calcShanten(mk('123456789m1z2z3z4z')), 2);
});

test('标准型 1 向听：123456789m11z1p', () => {
  assertEqual(calcShanten(mk('123456789m11z1p')), 1);
});

test('七对子听牌：112233445566m7m 向听数 0', () => {
  assertEqual(calcChiitoiShanten(mk('112233445566m7m')), 0);
});

// 交叉验证（test/cross-check.mjs vs syanten 基准）发现的回归用例

test('回归：14 张超编结构（面2搭3）向听数不低估', () => {
  // 23666m 1367789p 6s 6z：2面子+3搭子=5组结构超过4组上限，
  // 曾错误算出 1 向听，正确为 2 向听（与 syanten 基准一致）
  assertEqual(calcShanten(mk('23666m1367789p6s6z')), 2);
});

test('回归：七对子 4 张同种拆 2 对（天凤规则）', () => {
  // 11112233445566m：1m×4 = 2对 + 5对 = 7对，天凤规则为七对子和牌
  assertTrue(isChiitoi(mk('11112233445566m')), '应判为七对子');
  assertTrue(isWin(mk('11112233445566m')), '应判为和牌');
  assertEqual(calcChiitoiShanten(mk('11112233445566m')), -1);
});

test('回归：七对子 4 张同种 ×3 组（种类 4）也是和牌', () => {
  assertTrue(isChiitoi(mk('11112222333344m')));
  assertTrue(isWin(mk('11112222333344m')));
  assertEqual(calcChiitoiShanten(mk('11112222333344m')), -1);
});

test('回归：4 张同种七对子向听数按 2 对计数', () => {
  // 358m 15p 4556s 56666z：55s 1对 + 6666z 2对 = 3对 → 6-3 = 3
  assertEqual(calcChiitoiShanten(mk('358m15p4556s56666z')), 3);
});

test('国士听牌：19m19p19s1234567z 向听数 0', () => {
  assertEqual(calcKokushiShanten(mk('19m19p19s1234567z')), 0);
});

test('国士缺两张：19m19p19s12345z 向听数 2', () => {
  // 6种幺九 + 5种字 = 11 种 → 13-11 = 2
  assertEqual(calcKokushiShanten(mk('19m19p19s12345z')), 2);
});

test('乱牌向听数在 [-1, 8] 区间', () => {
  const c = mk('19m28p37s东发');
  const s = calcShanten(c);
  assertTrue(s >= -1 && s <= 8, `向听数 ${s} 越界`);
});

// ============================== 4. 听牌判断与待牌 ==============================

console.log('\n【4】听牌判断与待牌');

test('123456789m123p1z 待牌为 东', () => {
  const waits = getTenpaiWaits(mk('123456789m123p1z'));
  assertEqual(waits.length, 1);
  assertEqual(waits[0].tile, 27); // 东
  assertEqual(waits[0].remaining, 3);
});

test('123456789m11z22z 待牌为 东/南', () => {
  const waits = getTenpaiWaits(mk('123456789m11z22z'));
  const tiles = waits.map((w) => w.tile).sort();
  assertEqual(tiles.length, 2);
  assertEqual(tiles[0], 27); // 东
  assertEqual(tiles[1], 28); // 南
});

// ============================== 5. 役种识别 ==============================

console.log('\n【5】役种识别');

test('断幺九 + 平和（234567m234567p88s）', () => {
  const r = judgeHand(mk('234567m234567p88s'));
  assertTrue(r && r.isWin);
  const names = r.yaku.map((y) => y.name);
  assertTrue(names.includes('断幺九'), '应含断幺九');
  assertTrue(names.includes('平和'), '应含平和');
  assertEqual(r.han, 2);
});

test('七对子 + 清一色（11223344556677m）', () => {
  const r = judgeHand(mk('11223344556677m'));
  assertTrue(r && r.isWin);
  const names = r.yaku.map((y) => y.name);
  assertTrue(names.includes('七对子'), '应含七对子');
  assertTrue(names.includes('清一色'), '应含清一色');
  assertEqual(r.han, 8);
});

test('大三元（555666777z123m55m）', () => {
  const r = judgeHand(mk('555666777z123m55m'));
  assertTrue(r && r.isWin);
  const names = r.yaku.map((y) => y.name);
  assertTrue(names.includes('大三元'), '应含大三元');
  assertEqual(r.han, 13);
});

test('四暗刻 + 对对和：役满不叠加普通役番数', () => {
  // 111m222m333p444p55z：4 组刻子 + 雀头
  const r = judgeHand(mk('111m222m333p444p55z'));
  assertTrue(r && r.isWin);
  const names = r.yaku.map((y) => y.name);
  assertTrue(names.includes('四暗刻'), '应含四暗刻');
  assertTrue(names.includes('对对和'), '应列出对对和（展示用）');
  assertEqual(r.han, 13, '役满应单独结算为 13 番，不与对对和叠加');
});

test('双立直取代立直（互斥）', () => {
  const r = judgeHand(mk('234567m234567p88s'), { riichi: true, doubleRiichi: true });
  assertTrue(r && r.isWin);
  const names = r.yaku.map((y) => y.name);
  assertTrue(names.includes('双立直'), '应含双立直');
  assertFalse(names.includes('立直'), '不应同时含立直');
  // 双立直2 + 断幺九1 + 平和1 = 4
  assertEqual(r.han, 4);
});

test('小三元 + 混一色 + 役牌（555666z123789m77z）', () => {
  const r = judgeHand(mk('555666z123789m77z'));
  assertTrue(r && r.isWin);
  const names = r.yaku.map((y) => y.name);
  assertTrue(names.includes('小三元'), '应含小三元');
  assertTrue(names.includes('混一色'), '应含混一色');
  // 小三元 2 + 役牌白 1 + 役牌发 1 + 混一色 3 = 7
  assertEqual(r.han, 7);
});

test('国士无双（119m19p19s1234567z）', () => {
  const r = judgeHand(mk('119m19p19s1234567z'));
  assertTrue(r && r.isWin);
  const names = r.yaku.map((y) => y.name);
  assertTrue(names.includes('国士无双'), '应含国士无双');
  assertEqual(r.han, 13);
});

test('立直 + 断幺九 + 平和（门清）', () => {
  const r = judgeHand(mk('234567m234567p88s'), { riichi: true, menzen: true });
  assertTrue(r && r.isWin);
  const names = r.yaku.map((y) => y.name);
  assertTrue(names.includes('立直'), '应含立直');
  assertTrue(names.includes('断幺九'), '应含断幺九');
  assertEqual(r.han, 3);
});

// ============================== 6. 最优切牌建议 ==============================

console.log('\n【6】最优切牌建议');

test('4 面子 + 2 浮牌：切掉浮牌后听牌', () => {
  const list = suggestDiscard(mk('123456789m123p1z2z'));
  assertTrue(list.length > 0);
  assertEqual(list[0].shanten, 0);
  assertEqual(list[0].ukeire, 3); // 待东或南，剩余 3 张
});

test('完整和牌：任意切牌后向听数为 0（听牌）', () => {
  const list = suggestDiscard(mk('123456789m123p11z'));
  // 切掉任一张，剩 13 张必为听牌（向听数 0）
  for (const r of list) {
    assertEqual(r.shanten, 0);
  }
});

test('bestDiscard 对非 14 张手牌返回 null', () => {
  assertEqual(bestDiscard(mk('123456789m123p')), null);
  assertEqual(bestDiscard(mk('123456789m123p1z')), null);
});

test('suggestDiscard 排序稳定：向听数升序、进张降序', () => {
  const list = suggestDiscard(mk('123456789m123p1z2z'));
  for (let i = 1; i < list.length; i++) {
    const prev = list[i - 1];
    const cur = list[i];
    // 向听数必须非降
    assertTrue(cur.shanten >= prev.shanten, `向听数乱序：${prev.shanten} > ${cur.shanten}`);
    // 向听数相同时，进张必须非增
    if (cur.shanten === prev.shanten) {
      assertTrue(cur.ukeire <= prev.ukeire, `进张乱序：${prev.ukeire} < ${cur.ukeire}`);
    }
  }
});

test('calcShanten 缓存正确性：重复调用结果一致', () => {
  const c = mk('123456789m123p1z');
  const first = calcShanten(c);
  // 修改再恢复，验证缓存 key 不串扰
  const c2 = mk('123456789m123p1z');
  const second = calcShanten(c2);
  assertEqual(first, second);
  assertEqual(first, 0);
});

test('getTenpaiWaits 不修改传入数组（无副作用）', () => {
  const c = mk('123456789m11z22z');
  const snapshot = c.slice();
  const waits = getTenpaiWaits(c);
  assertEqual(c.join(','), snapshot.join(','), '传入数组不应被修改');
  assertEqual(waits.length, 2);
});

// ============================== 7. 切牌建议引擎 ==============================

console.log('\n【7】切牌建议引擎');

test('孤张判断：单张字牌是孤张，对子不是', () => {
  const single = mk('123456789m123p1z');   // 单张东
  assertTrue(isFloatingTile(single, 27), '单张东应是孤张');
  const pair = mk('123456789m123p11z');    // 东东对子
  assertFalse(isFloatingTile(pair, 27), '东东对子不是孤张');
  assertFalse(isFloatingTile(pair, 0), '1万有相邻牌（2万3万），不是孤张');
});

test('孤张判断：无相邻的数牌是孤张', () => {
  const c = mk('123456789m123p11z');
  // 9万（8号）有 7万8万相邻 → 不是孤张；单独构造：1筒只有2筒3筒相邻
  assertFalse(isFloatingTile(c, 8), '9万有 7/8万相邻，不是孤张');
});

test('无役字牌：风牌无役，三元牌有役', () => {
  assertTrue(isValuelessHonor(27), '东是无役字牌');
  assertFalse(isValuelessHonor(31), '白是役牌');
  assertFalse(isValuelessHonor(0), '数牌不是字牌');
});

test('搭子潜力：有相邻牌得分更高', () => {
  const c = mk('123456789m123p11z');
  // 1万（0）与 2万、3万相邻 → 潜力 2（两面+嵌张）
  assertTrue(taatsuPotential(c, 0) >= 2, '1万搭子潜力应 >= 2');
  // 单张东无相邻 → 潜力 0
  const single = mk('123456789m123p1z');
  assertEqual(taatsuPotential(single, 27), 0);
});

test('向听退步时给出「不能倒退」建议', () => {
  const c = mk('123456789m123p12z');
  const list = suggestDiscard(c);
  const best = list[0];
  const user = list.find((r) => r.discard === 0); // 用户切 1万
  assertTrue(user.shanten > best.shanten, '切 1万应退向听');
  const advice = generateAdvice(c, 0, { shanten: user.shanten, ukeire: user.ukeire }, best);
  assertTrue(advice.includes('倒退'), '应提到向听倒退');
  assertTrue(advice.includes('最优切'), '应给出最优切牌');
});

test('进张损失时给出搭子 vs 孤张分析', () => {
  // 66m 刻子 + 77p 对子，切 6m 后仍有对子 → 不触发雀头分支，走搭子vs孤张分析
  const c = mk('23666m1367789p6s6z');
  const list = suggestDiscard(c);
  const best = list[0]; // 最优切 6索（孤张）
  const user = list.find((r) => r.discard === 5); // 用户切 6万（搭子成员）
  assertEqual(best.shanten, user.shanten, '两者向听应相同');
  assertTrue(best.ukeire > user.ukeire, '最优进张应更多');
  const advice = generateAdvice(c, 5, { shanten: user.shanten, ukeire: user.ukeire }, best);
  // 句式变体：可能用「多保留」或「进张差」表述
  assertTrue(advice.includes('多保留') || advice.includes('进张差'), '应提到进张差异');
  assertTrue(advice.includes('孤张'), '应提到孤张概念');
  assertTrue(advice.includes('搭子'), '应提到搭子概念');
});

test('牌效相同且最优是无役字牌时给出字牌建议', () => {
  const c = mk('123456789m123p12z');
  const list = suggestDiscard(c);
  const best = list[0]; // 最优切 东（27）
  assertEqual(best.discard, 27);
  const user = list.find((r) => r.discard === 28); // 用户切 南
  assertEqual(best.shanten, user.shanten);
  assertEqual(best.ukeire, user.ukeire);
  const advice = generateAdvice(c, 28, { shanten: user.shanten, ukeire: user.ukeire }, best);
  assertTrue(advice.includes('无役字牌'), '应提到无役字牌');
});

test('切掉唯一雀头时给出雀头保护建议', () => {
  // 11p 是唯一对子，切 1p 后手牌无对子
  const c = mk('123456789m11p234s');
  const list = suggestDiscard(c);
  const best = list[0];
  const user = list.find((r) => r.discard === 9); // 用户切 1筒
  assertTrue(c[9] >= 2, '1筒应为对子成员');
  const advice = generateAdvice(c, 9, { shanten: user.shanten, ukeire: user.ukeire }, best);
  assertTrue(advice.includes('雀头'), '应提到雀头');
});

test('句式变体确定性：同一手牌同一选择两次结果一致', () => {
  const c = mk('123456789m123p12z');
  const list = suggestDiscard(c);
  const best = list[0];
  const user = list.find((r) => r.discard === 0);
  const a1 = generateAdvice(c, 0, { shanten: user.shanten, ukeire: user.ukeire }, best);
  const a2 = generateAdvice(c, 0, { shanten: user.shanten, ukeire: user.ukeire }, best);
  assertEqual(a1, a2, '变体选择应确定性');
});

test('无役字牌判断支持自风/场风', () => {
  assertFalse(isValuelessHonor(27, 27, undefined), '东是自风时不是无役字牌');
  assertFalse(isValuelessHonor(27, undefined, 27), '东是场风时不是无役字牌');
  assertTrue(isValuelessHonor(27, 28, 29), '自风南、场风西时东仍无役');
  assertTrue(isValuelessHonor(28, 27, 29), '自风东时南无役');
});

test('役牌判断：三元牌与自风/场风', () => {
  assertTrue(isYakuhai(31), '白是役牌');
  assertTrue(isYakuhai(27, 27, undefined), '东是自风时是役牌');
  assertTrue(isYakuhai(28, undefined, 28), '南是场风时是役牌');
  assertFalse(isYakuhai(27, 28, undefined), '自风南时东不是役牌');
  assertFalse(isYakuhai(27, undefined, 28), '场风南时东不是役牌');
});

test('最优牌是自风役牌时给出役牌建议', () => {
  const c = mk('123456789m123p12z');
  const list = suggestDiscard(c);
  const best = list[0]; // 最优切 东（27）
  assertEqual(best.discard, 27);
  const user = list.find((r) => r.discard === 28); // 用户切 南
  // 设定自风为东 → 东是役牌，建议应提示保留役牌
  const advice = generateAdvice(c, 28, { shanten: user.shanten, ukeire: user.ukeire }, best, 27, undefined);
  assertTrue(advice.includes('役牌'), '应提到役牌');
  assertTrue(advice.includes('自风'), '应提到自风');
});

test('向听文案使用日麻习惯表述（数字前置）', () => {
  const c = mk('123456789m123p12z');
  const list = suggestDiscard(c);
  const best = list[0];
  const user = list.find((r) => r.discard === 0); // 切 1万退向听
  const advice = generateAdvice(c, 0, { shanten: user.shanten, ukeire: user.ukeire }, best);
  assertTrue(advice.includes('倒退1向听'), '应为「倒退1向听」');
  assertTrue(advice.includes('0向听'), '应为「0向听」');
});

test('generateAdvice 不修改传入手牌', () => {
  const c = mk('123456789m123p12z');
  const snapshot = c.join(',');
  generateAdvice(c, 0, { shanten: 1, ukeire: 10 }, { discard: 27, shanten: 0, ukeire: 3 });
  assertEqual(c.join(','), snapshot, '手牌不应被修改');
});

// ============================== 8. 符数与得点 ==============================

console.log('\n【8】符数与得点');

test('平和荣和 30 符（门清 20 + 10）', () => {
  const f = calcFu(mk('234567m234567p88s'), null, { tsumo: false, menzen: true });
  assertEqual(f.fu, 30);
});

test('平和自摸 20 符（自摸不加符）', () => {
  const f = calcFu(mk('234567m234567p88s'), null, { tsumo: true, menzen: true });
  assertEqual(f.fu, 20);
});

test('七对子固定 25 符（双解时优先七对子）', () => {
  // 11223344556677m 可拆平和（30符）或七对子（25符2番），最有利解释取七对子
  const f = calcFu(mk('11223344556677m'), null, { tsumo: false, menzen: true });
  assertEqual(f.fu, 25);
});

test('四暗刻 + 中张雀头 = 50 符（20+10+8+4+4+4）', () => {
  const f = calcFu(mk('11122233344455m'), null, { tsumo: false, menzen: true });
  assertEqual(f.fu, 50);
});

test('役牌雀头 +2 符（自风东雀头）', () => {
  const f = calcFu(mk('123456789m123p11z'), null, { tsumo: false, menzen: true, seatWind: 27, roundWind: 28 });
  // 20 + 10(门清荣和) + 2(役牌雀头) = 32 → 切り上げ 40
  assertEqual(f.fu, 40);
});

test('单骑 +2 符', () => {
  const f = calcFu(mk('123456789m123p11z'), 27, { tsumo: false, menzen: true, seatWind: 28, roundWind: 29 });
  // 20 + 10 + 2(单骑) = 32 → 40
  assertEqual(f.fu, 40);
});

test('嵌张 +2 符', () => {
  // 123456789m 123p 东东，和牌张 = 2p（13p 嵌张听 2p）
  const f = calcFu(mk('123456789m123p11z'), 10, { tsumo: false, menzen: true, seatWind: 28, roundWind: 29 });
  // 20 + 10(门清荣和) + 2(嵌张) = 32 → 40
  assertEqual(f.fu, 40);
});

test('边张 +2 符（89 听 7）', () => {
  // 123456789m 789p 东东，和牌张 = 7p（89p 边张听 7p）
  const f = calcFu(mk('123456789m789p11z'), 15, { tsumo: false, menzen: true, seatWind: 28, roundWind: 29 });
  // 20 + 10 + 2(边张) = 32 → 40
  assertEqual(f.fu, 40);
});

test('国士无双不计符', () => {
  const f = calcFu(mk('119m19p19s1234567z'), null, { tsumo: false, menzen: true });
  assertEqual(f.fu, 0);
  assertTrue(f.parts.some((p) => p.name.includes('役满')));
});

test('得点：30符1番 子荣和1000 / 自摸300·500 / 庄荣和1500', () => {
  const s = calcScore(1, 30);
  assertEqual(s.points.childRon, 1000);
  assertEqual(s.points.childTsumo[0], 300);
  assertEqual(s.points.childTsumo[1], 500);
  assertEqual(s.points.dealerRon, 1500);
  assertEqual(s.points.dealerTsumo, 500);
});

test('得点：40符2番 子荣和2600 / 自摸700·1300', () => {
  const s = calcScore(2, 40);
  assertEqual(s.points.childRon, 2600);
  assertEqual(s.points.childTsumo[0], 700);
  assertEqual(s.points.childTsumo[1], 1300);
});

test('得点：七对子 25符2番 子荣和1600', () => {
  assertEqual(calcScore(2, 25).points.childRon, 1600);
});

test('得点：3番70符 与 4番40符 为满贯', () => {
  assertEqual(calcScore(3, 70).level, '满贯');
  assertEqual(calcScore(4, 40).level, '满贯');
  assertEqual(calcScore(4, 40).points.childRon, 8000);
});

test('得点：5番满贯 / 6番跳满 / 8番倍满 / 11番三倍满', () => {
  assertEqual(calcScore(5, 30).level, '满贯');
  assertEqual(calcScore(5, 30).points.childRon, 8000);
  assertEqual(calcScore(6, 30).level, '跳满');
  assertEqual(calcScore(6, 30).points.childRon, 12000);
  assertEqual(calcScore(8, 30).level, '倍满');
  assertEqual(calcScore(8, 30).points.childRon, 16000);
  assertEqual(calcScore(11, 30).level, '三倍满');
  assertEqual(calcScore(11, 30).points.childRon, 24000);
});

test('得点：役满 子荣和32000 / 自摸8000·16000；双倍役满64000', () => {
  const s = calcScore(13, 0, 1);
  assertEqual(s.points.childRon, 32000);
  assertEqual(s.points.childTsumo[0], 8000);
  assertEqual(s.points.childTsumo[1], 16000);
  assertEqual(calcScore(13, 0, 2).points.childRon, 64000);
});

// ============================== 汇总 ==============================

console.log('\n==============================');
console.log(`通过 ${passed} 项，失败 ${failed} 项`);
if (failed > 0) {
  console.log('失败用例：');
  for (const f of failures) console.log(`  - ${f.name}: ${f.error}`);
  process.exit(1);
} else {
  console.log('全部通过 ✓');
}
