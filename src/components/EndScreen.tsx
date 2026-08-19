import React from 'react';
import { PALETTE } from '../game/constants';
import type { EndResult } from '../game/useGameEngine';

interface Props {
  data: EndResult;
  onRestart: () => void;
}

export const EndScreen: React.FC<Props> = ({ data, onRestart }) => {
  return (
    <div className="overlay overlay--end">
      {/* 结束画面的装饰线条 */}
      <div className="end-deco end-deco--v" style={{ background: PALETTE.LINE }} />
      <div className="end-deco end-deco--h" style={{ background: PALETTE.LINE }} />
      <div className="end-deco end-deco--red" style={{ background: PALETTE.RED }} />
      <div className="end-deco end-deco--blue" style={{ background: PALETTE.BLUE }} />
      <div className="end-deco end-deco--yellow" style={{ background: PALETTE.YELLOW }} />

      <div className="overlay__content overlay__content--end">
        <div className="tag">COMPOSITION COMPLETE</div>
        <h2 className="title-sm">YOUR STUDY · № 01</h2>

        <div className="scores">
          <div className="scores__main">
            <div className="scores__label">SCORE</div>
            <div className="scores__value">{data.score.toLocaleString()}</div>
          </div>
          <div className="scores__row">
            <div className="scores__cell">
              <div className="scores__label">DROPS</div>
              <div className="scores__value scores__value--sm">{data.drops}</div>
            </div>
            <div className="scores__sep" />
            <div className="scores__cell">
              <div className="scores__label">BEST COMBO</div>
              <div className="scores__value scores__value--sm">×{data.bestCombo}</div>
            </div>
          </div>
        </div>

        <blockquote className="quote">“{data.quote}”</blockquote>

        <button className="enter-btn enter-btn--sm" onClick={onRestart}>
          <span className="enter-btn__text">[ PLAY AGAIN ]</span>
        </button>
        <div className="restart-hint">PRESS ENTER</div>
      </div>
    </div>
  );
};
