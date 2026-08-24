/**
 * cross-check.mjs —— 切牌练习核心逻辑与权威引擎（syanten）50 轮交叉验证
 *
 * 运行方式：node test/cross-check.mjs [--rounds=50]
 *
 * 基准引擎：npm 包 syanten（日麻向听数权威实现）
 *   - syanten.syanten(hai)   标准型向听数
 *   - syanten.syanten7(hai)  七对子向听数
 *   - syanten.syanten13(hai) 国士无双向听数
 *   - syanten(hai)           综合向听数（三种取最小）
 *   - 输出约定：-2 牌数不正 / -1 和了 / 0 听牌 / 1+ 向听数
 *
 * 验证 5 项指标：
 *   ① 14 张综合向听数一致性
 *   ② 分牌型向听数一致性（标准型 / 七对子 / 国士无双）
 *   ③ 和牌判定一致性（isWin ⟺ 综合向听数 === -1）
 *   ④ 最优切牌验证：对全部切法用基准算向听数，确认项目推荐为全局最小
 *   ⑤ 有效进张验证：项目报的每个进张用基准确认，并检查漏报
 */

import { generateRandomHand, toCounts, formatCounts, TILE_NAMES, cloneCounts } from '../utils/tiles.js';
import { calcShanten, calcShantenDetail, calcUkeire } from '../utils/shanten.js';
import { isWin } from '../utils/agari.js';
import { suggestDiscard } from '../utils/suggestion.js';
import syanten from 'syanten';

// ============================== 参数解析 ==============================

const rounds = parseInt(process.argv.find((a) => a.startsWith('--rounds='))?.split('=')[1] || '50', 10);

// ============================== 转换工具 ==============================

/** counts(34) → syanten 输入格式（4 行数组） */
function toSyanten(counts) {
  return [
    counts.slice(0, 9),    // 万子
    counts.slice(9, 18),   // 筒子
    counts.slice(18, 27),  // 索子
    counts.slice(27, 34),  // 字牌
  ];
}

/**
 * 天凤规则七对子向听数参考实现。
 * 天凤规则：4 张同种可拆 2 组对子（如 11112233445566m 是七对子和牌），
 * 向听数 = 6 - 对子数（4张=2对），种类数不构成约束。
 * 注：syanten7 不认 4 张拆 2 对（4 张只算 1 对），此处按天凤规则修正。
 */
function refChiitoiTianfeng(counts) {
  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    const n = counts[i];
    if (n === 2 || n === 3) pairs += 1;
    else if (n === 4) pairs += 2;
  }
  return 6 - pairs;
}

/**
 * 天凤规则综合向听数参考（标准型/国士用 syanten，七对子用天凤规则修正）。
 */
function refCombined(counts) {
  const hai = toSyanten(counts);
  const std = syanten.syanten(hai);
  const chi = refChiitoiTianfeng(counts);
  const koku = syanten.syanten13(hai);
  return Math.min(std, chi, koku);
}

/** 向听数显示（兼容基准的 -2 牌数不正） */
function fmt(s) {
  if (s === -2) return '牌数不正';
  if (s === -1) return '和了';
  if (s === 0) return '听牌';
  return `${s}向听`;
}

// ============================== 统计 ==============================

const stats = {
  total: 0,
  ok: { shanten: 0, detail: 0, isWin: 0, best: 0, ukeire: 0 },
  fail: { shanten: [], detail: [], isWin: [], best: [], ukeire: [] },
};

function check(name, ok, round, detail) {
  if (ok) stats.ok[name]++;
  else stats.fail[name].push({ round, detail });
}

// ============================== 单轮验证 ==============================

/**
 * 验证一轮。
 * @returns {Array<{name:string, ok:boolean, detail:string}>} 不一致明细
 */
function validateRound(roundNo, tiles) {
  const counts = toCounts(tiles);
  const issues = [];
  const hand = formatCounts(counts);
  const hai = toSyanten(counts);

  // ---- ① 综合向听数 ----
  const mineShanten = calcShanten(counts);
  const refShanten = refCombined(counts);
  const okShanten = mineShanten === refShanten;
  check('shanten', okShanten, roundNo, `${hand}: 项目=${fmt(mineShanten)} 基准=${fmt(refShanten)}`);
  if (!okShanten) issues.push({ name: 'shanten', detail: `手牌 ${hand}：项目 ${fmt(mineShanten)} ≠ 基准 ${fmt(refShanten)}` });

  // ---- ② 分牌型向听数 ----
  const mineDetail = calcShantenDetail(counts);
  const refStd = syanten.syanten(hai);
  const refChi = refChiitoiTianfeng(counts);
  const refKoku = syanten.syanten13(hai);
  const okDetail =
    mineDetail.standard === refStd &&
    mineDetail.chiitoi === refChi &&
    mineDetail.kokushi === refKoku;
  check('detail', okDetail, roundNo, `${hand}: 项目(std=${mineDetail.standard},7=${mineDetail.chiitoi},国=${mineDetail.kokushi}) 基准(std=${refStd},7=${refChi},国=${refKoku})`);
  if (!okDetail) {
    issues.push({
      name: 'detail',
      detail: `手牌 ${hand}：项目(std=${mineDetail.standard},7=${mineDetail.chiitoi},国=${mineDetail.kokushi}) ≠ 基准(std=${refStd},7=${refChi},国=${refKoku})`,
    });
  }

  // ---- ③ 和牌判定 ----
  const okWin = isWin(counts) === (refShanten === -1);
  check('isWin', okWin, roundNo, `${hand}: isWin=${isWin(counts)} 基准和了=${refShanten === -1}`);
  if (!okWin) issues.push({ name: 'isWin', detail: `手牌 ${hand}：isWin=${isWin(counts)} ≠ 基准和了=${refShanten === -1}` });

  // ---- ④ 最优切牌 ----
  const list = suggestDiscard(counts);
  const best = list[0];

  // 用天凤规则基准对全部切法算向听数，找全局最小
  let refMinShanten = 99;
  const refTied = [];
  for (let d = 0; d < 34; d++) {
    if (counts[d] === 0) continue;
    const after = cloneCounts(counts);
    after[d]--;
    const s = refCombined(after);
    if (s < refMinShanten) {
      refMinShanten = s;
      refTied.length = 0;
      refTied.push(d);
    } else if (s === refMinShanten) {
      refTied.push(d);
    }
  }

  // 项目推荐的向听数必须等于基准全局最小
  const okBestShanten = best.shanten === refMinShanten;
  // 项目推荐的牌必须属于基准的并列最优集合
  const okBestTile = refTied.includes(best.discard);

  // 若并列最优有多张，项目应选进张最多者 —— 用基准验证进张
  let refBestUkeire = -1;
  for (const d of refTied) {
    const after = cloneCounts(counts);
    after[d]--;
    const u = refUkeireCount(after);
    if (u > refBestUkeire) refBestUkeire = u;
  }
  const okBest = okBestShanten && okBestTile && best.ukeire === refBestUkeire;
  check('best', okBest, roundNo, `${hand}: 项目切${TILE_NAMES[best.discard]}(向听${best.shanten}进张${best.ukeire}) 基准最小向听=${fmt(refMinShanten)} 并列=[${refTied.map((t) => TILE_NAMES[t]).join(',')}] 基准最优进张=${refBestUkeire}`);
  if (!okBest) {
    issues.push({
      name: 'best',
      detail: `手牌 ${hand}：项目推荐切${TILE_NAMES[best.discard]}（向听${best.shanten}，进张${best.ukeire}）；基准最小向听=${fmt(refMinShanten)}（并列：${refTied.map((t) => TILE_NAMES[t]).join('/')}），并列中最优进张=${refBestUkeire}`,
    });
  }

  // ---- ⑤ 有效进张 ----
  const ukeire = calcUkeire(afterDiscard(counts, best.discard));
  // 用基准验证：摸后向听下降
  const afterBest = afterDiscard(counts, best.discard);
  const baseShanten = refCombined(afterBest);
  let refUkeireTotal = 0;
  const refUkeireTiles = [];
  const mineUkeireSet = new Set(ukeire.tiles.map((t) => t.tile));
  const mismatch = [];

  for (let t = 0; t < 34; t++) {
    if (afterBest[t] >= 4) continue;
    const before = afterBest[t];
    afterBest[t]++;
    const s = refCombined(afterBest);
    afterBest[t] = before;
    if (s < baseShanten) {
      refUkeireTotal += 4 - before;
      refUkeireTiles.push(t);
      if (!mineUkeireSet.has(t)) {
        mismatch.push(`漏报进张 ${TILE_NAMES[t]}`);
      }
    }
  }
  // 反向检查：项目报的进张基准是否确认
  for (const w of ukeire.tiles) {
    if (!refUkeireTiles.includes(w.tile)) {
      mismatch.push(`多报进张 ${TILE_NAMES[w.tile]}`);
    }
  }

  const okUkeire = mismatch.length === 0 && ukeire.count === refUkeireTotal;
  check('ukeire', okUkeire, roundNo, `${hand}: 项目进张=${ukeire.count}枚 基准=${refUkeireTotal}枚 ${mismatch.length ? mismatch.join('；') : ''}`);
  if (!okUkeire) {
    issues.push({
      name: 'ukeire',
      detail: `手牌 ${hand}（切${TILE_NAMES[best.discard]}后）：项目进张=${ukeire.count}枚，基准=${refUkeireTotal}枚；${mismatch.join('；') || '张数不一致'}`,
    });
  }

  return issues;
}

/** 切掉一张后的计数数组 */
function afterDiscard(counts, d) {
  const after = cloneCounts(counts);
  after[d]--;
  return after;
}

/** 用天凤规则基准计算 13 张牌的有效进张数（用于并列最优比较） */
function refUkeireCount(counts13) {
  const base = refCombined(counts13);
  let total = 0;
  for (let t = 0; t < 34; t++) {
    if (counts13[t] >= 4) continue;
    counts13[t]++;
    if (refCombined(counts13) < base) total += 4 - (counts13[t] - 1);
    counts13[t]--;
  }
  return total;
}

// ============================== 主循环 ==============================

console.log(`════════════════════════════════════════════`);
console.log(`  切牌练习逻辑 vs syanten 基准引擎 交叉验证`);
console.log(`  共 ${rounds} 轮`);
console.log(`════════════════════════════════════════════`);

const allIssues = [];
for (let r = 1; r <= rounds; r++) {
  const tiles = generateRandomHand();
  const issues = validateRound(r, tiles);
  allIssues.push(...issues);

  if (issues.length === 0) {
    const counts = toCounts(tiles);
    const best = suggestDiscard(counts)[0];
    console.log(
      `第 ${String(r).padStart(2)} 轮 ✓  ${formatCounts(counts)}  → 切${TILE_NAMES[best.discard]}（${best.shanten}向听 进张${best.ukeire}）`
    );
  } else {
    console.log(`第 ${String(r).padStart(2)} 轮 ✗  ${formatCounts(toCounts(tiles))}`);
    for (const i of issues) console.log(`        ↳ ${i.detail}`);
  }
}

// ============================== 汇总报告 ==============================

console.log(`\n════════════════════════════════════════════`);
console.log(`  汇总报告（${rounds} 轮）`);
console.log(`════════════════════════════════════════════`);

const names = [
  ['shanten', '① 综合向听数'],
  ['detail', '② 分牌型向听数'],
  ['isWin', '③ 和牌判定'],
  ['best', '④ 最优切牌'],
  ['ukeire', '⑤ 有效进张'],
];

let allPass = true;
for (const [key, label] of names) {
  const pass = stats.ok[key];
  const failCount = stats.fail[key].length;
  const rate = ((pass / rounds) * 100).toFixed(1);
  console.log(`${label}：${pass}/${rounds} 一致（${rate}%）`);
  if (failCount > 0) allPass = false;
}

if (allIssues.length > 0) {
  console.log(`\n不一致案例明细（共 ${allIssues.length} 条）：`);
  for (const i of allIssues) {
    console.log(`  - [${i.name}] ${i.detail}`);
  }
}

console.log(`\n${allPass ? '✅ 全部一致，策略无需调整' : '⚠️ 存在不一致，需要分析调整'}`);
process.exit(allPass ? 0 : 1);
