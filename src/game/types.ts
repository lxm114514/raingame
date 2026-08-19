import { DropTier, ArtEventKind } from './constants';

export interface Vec2 { x: number; y: number; }

export interface Raindrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVy: number;
  length: number;
  thickness: number;
  opacity: number;
  tier: DropTier;
  color: string;
  captured: boolean;
  captureAnim: number;     // 0..1 被捕捉动画
  horizontal: boolean;     // 艺术事件：水平雨
  slowFactor: number;      // 艺术事件：慢动作
}

export interface RectBlock {
  id: number;
  gx: number;     // grid x (列索引)
  gy: number;     // grid y (行索引)
  gw: number;     // grid 宽
  gh: number;     // grid 高
  x: number;      // 像素坐标
  y: number;
  w: number;
  h: number;
  color: string;  // RED/YELLOW/BLUE/LINE/PAPER/GRAY
  kind: 'color' | 'line' | 'paper';
  offsetX: number; // 重组动画偏移
  offsetY: number;
  opacity: number;
}

export interface BlackLine {
  id: number;
  orientation: 'h' | 'v';
  a: number;  // h: y坐标; v: x坐标
  start: number;
  end: number;
  thickness: number;
  kind: 'grid' | 'drawn';   // grid: 构图线条  drawn: 玩家绘制
  life: number;             // drawn 线条的生命 (-1 = 永久)
}

export interface Shockwave {
  id: number;
  x: number;
  y: number;
  startTime: number;
  duration: number;
  maxRadius: number;
}

export interface DrawnLineBuilder {
  active: boolean;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  orientation: 'h' | 'v' | null;
}

export interface CaptureParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface ActiveArtEvent {
  kind: ArtEventKind;
  startTime: number;
  duration: number;     // 总时长
  phase: number;        // 0..1
}

export interface GameStats {
  score: number;
  drops: number;            // 总捕捉数
  combo: number;            // 当前 combo
  bestCombo: number;
  comboMultiplier: number;
  lastCaptureTime: number;
}

export type GamePhase = 'START' | 'PLAYING' | 'PAUSED' | 'END';

export interface GridSpec {
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  padX: number;
  padY: number;
}
