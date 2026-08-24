# AGENTS.md — 日麻工具项目指南

## 项目概述

**名称**：richi-mahjong-tool（日麻工具）  
**框架**：uni-app + Vue 3  
**用途**：日本麻将（立直麻将）辅助工具，提供牌效分析、向听数计算、役种判断和切牌练习功能

### 核心功能

| 页面 | 功能 | 说明 |
|------|------|------|
| 切牌建议 | 最优切牌推荐 | 录入14张牌，计算切掉哪张后进张效率最高 |
| 向听数 | 向听数计算 | 录入13张牌，计算距离听牌还需几次有效进张 |
| 胡牌分析 | 和牌、役种、符数、得点 | 录入14张牌，判断和牌并列出役种番数，计算符数与精确得点（原"役种判断"） |
| 切牌练习 | 牌效训练 | 随机14张牌，用户选择切牌，对比最优解 |

---

## 技术栈

- **前端框架**：Vue 3（Composition API，`<script setup>` 语法）
- **跨平台框架**：uni-app（支持 H5/小程序/App）
- **样式方案**：CSS + CSS 变量（浅蓝主题色 `#5ba3e6`）
- **图标**：纯 CSS 绘制，无第三方图标库
- **测试**：自定义轻量测试框架（`node test/run-tests.mjs`）

---

## 文件结构

```
├── pages/
│   ├── index/index.vue          # 切牌建议页面
│   ├── shanten/shanten.vue      # 向听数计算页面
│   ├── yaku/yaku.vue            # 胡牌分析页面（役种+符数+得点）
│   └── practice/practice.vue    # 切牌练习页面
│
├── components/
│   ├── tile-picker.vue          # 手牌选择器（三页面共用）
│   ├── tile-image.vue           # 单张牌展示组件
│   └── custom-tabbar.vue        # 自定义底部导航栏
│
├── utils/                       # 核心算法模块
│   ├── tiles.js                 # 牌定义、解析与工具函数
│   ├── shanten.js               # 向听数与有效进张计算
│   ├── agari.js                 # 和牌判定与牌型分解
│   ├── yaku.js                  # 役种（役）识别与番数计算
│   ├── score.js                 # 符数与精确得点计算
│   ├── suggestion.js            # 最优切牌建议算法
│   ├── advice.js                # 切牌练习错误诊断与建议生成（规则引擎）
│   └── theme.js                 # 主题色常量（JS 侧单一来源）
│
├── static/tiles/                # 34种麻将牌 SVG 矢量图
│   ├── Man1.svg ~ Man9.svg      # 万子
│   ├── Pin1.svg ~ Pin9.svg      # 筒子
│   ├── Sou1.svg ~ Sou9.svg      # 索子
│   └── Ton/Nan/Shaa/Pei/Haku/Hatsu/Chun.svg  # 字牌
│
├── test/
│   ├── run-tests.mjs            # 核心算法单元测试
│   └── cross-check.mjs          # 与 syanten 基准引擎交叉验证
│
├── pages.json                   # 页面路由与 tabBar 配置
├── manifest.json                # uni-app 应用配置
├── uni.scss                     # 全局 SCSS 变量
├── App.vue                      # 全局样式与 CSS 变量定义
└── package.json                 # 项目配置
```

---

## 核心数据模型

### 牌的表示

```javascript
// 牌统一用 0~33 的整数表示（共 34 种牌）
0  ~ 8   : 万子（Man）  1万 ~ 9万
9  ~ 17  : 筒子（Pin）  1筒 ~ 9筒
18 ~ 26  : 索子（Sou）  1索 ~ 9索
27 ~ 30  : 风牌         27=东 28=南 29=西 30=北
31 ~ 33  : 三元牌       31=白 32=發 33=中
```

### 手牌表示

```javascript
// 一手牌用长度为 34 的数组 counts 表示
// counts[i] = 第 i 种牌的张数（0~4）
// 例如 counts[0]=2 表示有 2 张「1万」
const counts = new Array(34).fill(0);
```

---

## 核心算法模块

### 1. `tiles.js` — 牌定义与工具函数

**主要导出**：
- `TILE_NAMES`：牌名数组（中文）
- `TILE_SVGS`：SVG 文件名数组
- `emptyCounts()`：创建空的 34 长度计数数组
- `toCounts(tiles)`：牌编号列表 → 计数数组
- `countsToTiles(counts)`：计数数组 → 牌编号列表
- `handSize(counts)`：计算总张数
- `parseHand(str)`：解析用户输入字符串（支持 `123m456p789s`、`东东南南白白` 等格式）
- `tileSvgPath(tile)`：获取牌的 SVG 路径

### 2. `shanten.js` — 向听数计算

**向听数定义**：
- `-1`：已和牌
- `0`：听牌（再进一张即可和牌）
- `n`：还需 n 次有效进张

**主要导出**：
- `calcShanten(counts)`：计算综合向听数（三种牌型取最小）
- `calcShantenDetail(counts)`：返回各牌型向听数明细 `{ shanten, standard, chiitoi, kokushi }`
- `calcUkeire(counts)`：计算有效进张 `{ count, tiles }`
- `getTenpaiWaits(counts)`：计算听牌时的待牌（和牌张）

**算法核心公式**：
```
标准型向听数 = 8 - 2×面子数 - 搭子数 - 雀头数
  （约束：面子+搭子 ≤ 4 组，防止 14 张牌超编结构导致向听数低估）
七对子向听数 = 6 - 对子数
  （天凤规则：4 张同种拆 2 对，种类数不构成约束；
   如 11112233445566m 是七对子和牌）
国士无双向听数 = 13 - 已有幺九种类数 - (是否有对子 ? 1 : 0)
```

### 3. `agari.js` — 和牌判定

**三种合法牌型**：
1. **标准型**（面子手）：4 组面子（顺子/刻子）+ 1 组雀头（对子）
2. **七对子**：7 组不同的对子
3. **国士无双**：13 种幺九牌各至少一张 + 其中一种成对

**主要导出**：
- `isWin(counts)`：判断 14 张牌是否和牌
- `decompose(counts)`：返回所有可行的分解（供役种判定取最优）

### 4. `yaku.js` — 役种识别

**支持的役种**（部分）：
- 1番：立直、门清自摸、断幺九、平和、役牌（白/發/中/自风/场风）
- 2番：三色同刻、对对和、三暗刻、混老头、小三元、一气通贯（鸣牌减1番）
- 3番：混一色（鸣牌减1番）
- 6番：清一色（鸣牌减1番）
- 役满：国士无双、大三元、四暗刻、字一色、绿一色、清老头、九莲宝灯、小四喜
- 双倍役满：大四喜

**主要导出**：
- `judgeHand(counts, options)`：判断和牌并返回役种列表与总番数

**options 参数**：
```javascript
{
  menzen: true,       // 门清
  tsumo: false,       // 自摸
  riichi: false,      // 立直
  seatWind: 27,       // 自风（27=东, 28=南, 29=西, 30=北）
  roundWind: 27,      // 场风
  // ... 其他状况役
}
```

### 5. `score.js` — 符数与精确得点

**主要导出**：
- `calcFu(counts, winTile, opt)`：计算符数（含明细 parts）
- `calcScore(han, fu, yakumanCount)`：计算得点（子/庄 × 荣和/自摸）

**规则要点**：
- 基础符 20 + 门清荣和 10 + 自摸 2（平和自摸不加）+ 暗刻符（中张4/幺九8）+ 役牌雀头符（连风4）+ 听牌形符（单骑/嵌张/边张 2），切り上げ到 10
- 七对子固定 25 符（双解时优先）；役满不计符
- 基础点 = 符 × 2^(番+2)，上限 2000；满贯/跳满/倍满/三倍满/役满按等级固定
- 无副露模型：刻子一律按暗刻

### 6. `suggestion.js` — 最优切牌建议

**评判标准**（优先级从高到低）：
1. 切牌后向听数越小越好
2. 相同向听数下，有效进张数越多越好

**主要导出**：
- `suggestDiscard(counts)`：返回按优劣排序的切牌候选列表
- `bestDiscard(counts)`：返回最优切牌（列表第一项）

---

## 组件说明

### `tile-picker.vue` — 手牌选择器

**功能**：通过「点击牌面」或「文本输入」两种方式录入手牌

**Props**：
- `value`：34 长度计数数组
- `max`：最大可选张数（默认14）

**Events**：
- `input`：手牌变化时触发，传递新的计数数组

### `tile-image.vue` — 牌面展示组件

**Props**：
- `tile`：牌编号（0~33）
- `size`：宽度（rpx），高度按 3:4 比例自动计算
- `highlight`：高亮模式（`'danger'` / `'success'` / `'dim'`）

### `custom-tabbar.vue` — 自定义底部导航栏

**Props**：
- `current`：当前选中的 tab 索引

**特性**：
- 渐变背景 + 毛玻璃效果
- 滑动选中指示器（1s 缓动动画）
- 4个 tab：切牌建议、向听数、胡牌分析、切牌练习

---

## 样式系统

### CSS 变量（定义在 App.vue）

```css
page {
  --bg-grad-start: #f0f7ff;      /* 背景渐变起始 */
  --bg-grad-end: #e2effb;        /* 背景渐变结束 */
  --card-bg: #ffffff;            /* 卡片背景 */
  --ink: #2b3440;                /* 主文字 */
  --ink-sub: #6b7484;            /* 次级文字 */
  --primary: #5ba3e6;            /* 主色（浅蓝） */
  --primary-deep: #4890d0;       /* 主色深 */
  --primary-rgb: 91, 163, 230;   /* 主色 RGB 三元组（用于 rgba()） */
  --primary-grad: linear-gradient(135deg, #80c4f9 0%, #5ba3e6 100%);
  --danger: #e5484d;             /* 危险/切牌 */
  --danger-rgb: 229, 72, 77;
  --success: #2ea44f;            /* 成功/进张 */
  --success-rgb: 46, 164, 79;
  --border: #dce8f5;             /* 边框 */
  --tab-inactive: #8a92a6;       /* TabBar 未选中文字 */
  --tabbar-grad: linear-gradient(...);  /* TabBar 渐变背景 */
}
```

> 主题色单一来源：样式层统一用 App.vue 的 CSS 变量；JS 侧（如 `<switch color>`、`uni.showModal confirmColor`）用 `utils/theme.js` 常量；`pages.json` 与 `uni.scss` 需手动同步。

### 通用样式类

- `.container`：居中容器（max-width: 760px）
- `.card`：白色圆角卡片（20rpx）+ 阴影
- `.btn`：渐变蓝胶囊按钮
- `.btn-ghost`：幽灵按钮（浅蓝背景）
- `.tag`：标签胶囊
- `.page-title`：页面标题（40rpx，加粗）
- `.section-title`：区块标题（带左侧渐变竖条）

---

## 运行与测试

### 开发调试

```bash
# HBuilderX 方式
# 直接用 HBuilderX 打开项目，运行到浏览器

# CLI 方式（需先安装 uni-app 依赖）
npx uni dev -p h5
```

### 运行测试

```bash
npm test
# 或
node test/run-tests.mjs
```

测试覆盖：
1. 输入解析（分组式、逐张式、中文牌、赤五、4 张上限）
2. 和牌判定（标准型、七对子、国士无双、4 张同种拆 2 对）
3. 向听数计算（标准、七对子、国士、14 张超编回归）
4. 听牌判断与待牌
5. 役种识别与番数
6. 符数与得点（平和/七对子/暗刻/听牌形、满贯等级）
7. 最优切牌建议与切牌建议引擎

---

## 注意事项

1. **数据一致性**：所有算法模块共用同一套牌数据模型（34 长度计数数组），修改数据结构需同步更新所有模块

2. **向听数计算**：标准型使用递归 DFS + 剪枝，时间复杂度较高，14 张牌计算约需数毫秒

3. **役种判定**：同一副牌可能有多种拆法，模块会枚举所有分解并取番数最高者

4. **自定义 TabBar**：使用 `"custom": true` 配置，需要在每个页面手动引入 `<custom-tabbar>` 组件

5. **样式覆盖**：uni-app 原生组件（如导航栏）的样式通过 `!important` 覆盖，注意优先级

6. **SVG 牌面**：34 种牌的 SVG 文件位于 `/static/tiles/`，命名规则见 `TILE_SVGS` 常量
