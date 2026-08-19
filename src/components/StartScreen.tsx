import React from 'react';
import { PALETTE } from '../game/constants';

interface Props {
  onEnter: () => void;
}

export const StartScreen: React.FC<Props> = ({ onEnter }) => {
  return (
    <div className="overlay overlay--start">
      {/* 装饰几何：左上角红黄蓝组合 */}
      <div className="mondrian mondrian--tl">
        <div className="mondrian__block" style={{ background: PALETTE.RED, width: '55%', height: '60%' }} />
        <div className="mondrian__block" style={{ background: PALETTE.YELLOW, left: '55%', top: 0, width: '45%', height: '35%' }} />
        <div className="mondrian__block" style={{ background: PALETTE.BLUE, left: '55%', top: '35%', width: '45%', height: '65%' }} />
        <div className="mondrian__bar-h" style={{ top: '60%' }} />
        <div className="mondrian__bar-v" style={{ left: '55%' }} />
        <div className="mondrian__bar-h" style={{ top: '35%', left: '55%', width: '45%' }} />
      </div>

      {/* 装饰几何：右下角 */}
      <div className="mondrian mondrian--br">
        <div className="mondrian__block" style={{ background: PALETTE.BLUE, width: '40%', height: '45%' }} />
        <div className="mondrian__block" style={{ background: PALETTE.RED, left: 0, bottom: 0, width: '100%', height: '55%' }} />
        <div className="mondrian__bar-h" style={{ top: '45%' }} />
      </div>

      <div className="overlay__content">
        <div className="tag">COMPOSITION · № 01</div>
        <h1 className="title-lg">
          <span className="title-lg__word">RAIN</span>
          <span className="title-lg__sep" />
          <span className="title-lg__word title-lg__word--accent">COMPOSITION</span>
        </h1>
        <p className="subtitle">60 SECOND STUDY OF ORDER</p>
        <p className="subtitle subtitle--soft">
          捕捉雨滴 · 绘制线条 · 重组几何
        </p>

        <button className="enter-btn" onClick={onEnter}>
          <span className="enter-btn__text">[ ENTER ]</span>
        </button>

        <div className="legend">
          <div className="legend__row">
            <LegendDot color={PALETTE.LINE_SOFT} label="NORMAL +1" />
            <LegendDot color={PALETTE.BLUE} label="BLUE +3" />
            <LegendDot color={PALETTE.YELLOW} label="YELLOW +5" />
            <LegendDot color={PALETTE.RED} label="RED +10" />
            <LegendDot color="#FFFFFF" label="RARE +20" bordered />
          </div>
          <div className="legend__keys">
            <span>ENTER / PLAY</span>
            <span>SPACE · PAUSE</span>
            <span>ESC · PAUSE</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const LegendDot: React.FC<{ color: string; label: string; bordered?: boolean }> = ({ color, label, bordered }) => (
  <div className="legend__item">
    <span
      className="legend__dot"
      style={{ background: color, border: bordered ? `1.5px solid ${PALETTE.LINE}` : 'none' }}
    />
    <span className="legend__label">{label}</span>
  </div>
);
