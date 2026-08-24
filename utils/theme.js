/**
 * theme.js —— 主题色常量（JS 侧单一来源）
 *
 * 界面颜色统一由 App.vue 中的 CSS 变量定义（样式层），
 * 但部分 uni-app 原生属性（如 <switch color>、uni.showModal confirmColor）
 * 只能接收具体色值字符串，无法使用 CSS 变量。
 * 本模块作为 JS 侧的单一来源，与此处色值保持同步。
 *
 * ⚠️ 修改主题色时请同步更新：
 *   1. App.vue 中的 CSS 变量（--primary 等）
 *   2. pages.json 中的 navigationBarBackgroundColor / selectedColor
 *   3. uni.scss 中的 $uni-color-primary
 */

/** 主色（浅蓝） */
export const PRIMARY = '#5ba3e6';

/** 主色深 */
export const PRIMARY_DEEP = '#4890d0';

/** 主色 RGB 三元组（用于 rgba() 透明色） */
export const PRIMARY_RGB = '91, 163, 230';

/** 成功色（进张/正确） */
export const SUCCESS = '#2ea44f';

/** 危险色（切牌/错误） */
export const DANGER = '#e5484d';
