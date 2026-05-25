import { create } from 'zustand';
import type { GameState, LevelConfig, PathPoint, GameRecord, GradientSample, PerformanceStats } from '../../shared/types';
import { SpatialGrid } from '../utils/SpatialGrid';

const POLLEN_RADIUS = 12;
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const MAX_FRAME_HISTORY = 60;

interface GameStore extends GameState {
  spatialGrid: SpatialGrid | null;
  gradientWorker: Worker | null;
  gradientGrid: Float32Array | null;
  gradientGridSize: number;
  lastGradientUpdate: number;
  performanceStats: PerformanceStats;
  lastFrameTime: number;
  frameCount: number;
  collisionCheckCount: number;

  setLevel: (level: LevelConfig) => void;
  startGame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  endGame: () => void;
  movePollen: (dx: number, dy: number) => boolean;
  setTimeRemaining: (time: number) => void;
  addScore: (points: number) => void;
  resetGame: () => void;
  setCurrentConcentration: (value: number) => void;
  setGradient: (gradientX: number, gradientY: number) => void;
  updateGradientGrid: (grid: Float32Array, gridSize: number, performance?: PerformanceStats) => void;
  initGradientWorker: (field: LevelConfig['concentrationField']) => void;
  terminateGradientWorker: () => void;
  queryGradientSample: (x: number, y: number) => Promise<GradientSample | null>;
  queryGradientBatch: (points: Array<{ x: number; y: number }>) => Promise<GradientSample[]>;
  checkCollision: (x: number, y: number) => boolean;
  checkCollisionBatch: (points: Array<{ x: number; y: number }>) => boolean[];
  checkPathCollision: (start: { x: number; y: number }, end: { x: number; y: number }) => { collided: boolean; collisionPoint: { x: number; y: number } | null; checkedPoints: number };
  sampleGradientAtPosition: (x: number, y: number) => GradientSample | null;
  getSpatialGridStats: () => ReturnType<SpatialGrid['getStats']> | null;
  recordFrameTime: (frameTime: number) => void;
  resetPerformanceStats: () => void;
  gameResult: GameRecord | null;
  setGameResult: (result: GameRecord | null) => void;
}

const initialState: GameState = {
  isPlaying: false,
  isPaused: false,
  currentLevel: null,
  pollenPosition: { x: 100, y: 300 },
  path: [],
  timeRemaining: 60,
  score: 0,
  currentConcentration: 0,
  gradientX: 0,
  gradientY: 0,
};

const interpolateBilinear = (
  grid: Float32Array,
  gridSize: number,
  x: number,
  y: number
): { concentration: number; gradientX: number; gradientY: number } => {
  const cols = Math.ceil(CANVAS_WIDTH / gridSize);
  const rows = Math.ceil(CANVAS_HEIGHT / gridSize);

  const gridX = x / gridSize;
  const gridY = y / gridSize;

  const x0 = Math.max(0, Math.floor(gridX));
  const y0 = Math.max(0, Math.floor(gridY));
  const x1 = Math.min(cols - 1, x0 + 1);
  const y1 = Math.min(rows - 1, y0 + 1);

  const fx = gridX - x0;
  const fy = gridY - y0;

  const idx00 = (y0 * cols + x0) * 3;
  const idx10 = (y0 * cols + x1) * 3;
  const idx01 = (y1 * cols + x0) * 3;
  const idx11 = (y1 * cols + x1) * 3;

  const c00 = grid[idx00];
  const gx00 = grid[idx00 + 1];
  const gy00 = grid[idx00 + 2];

  const c10 = grid[idx10];
  const gx10 = grid[idx10 + 1];
  const gy10 = grid[idx10 + 2];

  const c01 = grid[idx01];
  const gx01 = grid[idx01 + 1];
  const gy01 = grid[idx01 + 2];

  const c11 = grid[idx11];
  const gx11 = grid[idx11 + 1];
  const gy11 = grid[idx11 + 2];

  const c0 = c00 * (1 - fx) + c10 * fx;
  const c1 = c01 * (1 - fx) + c11 * fx;
  const concentration = c0 * (1 - fy) + c1 * fy;

  const gx0 = gx00 * (1 - fx) + gx10 * fx;
  const gx1 = gx01 * (1 - fx) + gx11 * fx;
  const gradientX = gx0 * (1 - fy) + gx1 * fy;

  const gy0 = gy00 * (1 - fx) + gy10 * fx;
  const gy1 = gy01 * (1 - fx) + gy11 * fx;
  const gradientY = gy0 * (1 - fy) + gy1 * fy;

  return { concentration, gradientX, gradientY };
};

export const useGameStore = create<GameStore>((set, get) => ({
  ...initialState,

  spatialGrid: null,
  gradientWorker: null,
  gradientGrid: null,
  gradientGridSize: 10,
  lastGradientUpdate: 0,
  lastFrameTime: performance.now(),
  frameCount: 0,
  collisionCheckCount: 0,
  performanceStats: {
    avgBuildTime: 0,
    updatesPerSecond: 0,
    collisionChecksPerFrame: 0,
    fps: 0,
    avgFrameTime: 0,
    minFrameTime: Infinity,
    maxFrameTime: 0,
    avgCollisionTime: 0,
    collisionCacheHitRate: 0,
    totalCollisionChecks: 0,
    frameHistory: [],
  },

  setLevel: (level) => {
    const spatialGrid = new SpatialGrid();
    spatialGrid.build(level.obstacles);

    set({
      currentLevel: level,
      pollenPosition: { ...level.startPosition },
      timeRemaining: level.timeLimit,
      path: [],
      score: 0,
      spatialGrid,
    });
  },

  startGame: () => {
    const { currentLevel } = get();
    if (currentLevel) {
      set({
        isPlaying: true,
        isPaused: false,
        pollenPosition: { ...currentLevel.startPosition },
        path: [],
        score: 0,
        timeRemaining: currentLevel.timeLimit,
      });
    }
  },

  pauseGame: () => set({ isPaused: true }),
  resumeGame: () => set({ isPaused: false }),

  endGame: () => {
    const { terminateGradientWorker } = get();
    terminateGradientWorker();
    set({ isPlaying: false, isPaused: false });
  },

  movePollen: (dx, dy) => {
    const { pollenPosition, path, currentLevel, checkCollision, sampleGradientAtPosition } = get();
    if (!currentLevel) return false;

    const newX = Math.max(0, Math.min(CANVAS_WIDTH, pollenPosition.x + dx));
    const newY = Math.max(0, Math.min(CANVAS_HEIGHT, pollenPosition.y + dy));

    if (checkCollision(newX, newY)) {
      return false;
    }

    const sample = sampleGradientAtPosition(newX, newY);

    const newPoint: PathPoint = {
      x: newX,
      y: newY,
      timestamp: Date.now(),
      concentration: sample?.concentration ?? 0,
    };

    set({
      pollenPosition: { x: newX, y: newY },
      path: [...path, newPoint],
      currentConcentration: sample?.concentration ?? 0,
      gradientX: sample?.gradientX ?? 0,
      gradientY: sample?.gradientY ?? 0,
    });

    return true;
  },

  setTimeRemaining: (time: number) => set({ timeRemaining: time }),
  addScore: (points) => set((state) => ({ score: state.score + points })),
  setCurrentConcentration: (value) => set({ currentConcentration: value }),
  setGradient: (gradientX, gradientY) => set({ gradientX, gradientY }),

  updateGradientGrid: (grid, gridSize, performance) => {
    const updates: Partial<GameStore> = {
      gradientGrid: grid,
      gradientGridSize: gridSize,
      lastGradientUpdate: Date.now(),
    };

    if (performance) {
      updates.performanceStats = {
        avgBuildTime: performance.avgBuildTime,
        updatesPerSecond: performance.updatesPerSecond,
        collisionChecksPerFrame: 0,
      };
    }

    set(updates as Partial<GameStore>);
  },

  initGradientWorker: (field) => {
    const { terminateGradientWorker } = get();
    terminateGradientWorker();

    try {
      const worker = new Worker(new URL('../workers/gradientWorker.ts', import.meta.url), {
        type: 'module',
      });

      worker.onmessage = (e) => {
        const { type } = e.data;

        if (type === 'gradient_update' || type === 'field_initialized' || type === 'field_updated') {
          const { grid, gridSize, performance } = e.data;
          get().updateGradientGrid(grid, gridSize, performance);
        }
      };

      worker.postMessage({
        type: 'init_field',
        payload: { field },
      });

      set({ gradientWorker: worker });
    } catch (error) {
      console.warn('Failed to initialize gradient worker:', error);
    }
  },

  terminateGradientWorker: () => {
    const { gradientWorker } = get();
    if (gradientWorker) {
      gradientWorker.postMessage({ type: 'stop' });
      gradientWorker.terminate();
      set({ gradientWorker: null });
    }
  },

  queryGradientSample: async (x, y) => {
    const { gradientWorker } = get();
    if (!gradientWorker) return null;

    return new Promise((resolve) => {
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'sample_result') {
          gradientWorker.removeEventListener('message', handleMessage);
          resolve(e.data.sample || null);
        }
      };

      gradientWorker.addEventListener('message', handleMessage);
      gradientWorker.postMessage({
        type: 'query_sample',
        payload: { x, y },
      });
    });
  },

  queryGradientBatch: async (points) => {
    const { gradientWorker } = get();
    if (!gradientWorker || points.length === 0) return [];

    return new Promise((resolve) => {
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'batch_result') {
          gradientWorker.removeEventListener('message', handleMessage);
          resolve(e.data.samples || []);
        }
      };

      gradientWorker.addEventListener('message', handleMessage);
      gradientWorker.postMessage({
        type: 'query_batch',
        payload: { points },
      });
    });
  },

  sampleGradientAtPosition: (x, y) => {
    const { gradientGrid, gradientGridSize } = get();
    if (!gradientGrid || gradientGridSize <= 0) return null;

    const clampedX = Math.max(0, Math.min(CANVAS_WIDTH - 1, x));
    const clampedY = Math.max(0, Math.min(CANVAS_HEIGHT - 1, y));

    const { concentration, gradientX, gradientY } = interpolateBilinear(
      gradientGrid,
      gradientGridSize,
      clampedX,
      clampedY
    );

    return {
      x,
      y,
      concentration,
      gradientX,
      gradientY,
    };
  },

  checkCollision: (x, y) => {
    const { spatialGrid, collisionCheckCount } = get();
    if (!spatialGrid) return false;
    const result = spatialGrid.checkCollision(x, y, POLLEN_RADIUS);
    set({ collisionCheckCount: collisionCheckCount + 1 });
    return result;
  },

  checkCollisionBatch: (points) => {
    const { spatialGrid, collisionCheckCount } = get();
    if (!spatialGrid) return points.map(() => false);
    const results = spatialGrid.checkCollisionBatch(points, POLLEN_RADIUS);
    set({ collisionCheckCount: collisionCheckCount + points.length });
    return results;
  },

  checkPathCollision: (start, end) => {
    const { spatialGrid, collisionCheckCount } = get();
    if (!spatialGrid) return { collided: false, collisionPoint: null, checkedPoints: 0 };
    const result = spatialGrid.checkPathCollision(start, end, POLLEN_RADIUS);
    set({ collisionCheckCount: collisionCheckCount + result.checkedPoints });
    return result;
  },

  getSpatialGridStats: () => {
    const { spatialGrid } = get();
    if (!spatialGrid) return null;
    return spatialGrid.getStats();
  },

  recordFrameTime: (frameTime) => {
    const { performanceStats, frameCount } = get();
    const stats = performanceStats;

    const newFrameHistory = [...stats.frameHistory, frameTime].slice(-MAX_FRAME_HISTORY);
    const avgFrameTime = newFrameHistory.reduce((a, b) => a + b, 0) / newFrameHistory.length;

    const fps = newFrameHistory.length >= 2 ? 1000 / avgFrameTime : 0;

    const gridStats = get().getSpatialGridStats();
    const avgCollisionTime = gridStats?.collisionStats.avgCheckTime ?? 0;
    const cacheHitRate = gridStats?.cacheHitRate ?? 0;
    const totalChecks = gridStats?.collisionStats.totalChecks ?? 0;

    set({
      frameCount: frameCount + 1,
      performanceStats: {
        ...stats,
        frameHistory: newFrameHistory,
        avgFrameTime,
        minFrameTime: Math.min(stats.minFrameTime, frameTime),
        maxFrameTime: Math.max(stats.maxFrameTime, frameTime),
        fps,
        avgCollisionTime,
        collisionCacheHitRate: cacheHitRate,
        totalCollisionChecks: totalChecks,
        collisionChecksPerFrame: totalChecks / Math.max(1, frameCount + 1),
      },
    });
  },

  resetPerformanceStats: () => {
    const { spatialGrid } = get();
    if (spatialGrid) {
      spatialGrid.resetStats();
    }
    set({
      frameCount: 0,
      collisionCheckCount: 0,
      lastFrameTime: performance.now(),
      performanceStats: {
        avgBuildTime: 0,
        updatesPerSecond: 0,
        collisionChecksPerFrame: 0,
        fps: 0,
        avgFrameTime: 0,
        minFrameTime: Infinity,
        maxFrameTime: 0,
        avgCollisionTime: 0,
        collisionCacheHitRate: 0,
        totalCollisionChecks: 0,
        frameHistory: [],
      },
    });
  },

  resetGame: () => {
    const { terminateGradientWorker } = get();
    terminateGradientWorker();
    set(initialState);
  },

  gameResult: null,
  setGameResult: (result) => set({ gameResult: result }),
}));
