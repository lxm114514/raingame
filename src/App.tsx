import React, { useRef } from 'react';
import { useGameEngine } from './game/useGameEngine';
import { StartScreen } from './components/StartScreen';
import { EndScreen } from './components/EndScreen';
import { HUD } from './components/HUD';
import './styles/index.css';

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const {
    phase, stats, timeLeft, endResult,
    startGame, togglePause,
    handlers
  } = useGameEngine(canvasRef);

  return (
    <div className="app" role="application" aria-label="Rain Composition">
      <canvas
        ref={canvasRef}
        className="app__canvas"
        onPointerDown={handlers.onPointerDown}
        onPointerMove={handlers.onPointerMove}
        onPointerUp={handlers.onPointerUp}
        onPointerCancel={handlers.onPointerLeave}
        onPointerLeave={handlers.onPointerLeave}
        style={{ touchAction: 'none' }}
      />

      {(phase === 'PLAYING' || phase === 'PAUSED') && (
        <HUD stats={stats} timeLeft={timeLeft} paused={phase === 'PAUSED'} />
      )}

      {phase === 'START' && <StartScreen onEnter={startGame} />}
      {phase === 'END' && endResult && <EndScreen data={endResult} onRestart={startGame} />}
    </div>
  );
};

export default App;
