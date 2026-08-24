<template>
  <view class="container">
    <view class="page-title">最优切牌建议</view>
    <view class="page-desc">
      录入 13 张手牌 + 1 张摸牌（共 14 张），计算切掉哪张牌后进张效率（牌效）最高。
    </view>

    <view class="card">
      <view class="section-title">录入手牌（14 张）</view>
      <tile-picker :value="counts" :max="14" @input="counts = $event" />
      <view class="btn btn-block compute-btn" @tap="compute"><text>计算建议</text></view>
    </view>

    <view v-if="error" class="card">
      <view class="error-text">{{ error }}</view>
    </view>

    <!-- 推荐结果 -->
    <view v-if="result" class="card">
      <view class="section-title">推荐结果</view>

      <view class="discard-box">
        <view class="discard-label">建议切掉</view>
        <view class="discard-tile">
          <tile-image :tile="result.best.discard" :size="96" highlight="danger" />
          <text class="discard-name">{{ tileName(result.best.discard) }}</text>
        </view>
      </view>

      <view class="metric-row">
        <view class="metric">
          <text class="metric-label">切牌后向听数</text>
          <text class="metric-value" :class="result.best.shanten <= 0 ? 'val-good' : ''">
            {{ shantenLabel(result.best.shanten) }}
          </text>
        </view>
        <view class="metric">
          <text class="metric-label">有效进张</text>
          <text class="metric-value val-good">{{ result.best.ukeire }} 枚</text>
        </view>
      </view>

      <!-- 切牌后手牌 -->
      <view class="sub-label">切牌后手牌（13 张）</view>
      <view class="tile-row">
        <tile-image v-for="(t, i) in result.keptTiles" :key="'k' + i" :tile="t" :size="64" />
      </view>

      <!-- 有效进张 -->
      <view class="sub-label">有效进张（摸到可提升向听）</view>
      <view class="tile-row">
        <view v-for="(w, i) in result.ukeireTiles" :key="'u' + i" class="ukeire-item">
          <tile-image :tile="w.tile" :size="64" highlight="success" />
          <text class="ukeire-cnt">×{{ w.remaining }}</text>
        </view>
        <view v-if="result.ukeireTiles.length === 0" class="hint">无（已和牌）</view>
      </view>

      <!-- 备选切牌 -->
      <view class="sub-label">备选切牌方案</view>
      <view class="alt-list">
        <view v-for="(a, i) in result.alternatives" :key="'a' + i" class="alt-item">
          <tile-image :tile="a.discard" :size="44" />
          <text class="alt-text">切 {{ tileName(a.discard) }}</text>
          <text class="alt-meta">向听 {{ shantenLabel(a.shanten) }} · 进张 {{ a.ukeire }}</text>
        </view>
      </view>
    </view>
  </view>

  <!-- 自定义 TabBar -->
  <custom-tabbar :current="0" />
</template>

<script setup>
/**
 * 页面一：最优切牌建议
 * 遍历 14 张牌的每种切法，取向听数最小、进张最多者作为推荐。
 */
import { ref, watch } from 'vue';
import { emptyCounts, handSize, countsToTiles, cloneCounts, TILE_NAMES } from '@/utils/tiles.js';
import { suggestDiscard } from '@/utils/suggestion.js';
import TilePicker from '@/components/tile-picker.vue';
import TileImage from '@/components/tile-image.vue';
import CustomTabbar from '@/components/custom-tabbar.vue';

const counts = ref(emptyCounts());
const error = ref('');
const result = ref(null);

const tileName = (t) => TILE_NAMES[t];

/** 向听数转显示文字 */
function shantenLabel(s) {
  if (s === -1) return '已和牌';
  if (s === 0) return '听牌';
  return `${s} 向听`;
}

function compute() {
  error.value = '';
  result.value = null;
  if (handSize(counts.value) !== 14) {
    error.value = '请录入 14 张牌（13 张手牌 + 1 张摸牌）';
    return;
  }
  const list = suggestDiscard(counts.value);
  if (list.length === 0) {
    error.value = '无法计算';
    return;
  }
  const best = list[0];
  // 切牌后保留的手牌
  const kept = cloneCounts(counts.value);
  kept[best.discard]--;
  result.value = {
    best,
    keptTiles: countsToTiles(kept),
    ukeireTiles: best.ukeireTiles,
    alternatives: list.slice(0, 5),
  };
}

// 录满 14 张自动计算
watch(counts, (v) => {
  if (handSize(v) === 14) compute();
  else result.value = null;
});
</script>

<style>
.compute-btn {
  margin-top: 24rpx;
  width: 100%;
  height: 92rpx;
  min-height: 92rpx;
  font-size: 32rpx;
  letter-spacing: 2rpx;
}

.discard-box {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 20rpx;
}
.discard-label {
  font-size: 26rpx;
  color: var(--ink-sub);
}
.discard-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: popIn 0.4s ease both;
}
.discard-name {
  margin-top: 6rpx;
  font-size: 26rpx;
  font-weight: 700;
  color: var(--danger);
}

.metric-row {
  display: flex;
  gap: 20rpx;
  margin-bottom: 20rpx;
}
.metric {
  flex: 1;
  padding: 20rpx;
  border-radius: 16rpx;
  background: #f0f6fd;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.metric-label {
  font-size: 22rpx;
  color: var(--ink-sub);
}
.metric-value {
  font-size: 40rpx;
  font-weight: 700;
  margin-top: 6rpx;
}
.val-good {
  color: var(--success);
}

.sub-label {
  font-size: 24rpx;
  color: var(--ink-sub);
  margin: 20rpx 0 10rpx;
}
.tile-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}
.ukeire-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: popIn 0.3s ease both;
}
/* 有效进张牌依次弹入，形成「摸牌揭示」的节奏感 */
.ukeire-item:nth-child(1) { animation-delay: 0.04s; }
.ukeire-item:nth-child(2) { animation-delay: 0.08s; }
.ukeire-item:nth-child(3) { animation-delay: 0.12s; }
.ukeire-item:nth-child(4) { animation-delay: 0.16s; }
.ukeire-item:nth-child(5) { animation-delay: 0.20s; }
.ukeire-item:nth-child(6) { animation-delay: 0.24s; }
.ukeire-item:nth-child(7) { animation-delay: 0.28s; }
.ukeire-item:nth-child(8) { animation-delay: 0.32s; }
.ukeire-cnt {
  font-size: 20rpx;
  color: var(--success);
  font-weight: 700;
  margin-top: 2rpx;
}

.alt-list {
  display: flex;
  flex-direction: column;
}
.alt-item {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 12rpx 0;
  border-bottom: 1rpx solid var(--border);
}
.alt-item:last-child {
  border-bottom: none;
}
.alt-text {
  font-size: 26rpx;
}
.alt-meta {
  margin-left: auto;
  font-size: 24rpx;
  color: var(--ink-sub);
}

/* 底部留出自定义 TabBar 的空间 */
.container {
  padding-bottom: 180rpx;
}
</style>
