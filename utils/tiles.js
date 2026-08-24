/**
 * tiles.js —— 牌的定义、解析与工具函数
 *
 * 本工具使用一套统一的「牌」数据模型，贯穿所有算法与界面：
 *
 *   牌统一用 0~33 的整数表示（共 34 种牌）：
 *     0 ~  8   : 万子（Man）  1万 ~ 9万
 *     9 ~ 17   : 筒子（Pin）  1筒 ~ 9筒
 *     18 ~ 26  : 索子（Sou）  1索 ~ 9索
 *     27 ~ 30  : 风牌（字牌） 27=东 28=南 29=西 30=北
 *     31 ~ 33  : 三元牌      31=白 32=發 33=中
 *
 *   一手牌用长度为 34 的数组 counts 表示，counts[i] = 第 i 种牌的张数（0~4）。
 *   例如 counts[0]=2 表示有 2 张「1万」。
 */

// ============================== 牌名常量 ==============================

/** 每种牌的显示名称（中文），下标与牌编号一致 */
export const TILE_NAMES = [
  '1万', '2万', '3万', '4万', '5万', '6万', '7万', '8万', '9万',
  '1筒', '2筒', '3筒', '4筒', '5筒', '6筒', '7筒', '8筒', '9筒',
  '1索', '2索', '3索', '4索', '5索', '6索', '7索', '8索', '9索',
  '东', '南', '西', '北',
  '白', '發', '中',
];

/** 每种牌对应的 SVG 文件名（位于 /static/tiles/ 下） */
export const TILE_SVGS = [
  'Man1', 'Man2', 'Man3', 'Man4', 'Man5', 'Man6', 'Man7', 'Man8', 'Man9',
  'Pin1', 'Pin2', 'Pin3', 'Pin4', 'Pin5', 'Pin6', 'Pin7', 'Pin8', 'Pin9',
  'Sou1', 'Sou2', 'Sou3', 'Sou4', 'Sou5', 'Sou6', 'Sou7', 'Sou8', 'Sou9',
  'Ton', 'Nan', 'Shaa', 'Pei',
  'Haku', 'Hatsu', 'Chun',
];

/** 花色：0=万 1=筒 2=索 3=字（风牌与三元牌） */
export const SUITS = [
  '万', '万', '万', '万', '万', '万', '万', '万', '万',
  '筒', '筒', '筒', '筒', '筒', '筒', '筒', '筒', '筒',
  '索', '索', '索', '索', '索', '索', '索', '索', '索',
  '字', '字', '字', '字', '字', '字', '字',
];

// ============================== 牌型判断辅助 ==============================

/** 判断是否为数牌（万/筒/索，编号 0~26） */
export function isNumberTile(t) {
  return t >= 0 && t <= 26;
}

/** 判断是否为字牌（风牌 + 三元牌，编号 27~33） */
export function isHonor(t) {
  return t >= 27 && t <= 33;
}

/** 判断是否为风牌（27~30） */
export function isWind(t) {
  return t >= 27 && t <= 30;
}

/** 判断是否为三元牌（31~33） */
export function isDragon(t) {
  return t >= 31 && t <= 33;
}

/** 判断是否为幺九牌（1、9、字牌） */
export function isTerminalOrHonor(t) {
  if (t >= 27) return true;           // 字牌
  const r = t % 9;                    // 在同花色内的序号 0~8
  return r === 0 || r === 8;          // 1 或 9
}

/** 判断是否为中张牌（2~8 的数牌） */
export function isSimple(t) {
  return isNumberTile(t) && !isTerminalOrHonor(t);
}

/** 返回牌在同一花色内的序号（0~8）；字牌返回 -1 */
export function suitRank(t) {
  return isNumberTile(t) ? t % 9 : -1;
}

// ============================== 手牌数据结构转换 ==============================

/**
 * 创建一张全 0 的 34 长度计数数组。
 */
export function emptyCounts() {
  return new Array(34).fill(0);
}

/**
 * 将「牌编号列表」转换为 34 长度的计数数组。
 * @param {number[]} tiles 牌编号数组（如 [0, 0, 1, 2, ...]）
 * @returns {number[]} 计数数组
 */
export function toCounts(tiles) {
  const counts = emptyCounts();
  for (const t of tiles) {
    if (t >= 0 && t < 34) counts[t]++;
  }
  return counts;
}

/**
 * 将 34 长度的计数数组展开为「牌编号列表」（按牌编号升序）。
 * @param {number[]} counts
 * @returns {number[]} 升序牌编号数组
 */
export function countsToTiles(counts) {
  const tiles = [];
  for (let i = 0; i < 34; i++) {
    for (let j = 0; j < counts[i]; j++) tiles.push(i);
  }
  return tiles;
}

/** 计算一手牌（计数数组）的总张数 */
export function handSize(counts) {
  let s = 0;
  for (let i = 0; i < 34; i++) s += counts[i];
  return s;
}

/**
 * 复制计数数组。
 */
export function cloneCounts(counts) {
  return counts.slice();
}

// ============================== 输入解析 ==============================

/**
 * 解析用户输入的牌字符串，返回 34 长度计数数组。
 *
 * 支持的写法（可混用）：
 *   - 简写分组式：  "123456789m"   → 万字牌 1~9 各一张
 *                  "123p55s"      → 1筒2筒3筒 + 5索5索
 *                  "東東南南"      → 东2 南2（也支持「东」「發」「发」「白」「中」）
 *   - 逐张式：       "1m 2m 3m 4p 5p 6p 1z"   （z 为字牌 1~7：东南西北白发中）
 *   - 数字含义：      m=万(man) p=筒(pin) s=索(sou) z=字(honor)
 *                   字牌 z 后跟 1~7 分别代表 东/南/西/北/白/发/中
 *   - 赤五：         "0m" / "0p" / "0s" 会被当作普通 5 处理（本项目暂不区分红五）
 *
 * 返回 { counts, error }；解析失败时 error 为错误信息字符串。
 *
 * @param {string} str
 * @returns {{ counts: number[], error: string | null }}
 */
export function parseHand(str) {
  if (!str) return { counts: emptyCounts(), error: '请输入手牌' };

  const counts = emptyCounts();

  // 字牌中文名 → z 编号（1~7）
  const HONOR_MAP = {
    '东': 1, '南': 2, '西': 3, '北': 4,
    '白': 5, '发': 6, '發': 6, '中': 7,
  };
  // 花色字母 → 基准编号（万字 0，筒字 9，索字 18）
  const SUIT_BASE = { m: 0, p: 9, s: 18 };

  // 将字符串拆成 token：数字串 / 字母 / 中文字符
  const tokens = [];
  let i = 0;
  while (i < str.length) {
    const ch = str[i];
    if (ch >= '0' && ch <= '9') {
      // 收集连续数字
      let num = '';
      while (i < str.length && str[i] >= '0' && str[i] <= '9') { num += str[i]; i++; }
      tokens.push({ type: 'num', value: num });
    } else if (ch in SUIT_BASE) {
      tokens.push({ type: 'suit', value: ch });
      i++;
    } else if (ch === 'z' || ch === 'Z') {
      tokens.push({ type: 'z' });
      i++;
    } else if (ch in HONOR_MAP) {
      tokens.push({ type: 'honor', value: HONOR_MAP[ch] });
      i++;
    } else if (ch === ' ' || ch === ',' || ch === '，' || ch === '\t') {
      i++; // 忽略分隔符
    } else {
      return { counts: emptyCounts(), error: `无法识别的字符「${ch}」` };
    }
  }

  // 逐个处理 token：数字 token 需要紧跟一个花色（suit 或 z）才有意义
  let pendingNumbers = null; // 暂存最近一个数字 token
  for (let k = 0; k < tokens.length; k++) {
    const tok = tokens[k];
    if (tok.type === 'num') {
      pendingNumbers = tok.value;
    } else {
      // 花色 token，需要前面有数字（或汉字）
      if (tok.type === 'honor') {
        // 中文字牌，独立成张（不依赖前面的数字）
        const z = tok.value; // 1~7
        counts[26 + z]++;    // 27=东 → 26+1=27
        pendingNumbers = null;
        continue;
      }

      if (pendingNumbers === null) {
        return { counts: emptyCounts(), error: '花色字母前缺少数字' };
      }
      const digits = pendingNumbers;
      pendingNumbers = null;

      if (tok.type === 'z') {
        // 字牌：数字 1~7 对应 东南西北白发中
        for (const d of digits) {
          const n = Number(d);
          if (n < 1 || n > 7) return { counts: emptyCounts(), error: `字牌编号无效：${d}z` };
          counts[26 + n]++;
        }
      } else {
        // 数牌花色
        const base = SUIT_BASE[tok.value];
        for (const d of digits) {
          const n = Number(d);
          if (n === 0) {
            // 赤五，按普通 5 处理
            counts[base + 4]++;
          } else if (n >= 1 && n <= 9) {
            counts[base + (n - 1)]++;
          } else {
            return { counts: emptyCounts(), error: `牌面数字无效：${d}` };
          }
        }
      }
    }
  }

  if (pendingNumbers !== null) {
    return { counts: emptyCounts(), error: '数字后面缺少花色字母（m/p/s/z）' };
  }

  const total = handSize(counts);
  if (total === 0) return { counts: emptyCounts(), error: '未解析到任何牌' };

  // 校验每种牌不超过 4 张（一副麻将每种牌最多 4 张）
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 4) {
      return { counts: emptyCounts(), error: `「${TILE_NAMES[i]}」超过 4 张（每种牌最多 4 张）` };
    }
  }

  return { counts, error: null };
}

// ============================== 随机发牌 ==============================

/**
 * 随机生成一手 14 张牌（练习功能用）。
 * 从 136 张完整牌堆（34 种 × 4 张）洗牌后取前 14 张，保证每种牌不超过 4 张。
 *
 * @returns {number[]} 14 个牌编号的数组（乱序）
 */
export function generateRandomHand() {
  const deck = [];
  // 构建牌堆：34种牌各4张
  for (let i = 0; i < 34; i++) {
    for (let j = 0; j < 4; j++) {
      deck.push(i);
    }
  }

  // Fisher-Yates 洗牌
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  // 取前14张
  return deck.slice(0, 14);
}

// ============================== 显示格式化 ==============================

/**
 * 将 34 长度计数数组格式化为易读字符串，按花色分组。
 * 例如：[1万,2万,3万,1筒,1筒,东,东] → "123m 11p 11z"
 *
 * @param {number[]} counts
 * @returns {string}
 */
export function formatCounts(counts) {
  const parts = [];
  const suitNames = ['m', 'p', 's'];

  for (let suit = 0; suit < 3; suit++) {
    let s = '';
    for (let r = 0; r < 9; r++) {
      const t = suit * 9 + r;
      s += String(r + 1).repeat(counts[t]);
    }
    if (s) parts.push(s + suitNames[suit]);
  }

  // 字牌：东/南/西/北/白/发/中 → 1z~7z
  let honorStr = '';
  for (let z = 0; z < 7; z++) {
    honorStr += String(z + 1).repeat(counts[27 + z]);
  }
  if (honorStr) parts.push(honorStr + 'z');

  return parts.join(' ');
}

/**
 * 返回某张牌的 SVG 相对路径（供 <image> 使用）。
 * @param {number} tile 牌编号
 * @returns {string}
 */
export function tileSvgPath(tile) {
  return `/static/tiles/${TILE_SVGS[tile]}.svg`;
}
