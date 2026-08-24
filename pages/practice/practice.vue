<template>
  <view class="container">
    <view class="page-title">切牌练习</view>
    <view class="page-desc">
      从 14 张手牌中选出应该切掉的那张，检验你的牌效判断力。
    </view>

    <!-- 答题区域 -->
    <view class="card">
      <view class="section-title">
        选择要切掉的牌
        <text class="title-winds">自风{{ windLabel(seatWind) }} · 场风{{ windLabel(roundWind) }}</text>
      </view>
      <view class="hand-row">
        <view
          v-for="(t, i) in currentTiles"
          :key="'t' + i"
          class="hand-tile"
          :class="{
            selected: selectedIndex === i,
            correct: showResult && isCorrectTile(t),
            wrong: showResult && selectedIndex === i && !isCorrectTile(t)
          }"
          @tap="selectTile(i)"
        >
          <tile-image :tile="t" :size="72" />
        </view>
      </view>

      <!-- 操作按钮 -->
      <view v-if="!showResult" class="action-row">
        <view
          class="btn btn-block confirm-btn"
          :class="{ disabled: selectedIndex === null }"
          @tap="confirm"
        >
          <text>确认选择</text>
        </view>
      </view>
    </view>

    <!-- 牌局设定（影响役牌判断） -->
    <view class="card">
      <view class="section-title">牌局设定（可选）</view>
      <view class="opt-row">
        <text class="opt-label">自风</text>
        <picker mode="selector" :range="windLabels" :value="windIndex(seatWind)" @change="seatWind = windValue($event.detail.value)">
          <view class="opt-picker">{{ windLabel(seatWind) }}</view>
        </picker>
      </view>
      <view class="opt-row">
        <text class="opt-label">场风</text>
        <picker mode="selector" :range="windLabels" :value="windIndex(roundWind)" @change="roundWind = windValue($event.detail.value)">
          <view class="opt-picker">{{ windLabel(roundWind) }}</view>
        </picker>
      </view>
    </view>

    <!-- 结果区域 -->
    <view v-if="showResult" class="card result-card" :class="isCorrect ? 'result-correct' : 'result-wrong'">
      <view class="result-header">
        <text v-if="isCorrect" class="result-icon">✓</text>
        <text v-else class="result-icon">✕</text>
        <text class="result-title">{{ isCorrect ? '回答正确！' : '回答错误' }}</text>
      </view>

      <view class="compare-row">
        <view class="compare-item">
          <text class="compare-label">你的选择</text>
          <view class="compare-tile">
            <tile-image :tile="selectedTile" :size="56" />
            <text class="compare-name">{{ tileName(selectedTile) }}</text>
          </view>
          <text class="compare-meta">{{ userShanten }}向听 · 进张{{ userUkeire }}枚</text>
        </view>

        <view class="compare-divider"></view>

        <view class="compare-item">
          <text class="compare-label">最优切牌</text>
          <view class="compare-tile">
            <tile-image :tile="bestTile" :size="56" />
            <text class="compare-name">{{ tileName(bestTile) }}</text>
          </view>
          <text class="compare-meta">{{ bestShanten }}向听 · 进张{{ bestUkeire }}枚</text>
        </view>
      </view>

      <view v-if="!isCorrect" class="hint advice-text">
        {{ advice }}
      </view>
      <view v-else class="hint advice-text advice-good">
        {{ advice }}
      </view>
    </view>

    <!-- 统计区域 -->
    <view class="card stats-card">
      <view class="section-title">练习统计</view>
      <view class="stats-row">
        <view class="stat-item">
          <text class="stat-value">{{ total }}</text>
          <text class="stat-label">总题数</text>
        </view>
        <view class="stat-item">
          <text class="stat-value stat-correct">{{ correctCount }}</text>
          <text class="stat-label">正确</text>
        </view>
        <view class="stat-item">
          <text class="stat-value">{{ accuracy }}%</text>
          <text class="stat-label">正确率</text>
        </view>
        <view class="stat-item">
          <text class="stat-value stat-streak">{{ streak }}</text>
          <text class="stat-label">连续正确</text>
        </view>
      </view>
      <view class="reset-row">
        <view class="btn btn-ghost reset-btn" @tap="resetStats">
          <text>重置记录</text>
        </view>
      </view>
    </view>

    <!-- 下一题按钮 -->
    <view v-if="showResult" class="btn btn-block next-btn" @tap="nextRound">
      <text>下一题</text>
    </view>
  </view>

  <!-- 自定义 TabBar -->
  <custom-tabbar :current="3" />
</template>

<script setup>
/**
 * 切牌练习页面
 * 随机生成 14 张牌，让用户选择切哪张，对比最优解
 */
import { ref, computed } from 'vue';
import { TILE_NAMES, emptyCounts, generateRandomHand } from '@/utils/tiles.js';
import { suggestDiscard } from '@/utils/suggestion.js';
import { generateAdvice } from '@/utils/advice.js';
import { PRIMARY } from '@/utils/theme.js';
import TileImage from '@/components/tile-image.vue';
import CustomTabbar from '@/components/custom-tabbar.vue';

// 当前手牌（tile 编号数组）
const currentTiles = ref([]);
const currentCounts = ref(emptyCounts());
const bestChoice = ref(null);
// 完整切牌候选列表（newRound 时计算一次，confirm 时复用，避免重复 DFS）
const allResults = ref([]);

// 用户选择
const selectedIndex = ref(null);
const showResult = ref(false);
// 动态建议文案（根据错误类型生成）
const advice = ref('');

// 统计
const total = ref(0);
const correctCount = ref(0);
const streak = ref(0);

// 牌局设定：自风 / 场风（影响役牌判断）
// 选择「随机」（undefined）时，每题自动随机分配一个风
const seatWind = ref(undefined);
const roundWind = ref(undefined);

// 风牌选项：随机 / 东 / 南 / 西 / 北
const windLabels = ['随机', '东', '南', '西', '北'];
const windValues = [undefined, 27, 28, 29, 30];

function windIndex(v) {
  const idx = windValues.indexOf(v);
  return idx === -1 ? 0 : idx;
}
function windValue(i) {
  return windValues[Number(i)];
}
function windLabel(v) {
  const idx = windValues.indexOf(v);
  return idx === -1 ? '随机' : windLabels[idx];
}
/** 随机分配一个风（东/南/西/北） */
function randomWind() {
  return 27 + Math.floor(Math.random() * 4);
}

// 计算属性
const tileName = (t) => TILE_NAMES[t];
const selectedTile = computed(() => selectedIndex.value !== null ? currentTiles.value[selectedIndex.value] : 0);
const bestTile = computed(() => bestChoice.value ? bestChoice.value.discard : 0);
const userShanten = ref(0);
const userUkeire = ref(0);
const bestShanten = computed(() => bestChoice.value ? bestChoice.value.shanten : 0);
const bestUkeire = computed(() => bestChoice.value ? bestChoice.value.ukeire : 0);
const isCorrect = computed(() => showResult.value && selectedIndex.value !== null && isCorrectTile(selectedTile.value));
const accuracy = computed(() => total.value > 0 ? Math.round(correctCount.value / total.value * 100) : 0);

/**
 * 判断是否为正确答案牌
 */
function isCorrectTile(tile) {
  if (!bestChoice.value) return false;
  return tile === bestChoice.value.discard;
}

/**
 * 初始化新一题
 */
function newRound() {
  selectedIndex.value = null;
  showResult.value = false;
  advice.value = '';

  // 自风/场风：用户未固定（随机）时，为本局随机分配一个风
  if (seatWind.value === undefined) seatWind.value = randomWind();
  if (roundWind.value === undefined) roundWind.value = randomWind();

  // 生成手牌并排序（万→筒→索→字，从小到大）
  const tiles = generateRandomHand().sort((a, b) => a - b);
  currentTiles.value = tiles;

  // 转换为 counts 格式
  const counts = emptyCounts();
  tiles.forEach(t => counts[t]++);
  currentCounts.value = counts;

  // 计算最优切牌（保存完整列表，confirm 时复用）
  const results = suggestDiscard(counts);
  allResults.value = results;
  bestChoice.value = results[0];
}

/**
 * 选择一张牌
 */
function selectTile(index) {
  if (showResult.value) return;
  selectedIndex.value = index;
}

/**
 * 确认选择
 */
function confirm() {
  if (selectedIndex.value === null) return;

  // 从已计算的候选列表中直接查找用户选择的牌（避免重复 DFS）
  const userResult = allResults.value.find(r => r.discard === selectedTile.value);
  if (userResult) {
    userShanten.value = userResult.shanten;
    userUkeire.value = userResult.ukeire;
  }

  showResult.value = true;
  total.value++;

  if (isCorrectTile(selectedTile.value)) {
    correctCount.value++;
    streak.value++;
    // 答对时给出轮换鼓励语（连续答对越多，彩蛋越丰富）
    advice.value = praiseText(streak.value);
  } else {
    streak.value = 0;
    // 根据错误类型生成针对性建议（含自风/场风设定）
    advice.value = generateAdvice(
      currentCounts.value,
      selectedTile.value,
      { shanten: userShanten.value, ukeire: userUkeire.value },
      { discard: bestChoice.value.discard, shanten: bestShanten.value, ukeire: bestUkeire.value },
      seatWind.value,
      roundWind.value
    );
  }

  saveStats();
}

/** 答对鼓励文案（按连续正确次数轮换，无 emoji 无口号） */
function praiseText(streak) {
  const pool = [
    '答对了，这手牌切得干净。',
    '正确，最优解就是这张。',
    '对，浮牌和搭子分得很清楚。',
    '答对了，下一题。',
  ];
  if (streak >= 5) {
    return `连对 ${streak} 题，这个状态可以。`;
  }
  if (streak >= 3) {
    return `连对 ${streak} 题，手感稳了。`;
  }
  // 用题目哈希轮换，避免连续同句
  return pool[Math.abs(currentTiles.value[0] * 7 + streak) % pool.length];
}

/**
 * 下一题
 */
function nextRound() {
  newRound();
}

/** 本地存储 key（练习统计持久化） */
const STATS_KEY = 'practice-stats';

/**
 * 保存统计到本地存储（uni.setStorageSync 在 H5/小程序/App 端通用）
 */
function saveStats() {
  try {
    uni.setStorageSync(STATS_KEY, {
      total: total.value,
      correctCount: correctCount.value,
      streak: streak.value,
    });
  } catch (e) {
    // 存储不可用（如隐私模式）时静默失败，不影响练习
  }
}

/**
 * 从本地存储恢复统计
 */
function loadStats() {
  try {
    const saved = uni.getStorageSync(STATS_KEY);
    if (saved && typeof saved === 'object') {
      total.value = saved.total || 0;
      correctCount.value = saved.correctCount || 0;
      streak.value = saved.streak || 0;
    }
  } catch (e) {
    // 读取失败时使用默认值 0
  }
}

/**
 * 重置统计记录
 */
function resetStats() {
  uni.showModal({
    title: '确认重置',
    content: '将清空所有练习记录，确定要重置吗？',
    confirmColor: PRIMARY,
    success: (res) => {
      if (res.confirm) {
        total.value = 0;
        correctCount.value = 0;
        streak.value = 0;
        saveStats();
      }
    }
  });
}

// 恢复上次的练习统计，再初始化第一题
loadStats();
newRound();
</script>

<style>
/* 牌局设定 */
.title-winds {
  margin-left: auto;
  font-size: 22rpx;
  font-weight: 500;
  color: var(--primary);
  background: #edf4fc;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
}

.opt-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14rpx 0;
  border-bottom: 1rpx solid var(--border);
}
.opt-row:last-child {
  border-bottom: none;
}
.opt-label {
  font-size: 26rpx;
}
.opt-picker {
  font-size: 26rpx;
  color: var(--primary);
  padding: 6rpx 20rpx;
  border-radius: 8rpx;
  background: #edf4fc;
}

/* 手牌区域 */
.hand-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  justify-content: center;
  margin: 20rpx 0;
}

.hand-tile {
  position: relative;
  border-radius: 10rpx;
  transition: all 0.2s ease;
  cursor: pointer;
}

.hand-tile.selected {
  transform: translateY(-12rpx);
}

.hand-tile.selected::after {
  content: '';
  position: absolute;
  inset: -4rpx;
  border: 4rpx solid var(--primary);
  border-radius: 12rpx;
  pointer-events: none;
}

.hand-tile.correct {
  transform: translateY(-12rpx);
}

.hand-tile.correct::after {
  content: '';
  position: absolute;
  inset: -4rpx;
  border: 4rpx solid var(--success);
  border-radius: 12rpx;
  pointer-events: none;
}

.hand-tile.wrong::after {
  border-color: var(--danger);
}

/* 操作按钮 */
.action-row {
  margin-top: 24rpx;
}

.confirm-btn {
  height: 88rpx;
  font-size: 30rpx;
}

.confirm-btn.disabled {
  opacity: 0.5;
  pointer-events: none;
}

/* 结果卡片 */
.result-card {
  animation: fadeUp 0.4s ease both;
}

.result-correct {
  border-left: 8rpx solid var(--success);
}

.result-wrong {
  border-left: 8rpx solid var(--danger);
}

.result-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.result-icon {
  width: 48rpx;
  height: 48rpx;
  line-height: 48rpx;
  text-align: center;
  border-radius: 50%;
  font-size: 28rpx;
  font-weight: 700;
}

.result-correct .result-icon {
  background: rgba(46, 164, 79, 0.12);
  color: var(--success);
}

.result-wrong .result-icon {
  background: rgba(229, 72, 77, 0.12);
  color: var(--danger);
}

.result-title {
  font-size: 32rpx;
  font-weight: 700;
}

/* 对比区域 */
.compare-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.compare-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.compare-label {
  font-size: 22rpx;
  color: var(--ink-sub);
}

.compare-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.compare-name {
  font-size: 24rpx;
  font-weight: 600;
}

.compare-meta {
  font-size: 22rpx;
  color: var(--ink-sub);
}

.compare-divider {
  width: 2rpx;
  height: 100rpx;
  background: var(--border);
}

/* 建议文案 */
.advice-text {
  margin-top: 20rpx;
  padding: 20rpx;
  border-radius: 12rpx;
  background: #f0f6fd;
  color: var(--ink);
  line-height: 1.7;
}

/* 答对鼓励：浅绿背景 */
.advice-good {
  background: #f0f9f2;
  color: var(--success);
  font-weight: 600;
}

/* 统计卡片 */
.stats-card {
  animation: fadeUp 0.5s ease both;
}

.stats-row {
  display: flex;
  gap: 16rpx;
}

.stat-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16rpx 0;
  background: #f0f6fd;
  border-radius: 12rpx;
}

.stat-value {
  font-size: 40rpx;
  font-weight: 800;
  color: var(--ink);
}

.stat-correct {
  color: var(--success);
}

.stat-streak {
  color: var(--primary);
}

.stat-label {
  font-size: 22rpx;
  color: var(--ink-sub);
  margin-top: 4rpx;
}

/* 下一题按钮 */
.next-btn {
  margin-top: 24rpx;
  height: 92rpx;
  font-size: 32rpx;
  letter-spacing: 2rpx;
}

/* 重置按钮 */
.reset-row {
  margin-top: 16rpx;
  display: flex;
  justify-content: center;
}

.reset-btn {
  height: 64rpx;
  padding: 0 40rpx;
  font-size: 24rpx;
  color: var(--ink-sub);
}

/* 底部留出自定义 TabBar 的空间 */
.container {
  padding-bottom: 200rpx;
}
</style>
