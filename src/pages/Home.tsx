import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flower2, Play, Info, Trophy, ChevronRight } from 'lucide-react';
import type { LevelConfig, GameRecord } from '../../shared/types';

export const Home = () => {
  const navigate = useNavigate();
  const [levels, setLevels] = useState<LevelConfig[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [showInstructions, setShowInstructions] = useState(false);
  const [records, setRecords] = useState<GameRecord[]>([]);
  const [playerName, setPlayerName] = useState('');

  useEffect(() => {
    fetch('/api/levels')
      .then((res) => res.json())
      .then((data) => setLevels(data.levels));

    fetch('/api/records?limit=5')
      .then((res) => res.json())
      .then((data) => setRecords(data.records));
  }, []);

  const handleStartGame = () => {
    if (!playerName.trim()) {
      alert('请输入你的名字！');
      return;
    }
    navigate(`/game?level=${selectedLevel}&player=${encodeURIComponent(playerName)}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-900 via-green-900 to-amber-950">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-32 h-32 bg-green-500 rounded-full opacity-10 blur-3xl" />
        <div className="absolute bottom-20 right-10 w-40 h-40 bg-pink-500 rounded-full opacity-10 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 w-60 h-60 bg-amber-500 rounded-full opacity-5 blur-3xl" />
      </div>

      <div className="relative z-10 container mx-auto px-4 py-8">
        <header className="text-center mb-12">
          <div className="flex items-center justify-center gap-4 mb-4">
            <Flower2 className="w-16 h-16 text-green-400 animate-pulse" />
            <h1 className="text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-green-300 via-pink-300 to-green-300">
              花粉管生长导航
            </h1>
            <Flower2 className="w-16 h-16 text-pink-400 animate-pulse" />
          </div>
          <p className="text-xl text-amber-200 max-w-2xl mx-auto">
            扮演花粉管，感知化学浓度梯度，穿越花柱组织，到达胚珠完成受精！
          </p>
        </header>

        <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8">
          <div className="bg-gradient-to-br from-amber-800/50 to-amber-900/50 backdrop-blur-sm rounded-2xl p-6 border border-amber-600/30 shadow-xl">
            <h2 className="text-2xl font-bold text-green-300 mb-6 flex items-center gap-2">
              <Play className="w-6 h-6" /> 开始游戏
            </h2>

            <div className="space-y-5">
              <div>
                <label className="block text-amber-200 mb-2 font-medium">你的名字</label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="请输入名字..."
                  className="w-full px-4 py-3 bg-amber-900/50 border border-amber-600/40 rounded-xl text-white placeholder-amber-400 focus:outline-none focus:ring-2 focus:ring-green-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-amber-200 mb-3 font-medium">选择难度</label>
                <div className="space-y-2">
                  {levels.map((level) => (
                    <button
                      key={level.id}
                      onClick={() => setSelectedLevel(level.id)}
                      className={`w-full px-4 py-3 rounded-xl flex items-center justify-between transition-all ${selectedLevel === level.id ? 'bg-gradient-to-r from-green-600 to-green-500 text-white shadow-lg shadow-green-500/30' : 'bg-amber-800/40 text-amber-200 hover:bg-amber-700/50 border border-amber-600/30'}`}
                    >
                      <div className="text-left">
                        <div className="font-bold">{level.name}</div>
                        <div className="text-sm opacity-80">限时 {level.timeLimit} 秒</div>
                      </div>
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleStartGame}
                className="w-full py-4 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-white font-bold text-xl rounded-xl shadow-lg shadow-green-500/30 transition-all transform hover:scale-105 flex items-center justify-center gap-2"
              >
                <Play className="w-6 h-6" />
                开始受精之旅
              </button>

              <button
                onClick={() => setShowInstructions(true)}
                className="w-full py-3 bg-amber-700/40 hover:bg-amber-600/50 text-amber-200 font-medium rounded-xl transition-all flex items-center justify-center gap-2 border border-amber-600/30"
              >
                <Info className="w-5 h-5" />
                游戏说明
              </button>
            </div>
          </div>

          <div className="bg-gradient-to-br from-amber-800/50 to-amber-900/50 backdrop-blur-sm rounded-2xl p-6 border border-amber-600/30 shadow-xl">
            <h2 className="text-2xl font-bold text-pink-300 mb-6 flex items-center gap-2">
              <Trophy className="w-6 h-6" /> 排行榜
            </h2>

            {records.length > 0 ? (
              <div className="space-y-3">
                {records.map((record, index) => (
                  <div
                    key={record.id}
                    className={`p-4 rounded-xl flex items-center justify-between ${index === 0 ? 'bg-gradient-to-r from-yellow-600/40 to-amber-600/40 border border-yellow-500/40' : index === 1 ? 'bg-gradient-to-r from-gray-500/40 to-gray-600/40 border border-gray-400/40' : index === 2 ? 'bg-gradient-to-r from-orange-700/40 to-orange-800/40 border border-orange-500/40' : 'bg-amber-800/30 border border-amber-600/20'}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`text-2xl font-bold ${index === 0 ? 'text-yellow-300' : index === 1 ? 'text-gray-300' : index === 2 ? 'text-orange-300' : 'text-amber-300'}`}>
                        #{index + 1}
                      </span>
                      <div>
                        <div className="font-bold text-white">{record.playerName}</div>
                        <div className="text-sm text-amber-300">
                          等级 {record.level} · {record.completed ? '已完成' : '未完成'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-green-300">{record.score}</div>
                      <div className="text-sm text-amber-300">分</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-amber-400">
                <Trophy className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <p>暂无游戏记录</p>
                <p className="text-sm mt-2">成为第一个上榜的玩家吧！</p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 max-w-4xl mx-auto">
          <div className="bg-gradient-to-r from-green-800/30 via-pink-800/30 to-green-800/30 rounded-2xl p-8 border border-green-600/20">
            <h3 className="text-xl font-bold text-green-300 mb-4 text-center">🌸 植物小知识</h3>
            <div className="grid md:grid-cols-3 gap-6 text-amber-200">
              <div className="text-center">
                <div className="text-3xl mb-2">🌺</div>
                <h4 className="font-bold text-green-300 mb-1">化学趋化性</h4>
                <p className="text-sm">花粉管感知胚珠释放的化学信号，沿着浓度梯度生长</p>
              </div>
              <div className="text-center">
                <div className="text-3xl mb-2">🌿</div>
                <h4 className="font-bold text-green-300 mb-1">花柱引导</h4>
                <p className="text-sm">花柱组织为花粉管提供物理支持和营养物质</p>
              </div>
              <div className="text-center">
                <div className="text-3xl mb-2">🌸</div>
                <h4 className="font-bold text-green-300 mb-1">双受精</h4>
                <p className="text-sm">花粉管到达胚珠后释放精子，完成受精过程</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showInstructions && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gradient-to-br from-amber-800 to-amber-900 rounded-2xl p-8 max-w-lg w-full border border-amber-600/40 shadow-2xl">
            <h3 className="text-2xl font-bold text-green-300 mb-6 text-center">🎮 游戏说明</h3>
            
            <div className="space-y-4 text-amber-200">
              <div className="flex items-start gap-3">
                <span className="text-2xl">🎯</span>
                <div>
                  <h4 className="font-bold text-white">目标</h4>
                  <p className="text-sm">控制花粉管从左侧出发，到达右侧的粉色胚珠</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <span className="text-2xl">⌨️</span>
                <div>
                  <h4 className="font-bold text-white">控制方式</h4>
                  <p className="text-sm">使用方向键 ↑↓←→ 或 WASD 控制花粉管移动</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <span className="text-2xl">🌈</span>
                <div>
                  <h4 className="font-bold text-white">浓度梯度</h4>
                  <p className="text-sm">粉色区域表示化学浓度，越靠近胚珠浓度越高</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <span className="text-2xl">⏱️</span>
                <div>
                  <h4 className="font-bold text-white">时间限制</h4>
                  <p className="text-sm">在规定时间内到达胚珠，否则游戏失败</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <span className="text-2xl">⭐</span>
                <div>
                  <h4 className="font-bold text-white">评分标准</h4>
                  <p className="text-sm">完成受精 +500分，速度越快、浓度越高分数越高</p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowInstructions(false)}
              className="w-full mt-8 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white font-bold rounded-xl hover:from-green-400 hover:to-green-500 transition-all"
            >
              我知道了！
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
