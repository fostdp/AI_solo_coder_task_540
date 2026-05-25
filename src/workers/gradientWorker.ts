import type { ConcentrationField, GradientSample } from '../../shared/types';

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const BOUNDARY_MARGIN = 50;
const GRID_SIZE = 10;
const UPDATE_INTERVAL = 50;
const BATCH_SIZE = 200;

let currentField: ConcentrationField | null = null;
let gradientGrid: Float32Array | null = null;
let updateTimer: number | null = null;
let lastUpdateTime = 0;
let updateCount = 0;
let totalBuildTime = 0;

declare var self: any;

const performanceMonitor = {
  avgBuildTime: 0,
  updatesPerSecond: 0,
  lastSecondUpdates: 0,
  lastSecondTimestamp: 0,
};

const calculateConcentration = (
  x: number,
  y: number,
  field: ConcentrationField,
  enableExtrapolation: boolean = true
): number => {
  let clampedX = x;
  let clampedY = y;
  let extrapolationFactor = 1;

  if (enableExtrapolation) {
    if (x < BOUNDARY_MARGIN) {
      const extrapolationDist = BOUNDARY_MARGIN - x;
      clampedX = BOUNDARY_MARGIN;
      extrapolationFactor *= Math.exp(-0.005 * extrapolationDist);
    } else if (x > CANVAS_WIDTH - BOUNDARY_MARGIN) {
      const extrapolationDist = x - (CANVAS_WIDTH - BOUNDARY_MARGIN);
      clampedX = CANVAS_WIDTH - BOUNDARY_MARGIN;
      extrapolationFactor *= Math.exp(-0.005 * extrapolationDist);
    }

    if (y < BOUNDARY_MARGIN) {
      const extrapolationDist = BOUNDARY_MARGIN - y;
      clampedY = BOUNDARY_MARGIN;
      extrapolationFactor *= Math.exp(-0.005 * extrapolationDist);
    } else if (y > CANVAS_HEIGHT - BOUNDARY_MARGIN) {
      const extrapolationDist = y - (CANVAS_HEIGHT - BOUNDARY_MARGIN);
      clampedY = CANVAS_HEIGHT - BOUNDARY_MARGIN;
      extrapolationFactor *= Math.exp(-0.005 * extrapolationDist);
    }
  } else {
    if (x < BOUNDARY_MARGIN) {
      clampedX = BOUNDARY_MARGIN;
    } else if (x > CANVAS_WIDTH - BOUNDARY_MARGIN) {
      clampedX = CANVAS_WIDTH - BOUNDARY_MARGIN;
    }

    if (y < BOUNDARY_MARGIN) {
      clampedY = BOUNDARY_MARGIN;
    } else if (y > CANVAS_HEIGHT - BOUNDARY_MARGIN) {
      clampedY = CANVAS_HEIGHT - BOUNDARY_MARGIN;
    }
  }

  const distance = Math.sqrt(
    Math.pow(clampedX - field.centerX, 2) + Math.pow(clampedY - field.centerY, 2)
  );
  const baseConcentration = field.maxValue * Math.exp(-field.decayRate * distance);

  let boundaryFactor = 1;
  const distToLeft = x;
  const distToRight = CANVAS_WIDTH - x;
  const distToTop = y;
  const distToBottom = CANVAS_HEIGHT - y;
  const minDistToBoundary = Math.min(distToLeft, distToRight, distToTop, distToBottom);

  if (minDistToBoundary < BOUNDARY_MARGIN) {
    boundaryFactor = 0.5 + 0.5 * (minDistToBoundary / BOUNDARY_MARGIN);
  }

  return baseConcentration * boundaryFactor * extrapolationFactor;
};

const buildGridCell = (
  field: ConcentrationField,
  grid: Float32Array,
  cols: number,
  col: number,
  row: number
): void => {
  const x = col * GRID_SIZE + GRID_SIZE / 2;
  const y = row * GRID_SIZE + GRID_SIZE / 2;

  const concentration = calculateConcentration(x, y, field, true);

  let gradientX: number;
  let gradientY: number;

  if (col <= 1 || col >= cols - 2) {
    const cLeft = calculateConcentration(x - GRID_SIZE, y, field, true);
    const cRight = calculateConcentration(x + GRID_SIZE, y, field, true);
    gradientX = (cRight - cLeft) / (2 * GRID_SIZE);
  } else {
    const cLeft = calculateConcentration(x - GRID_SIZE / 2, y, field, true);
    const cRight = calculateConcentration(x + GRID_SIZE / 2, y, field, true);
    gradientX = (cRight - cLeft) / GRID_SIZE;
  }

  const totalRows = Math.ceil(CANVAS_HEIGHT / GRID_SIZE);
  if (row <= 1 || row >= totalRows - 2) {
    const cUp = calculateConcentration(x, y - GRID_SIZE, field, true);
    const cDown = calculateConcentration(x, y + GRID_SIZE, field, true);
    gradientY = (cDown - cUp) / (2 * GRID_SIZE);
  } else {
    const cUp = calculateConcentration(x, y - GRID_SIZE / 2, field, true);
    const cDown = calculateConcentration(x, y + GRID_SIZE / 2, field, true);
    gradientY = (cDown - cUp) / GRID_SIZE;
  }

  const index = (row * cols + col) * 3;
  grid[index] = concentration;
  grid[index + 1] = gradientX;
  grid[index + 2] = gradientY;
};

const buildGradientGrid = (field: ConcentrationField): Float32Array => {
  const startTime = performance.now();
  const cols = Math.ceil(CANVAS_WIDTH / GRID_SIZE);
  const rows = Math.ceil(CANVAS_HEIGHT / GRID_SIZE);
  const grid = new Float32Array(cols * rows * 3);

  let processed = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      buildGridCell(field, grid, cols, col, row);
      processed++;

      if (processed % BATCH_SIZE === 0 && typeof window === 'undefined') {
        if (Math.random() < 0.001) {
          self.setTimeout(() => {}, 0);
        }
      }
    }
  }

  const buildTime = performance.now() - startTime;
  updateCount++;
  totalBuildTime += buildTime;

  const now = Date.now();
  if (now - performanceMonitor.lastSecondTimestamp >= 1000) {
    performanceMonitor.updatesPerSecond = performanceMonitor.lastSecondUpdates;
    performanceMonitor.lastSecondUpdates = 0;
    performanceMonitor.lastSecondTimestamp = now;
  }
  performanceMonitor.lastSecondUpdates++;
  performanceMonitor.avgBuildTime = totalBuildTime / updateCount;

  return grid;
};

const buildGradientGridIncremental = (field: ConcentrationField, existingGrid: Float32Array | null, dirtyRegion?: {
  minX: number; maxX: number; minY: number; maxY: number;
}): Float32Array => {
  const startTime = performance.now();
  const cols = Math.ceil(CANVAS_WIDTH / GRID_SIZE);
  const rows = Math.ceil(CANVAS_HEIGHT / GRID_SIZE);

  if (!existingGrid) {
    return buildGradientGrid(field);
  }

  const grid = new Float32Array(existingGrid);

  let startCol = 0;
  let endCol = cols - 1;
  let startRow = 0;
  let endRow = rows - 1;

  if (dirtyRegion) {
    startCol = Math.max(0, Math.floor(dirtyRegion.minX / GRID_SIZE) - 1);
    endCol = Math.min(cols - 1, Math.ceil(dirtyRegion.maxX / GRID_SIZE) + 1);
    startRow = Math.max(0, Math.floor(dirtyRegion.minY / GRID_SIZE) - 1);
    endRow = Math.min(rows - 1, Math.ceil(dirtyRegion.maxY / GRID_SIZE) + 1);
  }

  for (let row = startRow; row <= endRow; row++) {
    for (let col = startCol; col <= endCol; col++) {
      buildGridCell(field, grid, cols, col, row);
    }
  }

  const buildTime = performance.now() - startTime;
  updateCount++;
  totalBuildTime += buildTime;

  return grid;
};

const interpolateBilinear = (
  grid: Float32Array,
  cols: number,
  rows: number,
  x: number,
  y: number
): { concentration: number; gradientX: number; gradientY: number } => {
  const gridX = x / GRID_SIZE;
  const gridY = y / GRID_SIZE;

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

const querySample = (x: number, y: number): GradientSample | null => {
  if (!currentField || !gradientGrid) return null;

  const cols = Math.ceil(CANVAS_WIDTH / GRID_SIZE);
  const rows = Math.ceil(CANVAS_HEIGHT / GRID_SIZE);

  const clampedX = Math.max(0, Math.min(CANVAS_WIDTH - 1, x));
  const clampedY = Math.max(0, Math.min(CANVAS_HEIGHT - 1, y));

  const { concentration, gradientX, gradientY } = interpolateBilinear(
    gradientGrid, cols, rows, clampedX, clampedY
  );

  return {
    x,
    y,
    concentration,
    gradientX,
    gradientY,
  };
};

const queryBatch = (points: Array<{ x: number; y: number }>): GradientSample[] => {
  if (!currentField || !gradientGrid) return [];

  const cols = Math.ceil(CANVAS_WIDTH / GRID_SIZE);
  const rows = Math.ceil(CANVAS_HEIGHT / GRID_SIZE);
  const results: GradientSample[] = [];

  for (const point of points) {
    const clampedX = Math.max(0, Math.min(CANVAS_WIDTH - 1, point.x));
    const clampedY = Math.max(0, Math.min(CANVAS_HEIGHT - 1, point.y));

    const { concentration, gradientX, gradientY } = interpolateBilinear(
      gradientGrid, cols, rows, clampedX, clampedY
    );

    results.push({
      x: point.x,
      y: point.y,
      concentration,
      gradientX,
      gradientY,
    });
  }

  return results;
};

const startUpdates = () => {
  if (updateTimer) {
    clearInterval(updateTimer);
  }

  const targetInterval = UPDATE_INTERVAL;
  let expectedTime = performance.now() + targetInterval;

  const scheduleUpdate = () => {
    const now = performance.now();
    const drift = now - expectedTime;

    if (drift >= 0 && currentField) {
      const newGrid = buildGradientGrid(currentField);
      gradientGrid = newGrid;
      lastUpdateTime = Date.now();

      self.postMessage({
        type: 'gradient_update',
        grid: newGrid,
        gridSize: GRID_SIZE,
        timestamp: lastUpdateTime,
        performance: {
          avgBuildTime: performanceMonitor.avgBuildTime,
          updatesPerSecond: performanceMonitor.updatesPerSecond,
        },
      }, [newGrid.buffer]);

      while (expectedTime <= now) {
        expectedTime += targetInterval;
      }
    }

    const nextDelay = Math.max(0, expectedTime - performance.now());
    updateTimer = self.setTimeout(scheduleUpdate, nextDelay) as unknown as number;
  };

  expectedTime = performance.now() + targetInterval;
  updateTimer = self.setTimeout(scheduleUpdate, targetInterval) as unknown as number;
};

const stopUpdates = () => {
  if (updateTimer) {
    clearTimeout(updateTimer);
    updateTimer = null;
  }
};

self.onmessage = (e: any) => {
  const { type, payload } = e.data;

  switch (type) {
    case 'init_field': {
      const { field } = payload;
      currentField = field;
      gradientGrid = buildGradientGrid(field);

      self.postMessage({
        type: 'field_initialized',
        grid: gradientGrid,
        gridSize: GRID_SIZE,
      }, [gradientGrid.buffer]);

      startUpdates();
      break;
    }

    case 'update_field': {
      const { field, incremental } = payload;
      const dirtyRegion = payload.dirtyRegion;

      if (incremental && gradientGrid && dirtyRegion) {
        gradientGrid = buildGradientGridIncremental(field, gradientGrid, dirtyRegion);
      } else {
        currentField = field;
        gradientGrid = buildGradientGrid(field);
      }

      self.postMessage({
        type: 'field_updated',
        grid: gradientGrid,
        gridSize: GRID_SIZE,
      }, [gradientGrid.buffer]);
      break;
    }

    case 'query_sample': {
      const { x, y } = payload;
      const sample = querySample(x, y);

      self.postMessage({
        type: 'sample_result',
        sample,
      });
      break;
    }

    case 'query_batch': {
      const { points } = payload;
      const samples = queryBatch(points);

      self.postMessage({
        type: 'batch_result',
        samples,
      });
      break;
    }

    case 'get_stats': {
      self.postMessage({
        type: 'stats_result',
        stats: {
          updateCount,
          avgBuildTime: performanceMonitor.avgBuildTime,
          updatesPerSecond: performanceMonitor.updatesPerSecond,
        },
      });
      break;
    }

    case 'stop': {
      stopUpdates();
      currentField = null;
      gradientGrid = null;
      break;
    }
  }
};

self.addEventListener('close', () => {
  stopUpdates();
});
