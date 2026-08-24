<template>
  <view class="container">
    <view class="page-title">向听数计算</view>
    <view class="page-desc">
      录入手牌（通常 13 张），计算距离听牌还差几次有效进张。0 = 听牌，-1 = 已和牌。
    </view>

    <view class="card">
      <view class="section-title">录入手牌（13 张）</view>
      <tile-picker :value="counts" :max="13" @input="counts = $event" />
    </view>

    <view v-if="error" class="card">
      <view class="error-text">{{ error }}</view>
    </view>

    <!-- 结果 -->
    <view v-if="detail" class="card">
      <view class="section-title">向听数</view>
      <view class="shanten-main">
        <text class="big-num" :class="detail.shanten <= 0 ? 'val-good' : ''">{{ shantenLabel(detail.shanten) }}</text>
      </view>

      <view class="type-row">
        <view class="type-item">
          <text class="type-label">标准型</text>
          <text class="type-value">{{ shantenLabel(detail.standard) }}</text>
        </view>
        <view class="type-item">
          <text class="type-label">七对子</text>
          <text class="type-value">{{ shantenLabel(detail.chiitoi) }}</text>
        </view>
        <view v-if="detail.kokushi <= 5" class="type-item">
          <text class="type-label">国士无双</text>
          <text class="type-value">{{ shantenLabel(detail.kokushi) }}</text>
        </view>
      </view>

      <!-- 听牌时展示待牌 -->
      <template v-if="waits.length > 0">
        <view class="sub-label">听牌 · 待牌（和牌张）</view>
        <view class="tile-row">
          <view v-for="(w, i) in waits" :key="'w' + i" class="wait-item">
            <tile-image :tile="w.tile" :size="64" highlight="success" />
            <text class="wait-cnt">×{{ w.remaining }}</text>
          </view>
        </view>
      </template>

      <view class="hint explain">
        向听数为 0 表示已听牌；为 1 表示再进一张有效牌即听牌；以此类推。
      </view>
    </view>
  </view>

  <!-- 自定义 TabBar -->
  <custom-tabbar :current="1" />
</template>

<script setup>
/**
 * 页面二：向听数计算
 * 同时给出标准型、七对子、国士无双三种牌型的向听数，取最小值。
 */
import { ref, watch } from 'vue';
import { emptyCounts, handSize } from '@/utils/tiles.js';
import { calcShantenDetail, getTenpaiWaits } from '@/utils/shanten.js';
import TilePicker from '@/components/tile-picker.vue';
import TileImage from '@/components/tile-image.vue';
import CustomTabbar from '@/components/custom-tabbar.vue';

const counts = ref(emptyCounts());
const error = ref('');
const detail = ref(null);
const waits = ref([]);

function shantenLabel(s) {
  if (s === -1) return '已和牌';
  if (s === 0) return '听牌';
  return `${s} 向听`;
}

function compute() {
  error.value = '';
  detail.value = null;
  waits.value = [];
  const n = handSize(counts.value);
  if (n !== 13) {
    error.value = '请录入 13 张手牌';
    return;
  }
  detail.value = calcShantenDetail(counts.value);
  // 仅当 13 张且听牌时，展示待牌
  if (n === 13 && detail.value.shanten === 0) {
    waits.value = getTenpaiWaits(counts.value);
  }
}

watch(counts, (v) => {
  const n = handSize(v);
  if (n === 13) compute();
  else {
    detail.value = null;
    waits.value = [];
  }
});
</script>

<style>
.shanten-main {
  text-align: center;
  padding: 16rpx 0;
  animation: popIn 0.45s ease both;
}
.val-good {
  color: var(--success);
}

.type-row {
  display: flex;
  gap: 16rpx;
  margin: 20rpx 0;
}
.type-item {
  flex: 1;
  padding: 16rpx;
  border-radius: 14rpx;
  background: #f0f6fd;
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: fadeUp 0.35s ease both;
}
.type-item:nth-child(1) { animation-delay: 0.05s; }
.type-item:nth-child(2) { animation-delay: 0.12s; }
.type-item:nth-child(3) { animation-delay: 0.19s; }
.type-label {
  font-size: 22rpx;
  color: var(--ink-sub);
}
.type-value {
  font-size: 30rpx;
  font-weight: 700;
  margin-top: 4rpx;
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
.wait-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: popIn 0.3s ease both;
}
.wait-item:nth-child(1) { animation-delay: 0.04s; }
.wait-item:nth-child(2) { animation-delay: 0.08s; }
.wait-item:nth-child(3) { animation-delay: 0.12s; }
.wait-item:nth-child(4) { animation-delay: 0.16s; }
.wait-item:nth-child(5) { animation-delay: 0.20s; }
.wait-item:nth-child(6) { animation-delay: 0.24s; }
.wait-item:nth-child(7) { animation-delay: 0.28s; }
.wait-item:nth-child(8) { animation-delay: 0.32s; }
.wait-cnt {
  font-size: 20rpx;
  color: var(--success);
  font-weight: 700;
  margin-top: 2rpx;
}
.explain {
  margin-top: 20rpx;
}

/* 底部留出自定义 TabBar 的空间 */
.container {
  padding-bottom: 180rpx;
}
</style>
