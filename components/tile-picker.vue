<template>
  <view class="picker">
    <!-- 已选手牌展示区 -->
    <view class="selected">
      <view v-for="(t, i) in selectedTiles" :key="'s' + i" class="sel-item" @tap="remove(t)">
        <tile-image :tile="t" :size="72" />
        <view class="sel-del">×</view>
      </view>
      <view v-if="selectedTiles.length === 0" class="empty">点击下方牌面选牌</view>
    </view>
    <view class="count" :class="{ 'count-full': selectedTiles.length >= max }">
      已选 {{ selectedTiles.length }} / {{ max }} 张
    </view>

    <!-- 34 种牌面选择区（点击添加） -->
    <view class="palette">
      <view
        v-for="(name, t) in names"
        :key="'p' + t"
        class="pal-item"
        @tap="add(t)"
      >
        <tile-image :tile="t" :size="54" :highlight="counts[t] ? 'success' : ''" />
        <text class="pname">{{ name }}</text>
        <text v-if="counts[t]" class="pcnt">×{{ counts[t] }}</text>
      </view>
    </view>

    <!-- 文本输入（快捷输入） -->
    <view class="textrow">
      <input
        class="txt"
        v-model="text"
        placeholder="或直接输入，如 123456789m123p11z"
        confirm-type="done"
        @confirm="applyText"
      />
      <view class="btn btn-ghost row-btn" @tap="applyText"><text>解析</text></view>
      <view class="btn btn-ghost row-btn" @tap="clear"><text>清空</text></view>
    </view>
    <view v-if="errMsg" class="error-text">{{ errMsg }}</view>
  </view>
</template>

<script setup>
/**
 * tile-picker.vue —— 手牌选择器（三个页面共用）
 *
 * 通过「点击牌面」或「文本输入」两种方式录入手牌。
 * 组件持有 value（34 长度计数数组），通过 input 事件把最新手牌同步给父组件。
 * 使用方式（Vue2 风格 value/input，兼容 Vue3）：
 *   <tile-picker :value="counts" :max="14" @input="counts = $event" />
 */
import { ref, computed } from 'vue';
import {
  TILE_NAMES,
  emptyCounts,
  countsToTiles,
  parseHand,
  handSize,
  cloneCounts,
} from '@/utils/tiles.js';
import TileImage from './tile-image.vue';

const props = defineProps({
  value: { type: Array, default: () => emptyCounts() },
  max: { type: Number, default: 14 },
});
const emit = defineEmits(['input']);

const text = ref('');
const errMsg = ref('');
const names = TILE_NAMES;

// 当前手牌计数（来自父组件）
const counts = computed(() => props.value);
// 展开为有序牌列表用于展示
const selectedTiles = computed(() => countsToTiles(props.value));

/** 把最新计数同步给父组件 */
function commit(next) {
  emit('input', next);
}

/** 添加一张牌 */
function add(t) {
  const c = cloneCounts(props.value);
  if (handSize(c) >= props.max) {
    errMsg.value = `最多只能选 ${props.max} 张牌`;
    return;
  }
  if (c[t] >= 4) {
    errMsg.value = '同一种牌最多 4 张';
    return;
  }
  c[t]++;
  errMsg.value = '';
  commit(c);
}

/** 移除一张牌（点击已选区域） */
function remove(t) {
  const c = cloneCounts(props.value);
  if (c[t] > 0) c[t]--;
  commit(c);
}

/** 清空 */
function clear() {
  commit(emptyCounts());
  errMsg.value = '';
  text.value = '';
}

/** 解析文本输入 */
function applyText() {
  if (!text.value.trim()) return;
  const { counts, error } = parseHand(text.value);
  if (error) {
    errMsg.value = error;
    return;
  }
  if (handSize(counts) > props.max) {
    errMsg.value = `最多只能选 ${props.max} 张牌（当前 ${handSize(counts)} 张）`;
    return;
  }
  commit(counts);
  errMsg.value = '';
}
</script>

<style>
.picker {
  display: flex;
  flex-direction: column;
}

/* 已选区域 */
.selected {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12rpx;
  min-height: 120rpx;
  padding: 16rpx;
  border: 2rpx dashed var(--border);
  border-radius: 16rpx;
  background: #f0f6fd;
}
.sel-item {
  position: relative;
}
.sel-del {
  position: absolute;
  top: -10rpx;
  right: -10rpx;
  width: 32rpx;
  height: 32rpx;
  line-height: 30rpx;
  text-align: center;
  border-radius: 50%;
  background: var(--danger);
  color: #fff;
  font-size: 22rpx;
  font-weight: 700;
}
.empty {
  color: #b3bccb;
  font-size: 26rpx;
  width: 100%;
  text-align: center;
}

.count {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--ink-sub);
  text-align: right;
}
.count-full {
  color: var(--success);
  font-weight: 600;
}

/* 牌面选择区 */
.palette {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 16rpx;
}
.pal-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: calc(20% - 8rpx);
  margin-bottom: 12rpx;
}
.pname {
  font-size: 20rpx;
  color: var(--ink-sub);
  margin-top: 4rpx;
}
.pcnt {
  font-size: 20rpx;
  color: var(--success);
  font-weight: 700;
  margin-top: -2rpx;
}

/* 文本输入行 */
.textrow {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 20rpx;
}
.txt {
  flex: 1;
  height: 72rpx;
  padding: 0 20rpx;
  border-radius: 12rpx;
  background: #edf3fb;
  font-size: 26rpx;
}
.row-btn {
  height: 72rpx;
  padding: 0 28rpx;
  font-size: 26rpx;
}
</style>
