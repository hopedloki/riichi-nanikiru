<template>
  <view class="tile" :class="hlClass" :style="styleObj">
    <image class="tile-img" :src="src" mode="aspectFit" />
  </view>
</template>

<script setup>
/**
 * tile-image.vue —— 单张麻将牌展示组件
 *
 * 通过 <image> 加载 /static/tiles/ 下的 SVG 矢量牌面（可无损缩放、清晰美观）。
 * 支持通过 highlight 高亮边框：
 *   - danger   红色高亮（建议切掉的牌）
 *   - success  绿色高亮（有效进张 / 待牌）
 *   - dim      变暗（非关键牌）
 */
import { computed } from 'vue';
import { tileSvgPath } from '@/utils/tiles.js';

const props = defineProps({
  tile: { type: Number, required: true },
  highlight: { type: String, default: '' },
  size: { type: Number, default: 64 }, // 宽度（rpx），高度按 3:4 比例自动计算
});

const src = computed(() => tileSvgPath(props.tile));

const hlClass = computed(() => (props.highlight ? `hl-${props.highlight}` : ''));

const styleObj = computed(() => {
  const w = props.size;
  const h = Math.round((w * 4) / 3);
  return { width: `${w}rpx`, height: `${h}rpx` };
});
</script>

<style>
.tile {
  position: relative;
  border-radius: 8rpx;
  overflow: hidden;
  background: #fbfcfe;
  box-shadow: 0 2rpx 6rpx rgba(var(--primary-rgb), 0.15);
  flex-shrink: 0;
}
.tile-img {
  width: 100%;
  height: 100%;
  display: block;
}
/* 高亮边框 */
.hl-danger {
  box-shadow: 0 0 0 4rpx var(--danger);
  animation: dangerPulse 1.6s ease-in-out infinite;
}
/* 危险高亮呼吸效果：光环向外扩散再收回，引导视线到「建议切掉的牌」 */
@keyframes dangerPulse {
  0%, 100% { box-shadow: 0 0 0 4rpx var(--danger); }
  50%      { box-shadow: 0 0 0 12rpx rgba(var(--danger-rgb), 0.25); }
}
.hl-success {
  box-shadow: 0 0 0 4rpx var(--success);
}
.hl-dim {
  opacity: 0.35;
  box-shadow: none;
}
</style>
