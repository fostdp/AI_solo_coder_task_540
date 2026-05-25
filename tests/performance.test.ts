import { describe, it, expect, beforeEach } from 'vitest';
import { SpatialGrid } from '../src/utils/SpatialGrid';
import type { Obstacle } from '../shared/types';

describe('性能优化验证测试', () => {
  let spatialGrid: SpatialGrid;

  const generateObstacles = (count: number): Obstacle[] => {
    const obstacles: Obstacle[] = [];
    for (let i = 0; i < count; i++) {
      obstacles.push({
        type: 'circle',
        x: 100 + Math.random() * 600,
        y: 100 + Math.random() * 400,
        radius: 15 + Math.random() * 20,
      });
    }
    return obstacles;
  };

  const generatePoints = (count: number): Array<{ x: number; y: number }> => {
    const points: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < count; i++) {
      points.push({
        x: Math.random() * 800,
        y: Math.random() * 600,
      });
    }
    return points;
  };

  describe('空间网格构建性能', () => {
    it('50个障碍物的构建时间应小于5ms', () => {
      const obstacles = generateObstacles(50);
      const startTime = performance.now();

      const grid = new SpatialGrid();
      grid.build(obstacles);

      const buildTime = performance.now() - startTime;
      console.log(`50个障碍物构建时间: ${buildTime.toFixed(3)}ms`);

      expect(buildTime).toBeLessThan(5);
    });

    it('200个障碍物的构建时间应小于20ms', () => {
      const obstacles = generateObstacles(200);
      const startTime = performance.now();

      const grid = new SpatialGrid();
      grid.build(obstacles);

      const buildTime = performance.now() - startTime;
      console.log(`200个障碍物构建时间: ${buildTime.toFixed(3)}ms`);

      expect(buildTime).toBeLessThan(20);
    });

    it('网格统计信息应正确生成', () => {
      const obstacles = generateObstacles(50);
      const grid = new SpatialGrid();
      grid.build(obstacles);

      const stats = grid.getStats();
      console.log('网格统计:', {
        totalCells: stats.totalCells,
        occupiedCells: stats.occupiedCells,
        avgObstaclesPerCell: stats.avgObstaclesPerCell.toFixed(2),
        maxObstaclesPerCell: stats.maxObstaclesPerCell,
      });

      expect(stats.totalCells).toBeGreaterThan(0);
      expect(stats.occupiedCells).toBeGreaterThan(0);
      expect(stats.avgObstaclesPerCell).toBeGreaterThan(0);
    });
  });

  describe('单次碰撞检测性能', () => {
    beforeEach(() => {
      spatialGrid = new SpatialGrid();
      const obstacles = generateObstacles(50);
      spatialGrid.build(obstacles);
    });

    it('单次碰撞检测应小于0.1ms', () => {
      const point = { x: 400, y: 300 };
      const iterations = 1000;
      const times: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const startTime = performance.now();
        spatialGrid.checkCollision(point.x + Math.random() * 10, point.y + Math.random() * 10, 12);
        times.push(performance.now() - startTime);
      }

      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      const maxTime = Math.max(...times);
      const minTime = Math.min(...times);

      console.log(`单次碰撞检测性能 (${iterations}次):`);
      console.log(`  平均: ${avgTime.toFixed(4)}ms`);
      console.log(`  最大: ${maxTime.toFixed(4)}ms`);
      console.log(`  最小: ${minTime.toFixed(4)}ms`);

      expect(avgTime).toBeLessThan(0.1);
    });

    it('缓存命中率应大于80%（重复查询相同区域）', () => {
      const point = { x: 400, y: 300 };
      const iterations = 100;

      for (let i = 0; i < iterations; i++) {
        spatialGrid.checkCollision(point.x, point.y, 12);
      }

      const stats = spatialGrid.getStats();
      console.log(`缓存命中率: ${(stats.cacheHitRate * 100).toFixed(1)}%`);
      console.log(`  命中: ${stats.collisionStats.totalChecks - stats.cacheHitRate * stats.collisionStats.totalChecks}`);

      expect(stats.cacheHitRate).toBeGreaterThan(0.8);
    });
  });

  describe('批量碰撞检测性能', () => {
    beforeEach(() => {
      spatialGrid = new SpatialGrid();
      const obstacles = generateObstacles(100);
      spatialGrid.build(obstacles);
    });

    it('100个点的批量检测应小于2ms', () => {
      const points = generatePoints(100);
      const startTime = performance.now();

      const results = spatialGrid.checkCollisionBatch(points, 12);

      const totalTime = performance.now() - startTime;
      const avgPerPoint = totalTime / points.length;

      console.log(`批量检测 (${points.length}点):`);
      console.log(`  总耗时: ${totalTime.toFixed(3)}ms`);
      console.log(`  每点平均: ${(avgPerPoint * 1000).toFixed(2)}μs`);
      console.log(`  碰撞数: ${results.filter(r => r).length}`);

      expect(totalTime).toBeLessThan(2);
      expect(results.length).toBe(points.length);
    });

    it('1000个点的批量检测应小于5ms', () => {
      const points = generatePoints(1000);
      const startTime = performance.now();

      const results = spatialGrid.checkCollisionBatch(points, 12);

      const totalTime = performance.now() - startTime;
      const avgPerPoint = totalTime / points.length;

      console.log(`批量检测 (${points.length}点):`);
      console.log(`  总耗时: ${totalTime.toFixed(3)}ms`);
      console.log(`  每点平均: ${(avgPerPoint * 1000).toFixed(2)}μs`);
      console.log(`  碰撞数: ${results.filter(r => r).length}`);

      expect(totalTime).toBeLessThan(5);
      expect(results.length).toBe(points.length);
    });
  });

  describe('路径碰撞检测性能', () => {
    beforeEach(() => {
      spatialGrid = new SpatialGrid();
      const obstacles = generateObstacles(50);
      spatialGrid.build(obstacles);
    });

    it('直线路径碰撞检测应小于0.5ms', () => {
      const start = { x: 100, y: 300 };
      const end = { x: 700, y: 300 };
      const iterations = 100;
      const times: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const startTime = performance.now();
        spatialGrid.checkPathCollision(start, end, 12, 5);
        times.push(performance.now() - startTime);
      }

      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      console.log(`路径检测平均耗时: ${avgTime.toFixed(3)}ms`);

      expect(avgTime).toBeLessThan(0.5);
    });

    it('路径检测应正确报告碰撞点', () => {
      const obstacles: Obstacle[] = [
        { type: 'circle', x: 400, y: 300, radius: 50 },
      ];
      const grid = new SpatialGrid();
      grid.build(obstacles);

      const result = grid.checkPathCollision({ x: 100, y: 300 }, { x: 700, y: 300 }, 12, 5);

      console.log('路径检测结果:', {
        collided: result.collided,
        collisionPoint: result.collisionPoint,
        checkedPoints: result.checkedPoints,
      });

      expect(result.collided).toBe(true);
      expect(result.collisionPoint).not.toBeNull();
      expect(result.checkedPoints).toBeGreaterThan(0);
    });
  });

  describe('统计信息准确性', () => {
    beforeEach(() => {
      spatialGrid = new SpatialGrid();
    });

    it('碰撞检测统计应准确记录', () => {
      const obstacles = generateObstacles(20);
      spatialGrid.build(obstacles);
      spatialGrid.resetStats();

      const points = generatePoints(100);
      for (const point of points) {
        spatialGrid.checkCollision(point.x, point.y, 12);
      }

      const stats = spatialGrid.getStats();
      console.log('碰撞检测统计:', {
        totalChecks: stats.collisionStats.totalChecks,
        actualCollisions: stats.collisionStats.actualCollisions,
        gridHits: stats.collisionStats.gridHits,
        avgCheckTime: `${stats.collisionStats.avgCheckTime.toFixed(4)}ms`,
      });

      expect(stats.collisionStats.totalChecks).toBe(100);
      expect(stats.collisionStats.avgCheckTime).toBeGreaterThanOrEqual(0);
    });

    it('min/max时间统计应准确记录', () => {
      const obstacles = generateObstacles(20);
      spatialGrid.build(obstacles);
      spatialGrid.resetStats();

      const points = generatePoints(50);
      for (const point of points) {
        spatialGrid.checkCollision(point.x, point.y, 12);
      }

      const stats = spatialGrid.getStats();
      console.log('时间统计:', {
        minCheckTime: `${stats.collisionStats.minCheckTime.toFixed(4)}ms`,
        maxCheckTime: `${stats.collisionStats.maxCheckTime.toFixed(4)}ms`,
        avgCheckTime: `${stats.collisionStats.avgCheckTime.toFixed(4)}ms`,
        totalTime: `${stats.collisionStats.totalTime.toFixed(4)}ms`,
      });

      expect(stats.collisionStats.minCheckTime).toBeLessThanOrEqual(stats.collisionStats.avgCheckTime);
      expect(stats.collisionStats.maxCheckTime).toBeGreaterThanOrEqual(stats.collisionStats.avgCheckTime);
      expect(stats.collisionStats.totalTime).toBeGreaterThan(0);
    });
  });

  describe('性能对比测试', () => {
    it('批量检测应比逐个检测快至少30%', () => {
      const obstacles = generateObstacles(50);
      const grid = new SpatialGrid();
      grid.build(obstacles);

      const points = generatePoints(500);

      const singleStartTime = performance.now();
      for (const point of points) {
        grid.checkCollision(point.x, point.y, 12);
      }
      const singleTime = performance.now() - singleStartTime;

      grid.resetStats();

      const batchStartTime = performance.now();
      grid.checkCollisionBatch(points, 12);
      const batchTime = performance.now() - batchStartTime;

      const speedup = singleTime / batchTime;
      console.log('性能对比:');
      console.log(`  逐个检测: ${singleTime.toFixed(3)}ms`);
      console.log(`  批量检测: ${batchTime.toFixed(3)}ms`);
      console.log(`  加速比: ${speedup.toFixed(2)}x`);

      expect(speedup).toBeGreaterThan(1.3);
    });
  });
});
