import type { Obstacle } from '../../shared/types.js';

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const DEFAULT_CELL_SIZE = 50;
const CACHE_MAX_SIZE = 2000;
const BATCH_CHUNK_SIZE = 100;

interface CollisionStats {
  totalChecks: number;
  gridHits: number;
  actualCollisions: number;
  avgCheckTime: number;
  minCheckTime: number;
  maxCheckTime: number;
  totalTime: number;
}

interface CollisionResult {
  collided: boolean;
  obstacleIndex: number;
  distance: number;
}

export class SpatialGrid {
  private cellSize: number;
  private cols: number;
  private rows: number;
  private grid: Set<number>[][];
  private obstacles: Obstacle[];
  private obstacleBounds: Array<{ minX: number; maxX: number; minY: number; maxY: number }>;
  private stats: CollisionStats;
  private collisionCheckCache: Map<string, CollisionResult>;
  private cacheHits: number;
  private cacheMisses: number;
  private lastCacheCleanup: number;

  constructor(cellSize: number = DEFAULT_CELL_SIZE) {
    this.cellSize = cellSize;
    this.cols = Math.ceil(CANVAS_WIDTH / cellSize);
    this.rows = Math.ceil(CANVAS_HEIGHT / cellSize);
    this.grid = [];
    this.obstacles = [];
    this.obstacleBounds = [];
    this.stats = {
      totalChecks: 0,
      gridHits: 0,
      actualCollisions: 0,
      avgCheckTime: 0,
      minCheckTime: Infinity,
      maxCheckTime: 0,
      totalTime: 0,
    };
    this.collisionCheckCache = new Map();
    this.cacheHits = 0;
    this.cacheMisses = 0;
    this.lastCacheCleanup = Date.now();
    this.initializeGrid();
  }

  private initializeGrid(): void {
    for (let row = 0; row < this.rows; row++) {
      this.grid[row] = [];
      for (let col = 0; col < this.cols; col++) {
        this.grid[row][col] = new Set<number>();
      }
    }
  }

  private getCellIndices(x: number, y: number): { col: number; row: number } {
    const col = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cellSize)));
    const row = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cellSize)));
    return { col, row };
  }

  private getCacheKey(x: number, y: number, radius: number): string {
    return `${Math.round(x * 100)},${Math.round(y * 100)},${radius}`;
  }

  private getObstacleBounds(obstacle: Obstacle): { minX: number; maxX: number; minY: number; maxY: number } {
    let minX: number, maxX: number, minY: number, maxY: number;

    if (obstacle.type === 'circle' && obstacle.radius) {
      minX = obstacle.x - obstacle.radius;
      maxX = obstacle.x + obstacle.radius;
      minY = obstacle.y - obstacle.radius;
      maxY = obstacle.y + obstacle.radius;
    } else if (obstacle.type === 'rectangle' && obstacle.width && obstacle.height) {
      minX = obstacle.x;
      maxX = obstacle.x + obstacle.width;
      minY = obstacle.y;
      maxY = obstacle.y + obstacle.height;
    } else {
      return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    }

    return {
      minX: Math.max(0, minX),
      maxX: Math.min(CANVAS_WIDTH, maxX),
      minY: Math.max(0, minY),
      maxY: Math.min(CANVAS_HEIGHT, maxY),
    };
  }

  public build(obstacles: Obstacle[]): void {
    this.obstacles = [...obstacles];
    this.obstacleBounds = obstacles.map((o) => this.getObstacleBounds(o));
    this.clear();
    this.collisionCheckCache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
    this.resetStats();

    for (let i = 0; i < obstacles.length; i++) {
      const bounds = this.obstacleBounds[i];
      const minCell = this.getCellIndices(bounds.minX, bounds.minY);
      const maxCell = this.getCellIndices(bounds.maxX, bounds.maxY);

      for (let row = minCell.row; row <= maxCell.row; row++) {
        for (let col = minCell.col; col <= maxCell.col; col++) {
          this.grid[row][col].add(i);
        }
      }
    }
  }

  public clear(): void {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        this.grid[row][col].clear();
      }
    }
  }

  public queryNeighbors(x: number, y: number, radius: number = 0): number[] {
    const neighborIndices = new Set<number>();
    const queryRadius = Math.max(this.cellSize, radius);

    const minX = Math.max(0, x - queryRadius);
    const maxX = Math.min(CANVAS_WIDTH, x + queryRadius);
    const minY = Math.max(0, y - queryRadius);
    const maxY = Math.min(CANVAS_HEIGHT, y + queryRadius);

    const minCell = this.getCellIndices(minX, minY);
    const maxCell = this.getCellIndices(maxX, maxY);

    for (let row = minCell.row; row <= maxCell.row; row++) {
      for (let col = minCell.col; col <= maxCell.col; col++) {
        const cell = this.grid[row][col];
        cell.forEach((index) => {
          neighborIndices.add(index);
        });
      }
    }

    return Array.from(neighborIndices);
  }

  private cleanupCache(): void {
    const now = Date.now();
    if (now - this.lastCacheCleanup < 1000) return;

    if (this.collisionCheckCache.size > CACHE_MAX_SIZE * 0.8) {
      const keys = Array.from(this.collisionCheckCache.keys()).slice(0, Math.floor(CACHE_MAX_SIZE * 0.5));
      keys.forEach((k) => this.collisionCheckCache.delete(k));
    }
    this.lastCacheCleanup = now;
  }

  public checkCollision(x: number, y: number, radius: number): boolean {
    const startTime = performance.now();
    this.stats.totalChecks++;

    const cacheKey = this.getCacheKey(x, y, radius);
    const cachedResult = this.collisionCheckCache.get(cacheKey);
    if (cachedResult !== undefined) {
      this.cacheHits++;
      return cachedResult.collided;
    }
    this.cacheMisses++;

    const neighborIndices = this.queryNeighbors(x, y, radius);
    this.stats.gridHits += neighborIndices.length;

    let result: CollisionResult = { collided: false, obstacleIndex: -1, distance: Infinity };

    for (let i = 0; i < neighborIndices.length; i++) {
      const index = neighborIndices[i];
      const bounds = this.obstacleBounds[index];

      if (
        x + radius < bounds.minX ||
        x - radius > bounds.maxX ||
        y + radius < bounds.minY ||
        y - radius > bounds.maxY
      ) {
        continue;
      }

      const obstacle = this.obstacles[index];
      if (this.checkSingleCollision(x, y, radius, obstacle)) {
        result = { collided: true, obstacleIndex: index, distance: 0 };
        this.stats.actualCollisions++;
        break;
      }
    }

    const elapsed = performance.now() - startTime;
    this.stats.totalTime += elapsed;
    this.stats.minCheckTime = Math.min(this.stats.minCheckTime, elapsed);
    this.stats.maxCheckTime = Math.max(this.stats.maxCheckTime, elapsed);
    this.stats.avgCheckTime = this.stats.totalTime / this.stats.totalChecks;

    this.collisionCheckCache.set(cacheKey, result);
    this.cleanupCache();

    return result.collided;
  }

  public checkCollisionBatch(points: Array<{ x: number; y: number }>, radius: number): boolean[] {
    const results: boolean[] = new Array(points.length).fill(false);
    const startTime = performance.now();

    const radiusSq = radius * radius;
    const cellGroups = new Map<string, number[]>();

    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      const { col, row } = this.getCellIndices(point.x, point.y);

      const cacheKey = this.getCacheKey(point.x, point.y, radius);
      const cached = this.collisionCheckCache.get(cacheKey);
      if (cached !== undefined) {
        this.cacheHits++;
        results[i] = cached.collided;
        continue;
      }
      this.cacheMisses++;

      const key = `${col},${row}`;
      if (!cellGroups.has(key)) {
        cellGroups.set(key, []);
      }
      cellGroups.get(key)!.push(i);
    }

    cellGroups.forEach((pointIndices, cellKey) => {
      const [col, row] = cellKey.split(',').map(Number);
      const cellObstacles = this.grid[row]?.[col];
      if (!cellObstacles || cellObstacles.size === 0) {
        for (const idx of pointIndices) {
          const point = points[idx];
          const cacheKey = this.getCacheKey(point.x, point.y, radius);
          this.collisionCheckCache.set(cacheKey, { collided: false, obstacleIndex: -1, distance: Infinity });
        }
        return;
      }

      const obstacleIndices = Array.from(cellObstacles);
      for (const pointIdx of pointIndices) {
        const point = points[pointIdx];
        const cacheKey = this.getCacheKey(point.x, point.y, radius);
        let collided = false;

        for (const obstacleIdx of obstacleIndices) {
          const bounds = this.obstacleBounds[obstacleIdx];
          if (
            point.x + radius < bounds.minX ||
            point.x - radius > bounds.maxX ||
            point.y + radius < bounds.minY ||
            point.y - radius > bounds.maxY
          ) {
            continue;
          }

          if (this.checkSingleCollision(point.x, point.y, radius, this.obstacles[obstacleIdx])) {
            collided = true;
            this.stats.actualCollisions++;
            break;
          }
        }

        results[pointIdx] = collided;
        this.collisionCheckCache.set(cacheKey, {
          collided,
          obstacleIndex: collided ? obstacleIndices[0] : -1,
          distance: Infinity,
        });
      }
    });

    const elapsed = performance.now() - startTime;
    this.stats.totalChecks += points.length;
    this.stats.totalTime += elapsed;
    this.stats.avgCheckTime = this.stats.totalTime / this.stats.totalChecks;
    this.cleanupCache();

    return results;
  }

  public checkPathCollision(
    start: { x: number; y: number },
    end: { x: number; y: number },
    radius: number,
    stepSize: number = 5
  ): { collided: boolean; collisionPoint: { x: number; y: number } | null; checkedPoints: number } {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < stepSize) {
      return { collided: this.checkCollision(end.x, end.y, radius), collisionPoint: end, checkedPoints: 1 };
    }

    const steps = Math.ceil(distance / stepSize);
    const stepX = dx / steps;
    const stepY = dy / steps;

    const points: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i++) {
      points.push({
        x: start.x + stepX * i,
        y: start.y + stepY * i,
      });
    }

    const results = this.checkCollisionBatch(points, radius);
    const firstCollisionIdx = results.findIndex((r) => r);

    if (firstCollisionIdx >= 0) {
      return {
        collided: true,
        collisionPoint: points[firstCollisionIdx],
        checkedPoints: points.length,
      };
    }

    return { collided: false, collisionPoint: null, checkedPoints: points.length };
  }

  public checkCollisionWithDetails(x: number, y: number, radius: number): {
    collided: boolean;
    obstacle: Obstacle | null;
    collisionPoint: { x: number; y: number } | null;
  } {
    const neighborIndices = this.queryNeighbors(x, y, radius);

    for (const index of neighborIndices) {
      const obstacle = this.obstacles[index];
      const collision = this.getCollisionDetails(x, y, radius, obstacle);
      if (collision.collided) {
        return collision;
      }
    }

    return { collided: false, obstacle: null, collisionPoint: null };
  }

  private getCollisionDetails(x: number, y: number, radius: number, obstacle: Obstacle): {
    collided: boolean;
    obstacle: Obstacle | null;
    collisionPoint: { x: number; y: number } | null;
  } {
    if (obstacle.type === 'circle' && obstacle.radius) {
      const distance = Math.sqrt(
        Math.pow(x - obstacle.x, 2) + Math.pow(y - obstacle.y, 2)
      );
      if (distance <= radius + obstacle.radius) {
        const angle = Math.atan2(y - obstacle.y, x - obstacle.x);
        return {
          collided: true,
          obstacle,
          collisionPoint: {
            x: obstacle.x + Math.cos(angle) * obstacle.radius,
            y: obstacle.y + Math.sin(angle) * obstacle.radius,
          },
        };
      }
    } else if (obstacle.type === 'rectangle' && obstacle.width && obstacle.height) {
      const closestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.width));
      const closestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.height));
      const distance = Math.sqrt(
        Math.pow(x - closestX, 2) + Math.pow(y - closestY, 2)
      );
      if (distance <= radius) {
        return {
          collided: true,
          obstacle,
          collisionPoint: { x: closestX, y: closestY },
        };
      }
    }
    return { collided: false, obstacle: null, collisionPoint: null };
  }

  private checkSingleCollision(x: number, y: number, radius: number, obstacle: Obstacle): boolean {
    if (obstacle.type === 'circle' && obstacle.radius) {
      const distanceSq = Math.pow(x - obstacle.x, 2) + Math.pow(y - obstacle.y, 2);
      return distanceSq <= Math.pow(radius + obstacle.radius, 2);
    } else if (obstacle.type === 'rectangle' && obstacle.width && obstacle.height) {
      const closestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.width));
      const closestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.height));
      const distanceSq = Math.pow(x - closestX, 2) + Math.pow(y - closestY, 2);
      return distanceSq <= Math.pow(radius, 2);
    }
    return false;
  }

  public getStats(): {
    totalCells: number;
    occupiedCells: number;
    avgObstaclesPerCell: number;
    maxObstaclesPerCell: number;
    collisionStats: CollisionStats;
    cacheHitRate: number;
  } {
    let occupiedCells = 0;
    let maxObstaclesPerCell = 0;
    let totalObstacleAssignments = 0;

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const cellSize = this.grid[row][col].size;
        if (cellSize > 0) {
          occupiedCells++;
          totalObstacleAssignments += cellSize;
          maxObstaclesPerCell = Math.max(maxObstaclesPerCell, cellSize);
        }
      }
    }

    const totalCacheChecks = this.cacheHits + this.cacheMisses;
    const cacheHitRate = totalCacheChecks > 0 ? this.cacheHits / totalCacheChecks : 0;

    return {
      totalCells: this.cols * this.rows,
      occupiedCells,
      avgObstaclesPerCell: occupiedCells > 0 ? totalObstacleAssignments / occupiedCells : 0,
      maxObstaclesPerCell,
      collisionStats: { ...this.stats },
      cacheHitRate,
    };
  }

  public findPath(start: { x: number; y: number }, end: { x: number; y: number }, radius: number): Array<{ x: number; y: number }> | null {
    const stepSize = radius * 2;
    const maxSteps = 1000;
    const path: Array<{ x: number; y: number }> = [{ ...start }];
    let current = { ...start };

    for (let step = 0; step < maxSteps; step++) {
      const dx = end.x - current.x;
      const dy = end.y - current.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < stepSize) {
        path.push({ ...end });
        return path;
      }

      const nextX = current.x + (dx / distance) * stepSize;
      const nextY = current.y + (dy / distance) * stepSize;

      if (!this.checkCollision(nextX, nextY, radius)) {
        path.push({ x: nextX, y: nextY });
        current = { x: nextX, y: nextY };
      } else {
        let foundAlternative = false;
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
          const altX = current.x + Math.cos(angle) * stepSize;
          const altY = current.y + Math.sin(angle) * stepSize;
          if (!this.checkCollision(altX, altY, radius)) {
            path.push({ x: altX, y: altY });
            current = { x: altX, y: altY };
            foundAlternative = true;
            break;
          }
        }
        if (!foundAlternative) {
          return null;
        }
      }
    }

    return null;
  }

  public rebuild(): void {
    if (this.obstacles.length > 0) {
      this.build(this.obstacles);
    }
  }

  public resetStats(): void {
    this.stats = {
      totalChecks: 0,
      gridHits: 0,
      actualCollisions: 0,
      avgCheckTime: 0,
      minCheckTime: Infinity,
      maxCheckTime: 0,
      totalTime: 0,
    };
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }
}
