<script>
export default {
  onLaunch() {
    // 应用启动钩子，可在此做全局初始化
  },
}
</script>

<style>
/* =====================================================================
   App.vue 全局样式 —— 定义整套浅色主题的设计变量与通用样式
   设计取向：浅色、现代、渐变，避免 emoji 图标，全部使用文字与图形。
   ===================================================================== */

page {
  /* 主题色变量 —— 浅蓝主题 */
  --bg-grad-start: #f0f7ff;
  --bg-grad-end: #e2effb;
  --card-bg: #ffffff;
  --ink: #2b3440;          /* 主文字 */
  --ink-sub: #6b7484;      /* 次级文字 */
  --primary: #5ba3e6;      /* 主色（浅蓝） */
  --primary-deep: #4890d0;
  --primary-rgb: 91, 163, 230;  /* 主色 RGB 三元组（用于 rgba() 透明色） */
  --primary-grad: linear-gradient(135deg, #80c4f9 0%, #5ba3e6 100%);
  --danger: #e5484d;       /* 建议切牌（红） */
  --danger-rgb: 229, 72, 77;
  --success: #2ea44f;      /* 进张（绿） */
  --success-rgb: 46, 164, 79;
  --border: #dce8f5;
  --shadow: 0 6rpx 24rpx rgba(var(--primary-rgb), 0.10);
  /* TabBar 专用（与 pages.json 中 tabBar.color 保持同步） */
  --tab-inactive: #8a92a6;
  --tabbar-grad: linear-gradient(180deg, rgba(234, 243, 254, 0.85) 0%, rgba(245, 249, 255, 0.90) 40%, rgba(255, 255, 255, 0.95) 100%);

  background-color: var(--bg-grad-start);
  background-image: linear-gradient(160deg, var(--bg-grad-start) 0%, var(--bg-grad-end) 100%);
  color: var(--ink);
  font-size: 28rpx;
  line-height: 1.6;
  min-height: 100vh;
}

/* 居中容器（移动端铺满，桌面端限制最大宽度） */
.container {
  max-width: 760px;
  margin: 0 auto;
  padding: 24rpx 24rpx 60rpx;
  box-sizing: border-box;
}

/* 卡片 */
.card {
  background: var(--card-bg);
  border-radius: 20rpx;
  padding: 28rpx;
  box-shadow: var(--shadow);
  margin-bottom: 24rpx;
  animation: fadeUp 0.38s ease both;
}

/* 页面标题 */
.page-title {
  font-size: 40rpx;
  font-weight: 700;
  color: var(--ink);
  margin-bottom: 8rpx;
}

.page-desc {
  font-size: 24rpx;
  color: var(--ink-sub);
  margin-bottom: 24rpx;
}

/* 区块标题 */
.section-title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--ink);
  margin: 16rpx 0 12rpx;
  display: flex;
  align-items: center;
}

.section-title::before {
  content: '';
  width: 8rpx;
  height: 28rpx;
  border-radius: 4rpx;
  background: var(--primary-grad);
  margin-right: 12rpx;
}

/* 按钮 */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 48rpx;
  border-radius: 999rpx;
  font-size: 30rpx;
  font-weight: 600;
  line-height: 1.2;
  border: none;
  box-sizing: border-box;
  color: #fff;
  background: var(--primary-grad);
  box-shadow: 0 8rpx 20rpx rgba(91, 163, 230, 0.28);
  transition: opacity 0.15s, transform 0.15s;
}
.btn:active {
  opacity: 0.85;
  transform: scale(0.97);
}
.btn::after {
  border: none;
}
.btn-block {
  display: flex;
  width: 100%;
}
.btn-ghost {
  background: #edf4fc;
  color: var(--ink-sub);
  box-shadow: none;
}

/* 结果数值大字 */
.big-num {
  font-size: 72rpx;
  font-weight: 800;
  line-height: 1;
}

/* 标签（chips） */
.tag {
  display: inline-flex;
  align-items: center;
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  font-size: 24rpx;
  margin: 6rpx 8rpx 6rpx 0;
}
.tag-han {
  background: #edf4fc;
  color: var(--primary);
}
.tag-yakuman {
  background: linear-gradient(135deg, #fde7e9, #f9d5d8);
  color: #c02032;
  font-weight: 700;
}

/* 提示文案 */
.hint {
  font-size: 22rpx;
  color: var(--ink-sub);
}
.error-text {
  color: var(--danger);
  font-size: 24rpx;
}

/* =====================================================================
   导航栏优化 —— 消除纯色背景与页面内容的割裂感
   使用从主色到页面背景色的渐变过渡 + 底部柔光
   ===================================================================== */
.uni-page-head {
  background: linear-gradient(180deg, rgba(91, 163, 230, 0.92) 0%, rgba(142, 197, 240, 0.88) 60%, rgba(201, 225, 249, 0.85) 100%) !important;
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  box-shadow: 0 4rpx 16rpx rgba(91, 163, 230, 0.15);
}
.uni-page-head__title {
  color: #ffffff !important;
  font-weight: 700;
}

/* =====================================================================
   TabBar 优化 —— 浅蓝渐变晕染 + 顶部柔光，消除与页面背景的割裂感
   ===================================================================== */
.uni-tabbar {
  background: linear-gradient(180deg, #eaf3fe 0%, #f5f9ff 40%, #ffffff 100%) !important;
  border-top: none !important;
  box-shadow: 0 -6rpx 24rpx rgba(91, 163, 230, 0.10);
}

/* =====================================================================
   动画关键帧（供各页面/组件复用）
   fadeUp  淡入上移；popIn  缩放弹入
   ===================================================================== */
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(20rpx); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes popIn {
  0%   { opacity: 0; transform: scale(0.6); }
  70%  { opacity: 1; transform: scale(1.06); }
  100% { opacity: 1; transform: scale(1); }
}
</style>
