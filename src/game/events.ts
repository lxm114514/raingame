import { ActiveArtEvent, ArtEventKind, RectBlock, GridSpec } from './types';
import { ART_EVENTS } from './constants';
import { rearrangeBlueBlocks, generateComposition } from './composition';

export interface EventRuntime {
  active: ActiveArtEvent | null;
  nextTriggerAt: number;  // 秒（游戏内时间）
  lastKindAt: Record<ArtEventKind, number>;
  freezeUntil: number;    // 雨滴冻结截止时间戳
  freezeDropAt: number;   // 同时落下时间戳
  horizontalUntil: number;
  slowUntil: number;
  slowFactor: number;
}

export function createEventRuntime(): EventRuntime {
  return {
    active: null,
    nextTriggerAt: 8 + Math.random() * 6, // 8~14秒后第一个事件
    lastKindAt: {
      FREEZE_THEN_DROP: -999,
      REARRANGE_BLUE: -999,
      HORIZONTAL_RAIN: -999,
      RECOMPOSE: -999,
      SLOW_MOTION: -999
    },
    freezeUntil: 0,
    freezeDropAt: 0,
    horizontalUntil: 0,
    slowUntil: 0,
    slowFactor: 1
  };
}

function pickKind(elapsed: number, rt: EventRuntime): ArtEventKind {
  const available = ART_EVENTS.filter(e => elapsed - rt.lastKindAt[e.kind] >= e.minGap);
  const pool = available.length ? available : ART_EVENTS;
  const total = pool.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * total;
  for (const e of pool) {
    r -= e.weight;
    if (r <= 0) return e.kind;
  }
  return pool[0].kind;
}

export interface EventResult {
  recomposition?: { rects: RectBlock[]; lines: any; grid: GridSpec };
  rearranged?: boolean;
}

export function tickEvents(
  rt: EventRuntime,
  elapsedSec: number,
  now: number,
  ctx: { W: number; H: number; rects: RectBlock[]; grid: GridSpec; lines: any }
): EventResult {
  const result: EventResult = {};

  // 结束已完成事件
  if (rt.active && now - rt.active.startTime >= rt.active.duration) {
    rt.active = null;
  }

  // 触发新事件
  if (!rt.active && elapsedSec >= rt.nextTriggerAt && elapsedSec < 58) {
    const kind = pickKind(elapsedSec, rt);
    rt.lastKindAt[kind] = elapsedSec;
    switch (kind) {
      case 'FREEZE_THEN_DROP':
        rt.active = { kind, startTime: now, duration: 2400, phase: 0 };
        rt.freezeUntil = now + 1200;
        rt.freezeDropAt = now + 1200;
        break;
      case 'REARRANGE_BLUE':
        rt.active = { kind, startTime: now, duration: 1800, phase: 0 };
        rearrangeBlueBlocks(ctx.rects, ctx.grid);
        result.rearranged = true;
        break;
      case 'HORIZONTAL_RAIN':
        rt.active = { kind, startTime: now, duration: 5000, phase: 0 };
        rt.horizontalUntil = now + 5000;
        break;
      case 'RECOMPOSE': {
        rt.active = { kind, startTime: now, duration: 2200, phase: 0 };
        const nc = generateComposition(ctx.W, ctx.H, Math.random());
        // 保留玩家已画线条
        const drawn = (ctx.lines as any[]).filter((l: any) => l.kind === 'drawn');
        result.recomposition = { rects: nc.rects, lines: nc.lines.concat(drawn), grid: nc.grid };
        break;
      }
      case 'SLOW_MOTION':
        rt.active = { kind, startTime: now, duration: 6000, phase: 0 };
        rt.slowUntil = now + 6000;
        rt.slowFactor = 0.28;
        break;
    }
    // 下一个事件在当前结束后 4~10 秒
    const dur = rt.active ? rt.active.duration : 2000;
    rt.nextTriggerAt = elapsedSec + dur / 1000 + 4 + Math.random() * 6;
  }

  // 更新 phase & 清理临时状态
  if (rt.active) {
    rt.active.phase = Math.min(1, (now - rt.active.startTime) / rt.active.duration);
    // FREEZE_THEN_DROP 落下瞬间：恢复+加速
    if (rt.active.kind === 'FREEZE_THEN_DROP' && now >= rt.freezeDropAt && rt.freezeDropAt > 0) {
      rt.freezeDropAt = -1;
    }
  }

  // 慢动作恢复
  if (now > rt.slowUntil) rt.slowFactor = 1;

  return result;
}

export interface EventVisualFlags {
  freeze: boolean;
  horizontal: boolean;
  slowFactor: number;
  freeDropBoost: boolean;   // FREEZE_THEN_DROP 的落下瞬间加速
}

export function getEventVisualFlags(rt: EventRuntime, now: number): EventVisualFlags {
  return {
    freeze: now < rt.freezeUntil,
    horizontal: now < rt.horizontalUntil,
    slowFactor: rt.slowFactor,
    freeDropBoost: rt.active?.kind === 'FREEZE_THEN_DROP' && now >= rt.freezeUntil && rt.active.phase < 0.9
  };
}
