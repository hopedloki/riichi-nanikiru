<template>
  <view class="container">
    <view class="page-title">胡牌分析</view>
    <view class="page-desc">
      录入 14 张牌，判断是否和牌，列出所有役种与番数，并计算符数与精确得点。
    </view>

    <view class="card">
      <view class="section-title">录入手牌（14 张）</view>
      <tile-picker :value="counts" :max="14" @input="counts = $event" />
    </view>

    <!-- 游戏状态选项 -->
    <view class="card">
      <view class="section-title">游戏状态（可选）</view>

      <view class="opt-row">
        <text class="opt-label">门清</text>
        <switch :checked="opts.menzen" :color="PRIMARY" @change="opts.menzen = $event.detail.value" />
      </view>
      <view class="opt-row">
        <text class="opt-label">自摸</text>
        <switch :checked="opts.tsumo" :color="PRIMARY" @change="opts.tsumo = $event.detail.value" />
      </view>
      <view class="opt-row">
        <text class="opt-label">立直</text>
        <switch :checked="opts.riichi" :color="PRIMARY" @change="opts.riichi = $event.detail.value" />
      </view>

      <view class="opt-row">
        <text class="opt-label">庄家（影响得点）</text>
        <switch :checked="isDealer" :color="PRIMARY" @change="isDealer = $event.detail.value" />
      </view>
      <view class="opt-row">
        <text class="opt-label">自风</text>
        <picker mode="selector" :range="windLabels" :value="windIndex(opts.seatWind)" @change="opts.seatWind = windValue($event.detail.value)">
          <view class="opt-picker">{{ windLabel(opts.seatWind) }}</view>
        </picker>
      </view>
      <view class="opt-row">
        <text class="opt-label">场风</text>
        <picker mode="selector" :range="windLabels" :value="windIndex(opts.roundWind)" @change="opts.roundWind = windValue($event.detail.value)">
          <view class="opt-picker">{{ windLabel(opts.roundWind) }}</view>
        </picker>
      </view>

      <!-- 和牌张（决定听牌形符数） -->
      <view class="opt-divider">和牌张（决定听牌形符数，可选）</view>
      <view class="win-tiles">
        <view
          v-for="(t, i) in handTiles"
          :key="'w' + i"
          class="win-tile"
          :class="{ active: winTileIndex === i }"
          @tap="toggleWinTile(i)"
        >
          <tile-image :tile="t" :size="40" />
        </view>
        <view v-if="handTiles.length === 0" class="hint">先录入手牌</view>
      </view>

      <!-- 进阶状况役 -->
      <view class="opt-divider">进阶状况役</view>
      <view class="opt-row">
        <text class="opt-label">双立直</text>
        <switch :checked="opts.doubleRiichi" :color="PRIMARY" @change="opts.doubleRiichi = $event.detail.value" />
      </view>
      <view class="opt-row">
        <text class="opt-label">一发</text>
        <switch :checked="opts.ippatsu" :color="PRIMARY" @change="opts.ippatsu = $event.detail.value" />
      </view>
      <view class="opt-row">
        <text class="opt-label">岭上开花</text>
        <switch :checked="opts.rinshan" :color="PRIMARY" @change="opts.rinshan = $event.detail.value" />
      </view>
      <view class="opt-row">
        <text class="opt-label">海底摸月</text>
        <switch :checked="opts.haitei" :color="PRIMARY" @change="opts.haitei = $event.detail.value" />
      </view>
      <view class="opt-row">
        <text class="opt-label">河底捞鱼</text>
        <switch :checked="opts.houtei" :color="PRIMARY" @change="opts.houtei = $event.detail.value" />
      </view>
      <view class="opt-row">
        <text class="opt-label">天和（庄家第一巡自摸）</text>
        <switch :checked="opts.tenhou" :color="PRIMARY" @change="opts.tenhou = $event.detail.value" />
      </view>
      <view class="opt-row">
        <text class="opt-label">地和（闲家第一巡自摸）</text>
        <switch :checked="opts.chiihou" :color="PRIMARY" @change="opts.chiihou = $event.detail.value" />
      </view>
    </view>

    <view v-if="error" class="card">
      <view class="error-text">{{ error }}</view>
    </view>

    <!-- 结果 -->
    <view v-if="result" class="card">
      <view class="section-title">判定结果</view>

      <view class="result-head">
        <text v-if="result.isWin" class="win-text">✓ 和牌</text>
        <text v-else class="lose-text">✕ 未和牌</text>
        <text v-if="result.isWin" class="han-text">共 {{ result.han }} 番 · {{ fuText }}</text>
      </view>

      <template v-if="result.isWin">
        <!-- 得点 -->
        <view v-if="scoreInfo" class="score-box">
          <view class="score-grid">
            <view class="score-cell">
              <text class="score-label">子家荣和</text>
              <text class="score-val">{{ scoreInfo.points.childRon }}</text>
            </view>
            <view class="score-cell">
              <text class="score-label">子家自摸</text>
              <text class="score-val">{{ scoreInfo.points.childTsumo[0] }}·{{ scoreInfo.points.childTsumo[1] }}</text>
            </view>
            <view class="score-cell">
              <text class="score-label">庄家荣和</text>
              <text class="score-val">{{ scoreInfo.points.dealerRon }}</text>
            </view>
            <view class="score-cell">
              <text class="score-label">庄家自摸</text>
              <text class="score-val">{{ scoreInfo.points.dealerTsumo }} 全</text>
            </view>
          </view>
          <view class="score-meta">
            基础点 {{ scoreInfo.base }} 点 · {{ scoreInfo.level }}
            <text v-if="scoreInfo.level === '通常'" class="hint">（自摸：子家各付 X、庄家付 2X，已按切り上げ计）</text>
          </view>
          <!-- 符数明细 -->
          <view v-if="fuInfo && fuInfo.parts.length > 1" class="fu-detail">
            <text v-for="(p, i) in fuInfo.parts" :key="'p' + i" class="fu-item">{{ p.name }}+{{ p.fu }}</text>
          </view>
        </view>

        <view class="yaku-list">
          <view v-for="(y, i) in result.yaku" :key="'y' + i" class="yaku-item">
            <text class="yaku-name">{{ y.name }}</text>
            <text v-if="y.yakuman" class="yaku-han yakuman">役满</text>
            <text v-else class="yaku-han">{{ y.han }} 番</text>
          </view>
        </view>
        <view v-if="result.yaku.length === 0" class="hint">
          本手牌型完整但无役（0 番），实际对局需立直或凑成其他役方可和牌。
        </view>
      </template>
      <template v-else>
        <view class="hint">该 14 张牌无法构成和牌牌型，请检查张数与组合。</view>
      </template>
    </view>
  </view>

  <!-- 自定义 TabBar -->
  <custom-tabbar :current="2" />
</template>

<script setup>
/**
 * 页面三：胡牌分析
 * 通过 judgeHand 判定和牌并列举全部役种与番数，
 * 通过 calcFu / calcScore 计算符数与精确得点。
 */
import { ref, reactive, computed, watch } from 'vue';
import { emptyCounts, handSize, countsToTiles } from '@/utils/tiles.js';
import { judgeHand } from '@/utils/yaku.js';
import { calcFu, calcScore } from '@/utils/score.js';
import { PRIMARY } from '@/utils/theme.js';
import TilePicker from '@/components/tile-picker.vue';
import TileImage from '@/components/tile-image.vue';
import CustomTabbar from '@/components/custom-tabbar.vue';

const counts = ref(emptyCounts());
const error = ref('');
const result = ref(null);

const opts = reactive({
  menzen: true,
  tsumo: false,
  riichi: false,
  doubleRiichi: false,
  ippatsu: false,
  rinshan: false,
  haitei: false,
  houtei: false,
  tenhou: false,
  chiihou: false,
  seatWind: undefined,
  roundWind: undefined,
});

// 庄家开关（仅影响得点显示）
const isDealer = ref(false);
// 和牌张（决定听牌形符数，可选）
const winTileIndex = ref(null);

// 手牌列表（供和牌张选择）
const handTiles = computed(() => countsToTiles(counts.value));
const winTile = computed(() =>
  winTileIndex.value !== null ? handTiles.value[winTileIndex.value] : null
);

// 符数与得点（响应 opts / winTile 变化自动重算）
const fuInfo = computed(() => {
  if (!result.value || !result.value.isWin) return null;
  const yakumanCount = (result.value.yaku || []).filter((y) => y.yakuman).length;
  if (yakumanCount > 0) return { fu: 0, parts: [{ name: '役满（不计符）', fu: 0 }] };
  return calcFu(counts.value, winTile.value, {
    tsumo: opts.tsumo,
    menzen: opts.menzen,
    seatWind: opts.seatWind,
    roundWind: opts.roundWind,
  });
});
const scoreInfo = computed(() => {
  if (!result.value || !result.value.isWin) return null;
  const yakumanCount = (result.value.yaku || []).filter((y) => y.yakuman).length;
  const fu = fuInfo.value ? fuInfo.value.fu : 0;
  return calcScore(result.value.han, fu, yakumanCount);
});
const fuText = computed(() => {
  const yk = (result.value?.yaku || []).filter((y) => y.yakuman).length;
  if (yk > 0) return '役满';
  return fuInfo.value ? `${fuInfo.value.fu} 符` : '';
});

/** 点击和牌张：选中 / 再次点击取消 */
function toggleWinTile(i) {
  winTileIndex.value = winTileIndex.value === i ? null : i;
}

// 风牌选项：无 / 东 / 南 / 西 / 北
const windLabels = ['无', '东', '南', '西', '北'];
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
  return idx === -1 ? '无' : windLabels[idx];
}

function compute() {
  error.value = '';
  result.value = null;
  if (handSize(counts.value) !== 14) {
    error.value = '请录入 14 张牌';
    return;
  }
  const r = judgeHand(counts.value, { ...opts });
  if (!r) {
    result.value = { isWin: false };
    return;
  }
  result.value = r;
}

watch(counts, (v) => {
  if (handSize(v) === 14) compute();
  else result.value = null;
  winTileIndex.value = null;
});
watch(opts, () => {
  if (handSize(counts.value) === 14) compute();
});
</script>

<style>
.opt-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 0;
  border-bottom: 1rpx solid var(--border);
}
.opt-row:last-child {
  border-bottom: none;
}
.opt-divider {
  margin: 20rpx 0 4rpx;
  padding-top: 20rpx;
  border-top: 1rpx dashed var(--border);
  font-size: 22rpx;
  color: var(--ink-sub);
}
.opt-label {
  font-size: 28rpx;
}
.opt-picker {
  font-size: 28rpx;
  color: var(--primary);
  padding: 8rpx 20rpx;
  border-radius: 8rpx;
  background: #edf4fc;
}

/* 和牌张选择 */
.win-tiles {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  padding: 16rpx 0 8rpx;
}
.win-tile {
  border-radius: 8rpx;
  padding: 4rpx;
  border: 3rpx solid transparent;
  transition: all 0.2s ease;
}
.win-tile.active {
  border-color: var(--primary);
  background: #edf4fc;
  transform: translateY(-4rpx);
}

/* 得点展示 */
.score-box {
  margin: 8rpx 0 16rpx;
  padding: 20rpx;
  border-radius: 16rpx;
  background: #f0f6fd;
  animation: fadeUp 0.35s ease both;
}
.score-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}
.score-cell {
  flex: 1;
  min-width: calc(50% - 12rpx);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12rpx 0;
  border-radius: 12rpx;
  background: #ffffff;
}
.score-label {
  font-size: 22rpx;
  color: var(--ink-sub);
}
.score-val {
  font-size: 32rpx;
  font-weight: 800;
  color: var(--primary);
  margin-top: 4rpx;
}
.score-meta {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--ink-sub);
  text-align: center;
}
.fu-detail {
  margin-top: 10rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  justify-content: center;
}
.fu-item {
  font-size: 20rpx;
  color: var(--ink-sub);
  background: #ffffff;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
}

.result-head {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 16rpx;
  animation: fadeUp 0.3s ease both;
}
.win-text {
  font-size: 40rpx;
  font-weight: 800;
  color: var(--success);
  animation: popIn 0.4s ease both;
}
.lose-text {
  font-size: 40rpx;
  font-weight: 800;
  color: var(--danger);
}
.han-text {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--primary);
  margin-left: auto;
}

.yaku-list {
  display: flex;
  flex-direction: column;
}
.yaku-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 0;
  border-bottom: 1rpx solid var(--border);
  animation: fadeUp 0.3s ease both;
}
/* 役种逐条淡入 */
.yaku-item:nth-child(1) { animation-delay: 0.04s; }
.yaku-item:nth-child(2) { animation-delay: 0.08s; }
.yaku-item:nth-child(3) { animation-delay: 0.12s; }
.yaku-item:nth-child(4) { animation-delay: 0.16s; }
.yaku-item:nth-child(5) { animation-delay: 0.20s; }
.yaku-item:nth-child(6) { animation-delay: 0.24s; }
.yaku-item:nth-child(7) { animation-delay: 0.28s; }
.yaku-item:nth-child(8) { animation-delay: 0.32s; }
.yaku-item:last-child {
  border-bottom: none;
}
.yaku-name {
  font-size: 28rpx;
}
.yaku-han {
  font-size: 26rpx;
  color: var(--primary);
  font-weight: 700;
}
.yaku-han.yakuman {
  color: #c02032;
}

/* 底部留出自定义 TabBar 的空间 */
.container {
  padding-bottom: 180rpx;
}
</style>
