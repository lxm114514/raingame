import React from 'react';
import type { GameStats } from '../game/types';
import { PALETTE } from '../game/constants';

interface Props {
  stats: GameStats;
  timeLeft: number;
  paused: boolean;
}

export const HUD: React.FC<Props> = ({ stats, timeLeft, paused }) => {
  return (
    <div className="hud">
      {/* 左上：RAIN / 01 */}
      <div className="hud__corner hud__corner--tl">
        <div className="hud__big">RAIN<span className="hud__slash">/</span>01</div>
        {stats.comboMultiplier > 1 && (
          <div
            className={`hud__combo ${stats.combo >= 60 ? 'hud__combo--ten' : stats.combo >= 30 ? 'hud__combo--five' : stats.combo >= 15 ? 'hud__combo--three' : 'hud__combo--two'}`}
            style={{
              '--combo-color': stats.combo >= 60 ? PALETTE.RED :
                stats.combo >= 30 ? PALETTE.YELLOW :
                  stats.combo >= 15 ? PALETTE.BLUE : PALETTE.LINE
            } as any}
          >
            COMBO ×{stats.comboMultiplier}
            <span className="hud__combo-count">{stats.combo}</span>
          </div>
        )}
      </div>

      {/* 右上：SCORE */}
      <div className="hud__corner hud__corner--tr">
        <div className="hud__label">SCORE</div>
        <div className="hud__value hud__value--score">{stats.score.toLocaleString()}</div>
      </div>

      {/* 右下：TIME */}
      <div className="hud__corner hud__corner--br">
        <div className="hud__label">TIME</div>
        <div className={`hud__value hud__value--time ${timeLeft <= 10 ? 'hud__value--warn' : ''}`}>
          {String(Math.max(0, timeLeft)).padStart(2, '0')}
          <span className="hud__sec">SEC</span>
        </div>
      </div>

      {/* 暂停覆盖层 */}
      {paused && (
        <div className="paused-mask">
          <div className="paused-mask__line" />
          <div className="paused-mask__text">PAUSED</div>
          <div className="paused-mask__sub">PRESS SPACE / ESC TO RESUME</div>
        </div>
      )}
    </div>
  );
};
