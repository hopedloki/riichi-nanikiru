<template>
  <view class="tabbar-wrapper">
    <!-- 毛玻璃 + 渐变背景 -->
    <view class="tabbar-bg"></view>

    <view class="tabbar">
      <!-- 滑动选中指示器 -->
      <view class="slider" :style="sliderStyle"></view>

      <!-- Tab 项 -->
      <view
        v-for="(item, index) in tabs"
        :key="index"
        class="tab-item"
        :class="{ active: current === index }"
        @tap="switchTab(index)"
      >
        <text class="tab-text">{{ item.text }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  current: { type: Number, default: 0 }
});

const tabs = [
  { path: '/pages/index/index', text: '切牌建议' },
  { path: '/pages/shanten/shanten', text: '向听数' },
  { path: '/pages/yaku/yaku', text: '胡牌分析' },
  { path: '/pages/practice/practice', text: '切牌练习' }
];

// 滑块样式：根据当前选中项计算位置
const sliderStyle = computed(() => {
  return {
    transform: `translateX(${props.current * 100}%)`
  };
});

function switchTab(index) {
  if (index === props.current) return;
  uni.switchTab({ url: tabs[index].path });
}
</script>

<style scoped>
.tabbar-wrapper {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 999;
  padding-bottom: env(safe-area-inset-bottom);
}

.tabbar-bg {
  position: absolute;
  inset: 0;
  background: var(--tabbar-grad);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  box-shadow: 0 -6rpx 24rpx rgba(var(--primary-rgb), 0.10);
}

.tabbar {
  position: relative;
  display: flex;
  align-items: center;
  height: 110rpx;
  padding: 0 20rpx;
}

/* 滑动选中指示器 */
.slider {
  position: absolute;
  top: 12rpx;
  left: 20rpx;
  width: calc((100% - 40rpx) / 4);
  height: 72rpx;
  background: linear-gradient(135deg, rgba(var(--primary-rgb), 0.15) 0%, rgba(var(--primary-rgb), 0.20) 100%);
  border-radius: 16rpx;
  transition: transform 1s cubic-bezier(0.4, 0, 0.2, 1);
  pointer-events: none;
}

.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  position: relative;
  z-index: 1;
}

.tab-icon {
  width: 44rpx;
  height: 44rpx;
  display: none;
}

.tab-text {
  font-size: 22rpx;
  color: var(--tab-inactive);
  font-weight: 500;
  transition: color 0.3s ease;
}

.active .tab-text {
  color: var(--primary);
  font-weight: 700;
}
</style>
