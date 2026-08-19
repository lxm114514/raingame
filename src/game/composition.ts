import { PALETTE } from './constants';
import { RectBlock, BlackLine, GridSpec } from './types';

// 生成隐形网格规格（基于屏幕尺寸的比例感）
export function buildGrid(W: number, H: number): GridSpec {
  // 基于蒙德里安惯用比例 3:4:5 之类，做伪黄金分割
  const baseCols = 8;
  const baseRows = Math.max(6, Math.round(baseCols * (H / W)));
  const padX = Math.max(12, Math.round(W * 0.018));
  const padY = Math.max(12, Math.round(H * 0.018));
  const cellW = (W - padX * 2) / baseCols;
  const cellH = (H - padY * 2) / baseRows;
  return { cols: baseCols, rows: baseRows, cellW, cellH, padX, padY };
}

// 基于网格索引得到像素矩形
export function gridRect(g: GridSpec, gx: number, gy: number, gw = 1, gh = 1) {
  return {
    x: g.padX + gx * g.cellW,
    y: g.padY + gy * g.cellH,
    w: gw * g.cellW,
    h: gh * g.cellH
  };
}

// 产生一个有设计感的新造型主义构图
export function generateComposition(
  W: number,
  H: number,
  seed = Math.random()
): { rects: RectBlock[]; lines: BlackLine[]; grid: GridSpec } {
  const rand = mulberry32(Math.floor(seed * 1e9));
  const grid = buildGrid(W, H);
  const { cols, rows } = grid;

  // 占用矩阵，避免色块重叠
  const occupied: boolean[][] = [];
  for (let y = 0; y < rows; y++) occupied.push(new Array(cols).fill(false));

  const rects: RectBlock[] = [];
  let idCounter = 1;

  function placeBlock(
    color: string,
    kind: 'color' | 'paper',
    maxG = 3
  ) {
    for (let tries = 0; tries < 40; tries++) {
      const gw = 1 + Math.floor(rand() * maxG);
      const gh = 1 + Math.floor(rand() * maxG);
      const gx = Math.floor(rand() * (cols - gw));
      const gy = Math.floor(rand() * (rows - gh));
      let ok = true;
      for (let y = gy; y < gy + gh && ok; y++) {
        for (let x = gx; x < gx + gw; x++) {
          if (occupied[y][x]) { ok = false; break; }
        }
      }
      if (!ok) continue;
      for (let y = gy; y < gy + gh; y++) {
        for (let x = gx; x < gx + gw; x++) occupied[y][x] = true;
      }
      const r = gridRect(grid, gx, gy, gw, gh);
      rects.push({
        id: idCounter++,
        gx, gy, gw, gh,
        x: r.x, y: r.y, w: r.w, h: r.h,
        color,
        kind,
        offsetX: 0,
        offsetY: 0,
        opacity: 1
      });
      return true;
    }
    return false;
  }

  // 1. 先放三原色色块（保证至少有每种 1-2 个）
  const colorCounts = [
    { color: PALETTE.RED, count: 1 + Math.floor(rand() * 2) },
    { color: PALETTE.YELLOW, count: 1 + Math.floor(rand() * 2) },
    { color: PALETTE.BLUE, count: 1 + Math.floor(rand() * 2) }
  ];
  for (const c of colorCounts) {
    for (let i = 0; i < c.count; i++) placeBlock(c.color, 'color', 3);
  }

  // 2. 少量灰色块
  for (let i = 0; i < 1 + Math.floor(rand() * 2); i++) {
    placeBlock(PALETTE.GRAY, 'color', 2);
  }

  // 3. 随机挑少量空区变成白纸块（带黑边视觉效果）
  for (let i = 0; i < 2 + Math.floor(rand() * 3); i++) {
    placeBlock(PALETTE.PAPER, 'paper', 3);
  }

  // 生成线条：遍历网格，以一定概率在单元之间绘制粗黑线
  const lines: BlackLine[] = [];

  // 水平线：画在两行之间
  for (let y = 0; y <= rows; y++) {
    let xStart = -1;
    for (let x = 0; x <= cols; x++) {
      // 基于概率决定是否在此处"切断"线条
      const p = rand();
      if (xStart === -1) {
        // 只有当该行有足够线条时才开始
        if (p < 0.85 || y === 0 || y === rows) xStart = x;
      } else {
        const shouldBreak =
          (p < 0.16 && x - xStart >= 2) ||
          x === cols ||
          (y === 0 || y === rows ? false : false);
        if (shouldBreak) {
          const a = grid.padY + y * grid.cellH;
          const s = grid.padX + xStart * grid.cellW;
          const e = grid.padX + x * grid.cellW;
          lines.push({
            id: idCounter++,
            orientation: 'h',
            a,
            start: s,
            end: e,
            thickness: y === 0 || y === rows ? 4 : (rand() < 0.35 ? 3 : 2),
            kind: 'grid',
            life: -1
          });
          xStart = -1;
        }
      }
    }
  }

  // 垂直线：画在两列之间
  for (let x = 0; x <= cols; x++) {
    let yStart = -1;
    for (let y = 0; y <= rows; y++) {
      const p = rand();
      if (yStart === -1) {
        if (p < 0.85 || x === 0 || x === cols) yStart = y;
      } else {
        const shouldBreak =
          (p < 0.18 && y - yStart >= 2) ||
          y === rows;
        if (shouldBreak) {
          const a = grid.padX + x * grid.cellW;
          const s = grid.padY + yStart * grid.cellH;
          const e = grid.padY + y * grid.cellH;
          lines.push({
            id: idCounter++,
            orientation: 'v',
            a,
            start: s,
            end: e,
            thickness: x === 0 || x === cols ? 4 : (rand() < 0.35 ? 3 : 2),
            kind: 'grid',
            life: -1
          });
          yStart = -1;
        }
      }
    }
  }

  return { rects, lines, grid };
}

// 重新排列蓝色矩形（用于艺术事件）
export function rearrangeBlueBlocks(rects: RectBlock[], grid: GridSpec): RectBlock[] {
  // 收集占用和蓝块
  const occupied: boolean[][] = [];
  for (let y = 0; y < grid.rows; y++) occupied.push(new Array(grid.cols).fill(false));
  const blues: RectBlock[] = [];
  for (const r of rects) {
    if (r.color === PALETTE.BLUE) {
      blues.push(r);
    } else {
      for (let y = r.gy; y < r.gy + r.gh; y++) {
        for (let x = r.gx; x < r.gx + r.gw; x++) {
          if (y >= 0 && y < grid.rows && x >= 0 && x < grid.cols) occupied[y][x] = true;
        }
      }
    }
  }

  function tryPlace(b: RectBlock): boolean {
    for (let tries = 0; tries < 50; tries++) {
      const gx = Math.floor(Math.random() * (grid.cols - b.gw + 1));
      const gy = Math.floor(Math.random() * (grid.rows - b.gh + 1));
      let ok = true;
      for (let y = gy; y < gy + b.gh && ok; y++) {
        for (let x = gx; x < gx + b.gw; x++) {
          if (occupied[y][x]) { ok = false; break; }
        }
      }
      if (!ok) continue;
      for (let y = gy; y < gy + b.gh; y++) {
        for (let x = gx; x < gx + b.gw; x++) occupied[y][x] = true;
      }
      const nr = gridRect(grid, gx, gy, b.gw, b.gh);
      // 设置动画偏移让它"滑"过去
      b.offsetX = b.x - nr.x;
      b.offsetY = b.y - nr.y;
      b.gx = gx; b.gy = gy;
      b.x = nr.x; b.y = nr.y; b.w = nr.w; b.h = nr.h;
      return true;
    }
    return false;
  }

  for (const b of blues) {
    // 先释放原位置
    tryPlace(b);
  }
  return rects;
}

// 简单确定性随机数
function mulberry32(a: number) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
