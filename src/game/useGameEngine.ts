import { useEffect, useRef, useState, useCallback } from 'react';
import { PALETTE, GAME, DROP_SCORE, COMBO_MULTIPLIERS, FINAL_QUOTES } from './constants';
import type {
  Raindrop, RectBlock, BlackLine, Shockwave, DrawnLineBuilder,
  CaptureParticle, FloatingText, GameStats, GamePhase, GridSpec
} from './types';
import {
  initDrops, stepDrops, captureNearby, drawDrops, drawShocks, drawComposition
} from './rain';
import { generateComposition } from './composition';
import {
  createEventRuntime, tickEvents, getEventVisualFlags, EventRuntime
} from './events';

export interface EndResult {
  score: number;
  drops: number;
  bestCombo: number;
  quote: string;
}

function isMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (typeof window !== 'undefined' && window.innerWidth < 768);
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function getTargetDropCount(reducedMotion: boolean, mobile: boolean): number {
  if (reducedMotion) {
    return mobile ? GAME.RAIN_MOBILE_MIN : Math.floor(GAME.RAIN_DESKTOP_MIN * 0.7);
  }
  const mid = mobile
    ? (GAME.RAIN_MOBILE_MIN + GAME.RAIN_MOBILE_MAX) / 2
    : (GAME.RAIN_DESKTOP_MIN + GAME.RAIN_DESKTOP_MAX) / 2;
  return Math.round(mid);
}

function calcComboMultiplier(combo: number): number {
  let mul = 1;
  for (const c of COMBO_MULTIPLIERS) if (combo >= c.at) mul = c.mul;
  return mul;
}

export function useGameEngine(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const [phase, setPhase] = useState<GamePhase>('START');
  const [stats, setStats] = useState<GameStats>({
    score: 0, drops: 0, combo: 0, bestCombo: 0,
    comboMultiplier: 1, lastCaptureTime: -Infinity
  });
  const [timeLeft, setTimeLeft] = useState(GAME.DURATION);
  const [endResult, setEndResult] = useState<EndResult | null>(null);

  // ======== 可变状态，不触发 React 重渲染 ========
  const stateRef = useRef({
    W: 0, H: 0, dpr: 1,
    drops: [] as Raindrop[],
    rects: [] as RectBlock[],
    lines: [] as BlackLine[],
    grid: null as GridSpec | null,
    shocks: [] as Shockwave[],
    particles: [] as CaptureParticle[],
    floats: [] as FloatingText[],
    mouse: { x: -9999, y: -9999, active: false },
    drawing: {
      active: false, startX: 0, startY: 0, currentX: 0, currentY: 0, orientation: null
    } as DrawnLineBuilder,
    events: createEventRuntime() as EventRuntime,
    stats: {
      score: 0, drops: 0, combo: 0, bestCombo: 0,
      comboMultiplier: 1, lastCaptureTime: -Infinity
    } as GameStats,
    startAt: 0,        // 游戏开始时间戳
    elapsed: 0,        // 游戏内累计秒（扣除暂停）
    pausedAt: 0,
    pausedTotal: 0,
    rafId: 0,
    shockIdCounter: 1,
    lineIdCounter: 1,
    reducedMotion: false,
    mobile: false,
    dropTarget: 250,
    comboFlashUntil: 0,
    // 性能自适应
    fps: 60,
    lastFpsSample: 0,
    fpsFrames: 0
  });

  const phaseRef = useRef<GamePhase>('START');
  useEffect(() => { phaseRef.current = phase; }, [phase]);

  // ========= 初始化尺寸 =========
  const resize = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const s = stateRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    const ctx = cv.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.W = W; s.H = H; s.dpr = dpr;
    // 重新生成构图
    const comp = generateComposition(W, H, Math.random());
    s.rects = comp.rects;
    s.lines = comp.lines.filter(l => l.kind === 'grid')
      .concat(s.lines.filter(l => l.kind === 'drawn'));
    s.grid = comp.grid;
  }, [canvasRef]);

  // ========= 游戏启动 =========
  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.reducedMotion = prefersReducedMotion();
    s.mobile = isMobile();
    s.dropTarget = getTargetDropCount(s.reducedMotion, s.mobile);
    resize();
    // 初始化雨滴
    s.drops = initDrops(s.dropTarget, s.W, s.H);
    // 重置状态
    s.shocks = [];
    s.particles = [];
    s.floats = [];
    s.events = createEventRuntime();
    s.stats = { score: 0, drops: 0, combo: 0, bestCombo: 0, comboMultiplier: 1, lastCaptureTime: -Infinity };
    s.startAt = performance.now();
    s.elapsed = 0;
    s.pausedTotal = 0;
    s.lineIdCounter = 1000;
    // 清除玩家画线
    s.lines = s.lines.filter(l => l.kind !== 'drawn');
    setStats({ ...s.stats });
    setTimeLeft(GAME.DURATION);
    setEndResult(null);
    setPhase('PLAYING');
  }, [resize]);

  const togglePause = useCallback((force?: boolean) => {
    if (phaseRef.current !== 'PLAYING' && phaseRef.current !== 'PAUSED') return;
    const going = force ?? phaseRef.current === 'PLAYING';
    if (going) {
      stateRef.current.pausedAt = performance.now();
      setPhase('PAUSED');
    } else {
      const now = performance.now();
      stateRef.current.pausedTotal += now - stateRef.current.pausedAt;
      setPhase('PLAYING');
    }
  }, []);

  const endGame = useCallback(() => {
    const s = stateRef.current;
    const st = s.stats;
    const quote = FINAL_QUOTES[Math.floor(Math.random() * FINAL_QUOTES.length)];
    setEndResult({ score: st.score, drops: st.drops, bestCombo: st.bestCombo, quote });
    setPhase('END');
  }, []);

  // ========= 雨滴数量调整（随Combo小幅增加） =========
  const applyDropCountByCombo = useCallback((mul: number) => {
    const s = stateRef.current;
    const base = getTargetDropCount(s.reducedMotion, s.mobile);
    let target = base;
    if (mul >= 3) target = Math.round(base * 1.1);
    if (mul >= 5) target = Math.round(base * 1.22);
    if (mul >= 10) target = Math.round(base * 1.35);
    if (s.reducedMotion) target = Math.min(target, Math.round(base * 1.1));

    if (target > s.drops.length) {
      const add = target - s.drops.length;
      const batch = initDrops(add, s.W, s.H);
      for (const d of batch) s.drops.push(d);
    } else if (target < s.drops.length) {
      s.drops.length = target;
    }
  }, []);

  // ========= 计分：处理捕捉到的雨滴 =========
  const processCaptures = useCallback((captured: Raindrop[], now: number) => {
    const s = stateRef.current;
    const st = s.stats;
    for (const d of captured) {
      const base = DROP_SCORE[d.tier];
      const mul = st.comboMultiplier;
      const gained = base * mul;
      st.score += gained;
      st.drops += 1;
      // Combo
      if (now - st.lastCaptureTime < GAME.COMBO_WINDOW) {
        st.combo += 1;
      } else {
        st.combo = 1;
      }
      st.lastCaptureTime = now;
      st.comboMultiplier = calcComboMultiplier(st.combo);
      if (st.combo > st.bestCombo) st.bestCombo = st.combo;
      if (st.comboMultiplier > 1) s.comboFlashUntil = now + 600;

      // 粒子
      const isRare = d.tier === 'RARE' || d.tier === 'RED';
      const particleN = isRare ? 14 : 6;
      for (let i = 0; i < particleN; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (isRare ? 3 : 1.6) + Math.random() * (isRare ? 4 : 2);
        s.particles.push({
          x: d.x, y: d.y - d.length * 0.5,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1,
          color: d.color,
          life: 1,
          maxLife: isRare ? 48 : 32,
          size: isRare ? 2.5 + Math.random() * 1.8 : 1.5 + Math.random() * 1.2
        });
      }

      // 浮动分数文字
      s.floats.push({
        x: d.x + (Math.random() - 0.5) * 20,
        y: d.y - d.length * 0.5,
        text: `+${gained}${mul > 1 ? ` ×${mul}` : ''}`,
        color: d.color,
        life: 1,
        maxLife: 60,
        size: d.tier === 'NORMAL' ? 13 : (isRare ? 20 : 16)
      });
    }

    applyDropCountByCombo(st.comboMultiplier);
    setStats({ ...st });
  }, [applyDropCountByCombo]);

  // ========= 主循环 =========
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    resize();
    // 为 START 画面也放一些雨滴（装饰）
    s.reducedMotion = prefersReducedMotion();
    s.mobile = isMobile();
    s.dropTarget = getTargetDropCount(s.reducedMotion, s.mobile);
    s.drops = initDrops(Math.round(s.dropTarget * 0.5), s.W, s.H);

    let last = performance.now();
    let lastStatsSync = 0;

    function frame(now: number) {
      const dt = Math.min(50, now - last);
      last = now;

      const phase = phaseRef.current;
      // ---------- 仅视觉更新（START / END / PAUSED） ----------
      if (phase === 'START' || phase === 'END') {
        // 装饰性雨：慢一点，无交互
        const evFlags = { freeze: false, horizontal: false, slowFactor: phase === 'END' ? 0.6 : 0.9, freeDropBoost: false };
        stepDrops(s.drops, {
          W: s.W, H: s.H,
          mouse: { x: -9999, y: -9999, active: false },
          shocks: [], now,
          horizontal: false, slowFactor: evFlags.slowFactor,
          freeze: false, playerLines: []
        });
        render(ctx, now, dt);
        s.rafId = requestAnimationFrame(frame);
        return;
      }

      if (phase === 'PAUSED') {
        render(ctx, now, dt);
        s.rafId = requestAnimationFrame(frame);
        return;
      }

      // ---------- PLAYING ----------
      const gameNow = now - s.pausedTotal;
      const elapsedMs = gameNow - s.startAt;
      s.elapsed = elapsedMs / 1000;
      const remaining = Math.max(0, GAME.DURATION - s.elapsed);

      // Combo 衰减
      if (gameNow - s.stats.lastCaptureTime > GAME.COMBO_WINDOW && s.stats.combo > 0) {
        s.stats.combo = 0;
        s.stats.comboMultiplier = 1;
        applyDropCountByCombo(1);
      }

      // FPS 采样（每 500ms 一次）
      s.fpsFrames++;
      if (gameNow - s.lastFpsSample > 500) {
        const delta = (gameNow - s.lastFpsSample) / 1000;
        s.fps = s.fpsFrames / delta;
        s.fpsFrames = 0;
        s.lastFpsSample = gameNow;
        // 性能自适应
        if (!s.reducedMotion && s.fps < 42 && s.drops.length > GAME.RAIN_MOBILE_MIN) {
          s.drops.length = Math.max(GAME.RAIN_MOBILE_MIN, Math.floor(s.drops.length * 0.85));
        } else if (s.fps > 56 && s.drops.length < s.dropTarget) {
          const add = Math.min(20, s.dropTarget - s.drops.length);
          const batch = initDrops(add, s.W, s.H);
          for (const d of batch) s.drops.push(d);
        }
      }

      // 事件更新
      const evRes = tickEvents(s.events, s.elapsed, gameNow, {
        W: s.W, H: s.H, rects: s.rects, grid: s.grid!, lines: s.lines
      });
      if (evRes.recomposition) {
        // 对旧 rects 加动画偏移
        const oldRects = new Map(s.rects.map(r => [r.id, { x: r.x, y: r.y }]));
        s.rects = evRes.recomposition.rects;
        s.grid = evRes.recomposition.grid;
        for (const r of s.rects) {
          const prev = oldRects.get(r.id);
          if (prev) {
            r.offsetX = prev.x - r.x;
            r.offsetY = prev.y - r.y;
          }
        }
        s.lines = evRes.recomposition.lines;
      }
      const flags = getEventVisualFlags(s.events, gameNow);

      // FREEZE_THEN_DROP 落下瞬间给所有雨滴一个大 vy
      if (flags.freeDropBoost && s.events.active) {
        const t = s.events.active.phase;
        if (t < 0.55) {
          for (const d of s.drops) {
            if (d.captured) continue;
            d.vy = Math.max(d.vy, 22 * (0.5 + Math.random() * 0.8));
            d.y += 1.2;
          }
        }
      }

      // 清理过期冲击波
      s.shocks = s.shocks.filter(sh => gameNow - sh.startTime < sh.duration + 100);
      // 清理玩家画线
      s.lines = s.lines.filter(l => l.kind !== 'drawn' || l.life === -1 || l.life > 0);

      // 雨滴步进
      const playerLines = s.lines.filter(l => l.kind === 'drawn');
      stepDrops(s.drops, {
        W: s.W, H: s.H,
        mouse: s.mouse,
        shocks: s.shocks,
        now: gameNow,
        horizontal: flags.horizontal,
        slowFactor: flags.slowFactor,
        freeze: flags.freeze,
        playerLines
      });

      // 鼠标悬停时，持续吸附并捕捉触达半径内的特殊雨滴（自动捕捉 NORMAL 可选：这里只捕捉 SPECIAL）
      if (s.mouse.active && s.W > 0) {
        const R2 = (GAME.CAPTURE_RADIUS * 0.65) ** 2;
        for (const d of s.drops) {
          if (d.captured || d.tier === 'NORMAL') continue;
          const dx = d.x - s.mouse.x;
          const dy = (d.y - d.length * 0.5) - s.mouse.y;
          if (dx * dx + dy * dy < R2) {
            d.captured = true;
            d.captureAnim = 0;
            processCaptures([d], gameNow);
          }
        }
      }

      // 粒子
      for (const p of s.particles) {
        p.x += p.vx; p.y += p.vy;
        p.vy += 0.12;
        p.vx *= 0.98;
        p.life = Math.max(0, p.life - 1 / p.maxLife);
      }
      s.particles = s.particles.filter(p => p.life > 0.02);

      // 浮动文字
      for (const f of s.floats) {
        f.y -= 0.7;
        f.life = Math.max(0, f.life - 1 / f.maxLife);
      }
      s.floats = s.floats.filter(f => f.life > 0.02);

      // ---------- 渲染 ----------
      render(ctx, gameNow, dt);

      // 时间与状态同步（节流，每 100ms 一次 React 更新）
      if (gameNow - lastStatsSync > 100) {
        lastStatsSync = gameNow;
        setTimeLeft(Math.ceil(remaining));
        setStats({ ...s.stats });
      }

      if (remaining <= 0) {
        endGame();
      }

      s.rafId = requestAnimationFrame(frame);
    }

    function render(ctx: CanvasRenderingContext2D, now: number, dt: number) {
      const W = s.W, H = s.H;
      // 背景
      ctx.fillStyle = PALETTE.BG;
      ctx.fillRect(0, 0, W, H);

      // 几何构图
      drawComposition(ctx, s.rects, s.lines, dt);

      // 玩家正在绘制的线条（预览）
      if (s.drawing.active && s.drawing.orientation) {
        ctx.save();
        ctx.strokeStyle = PALETTE.LINE;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.55;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        if (s.drawing.orientation === 'h') {
          const y = s.drawing.startY;
          const a = Math.min(s.drawing.startX, s.drawing.currentX);
          const b = Math.max(s.drawing.startX, s.drawing.currentX);
          ctx.moveTo(a, y); ctx.lineTo(b, y);
        } else {
          const x = s.drawing.startX;
          const a = Math.min(s.drawing.startY, s.drawing.currentY);
          const b = Math.max(s.drawing.startY, s.drawing.currentY);
          ctx.moveTo(x, a); ctx.lineTo(x, b);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 雨滴
      drawDrops(ctx, s.drops, now);

      // 冲击波
      drawShocks(ctx, s.shocks, now);

      // 粒子
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        ctx.restore();
      }

      // 浮动分数文字
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const f of s.floats) {
        ctx.save();
        ctx.globalAlpha = f.life;
        ctx.fillStyle = f.color;
        // 文字外描边
        ctx.font = `900 ${f.size}px Helvetica Neue, Arial, sans-serif`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = PALETTE.BG;
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // 鼠标引力场可视化（极淡）
      if (s.mouse.active && phaseRef.current === 'PLAYING') {
        ctx.save();
        const t = 0.05 + 0.02 * Math.sin(now * 0.008);
        ctx.strokeStyle = PALETTE.LINE;
        ctx.globalAlpha = t;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 6]);
        ctx.beginPath();
        ctx.rect(
          s.mouse.x - GAME.GRAVITY_RADIUS,
          s.mouse.y - GAME.GRAVITY_RADIUS,
          GAME.GRAVITY_RADIUS * 2,
          GAME.GRAVITY_RADIUS * 2
        );
        ctx.stroke();
        ctx.restore();
      }

      // Combo 闪屏（画面四周边框）
      if (now < s.comboFlashUntil && s.stats.comboMultiplier > 1) {
        const t = (s.comboFlashUntil - now) / 600;
        ctx.save();
        ctx.globalAlpha = t * 0.22;
        ctx.strokeStyle = s.stats.comboMultiplier >= 10 ? PALETTE.RED :
          s.stats.comboMultiplier >= 5 ? PALETTE.YELLOW : PALETTE.BLUE;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, W - 8, H - 8);
        ctx.restore();
      }

      // 冻结事件视觉
      if (s.events.active?.kind === 'FREEZE_THEN_DROP') {
        const p = s.events.active.phase;
        const alpha = p < 0.5 ? (0.08 + p * 0.08) : (0.12 - (p - 0.5) * 0.2);
        if (alpha > 0) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.fillStyle = PALETTE.PAPER;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }
      }

      // 重组事件视觉
      if (s.events.active?.kind === 'RECOMPOSE') {
        const p = s.events.active.phase;
        const alpha = p < 0.3 ? p / 0.3 * 0.14 : 0.14 * (1 - (p - 0.3) / 0.7);
        if (alpha > 0) {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = PALETTE.LINE;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }
      }

      // 慢动作/水平雨等事件名提示（左上角，极简）
      if (s.events.active && s.events.active.phase < 0.85) {
        const nameMap: Record<string, string> = {
          FREEZE_THEN_DROP: 'STUDY · SILENCE',
          REARRANGE_BLUE:  'STUDY · BLUE',
          HORIZONTAL_RAIN: 'STUDY · AXIS',
          RECOMPOSE:       'STUDY · ORDER',
          SLOW_MOTION:     'STUDY · TIME'
        };
        const p = s.events.active.phase;
        const a = p < 0.15 ? p / 0.15 : p > 0.7 ? (1 - p) / 0.3 : 1;
        ctx.save();
        ctx.globalAlpha = a * 0.55;
        ctx.fillStyle = PALETTE.LINE;
        ctx.font = '600 11px Helvetica Neue, Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(nameMap[s.events.active.kind] ?? '', s.grid?.padX ?? 20, (s.grid?.padY ?? 20) + 44);
        ctx.restore();
      }
    }

    s.rafId = requestAnimationFrame(frame);
    const onResize = () => resize();
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(s.rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [canvasRef, resize, endGame, processCaptures, applyDropCountByCombo]);

  // ========= 交互处理 =========
  const onPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'PLAYING') return;
    const s = stateRef.current;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    s.drawing = {
      active: true,
      startX: x, startY: y, currentX: x, currentY: y,
      orientation: null
    };
    s.mouse.x = x; s.mouse.y = y; s.mouse.active = true;
    if (e.pointerType === 'mouse') (e.currentTarget as any).setPointerCapture?.(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    s.mouse.x = x; s.mouse.y = y; s.mouse.active = true;

    if (s.drawing.active) {
      s.drawing.currentX = x;
      s.drawing.currentY = y;
      if (!s.drawing.orientation) {
        const dx = Math.abs(x - s.drawing.startX);
        const dy = Math.abs(y - s.drawing.startY);
        if (Math.max(dx, dy) >= GAME.LINE_SNAP) {
          s.drawing.orientation = dx > dy ? 'h' : 'v';
          // 吸附到主方向
          if (s.drawing.orientation === 'h') {
            s.drawing.currentY = s.drawing.startY;
          } else {
            s.drawing.currentX = s.drawing.startX;
          }
        }
      } else {
        if (s.drawing.orientation === 'h') s.drawing.currentY = s.drawing.startY;
        else s.drawing.currentX = s.drawing.startX;
      }
    }
  }, []);

  const onPointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'PLAYING') return;
    const s = stateRef.current;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now() - s.pausedTotal;

    const hadValidLine = s.drawing.active && s.drawing.orientation !== null;

    if (s.drawing.active) {
      if (s.drawing.orientation === null) {
        // 视为一次点击：产生冲击波 + 捕捉附近雨滴
        const cx = s.drawing.startX, cy = s.drawing.startY;
        s.shocks.push({
          id: s.shockIdCounter++,
          x: cx, y: cy, startTime: now,
          duration: GAME.SHOCK_DURATION, maxRadius: GAME.SHOCK_RADIUS
        });
        const { captured } = captureNearby(s.drops, cx, cy);
        // 扩大一点二次捕捉
        const R = GAME.CAPTURE_RADIUS * 1.8;
        for (const d of s.drops) {
          if (d.captured) continue;
          const dx = d.x - cx, dy = d.y - cy;
          if (dx * dx + dy * dy < R * R && d.tier !== 'NORMAL') {
            d.captured = true; d.captureAnim = 0;
            captured.push(d);
          }
        }
        if (captured.length) processCaptures(captured, now);
      } else {
        // 提交一条画线（玩家画的）
        if (s.drawing.orientation === 'h') {
          const a = s.drawing.startY;
          const start = Math.min(s.drawing.startX, s.drawing.currentX);
          const end = Math.max(s.drawing.startX, s.drawing.currentX);
          if (end - start > 30) {
            s.lines.push({
              id: s.lineIdCounter++,
              orientation: 'h', a, start, end,
              thickness: 3, kind: 'drawn', life: 9000
            });
            // 沿线捕捉一次
            for (const d of s.drops) {
              if (d.captured) continue;
              if (d.x > start && d.x < end && Math.abs(d.y - a) < 24) {
                d.captured = true; d.captureAnim = 0;
                processCaptures([d], now);
              }
            }
          }
        } else {
          const a = s.drawing.startX;
          const start = Math.min(s.drawing.startY, s.drawing.currentY);
          const end = Math.max(s.drawing.startY, s.drawing.currentY);
          if (end - start > 30) {
            s.lines.push({
              id: s.lineIdCounter++,
              orientation: 'v', a, start, end,
              thickness: 3, kind: 'drawn', life: 9000
            });
            for (const d of s.drops) {
              if (d.captured) continue;
              if (d.y > start && d.y < end && Math.abs(d.x - a) < 24) {
                d.captured = true; d.captureAnim = 0;
                processCaptures([d], now);
              }
            }
          }
        }
      }
    }

    s.drawing.active = false;
    s.drawing.orientation = null;
    // 指针抬起后如果未离开仍保留鼠标（下面的 leave 会清）
    s.mouse.x = x; s.mouse.y = y;
    void hadValidLine;
  }, [processCaptures]);

  const onPointerLeave = useCallback(() => {
    const s = stateRef.current;
    s.mouse.active = false;
    s.mouse.x = -9999; s.mouse.y = -9999;
    if (s.drawing.active) {
      s.drawing.active = false;
      s.drawing.orientation = null;
    }
  }, []);

  // ========= 键盘 =========
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        if (phaseRef.current === 'START') startGame();
        else if (phaseRef.current === 'END') startGame();
      } else if (e.key === 'Escape') {
        if (phaseRef.current === 'PLAYING') togglePause(true);
        else if (phaseRef.current === 'PAUSED') togglePause(false);
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (phaseRef.current === 'PLAYING') togglePause(true);
        else if (phaseRef.current === 'PAUSED') togglePause(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [startGame, togglePause]);

  return {
    phase, stats, timeLeft, endResult,
    startGame, togglePause,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerLeave }
  };
}
