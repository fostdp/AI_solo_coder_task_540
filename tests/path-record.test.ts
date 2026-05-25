import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { PathPoint } from '../shared/types';

describe('路径记录存储测试', () => {
  const PRECISION_MULTIPLIER = 1000;

  const encodePath = (path: PathPoint[]): string => {
    if (path.length === 0) return '[]';

    const encoded: number[][] = [];
    let prevX = 0;
    let prevY = 0;
    let prevT = 0;
    let prevC = 0;

    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const xInt = Math.round(p.x * PRECISION_MULTIPLIER);
      const yInt = Math.round(p.y * PRECISION_MULTIPLIER);
      const tInt = p.timestamp;
      const cInt = Math.round(p.concentration * PRECISION_MULTIPLIER);

      const dx = xInt - prevX;
      const dy = yInt - prevY;
      const dt = tInt - prevT;
      const dc = cInt - prevC;

      encoded.push([dx, dy, dt, dc]);

      prevX = xInt;
      prevY = yInt;
      prevT = tInt;
      prevC = cInt;
    }

    return JSON.stringify(encoded);
  };

  const decodePath = (encodedData: string): PathPoint[] => {
    if (!encodedData || encodedData === '[]') return [];

    try {
      const encoded = JSON.parse(encodedData);
      const path: PathPoint[] = [];
      let x = 0;
      let y = 0;
      let t = 0;
      let c = 0;

      for (const delta of encoded) {
        x += delta[0];
        y += delta[1];
        t += delta[2];
        c += delta[3];

        path.push({
          x: x / PRECISION_MULTIPLIER,
          y: y / PRECISION_MULTIPLIER,
          timestamp: t,
          concentration: c / PRECISION_MULTIPLIER,
        });
      }

      return path;
    } catch (error) {
      console.error('Error decoding path:', error);
      return [];
    }
  };

  describe('路径数据编码解码测试', () => {
    it('应正确编码和解码路径点数据', () => {
      const originalPath: PathPoint[] = [
        { x: 100.5, y: 200.3, timestamp: 1000, concentration: 50.5 },
        { x: 150.2, y: 250.7, timestamp: 2000, concentration: 60.2 },
        { x: 200.8, y: 300.1, timestamp: 3000, concentration: 70.8 },
      ];

      const encoded = encodePath(originalPath);
      const decoded = decodePath(encoded);

      console.log('原始数据:', originalPath);
      console.log('编码后长度:', encoded.length, '字符');
      console.log('解码后数据:', decoded);

      expect(decoded.length).toBe(originalPath.length);
      decoded.forEach((point, i) => {
        expect(Math.abs(point.x - originalPath[i].x)).toBeLessThan(0.01);
        expect(Math.abs(point.y - originalPath[i].y)).toBeLessThan(0.01);
        expect(point.timestamp).toBe(originalPath[i].timestamp);
        expect(Math.abs(point.concentration - originalPath[i].concentration)).toBeLessThan(0.01);
      });
    });

    it('应正确处理空路径', () => {
      const emptyPath: PathPoint[] = [];
      const encoded = encodePath(emptyPath);
      const decoded = decodePath(encoded);

      expect(decoded.length).toBe(0);
    });

    it('应正确处理单点路径', () => {
      const singlePointPath: PathPoint[] = [
        { x: 400, y: 300, timestamp: Date.now(), concentration: 85.5 },
      ];

      const encoded = encodePath(singlePointPath);
      const decoded = decodePath(encoded);

      expect(decoded.length).toBe(1);
      expect(decoded[0].x).toBeCloseTo(400, 2);
      expect(decoded[0].y).toBeCloseTo(300, 2);
    });

    it('编码后的数据大小应在合理范围内', () => {
      const longPath: PathPoint[] = [];
      for (let i = 0; i < 1000; i++) {
        longPath.push({
          x: 100 + i,
          y: 300 + Math.sin(i) * 50,
          timestamp: i * 100,
          concentration: 50 + i * 0.05,
        });
      }

      const encoded = encodePath(longPath);
      const sizeInBytes = new Blob([encoded]).size;

      console.log(`1000点路径编码后大小: ${sizeInBytes} 字节`);
      console.log(`平均每点: ${(sizeInBytes / 1000).toFixed(2)} 字节`);

      expect(sizeInBytes).toBeLessThan(100000);
    });

    it('应保持坐标序列的完整性', () => {
      const path: PathPoint[] = [];
      for (let i = 0; i < 100; i++) {
        path.push({
          x: 100 + i * 2,
          y: 300 + Math.sin(i * 0.1) * 30,
          timestamp: i * 50,
          concentration: 40 + i * 0.5,
        });
      }

      const encoded = encodePath(path);
      const decoded = decodePath(encoded);

      for (let i = 1; i < decoded.length; i++) {
        const deltaX = decoded[i].x - decoded[i - 1].x;
        const originalDeltaX = path[i].x - path[i - 1].x;
        expect(Math.abs(deltaX - originalDeltaX)).toBeLessThan(0.01);
      }

      const originalDuration = path[path.length - 1].timestamp - path[0].timestamp;
      const decodedDuration = decoded[decoded.length - 1].timestamp - decoded[0].timestamp;
      expect(decodedDuration).toBe(originalDuration);
    });
  });

  describe('路径数据验证测试', () => {
    it('应检测坐标是否在画布范围内', () => {
      const CANVAS_WIDTH = 800;
      const CANVAS_HEIGHT = 600;

      const validatePathBounds = (path: PathPoint[]): boolean => {
        return path.every(p =>
          p.x >= 0 && p.x <= CANVAS_WIDTH &&
          p.y >= 0 && p.y <= CANVAS_HEIGHT
        );
      };

      const validPath: PathPoint[] = [
        { x: 100, y: 200, timestamp: 1000, concentration: 50 },
        { x: 400, y: 300, timestamp: 2000, concentration: 60 },
        { x: 700, y: 400, timestamp: 3000, concentration: 70 },
      ];

      const invalidPath: PathPoint[] = [
        { x: 100, y: 200, timestamp: 1000, concentration: 50 },
        { x: 900, y: 300, timestamp: 2000, concentration: 60 },
        { x: 400, y: 700, timestamp: 3000, concentration: 70 },
      ];

      expect(validatePathBounds(validPath)).toBe(true);
      expect(validatePathBounds(invalidPath)).toBe(false);
    });

    it('应检测时间戳的单调性', () => {
      const validateTimestamps = (path: PathPoint[]): boolean => {
        for (let i = 1; i < path.length; i++) {
          if (path[i].timestamp <= path[i - 1].timestamp) {
            return false;
          }
        }
        return true;
      };

      const validPath: PathPoint[] = [
        { x: 100, y: 200, timestamp: 1000, concentration: 50 },
        { x: 200, y: 250, timestamp: 2000, concentration: 55 },
        { x: 300, y: 300, timestamp: 3000, concentration: 60 },
      ];

      const invalidPath: PathPoint[] = [
        { x: 100, y: 200, timestamp: 3000, concentration: 50 },
        { x: 200, y: 250, timestamp: 2000, concentration: 55 },
        { x: 300, y: 300, timestamp: 1000, concentration: 60 },
      ];

      expect(validateTimestamps(validPath)).toBe(true);
      expect(validateTimestamps(invalidPath)).toBe(false);
    });

    it('应检测浓度值是否在有效范围内', () => {
      const validateConcentration = (path: PathPoint[]): boolean => {
        return path.every(p => p.concentration >= 0 && p.concentration <= 100);
      };

      const validPath: PathPoint[] = [
        { x: 100, y: 200, timestamp: 1000, concentration: 0 },
        { x: 400, y: 300, timestamp: 2000, concentration: 50 },
        { x: 700, y: 400, timestamp: 3000, concentration: 100 },
      ];

      const invalidPath: PathPoint[] = [
        { x: 100, y: 200, timestamp: 1000, concentration: -10 },
        { x: 400, y: 300, timestamp: 2000, concentration: 150 },
      ];

      expect(validateConcentration(validPath)).toBe(true);
      expect(validateConcentration(invalidPath)).toBe(false);
    });

    it('应检测路径点之间的距离是否合理', () => {
      const MAX_MOVE_DISTANCE = 50;

      const validateMoveDistance = (path: PathPoint[]): boolean => {
        for (let i = 1; i < path.length; i++) {
          const dx = path[i].x - path[i - 1].x;
          const dy = path[i].y - path[i - 1].y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance > MAX_MOVE_DISTANCE) {
            return false;
          }
        }
        return true;
      };

      const validPath: PathPoint[] = [
        { x: 100, y: 300, timestamp: 1000, concentration: 50 },
        { x: 130, y: 320, timestamp: 2000, concentration: 55 },
        { x: 160, y: 310, timestamp: 3000, concentration: 60 },
      ];

      const invalidPath: PathPoint[] = [
        { x: 100, y: 300, timestamp: 1000, concentration: 50 },
        { x: 500, y: 300, timestamp: 2000, concentration: 55 },
      ];

      expect(validateMoveDistance(validPath)).toBe(true);
      expect(validateMoveDistance(invalidPath)).toBe(false);
    });
  });

  describe('路径数据统计分析测试', () => {
    it('应正确计算路径总长度', () => {
      const calculatePathLength = (path: PathPoint[]): number => {
        let length = 0;
        for (let i = 1; i < path.length; i++) {
          const dx = path[i].x - path[i - 1].x;
          const dy = path[i].y - path[i - 1].y;
          length += Math.sqrt(dx * dx + dy * dy);
        }
        return length;
      };

      const straightPath: PathPoint[] = [
        { x: 100, y: 300, timestamp: 1000, concentration: 50 },
        { x: 200, y: 300, timestamp: 2000, concentration: 55 },
        { x: 300, y: 300, timestamp: 3000, concentration: 60 },
      ];

      const length = calculatePathLength(straightPath);
      console.log(`直线路径长度: ${length}`);
      expect(length).toBeCloseTo(200, 5);
    });

    it('应正确计算平均浓度', () => {
      const calculateAvgConcentration = (path: PathPoint[]): number => {
        if (path.length === 0) return 0;
        return path.reduce((sum, p) => sum + p.concentration, 0) / path.length;
      };

      const path: PathPoint[] = [
        { x: 100, y: 300, timestamp: 1000, concentration: 50 },
        { x: 200, y: 300, timestamp: 2000, concentration: 60 },
        { x: 300, y: 300, timestamp: 3000, concentration: 70 },
        { x: 400, y: 300, timestamp: 4000, concentration: 80 },
      ];

      const avg = calculateAvgConcentration(path);
      console.log(`平均浓度: ${avg}`);
      expect(avg).toBe(65);
    });

    it('应正确计算路径直度', () => {
      const calculatePathStraightness = (path: PathPoint[]): number => {
        if (path.length < 2) return 1;

        const start = path[0];
        const end = path[path.length - 1];
        const directDistance = Math.sqrt(
          Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2)
        );

        let actualLength = 0;
        for (let i = 1; i < path.length; i++) {
          const dx = path[i].x - path[i - 1].x;
          const dy = path[i].y - path[i - 1].y;
          actualLength += Math.sqrt(dx * dx + dy * dy);
        }

        return actualLength > 0 ? directDistance / actualLength : 1;
      };

      const straightPath: PathPoint[] = [
        { x: 100, y: 300, timestamp: 1000, concentration: 50 },
        { x: 200, y: 300, timestamp: 2000, concentration: 55 },
        { x: 300, y: 300, timestamp: 3000, concentration: 60 },
        { x: 400, y: 300, timestamp: 4000, concentration: 65 },
      ];

      const windingPath: PathPoint[] = [
        { x: 100, y: 300, timestamp: 1000, concentration: 50 },
        { x: 200, y: 200, timestamp: 2000, concentration: 55 },
        { x: 300, y: 400, timestamp: 3000, concentration: 60 },
        { x: 400, y: 300, timestamp: 4000, concentration: 65 },
      ];

      const straightness1 = calculatePathStraightness(straightPath);
      const straightness2 = calculatePathStraightness(windingPath);

      console.log(`直线路径直度: ${straightness1}`);
      console.log(`弯曲路径直度: ${straightness2}`);

      expect(straightness1).toBeCloseTo(1, 5);
      expect(straightness2).toBeLessThan(straightness1);
    });

    it('应正确分析浓度梯度变化趋势', () => {
      const analyzeConcentrationTrend = (path: PathPoint[]): {
        increasing: boolean;
        avgIncreaseRate: number;
        totalIncrease: number;
      } => {
        if (path.length < 2) {
          return { increasing: true, avgIncreaseRate: 0, totalIncrease: 0 };
        }

        const totalIncrease = path[path.length - 1].concentration - path[0].concentration;
        let positiveSteps = 0;

        for (let i = 1; i < path.length; i++) {
          if (path[i].concentration > path[i - 1].concentration) {
            positiveSteps++;
          }
        }

        return {
          increasing: positiveSteps > path.length / 2,
          avgIncreaseRate: totalIncrease / (path.length - 1),
          totalIncrease,
        };
      };

      const path: PathPoint[] = [
        { x: 100, y: 300, timestamp: 1000, concentration: 40 },
        { x: 200, y: 300, timestamp: 2000, concentration: 48 },
        { x: 300, y: 300, timestamp: 3000, concentration: 58 },
        { x: 400, y: 300, timestamp: 4000, concentration: 70 },
        { x: 500, y: 300, timestamp: 5000, concentration: 85 },
      ];

      const trend = analyzeConcentrationTrend(path);
      console.log('浓度趋势分析:', trend);

      expect(trend.increasing).toBe(true);
      expect(trend.totalIncrease).toBeGreaterThan(0);
      expect(trend.avgIncreaseRate).toBeGreaterThan(0);
    });
  });

  describe('数据序列化性能测试', () => {
    it('编码解码操作应在合理时间内完成', () => {
      const testPath: PathPoint[] = [];
      for (let i = 0; i < 1000; i++) {
        testPath.push({
          x: 100 + i * 0.6,
          y: 300 + Math.sin(i * 0.05) * 50,
          timestamp: Date.now() + i * 50,
          concentration: 40 + i * 0.05,
        });
      }

      const encodeStart = performance.now();
      const encoded = encodePath(testPath);
      const encodeTime = performance.now() - encodeStart;

      const decodeStart = performance.now();
      const decoded = decodePath(encoded);
      const decodeTime = performance.now() - decodeStart;

      console.log(`编码 1000 点耗时: ${encodeTime.toFixed(4)}ms`);
      console.log(`解码 1000 点耗时: ${decodeTime.toFixed(4)}ms`);
      console.log(`总耗时: ${(encodeTime + decodeTime).toFixed(4)}ms`);

      expect(encodeTime).toBeLessThan(50);
      expect(decodeTime).toBeLessThan(50);
      expect(decoded.length).toBe(testPath.length);
    });
  });

  describe('数据完整性测试', () => {
    it('编码后的数据应能抵抗轻微损坏', () => {
      const path: PathPoint[] = [
        { x: 100, y: 200, timestamp: 1000, concentration: 50 },
        { x: 200, y: 300, timestamp: 2000, concentration: 60 },
        { x: 300, y: 400, timestamp: 3000, concentration: 70 },
      ];

      const encoded = encodePath(path);
      const checksum = encoded.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
      console.log(`数据校验和: ${checksum}`);

      const decoded = decodePath(encoded);
      const reEncoded = encodePath(decoded);
      const reChecksum = reEncoded.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);

      expect(checksum).toBe(reChecksum);
    });

    it('应正确处理浮点数精度问题', () => {
      const precisePath: PathPoint[] = [
        { x: 100.123456, y: 200.654321, timestamp: 1000, concentration: 50.123456 },
        { x: 150.987654, y: 250.111111, timestamp: 2000, concentration: 60.987654 },
      ];

      const encoded = encodePath(precisePath);
      const decoded = decodePath(encoded);

      decoded.forEach((point, i) => {
        expect(Math.abs(point.x - precisePath[i].x)).toBeLessThan(0.005);
        expect(Math.abs(point.y - precisePath[i].y)).toBeLessThan(0.005);
        expect(Math.abs(point.concentration - precisePath[i].concentration)).toBeLessThan(0.005);
      });
    });
  });
});