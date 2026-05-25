export interface PathPoint {
  x: number;
  y: number;
  timestamp: number;
  concentration: number;
}

export interface ConcentrationField {
  centerX: number;
  centerY: number;
  maxValue: number;
  decayRate: number;
}

export interface Obstacle {
  type: 'circle' | 'rectangle';
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  timeLimit: number;
  ovulePosition: { x: number; y: number };
  startPosition: { x: number; y: number };
  obstacles: Obstacle[];
  concentrationField: ConcentrationField;
}

export interface GameRecord {
  id?: number;
  playerName: string;
  level: number;
  score: number;
  accuracy: number;
  speed: number;
  timeUsed: number;
  completed: boolean;
  path: PathPoint[];
  createdAt?: string;
}

export interface GradientSample {
  x: number;
  y: number;
  concentration: number;
  gradientX: number;
  gradientY: number;
}

export interface GameState {
  isPlaying: boolean;
  isPaused: boolean;
  currentLevel: LevelConfig | null;
  pollenPosition: { x: number; y: number };
  path: PathPoint[];
  timeRemaining: number;
  score: number;
  currentConcentration: number;
  gradientX: number;
  gradientY: number;
}

export interface WorkerMessage {
  type: string;
  payload?: any;
  grid?: Float32Array;
  gridSize?: number;
  timestamp?: number;
  error?: string;
  sample?: GradientSample;
  samples?: GradientSample[];
}

export interface PerformanceStats {
  avgBuildTime: number;
  updatesPerSecond: number;
  collisionChecksPerFrame: number;
  fps: number;
  avgFrameTime: number;
  minFrameTime: number;
  maxFrameTime: number;
  avgCollisionTime: number;
  collisionCacheHitRate: number;
  totalCollisionChecks: number;
  frameHistory: number[];
}