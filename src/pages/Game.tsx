import { useEffect, useCallback, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, Award, Thermometer, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Pause, Play, Home, Navigation } from 'lucide-react';
import { GameCanvas } from '../components/GameCanvas';
import { useGameStore } from '../store/gameStore';
import { checkOvuleReached, calculateScore, calculatePathLength } from '../utils/gameUtils';
import type { LevelConfig, GameRecord } from '../../shared/types';

export const Game = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const levelId = Number(searchParams.get('level')) || 1;
  const playerName = searchParams.get('player') || '匿名玩家';

  const [level, setLevel] = useState<LevelConfig | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);

  const {
    pollenPosition,
    path,
    timeRemaining,
    score,
    currentConcentration,
    gradientX,
    gradientY,
    movePollen,
    setTimeRemaining,
    setLevel: setLevelInStore,
    initGradientWorker,
    endGame,
    setGameResult,
  } = useGameStore();

  useEffect(() => {
    fetch(`/api/levels/${levelId}`)
      .then((res) => res.json())
      .then((data) => {
        setLevel(data);
        setLevelInStore(data);
        setGameStarted(true);
        initGradientWorker(data.concentrationField);
      });
  }, [levelId, setLevelInStore, initGradientWorker]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!gameStarted || isPaused || !level) return;

      const moveSpeed = 8;
      switch (e.key.toLowerCase()) {
        case 'arrowup':
        case 'w':
          e.preventDefault();
          movePollen(0, -moveSpeed);
          break;
        case 'arrowdown':
        case 's':
          e.preventDefault();
          movePollen(0, moveSpeed);
          break;
        case 'arrowleft':
        case 'a':
          e.preventDefault();
          movePollen(-moveSpeed, 0);
          break;
        case 'arrowright':
        case 'd':
          e.preventDefault();
          movePollen(moveSpeed, 0);
          break;
        case ' ':
          e.preventDefault();
          setIsPaused((p) => !p);
          break;
      }
    },
    [gameStarted, isPaused, level, movePollen]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    if (!level || !gameStarted || isPaused) return;

    if (checkOvuleReached(pollenPosition.x, pollenPosition.y, level.ovulePosition.x, level.ovulePosition.y)) {
      finishGame(true);
    }
  }, [pollenPosition, level, gameStarted, isPaused]);

  const timeRemainingRef = useRef(timeRemaining);
  timeRemainingRef.current = timeRemaining;

  useEffect(() => {
    if (!level || !gameStarted || isPaused) return;

    const timer = setInterval(() => {
      const current = timeRemainingRef.current;
      if (current <= 1) {
        finishGame(false);
        setTimeRemaining(0);
      } else {
        setTimeRemaining(current - 1);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [level, gameStarted, isPaused, setTimeRemaining]);

  const finishGame = (completed: boolean) => {
    if (!level) return;

    const timeUsed = level.timeLimit - timeRemaining;
    const pathLength = calculatePathLength(path);
    const avgConcentration =
      path.length > 0 ? path.reduce((sum, p) => sum + p.concentration, 0) / path.length : 0;

    const scoreResult = calculateScore(completed, timeUsed, level.timeLimit, avgConcentration, pathLength);

    const record: GameRecord = {
      playerName,
      level: levelId,
      score: scoreResult.score,
      accuracy: scoreResult.accuracy,
      speed: scoreResult.speed,
      timeUsed,
      completed,
      path,
    };

    fetch('/api/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    })
      .then((res) => res.json())
      .then((data) => {
        setGameResult({ ...record, id: data.recordId });
        endGame();
        navigate(`/result?id=${data.recordId}`);
      });
  };

  const handleMove = (dx: number, dy: number) => {
    if (!gameStarted || isPaused) return;
    movePollen(dx, dy);
  };

  const gradientMagnitude = Math.sqrt(gradientX * gradientX + gradientY * gradientY);
  const normalizedGradientX = gradientMagnitude > 0 ? gradientX / gradientMagnitude : 0;
  const normalizedGradientY = gradientMagnitude > 0 ? gradientY / gradientMagnitude : 0;
  const gradientRotation = Math.atan2(normalizedGradientY, normalizedGradientX) * (180 / Math.PI);

  if (!level) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-900 to-green-900 flex items-center justify-center">
        <div className="text-white text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-900 via-green-900 to-amber-950">
      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-4 py-2 bg-amber-800/50 hover:bg-amber-700/50 text-amber-200 rounded-xl transition-all border border-amber-600/30"
          >
            <Home className="w-5 h-5" />
            返回主页
          </button>

          <h1 className="text-2xl font-bold text-green-300">
            {level.name} - 花粉管生长导航
          </h1>

          <button
            onClick={() => setIsPaused((p) => !p)}
            className="flex items-center gap-2 px-4 py-2 bg-amber-800/50 hover:bg-amber-700/50 text-amber-200 rounded-xl transition-all border border-amber-600/30"
          >
            {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
            {isPaused ? '继续' : '暂停'}
          </button>
        </div>

        <div className="grid grid-cols-5 gap-4 mb-6">
          <div className="bg-gradient-to-br from-amber-800/50 to-amber-900/50 rounded-xl p-4 border border-amber-600/30">
            <div className="flex items-center gap-3">
              <Clock className="w-8 h-8 text-amber-400" />
              <div>
                <div className="text-sm text-amber-300">剩余时间</div>
                <div className={`text-2xl font-bold ${timeRemaining <= 10 ? 'text-red-400 animate-pulse' : 'text-white'}`}>
                  {timeRemaining}s
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-800/50 to-green-900/50 rounded-xl p-4 border border-green-600/30">
            <div className="flex items-center gap-3">
              <Award className="w-8 h-8 text-green-400" />
              <div>
                <div className="text-sm text-green-300">当前分数</div>
                <div className="text-2xl font-bold text-white">{score}</div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-pink-800/50 to-pink-900/50 rounded-xl p-4 border border-pink-600/30">
            <div className="flex items-center gap-3">
              <Thermometer className="w-8 h-8 text-pink-400" />
              <div>
                <div className="text-sm text-pink-300">化学浓度</div>
                <div className="text-2xl font-bold text-white">{currentConcentration.toFixed(1)}%</div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-800/50 to-blue-900/50 rounded-xl p-4 border border-blue-600/30">
            <div className="flex items-center gap-3">
              <Navigation
                className="w-8 h-8 text-blue-400 transition-transform"
                style={{ transform: `rotate(${gradientRotation}deg)` }}
              />
              <div>
                <div className="text-sm text-blue-300">梯度方向</div>
                <div className="text-2xl font-bold text-white">
                  {gradientMagnitude.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-amber-800/50 to-amber-900/50 rounded-xl p-4 border border-amber-600/30">
            <div className="flex items-center gap-3">
              <div className="text-3xl">👤</div>
              <div>
                <div className="text-sm text-amber-300">玩家</div>
                <div className="text-xl font-bold text-white truncate max-w-32">{playerName}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-shrink-0 flex justify-center">
            <GameCanvas
              level={level}
              pollenPosition={pollenPosition}
              path={path}
              showConcentration={true}
            />
          </div>

          <div className="flex-1 flex flex-col gap-6">
            <div className="bg-gradient-to-br from-amber-800/50 to-amber-900/50 rounded-xl p-6 border border-amber-600/30">
              <h3 className="text-xl font-bold text-green-300 mb-4 text-center">🎮 移动控制</h3>
              <div className="grid grid-cols-3 gap-2 max-w-48 mx-auto">
                <div />
                <button
                  onClick={() => handleMove(0, -40)}
                  className="p-4 bg-gradient-to-br from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 text-white rounded-xl transition-all shadow-lg active:scale-95"
                >
                  <ArrowUp className="w-8 h-8 mx-auto" />
                </button>
                <div />
                <button
                  onClick={() => handleMove(-40, 0)}
                  className="p-4 bg-gradient-to-br from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 text-white rounded-xl transition-all shadow-lg active:scale-95"
                >
                  <ArrowLeft className="w-8 h-8 mx-auto" />
                </button>
                <button
                  onClick={() => handleMove(0, 40)}
                  className="p-4 bg-gradient-to-br from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 text-white rounded-xl transition-all shadow-lg active:scale-95"
                >
                  <ArrowDown className="w-8 h-8 mx-auto" />
                </button>
                <button
                  onClick={() => handleMove(40, 0)}
                  className="p-4 bg-gradient-to-br from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 text-white rounded-xl transition-all shadow-lg active:scale-95"
                >
                  <ArrowRight className="w-8 h-8 mx-auto" />
                </button>
              </div>
              <p className="text-center text-amber-300 text-sm mt-4">
                或使用键盘: ↑↓←→ 或 WASD
              </p>
            </div>

            <div className="bg-gradient-to-br from-pink-800/50 to-pink-900/50 rounded-xl p-6 border border-pink-600/30">
              <h3 className="text-xl font-bold text-pink-300 mb-4">🎯 游戏目标</h3>
              <ul className="space-y-3 text-amber-200">
                <li className="flex items-start gap-2">
                  <span className="text-pink-400">•</span>
                  <span>控制绿色花粉管从左侧出发</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-pink-400">•</span>
                  <span>沿着粉色浓度梯度向胚珠移动</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-pink-400">•</span>
                  <span>到达右侧粉色胚珠完成受精</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-pink-400">•</span>
                  <span>避开障碍物，在时间结束前获得高分！</span>
                </li>
              </ul>
            </div>

            <div className="bg-gradient-to-br from-green-800/30 to-pink-800/30 rounded-xl p-4 border border-green-600/20">
              <div className="flex items-center justify-between text-sm text-amber-200">
                <span>已生长路径长度: {path.length} 步</span>
                <span>按空格键暂停游戏</span>
              </div>
            </div>
          </div>
        </div>

        {isPaused && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
            <div className="bg-gradient-to-br from-amber-800 to-amber-900 rounded-2xl p-8 text-center border border-amber-600/40 shadow-2xl">
              <Pause className="w-16 h-16 text-amber-300 mx-auto mb-4" />
              <h2 className="text-3xl font-bold text-green-300 mb-4">游戏暂停</h2>
              <p className="text-amber-200 mb-6">按空格键或点击下方按钮继续游戏</p>
              <button
                onClick={() => setIsPaused(false)}
                className="px-8 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white font-bold text-xl rounded-xl hover:from-green-400 hover:to-green-500 transition-all"
              >
                继续游戏
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
