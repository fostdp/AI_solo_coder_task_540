import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Trophy, Star, Clock, Zap, Target, RotateCcw, Home, Play, Pause } from 'lucide-react';
import type { GameRecord, LevelConfig } from '../../shared/types';

export const Result = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const recordId = Number(searchParams.get('id'));

  const [record, setRecord] = useState<GameRecord | null>(null);
  const [level, setLevel] = useState<LevelConfig | null>(null);
  const [isReplaying, setIsReplaying] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);
  const animationRef = useRef<number>();

  useEffect(() => {
    if (recordId) {
      fetch(`/api/records/${recordId}`)
        .then((res) => res.json())
        .then((data) => {
          setRecord(data);
          return fetch(`/api/levels/${data.level}`);
        })
        .then((res) => res.json())
        .then((data) => setLevel(data));
    }
  }, [recordId]);

  useEffect(() => {
    if (!isReplaying || !record) return;

    const animate = () => {
      setReplayIndex((prev) => {
        if (prev >= record.path.length - 1) {
          setIsReplaying(false);
          return record.path.length - 1;
        }
        return prev + 1;
      });
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isReplaying, record]);

  const startReplay = () => {
    setReplayIndex(0);
    setIsReplaying(true);
  };

  const toggleReplay = () => {
    setIsReplaying((prev) => !prev);
  };

  const getStars = (score: number) => {
    if (score >= 800) return 3;
    if (score >= 600) return 2;
    if (score >= 400) return 1;
    return 0;
  };

  if (!record || !level) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-900 to-green-900 flex items-center justify-center">
        <div className="text-white text-xl">加载中...</div>
      </div>
    );
  }

  const stars = getStars(record.score);
  const currentPath = record.path.slice(0, replayIndex + 1);
  const currentPosition = currentPath[currentPath.length - 1] || level.startPosition;

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-900 via-green-900 to-amber-950 py-8">
      <div className="container mx-auto px-4">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-green-300 via-pink-300 to-green-300 mb-4">
            {record.completed ? '🌸 受精成功！' : '🌱 游戏结束'}
          </h1>
          <p className="text-xl text-amber-200">
            {record.completed
              ? '恭喜你成功引导花粉管到达胚珠！'
              : '时间到了，花粉管未能到达胚珠'}
          </p>
        </div>

        <div className="max-w-5xl mx-auto grid lg:grid-cols-2 gap-8">
          <div>
            <div className="bg-gradient-to-br from-amber-800/50 to-amber-900/50 rounded-2xl p-6 border border-amber-600/30 shadow-xl mb-6">
              <h2 className="text-2xl font-bold text-green-300 mb-6 flex items-center gap-2">
                <Trophy className="w-7 h-7" /> 得分详情
              </h2>

              <div className="text-center mb-6">
                <div className="text-6xl font-bold text-yellow-300 mb-2">{record.score}</div>
                <div className="text-amber-200">总分</div>
              </div>

              <div className="flex justify-center gap-2 mb-8">
                {[1, 2, 3].map((i) => (
                  <Star
                    key={i}
                    className={`w-10 h-10 ${i <= stars ? 'text-yellow-400 fill-yellow-400' : 'text-gray-600'}`}
                  />
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-green-800/30 rounded-xl p-4 text-center">
                  <Target className="w-8 h-8 text-green-400 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-white">{record.accuracy.toFixed(1)}%</div>
                  <div className="text-sm text-green-300">路径准确度</div>
                </div>

                <div className="bg-pink-800/30 rounded-xl p-4 text-center">
                  <Zap className="w-8 h-8 text-pink-400 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-white">{record.speed.toFixed(1)}%</div>
                  <div className="text-sm text-pink-300">生长速度</div>
                </div>

                <div className="bg-amber-800/30 rounded-xl p-4 text-center">
                  <Clock className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-white">{record.timeUsed}s</div>
                  <div className="text-sm text-amber-300">用时</div>
                </div>

                <div className="bg-purple-800/30 rounded-xl p-4 text-center">
                  <div className="text-3xl mb-2">👤</div>
                  <div className="text-xl font-bold text-white truncate">{record.playerName}</div>
                  <div className="text-sm text-purple-300">玩家</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                onClick={() => navigate(`/game?level=${record.level}&player=${encodeURIComponent(record.playerName)}`)}
                className="flex-1 py-4 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-white font-bold text-lg rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-6 h-6" />
                再来一次
              </button>

              <button
                onClick={() => navigate('/')}
                className="flex-1 py-4 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-bold text-lg rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <Home className="w-6 h-6" />
                返回主页
              </button>
            </div>
          </div>

          <div>
            <div className="bg-gradient-to-br from-amber-800/50 to-amber-900/50 rounded-2xl p-6 border border-amber-600/30 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-pink-300 flex items-center gap-2">
                  <Play className="w-7 h-7" /> 路径回放
                </h2>
                <button
                  onClick={isReplaying ? toggleReplay : startReplay}
                  className="flex items-center gap-2 px-4 py-2 bg-pink-600/50 hover:bg-pink-500/50 text-pink-200 rounded-xl transition-all"
                >
                  {isReplaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  {isReplaying ? '暂停' : '播放'}
                </button>
              </div>

              <div className="relative">
                <canvas
                  ref={(canvas) => {
                    if (!canvas || !level) return;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) return;

                    ctx.fillStyle = '#2D1B0E';
                    ctx.fillRect(0, 0, 800, 600);

                    const gradient = ctx.createRadialGradient(
                      level.concentrationField.centerX,
                      level.concentrationField.centerY,
                      0,
                      level.concentrationField.centerX,
                      level.concentrationField.centerY,
                      400
                    );
                    gradient.addColorStop(0, 'rgba(255, 182, 193, 0.4)');
                    gradient.addColorStop(0.3, 'rgba(255, 182, 193, 0.25)');
                    gradient.addColorStop(0.6, 'rgba(255, 182, 193, 0.1)');
                    gradient.addColorStop(1, 'rgba(255, 182, 193, 0)');
                    ctx.fillStyle = gradient;
                    ctx.fillRect(0, 0, 800, 600);

                    for (const obstacle of level.obstacles) {
                      if (obstacle.type === 'circle' && obstacle.radius) {
                        const obsGradient = ctx.createRadialGradient(
                          obstacle.x,
                          obstacle.y,
                          0,
                          obstacle.x,
                          obstacle.y,
                          obstacle.radius
                        );
                        obsGradient.addColorStop(0, '#5D4037');
                        obsGradient.addColorStop(1, '#3E2723');
                        ctx.beginPath();
                        ctx.arc(obstacle.x, obstacle.y, obstacle.radius, 0, Math.PI * 2);
                        ctx.fillStyle = obsGradient;
                        ctx.fill();
                        ctx.strokeStyle = '#8D6E63';
                        ctx.lineWidth = 2;
                        ctx.stroke();
                      }
                    }

                    const ovuleX = level.ovulePosition.x;
                    const ovuleY = level.ovulePosition.y;

                    const ovuleGlow = ctx.createRadialGradient(ovuleX, ovuleY, 0, ovuleX, ovuleY, 45);
                    ovuleGlow.addColorStop(0, 'rgba(233, 30, 99, 0.6)');
                    ovuleGlow.addColorStop(0.5, 'rgba(233, 30, 99, 0.2)');
                    ovuleGlow.addColorStop(1, 'rgba(233, 30, 99, 0)');
                    ctx.beginPath();
                    ctx.arc(ovuleX, ovuleY, 45, 0, Math.PI * 2);
                    ctx.fillStyle = ovuleGlow;
                    ctx.fill();

                    const ovuleGradient = ctx.createRadialGradient(ovuleX - 5, ovuleY - 5, 0, ovuleX, ovuleY, 25);
                    ovuleGradient.addColorStop(0, '#FF80AB');
                    ovuleGradient.addColorStop(0.5, '#E91E63');
                    ovuleGradient.addColorStop(1, '#AD1457');
                    ctx.beginPath();
                    ctx.arc(ovuleX, ovuleY, 25, 0, Math.PI * 2);
                    ctx.fillStyle = ovuleGradient;
                    ctx.fill();

                    ctx.beginPath();
                    ctx.arc(ovuleX - 5, ovuleY - 5, 8, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                    ctx.fill();

                    if (currentPath.length > 1) {
                      ctx.beginPath();
                      ctx.moveTo(currentPath[0].x, currentPath[0].y);
                      for (let i = 1; i < currentPath.length; i++) {
                        ctx.lineTo(currentPath[i].x, currentPath[i].y);
                      }
                      ctx.strokeStyle = '#81C784';
                      ctx.lineWidth = 4;
                      ctx.lineCap = 'round';
                      ctx.lineJoin = 'round';
                      ctx.stroke();

                      ctx.beginPath();
                      ctx.moveTo(currentPath[0].x, currentPath[0].y);
                      for (let i = 1; i < currentPath.length; i++) {
                        ctx.lineTo(currentPath[i].x, currentPath[i].y);
                      }
                      ctx.strokeStyle = 'rgba(129, 199, 132, 0.3)';
                      ctx.lineWidth = 8;
                      ctx.stroke();
                    }

                    const pollenGlow = ctx.createRadialGradient(
                      currentPosition.x,
                      currentPosition.y,
                      0,
                      currentPosition.x,
                      currentPosition.y,
                      25
                    );
                    pollenGlow.addColorStop(0, 'rgba(76, 175, 80, 0.5)');
                    pollenGlow.addColorStop(1, 'rgba(76, 175, 80, 0)');
                    ctx.beginPath();
                    ctx.arc(currentPosition.x, currentPosition.y, 25, 0, Math.PI * 2);
                    ctx.fillStyle = pollenGlow;
                    ctx.fill();

                    const pollenGradient = ctx.createRadialGradient(
                      currentPosition.x - 3,
                      currentPosition.y - 3,
                      0,
                      currentPosition.x,
                      currentPosition.y,
                      12
                    );
                    pollenGradient.addColorStop(0, '#A5D6A7');
                    pollenGradient.addColorStop(0.5, '#4CAF50');
                    pollenGradient.addColorStop(1, '#2E7D32');
                    ctx.beginPath();
                    ctx.arc(currentPosition.x, currentPosition.y, 12, 0, Math.PI * 2);
                    ctx.fillStyle = pollenGradient;
                    ctx.fill();
                  }}
                  width={800}
                  height={600}
                  className="w-full rounded-xl border-4 border-amber-700/50"
                  style={{ maxWidth: '100%', height: 'auto' }}
                />
              </div>

              <div className="mt-4">
                <div className="h-2 bg-amber-800/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-green-500 to-green-400 transition-all duration-100"
                    style={{ width: `${(replayIndex / Math.max(record.path.length - 1, 1)) * 100}%` }}
                  />
                </div>
                <div className="flex justify-between text-sm text-amber-300 mt-2">
                  <span>进度: {replayIndex + 1} / {record.path.length}</span>
                  <span>难度: 等级 {record.level}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-5xl mx-auto mt-8">
          <div className="bg-gradient-to-r from-green-800/30 via-pink-800/30 to-green-800/30 rounded-2xl p-6 border border-green-600/20">
            <h3 className="text-xl font-bold text-green-300 mb-4 text-center">🌺 受精过程科普</h3>
            <div className="grid md:grid-cols-3 gap-6 text-amber-200 text-center">
              <div>
                <div className="text-4xl mb-3">🌱</div>
                <h4 className="font-bold text-green-300 mb-2">花粉萌发</h4>
                <p className="text-sm">花粉落在柱头上后，吸水萌发形成花粉管</p>
              </div>
              <div>
                <div className="text-4xl mb-3">🌿</div>
                <h4 className="font-bold text-green-300 mb-2">花粉管生长</h4>
                <p className="text-sm">花粉管沿着花柱向子房方向生长，感知化学信号</p>
              </div>
              <div>
                <div className="text-4xl mb-3">🌸</div>
                <h4 className="font-bold text-green-300 mb-2">双受精完成</h4>
                <p className="text-sm">花粉管释放两个精子，分别与卵细胞和极核结合</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
