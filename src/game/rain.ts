import { PALETTE, DROP_WEIGHTS, GAME, DropTier } from './constants';
import { Raindrop, Shockwave, RectBlock, BlackLine } from './types';

const COLOR_BY_TIER: Record<DropTier, string> = {
  NORMAL: PALETTE.LINE_SOFT,
  BLUE: PALETTE.BLUE,
  YELLOW: PALETTE.YELLOW,
  RED: PALETTE.RED,
  RARE: PALETTE.PAPER
};

let DROP_ID = 1;

function pickTier(): DropTier {
  const entries = Object.entries(DROP_WEIGHTS) as [DropTier, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return 'NORMAL';
}

export function createDrop(W: number, H: number, topSpawn = true, forceTier?: DropTier): Raindrop {
  const tier = forceTier ?? pickTier();
  const isSpecial = tier !== 'NORMAL';
  const baseVy = 3.2 + Math.random() * 2.8 + (isSpecial ? 0.8 : 0);
  const length = isSpecial
    ? 22 + Math.random() * 16
    : 14 + Math.random() * 18;
  const thickness = isSpecial
    ? 1.8 + Math.random() * 1.2
    : 0.8 + Math.random() * 0.9;
  return {
    id: DROP_ID++,
    x: Math.random() * W,
    y: topSpawn ? -length - Math.random() * H * 0.5 : Math.random() * H,
    vx: 0,
    vy: baseVy,
    baseVy,
    length,
    thickness,
    opacity: 0.55 + Math.random() * (isSpecial ? 0.45 : 0.35),
    tier,
    color: COLOR_BY_TIER[tier],
    captured: false,
    captureAnim: 0,
    horizontal: false,
    slowFactor: 1
  };
}

export function initDrops(count: number, W: number, H: number): Raindrop[] {
  const arr: Raindrop[] = [];
  for (let i = 0; i < count; i++) arr.push(createDrop(W, H, false));
  return arr;
}

// 更新一帧雨滴，返回被捕捉的雨滴列表（捕捉发生在鼠标点击等）
export function stepDrops(
  drops: Raindrop[],
  opts: {
    W: number; H: number;
    mouse: { x: number; y: number; active: boolean };
    shocks: Shockwave[];
    now: number;
    horizontal: boolean;
    slowFactor: number;
    freeze: boolean;
    playerLines: BlackLine[];
  }
): { drops: Raindrop[] } {
  const { W, H, mouse, shocks, now, horizontal, slowFactor, freeze, playerLines } = opts;

  for (const d of drops) {
    // 被捕捉的雨滴播放动画
    if (d.captured) {
      d.captureAnim = Math.min(1, d.captureAnim + 0.08);
      continue;
    }

    if (freeze) {
      // 冻结阶段：只保留极其缓慢的漂移
      continue;
    }

    // 艺术事件覆盖
    const eventSlow = slowFactor;
    const horiz = horizontal;

    // 1. 鼠标引力场
    if (mouse.active) {
      const dx = mouse.x - d.x;
      const dy = mouse.y - d.y;
      const dist2 = dx * dx + dy * dy;
      const R = GAME.GRAVITY_RADIUS;
      if (dist2 < R * R) {
        const dist = Math.sqrt(dist2) || 0.0001;
        const falloff = 1 - dist / R;
        const pull = falloff * falloff * GAME.GRAVITY_STRENGTH;
        d.vx += (dx / dist) * pull * 0.9;
        d.vy += (dy / dist) * pull * 0.25;
      }
    }

    // 2. 冲击波
    for (const s of shocks) {
      const t = (now - s.startTime) / s.duration;
      if (t <= 0 || t >= 1) continue;
      const curR = t * s.maxRadius;
      const dx = d.x - s.x;
      const dy = d.y - s.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;
      if (dist < curR + 40 && dist > curR - 60) {
        const strength = (1 - t) * 6;
        d.vx += (dx / dist) * strength;
        d.vy += (dy / dist) * strength * 0.6;
      }
    }

    // 3. 玩家绘制线条：简单偏转（碰撞感）
    for (const ln of playerLines) {
      if (ln.orientation === 'h') {
        // 水平线 y = ln.a, x in [start, end]
        if (d.x > ln.start && d.x < ln.end) {
          const dy = d.y - ln.a;
          if (Math.abs(dy) < 14) {
            d.vy += Math.sign(dy) * 0.6;
            d.vx += (Math.random() - 0.5) * 0.3;
          }
        }
      } else {
        if (d.y > ln.start && d.y < ln.end) {
          const dx = d.x - ln.a;
          if (Math.abs(dx) < 14) {
            d.vx += Math.sign(dx) * 0.6;
          }
        }
      }
    }

    // 4. 恢复速度（基础下降 + 阻力）
    d.vx *= 0.94;
    if (horiz) {
      // 横向雨
      d.vy += ((0.2 + Math.sin(d.id + now * 0.001) * 0.1) - d.vy) * 0.05;
      const targetVx = d.baseVy * 1.1;
      d.vx += (targetVx - d.vx) * 0.03;
    } else {
      const targetVy = d.baseVy * eventSlow * d.slowFactor;
      d.vy += (targetVy - d.vy) * 0.05;
    }

    // 5. 应用位移
    d.x += d.vx;
    d.y += d.vy;

    // 6. 超出边界重置
    if (!horiz) {
      if (d.y > H + d.length + 20 || d.x < -60 || d.x > W + 60) {
        const nd = createDrop(W, H, true);
        Object.assign(d, nd, { id: d.id });
      }
    } else {
      if (d.x > W + d.length + 20 || d.y < -60 || d.y > H + 60) {
        const nd = createDrop(W, H, true);
        nd.x = -nd.length - Math.random() * W * 0.3;
        nd.y = Math.random() * H;
        Object.assign(d, nd, { id: d.id });
      }
    }
  }

  // 清理已完成动画的被捕捉雨滴（替换为新雨滴）
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    if (d.captured && d.captureAnim >= 1) {
      const nd = createDrop(W, H, true);
      drops[i] = nd;
    }
  }

  return { drops };
}

export function captureNearby(
  drops: Raindrop[],
  px: number,
  py: number
): { drops: Raindrop[]; captured: Raindrop[] } {
  const R2 = GAME.CAPTURE_RADIUS * GAME.CAPTURE_RADIUS;
  const captured: Raindrop[] = [];
  for (const d of drops) {
    if (d.captured) continue;
    const dx = d.x - px;
    const dy = d.y - py;
    if (dx * dx + dy * dy < R2) {
      d.captured = true;
      d.captureAnim = 0;
      captured.push(d);
    }
  }
  return { drops, captured };
}

export function drawDrops(
  ctx: CanvasRenderingContext2D,
  drops: Raindrop[],
  now: number
) {
  for (const d of drops) {
    const isRare = d.tier === 'RARE';
    ctx.save();
    if (d.captured) {
      const t = d.captureAnim;
      const scale = 1 + t * 1.2;
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.lineWidth = d.thickness * (1 + t * 0.6);
      const cx = d.x;
      const cy = d.y - d.length * 0.5;
      if (d.horizontal) {
        const hx = d.x - d.length * 0.5;
        ctx.beginPath();
        ctx.moveTo(hx - d.length * 0.5 * scale, cy);
        ctx.lineTo(hx + d.length * 0.5 * scale, cy);
      } else {
        ctx.beginPath();
        ctx.moveTo(cx, d.y - d.length * scale);
        ctx.lineTo(cx, d.y + d.length * 0.2 * scale);
      }
      ctx.strokeStyle = d.color;
      ctx.stroke();

      // 捕捉光环
      if (isRare || d.tier === 'RED') {
        ctx.globalAlpha = (1 - t) * 0.5;
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, d.y, 18 + t * 40, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.globalAlpha = d.opacity;
      ctx.lineWidth = d.thickness;
      ctx.strokeStyle = d.color;
      ctx.lineCap = 'round';
      if (d.horizontal) {
        ctx.beginPath();
        ctx.moveTo(d.x - d.length, d.y);
        ctx.lineTo(d.x, d.y);
      } else {
        ctx.beginPath();
        ctx.moveTo(d.x, d.y - d.length);
        ctx.lineTo(d.x, d.y);
      }
      ctx.stroke();

      // 稀有雨滴加十字闪
      if (isRare) {
        ctx.globalAlpha = 0.4 + 0.4 * Math.sin(now * 0.012 + d.id);
        ctx.fillStyle = PALETTE.PAPER;
        ctx.strokeStyle = PALETTE.LINE;
        ctx.lineWidth = 1;
        const s = 5;
        ctx.beginPath();
        ctx.rect(d.x - s, d.y - d.length * 0.5 - s, s * 2, s * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

export function drawShocks(
  ctx: CanvasRenderingContext2D,
  shocks: Shockwave[],
  now: number
) {
  for (const s of shocks) {
    const t = (now - s.startTime) / s.duration;
    if (t <= 0 || t >= 1) continue;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.lineWidth = 2;
    // 两层方环（蒙德里安风格，不画圆）
    const size = s.maxRadius * t;
    ctx.strokeStyle = PALETTE.LINE;
    ctx.strokeRect(s.x - size, s.y - size * 0.7, size * 2, size * 1.4);
    ctx.globalAlpha = (1 - t) * 0.4;
    ctx.lineWidth = 1;
    ctx.strokeStyle = PALETTE.LINE;
    ctx.strokeRect(s.x - size * 0.65, s.y - size * 0.45, size * 1.3, size * 0.9);
    ctx.restore();
  }
}

export function drawComposition(
  ctx: CanvasRenderingContext2D,
  rects: RectBlock[],
  lines: BlackLine[],
  animationMs: number
) {
  // 色块
  for (const r of rects) {
    // 动画插值 offset 向 0 靠近
    r.offsetX *= 0.92;
    r.offsetY *= 0.92;
    if (Math.abs(r.offsetX) < 0.2) r.offsetX = 0;
    if (Math.abs(r.offsetY) < 0.2) r.offsetY = 0;
    const x = r.x + r.offsetX;
    const y = r.y + r.offsetY;
    ctx.save();
    ctx.globalAlpha = r.opacity;
    ctx.fillStyle = r.color;
    ctx.fillRect(x, y, r.w, r.h);
    // 纸块描边
    if (r.kind === 'paper') {
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = PALETTE.LINE;
      ctx.fillRect(x, y, r.w, r.h);
    }
    ctx.restore();
  }
  // 线条
  for (const l of lines) {
    if (l.life > 0) {
      l.life -= animationMs;
    }
    ctx.save();
    if (l.kind === 'drawn') {
      // 玩家线条有淡入淡出
      const alpha = l.life === -1 ? 1 : Math.min(1, l.life / 600);
      ctx.globalAlpha = alpha;
    }
    ctx.strokeStyle = PALETTE.LINE;
    ctx.lineWidth = l.thickness;
    ctx.lineCap = 'square';
    ctx.beginPath();
    if (l.orientation === 'h') {
      ctx.moveTo(l.start, l.a);
      ctx.lineTo(l.end, l.a);
    } else {
      ctx.moveTo(l.a, l.start);
      ctx.lineTo(l.a, l.end);
    }
    ctx.stroke();
    ctx.restore();
  }
}
