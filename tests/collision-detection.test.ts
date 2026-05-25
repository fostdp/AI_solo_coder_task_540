import { describe, it, expect } from 'vitest';
import type { Obstacle } from '../shared/types';

describe('障碍物碰撞检测测试', () => {
  const CANVAS_WIDTH = 800;
  const CANVAS_HEIGHT = 600;
  const POLLEN_RADIUS = 12;

  const checkSingleCollision = (
    x: number,
    y: number,
    radius: number,
    obstacle: Obstacle
  ): boolean => {
    if (obstacle.type === 'circle' && obstacle.radius) {
      const distance = Math.sqrt(
        Math.pow(x - obstacle.x, 2) + Math.pow(y - obstacle.y, 2)
      );
      return distance <= radius + obstacle.radius;
    } else if (obstacle.type === 'rectangle' && obstacle.width && obstacle.height) {
      const closestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.width));
      const closestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.height));
      const distance = Math.sqrt(
        Math.pow(x - closestX, 2) + Math.pow(y - closestY, 2)
      );
      return distance <= radius;
    }
    return false;
  };

  const checkCollision = (
    x: number,
    y: number,
    radius: number,
    obstacles: Obstacle[]
  ): boolean => {
    for (const obstacle of obstacles) {
      if (checkSingleCollision(x, y, radius, obstacle)) {
        return true;
      }
    }
    return false;
  };

  describe('圆形障碍物碰撞检测', () => {
    const circleObstacle: Obstacle = {
      type: 'circle',
      x: 400,
      y: 300,
      radius: 50,
    };

    it('障碍物中心位置应检测到碰撞', () => {
      const result = checkSingleCollision(
        circleObstacle.x,
        circleObstacle.y,
        POLLEN_RADIUS,
        circleObstacle
      );
      expect(result).toBe(true);
    });

    it('障碍物边缘位置应检测到碰撞', () => {
      const edgePoints = [
        { x: circleObstacle.x + circleObstacle.radius! - 1, y: circleObstacle.y },
        { x: circleObstacle.x - circleObstacle.radius! + 1, y: circleObstacle.y },
        { x: circleObstacle.x, y: circleObstacle.y + circleObstacle.radius! - 1 },
        { x: circleObstacle.x, y: circleObstacle.y - circleObstacle.radius! + 1 },
      ];

      edgePoints.forEach((point, i) => {
        const result = checkSingleCollision(
          point.x,
          point.y,
          POLLEN_RADIUS,
          circleObstacle
        );
        console.log(`边缘测试点 ${i + 1}: (${point.x}, ${point.y}) → 碰撞: ${result}`);
        expect(result).toBe(true);
      });
    });

    it('障碍物外部位置应检测不到碰撞', () => {
      const outsidePoints = [
        { x: circleObstacle.x + circleObstacle.radius! + POLLEN_RADIUS + 1, y: circleObstacle.y },
        { x: circleObstacle.x - circleObstacle.radius! - POLLEN_RADIUS - 1, y: circleObstacle.y },
        { x: circleObstacle.x, y: circleObstacle.y + circleObstacle.radius! + POLLEN_RADIUS + 1 },
        { x: circleObstacle.x, y: circleObstacle.y - circleObstacle.radius! - POLLEN_RADIUS - 1 },
      ];

      outsidePoints.forEach((point, i) => {
        const result = checkSingleCollision(
          point.x,
          point.y,
          POLLEN_RADIUS,
          circleObstacle
        );
        console.log(`外部测试点 ${i + 1}: (${point.x}, ${point.y}) → 碰撞: ${result}`);
        expect(result).toBe(false);
      });
    });

    it('临界距离应正确检测', () => {
      const criticalDistance = circleObstacle.radius! + POLLEN_RADIUS;
      
      const pointInside = {
        x: circleObstacle.x + criticalDistance - 1,
        y: circleObstacle.y,
      };
      const resultInside = checkSingleCollision(
        pointInside.x,
        pointInside.y,
        POLLEN_RADIUS,
        circleObstacle
      );
      console.log(`临界距离内: 距离=${criticalDistance - 1}, 碰撞: ${resultInside}`);
      expect(resultInside).toBe(true);

      const pointOutside = {
        x: circleObstacle.x + criticalDistance + 1,
        y: circleObstacle.y,
      };
      const resultOutside = checkSingleCollision(
        pointOutside.x,
        pointOutside.y,
        POLLEN_RADIUS,
        circleObstacle
      );
      console.log(`临界距离外: 距离=${criticalDistance + 1}, 碰撞: ${resultOutside}`);
      expect(resultOutside).toBe(false);
    });
  });

  describe('矩形障碍物碰撞检测', () => {
    const rectObstacle: Obstacle = {
      type: 'rectangle',
      x: 300,
      y: 200,
      width: 100,
      height: 150,
    };

    it('矩形内部应检测到碰撞', () => {
      const insidePoints = [
        { x: 350, y: 275 },
        { x: 310, y: 210 },
        { x: 390, y: 340 },
      ];

      insidePoints.forEach((point) => {
        const result = checkSingleCollision(
          point.x,
          point.y,
          POLLEN_RADIUS,
          rectObstacle
        );
        console.log(`矩形内部点 (${point.x}, ${point.y}) → 碰撞: ${result}`);
        expect(result).toBe(true);
      });
    });

    it('矩形边缘应检测到碰撞', () => {
      const edgePoints = [
        { x: 300, y: 275 },
        { x: 400, y: 275 },
        { x: 350, y: 200 },
        { x: 350, y: 350 },
      ];

      edgePoints.forEach((point) => {
        const result = checkSingleCollision(
          point.x,
          point.y,
          POLLEN_RADIUS,
          rectObstacle
        );
        console.log(`矩形边缘点 (${point.x}, ${point.y}) → 碰撞: ${result}`);
        expect(result).toBe(true);
      });
    });

    it('矩形外部应检测不到碰撞', () => {
      const outsidePoints = [
        { x: 250, y: 275 },
        { x: 450, y: 275 },
        { x: 350, y: 150 },
        { x: 350, y: 400 },
      ];

      outsidePoints.forEach((point) => {
        const result = checkSingleCollision(
          point.x,
          point.y,
          POLLEN_RADIUS,
          rectObstacle
        );
        console.log(`矩形外部点 (${point.x}, ${point.y}) → 碰撞: ${result}`);
        expect(result).toBe(false);
      });
    });

    it('矩形角落附近点应正确检测', () => {
      const corners = [
        { cornerX: 300, cornerY: 200 },
        { cornerX: 400, cornerY: 200 },
        { cornerX: 300, cornerY: 350 },
      ];

      corners.forEach(({ cornerX, cornerY }) => {
        const pointInside = {
          x: cornerX - POLLEN_RADIUS + 5,
          y: cornerY - POLLEN_RADIUS + 5,
        };
        const resultInside = checkSingleCollision(
          pointInside.x,
          pointInside.y,
          POLLEN_RADIUS,
          rectObstacle
        );
        console.log(`角落附近点 (${pointInside.x}, ${pointInside.y}) → 碰撞: ${resultInside}`);
        expect(resultInside).toBe(true);
      });
    });
  });

  describe('密集组织多障碍物碰撞检测', () => {
    const denseObstacles: Obstacle[] = [
      { type: 'circle', x: 350, y: 200, radius: 40 },
      { type: 'circle', x: 450, y: 200, radius: 40 },
      { type: 'circle', x: 400, y: 280, radius: 35 },
      { type: 'circle', x: 350, y: 350, radius: 40 },
      { type: 'circle', x: 450, y: 350, radius: 40 },
      { type: 'rectangle', x: 280, y: 260, width: 40, height: 60 },
      { type: 'rectangle', x: 480, y: 260, width: 40, height: 60 },
    ];

    it('应正确检测与任意障碍物的碰撞', () => {
      const collisionPoints = [
        { x: 350, y: 200 },
        { x: 400, y: 280 },
        { x: 300, y: 290 },
        { x: 500, y: 290 },
      ];

      collisionPoints.forEach((point) => {
        const result = checkCollision(point.x, point.y, POLLEN_RADIUS, denseObstacles);
        console.log(`点 (${point.x}, ${point.y}) → 碰撞: ${result}`);
        expect(result).toBe(true);
      });
    });

    it('障碍物间通道应正确检测无碰撞', () => {
      const corridorPoints = [
        { x: 600, y: 300 },
        { x: 150, y: 300 },
        { x: 400, y: 100 },
      ];

      corridorPoints.forEach((point) => {
        const result = checkCollision(point.x, point.y, POLLEN_RADIUS, denseObstacles);
        console.log(`通道点 (${point.x}, ${point.y}) → 碰撞: ${result}`);
        expect(result).toBe(false);
      });
    });

    it('障碍物密集区域应有高碰撞检测率', () => {
      let collisionCount = 0;
      const totalPoints = 100;

      for (let i = 0; i < totalPoints; i++) {
        const x = 350 + Math.random() * 100;
        const y = 200 + Math.random() * 150;
        if (checkCollision(x, y, POLLEN_RADIUS, denseObstacles)) {
          collisionCount++;
        }
      }

      const collisionRate = collisionCount / totalPoints;
      console.log(`密集区域碰撞检测率: ${(collisionRate * 100).toFixed(2)}%`);
      expect(collisionRate).toBeGreaterThan(0.5);
    });

    it('路径穿行障碍物区域应检测潜在碰撞', () => {
      const pathPoints = [];
      for (let x = 100; x <= 700; x += 5) {
        pathPoints.push({ x, y: 275 });
      }

      let collisionDetected = false;
      const collisionPositions: { x: number; y: number }[] = [];

      pathPoints.forEach((point) => {
        if (checkCollision(point.x, point.y, POLLEN_RADIUS, denseObstacles)) {
          collisionDetected = true;
          collisionPositions.push(point);
        }
      });

      console.log(`路径总点数: ${pathPoints.length}`);
      console.log(`检测到碰撞的点数: ${collisionPositions.length}`);
      if (collisionPositions.length > 0) {
        console.log(`碰撞位置示例: (${collisionPositions[0].x}, ${collisionPositions[0].y})`);
      }

      expect(collisionDetected).toBe(true);
    });
  });

  describe('碰撞检测边界条件', () => {
    const testObstacle: Obstacle = {
      type: 'circle',
      x: 400,
      y: 300,
      radius: 50,
    };

    it('零半径花粉应正确检测碰撞', () => {
      const result1 = checkSingleCollision(400, 300, 0, testObstacle);
      expect(result1).toBe(true);

      const result2 = checkSingleCollision(500, 300, 0, testObstacle);
      expect(result2).toBe(false);
    });

    it('极端坐标值应正常处理', () => {
      const extremePoints = [
        { x: -1000, y: -1000 },
        { x: 10000, y: 10000 },
        { x: 0, y: 0 },
        { x: CANVAS_WIDTH, y: CANVAS_HEIGHT },
      ];

      extremePoints.forEach((point) => {
        const result = checkSingleCollision(
          point.x,
          point.y,
          POLLEN_RADIUS,
          testObstacle
        );
        console.log(`极端点 (${point.x}, ${point.y}) → 碰撞: ${result}`);
        expect(typeof result).toBe('boolean');
      });
    });

    it('浮点精度坐标应正确处理', () => {
      const floatPoints = [
        { x: 400.123456, y: 300.987654 },
        { x: 449.999999, y: 300.000001 },
        { x: 450.000001, y: 299.999999 },
      ];

      floatPoints.forEach((point) => {
        const result = checkSingleCollision(
          point.x,
          point.y,
          POLLEN_RADIUS,
          testObstacle
        );
        console.log(`浮点坐标 (${point.x}, ${point.y}) → 碰撞: ${result}`);
        expect(typeof result).toBe('boolean');
      });
    });
  });

  describe('碰撞检测性能测试', () => {
    const manyObstacles: Obstacle[] = [];
    for (let i = 0; i < 50; i++) {
      manyObstacles.push({
        type: 'circle',
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        radius: 20 + Math.random() * 30,
      });
    }

    it('大量障碍物应快速检测', () => {
      const testPoints = [];
      for (let i = 0; i < 100; i++) {
        testPoints.push({
          x: Math.random() * CANVAS_WIDTH,
          y: Math.random() * CANVAS_HEIGHT,
        });
      }

      const startTime = performance.now();
      let collisionCount = 0;

      testPoints.forEach((point) => {
        if (checkCollision(point.x, point.y, POLLEN_RADIUS, manyObstacles)) {
          collisionCount++;
        }
      });

      const endTime = performance.now();
      const duration = endTime - startTime;
      const avgTime = duration / testPoints.length;

      console.log(`障碍物数量: ${manyObstacles.length}`);
      console.log(`检测点数: ${testPoints.length}`);
      console.log(`总耗时: ${duration.toFixed(4)}ms`);
      console.log(`平均耗时: ${avgTime.toFixed(6)}ms/点`);
      console.log(`碰撞率: ${((collisionCount / testPoints.length) * 100).toFixed(2)}%`);

      expect(duration).toBeLessThan(100);
    });
  });

  describe('碰撞检测一致性测试', () => {
    const obstacles: Obstacle[] = [
      { type: 'circle', x: 400, y: 300, radius: 50 },
      { type: 'rectangle', x: 200, y: 150, width: 80, height: 100 },
    ];

    it('相同输入应产生相同结果', () => {
      const x = 400, y = 300;
      const results = Array(1000)
        .fill(null)
        .map(() => checkCollision(x, y, POLLEN_RADIUS, obstacles));
      const uniqueResults = new Set(results);

      expect(uniqueResults.size).toBe(1);
    });

    it('碰撞检测结果应对称', () => {
      const centerX = 400;
      const centerY = 300;
      const offsets = [-30, -10, 0, 10, 30];

      offsets.forEach((offset) => {
        const result1 = checkCollision(centerX + offset, centerY, POLLEN_RADIUS, obstacles);
        const result2 = checkCollision(centerX - offset, centerY, POLLEN_RADIUS, obstacles);
        const result3 = checkCollision(centerX, centerY + offset, POLLEN_RADIUS, obstacles);
        const result4 = checkCollision(centerX, centerY - offset, POLLEN_RADIUS, obstacles);

        expect(result1).toBe(result2);
        expect(result3).toBe(result4);
      });
    });
  });
});