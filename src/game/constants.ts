// 新造型主义调色板与全局常量
export const PALETTE = {
  BG: '#FAF8F5',       // 米白背景
  PAPER: '#FFFFFF',    // 纯白
  LINE: '#0A0A0A',     // 纯黑线条
  LINE_SOFT: '#1A1A1A',
  RED: '#E63946',      // 蒙德里安红
  YELLOW: '#F4C430',   // 蒙德里安黄
  BLUE: '#2E5EAA',     // 蒙德里安蓝
  GRAY: '#D9D6D0',
  GRAY_DARK: '#A8A39B'
} as const;

// 游戏参数
export const GAME = {
  DURATION: 60,                 // 秒
  RAIN_DESKTOP_MIN: 250,
  RAIN_DESKTOP_MAX: 450,
  RAIN_MOBILE_MIN: 80,
  RAIN_MOBILE_MAX: 180,
  GRAVITY_RADIUS: 160,          // 鼠标引力场半径
  GRAVITY_STRENGTH: 0.45,       // 引力强度
  SHOCK_RADIUS: 220,            // 冲击波半径
  SHOCK_DURATION: 700,          // 冲击波持续ms
  COMBO_WINDOW: 1400,           // combo 窗口 ms
  CAPTURE_RADIUS: 26,           // 捕捉半径 px
  LINE_SNAP: 20,                // 画线条吸附阈值
} as const;

// 雨滴类型与分值
export const DROP_SCORE = {
  NORMAL: 1,
  BLUE: 3,
  YELLOW: 5,
  RED: 10,
  RARE: 20
} as const;

export type DropTier = keyof typeof DROP_SCORE;

// 雨滴出现概率（权重）
export const DROP_WEIGHTS: Record<DropTier, number> = {
  NORMAL: 85,
  BLUE: 7,
  YELLOW: 4,
  RED: 2.8,
  RARE: 0.2
};

// Combo 阶梯
export const COMBO_MULTIPLIERS = [
  { at: 5,   mul: 2 },
  { at: 15,  mul: 3 },
  { at: 30,  mul: 5 },
  { at: 60,  mul: 10 }
];

// 动态艺术事件
export type ArtEventKind =
  | 'FREEZE_THEN_DROP'
  | 'REARRANGE_BLUE'
  | 'HORIZONTAL_RAIN'
  | 'RECOMPOSE'
  | 'SLOW_MOTION';

export const ART_EVENTS: { kind: ArtEventKind; weight: number; minGap: number }[] = [
  { kind: 'FREEZE_THEN_DROP', weight: 22, minGap: 10 },
  { kind: 'REARRANGE_BLUE',   weight: 18, minGap: 12 },
  { kind: 'HORIZONTAL_RAIN',  weight: 18, minGap: 14 },
  { kind: 'RECOMPOSE',        weight: 24, minGap: 15 },
  { kind: 'SLOW_MOTION',      weight: 18, minGap: 12 }
];

// 结束评价
export const FINAL_QUOTES = [
  'CHAOS FOUND ITS FORM.',
  'YOUR ORDER WAS IMPERFECT.',
  'RAIN REMEMBERS EVERYTHING.',
  'LINES SETTLED WHERE THEY MAY.',
  'A BRIEF MOMENT OF GEOMETRY.',
  'THE COMPOSITION BREATHES.',
  'STILLNESS AFTER THE RAIN.',
  'RED FOUND YELLOW, FOUND BLUE.'
];
