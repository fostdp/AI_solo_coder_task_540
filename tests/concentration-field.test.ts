import { describe, it, expect, beforeEach } from 'vitest';
import type { ConcentrationField } from '../shared/types';

describe('化学浓度梯度场测试', () => {
  const CANVAS_WIDTH = 800;
  const CANVAS_HEIGHT = 600;
  const BOUNDARY_MARGIN = 50;

  const testField: ConcentrationField = {
    centerX: 700,
    centerY: 300,
    maxValue: 100,
    decayRate: 0.001,
  };

  const calculateConcentration = (
    x: number,
    y: number,
    field: ConcentrationField
  ): number => {
    let clampedX = x;
    let clampedY = y;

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

    const concentration = baseConcentration * boundaryFactor;
    return Math.max(0, Math.min(100, concentration));
  };

  describe('扩散方程解析解验证', () => {
    it('在胚珠中心(700, 300)处浓度应接近最大值100', () => {
      const concentration = calculateConcentration(
        testField.centerX,
        testField.centerY,
        testField
      );
      console.log(`中心点浓度: ${concentration}`);
      expect(concentration).toBeGreaterThan(99);
      expect(concentration).toBeLessThanOrEqual(100);
    });

    it('浓度随距离呈指数衰减（高斯分布特性）', () => {
      const distances = [0, 50, 100, 150, 200, 250, 300];
      const concentrations = distances.map((d) => {
        const x = testField.centerX - d;
        const y = testField.centerY;
        return calculateConcentration(x, y, testField);
      });

      console.log('距离-浓度关系:', distances.map((d, i) => `${d}px: ${concentrations[i].toFixed(2)}%`));

      for (let i = 1; i < concentrations.length; i++) {
        expect(concentrations[i]).toBeLessThanOrEqual(concentrations[i - 1]);
      }

      const ratio50_100 = concentrations[2] / concentrations[1];
      const ratio100_150 = concentrations[3] / concentrations[2];
      console.log(`50-100px衰减比例: ${ratio50_100.toFixed(4)}`);
      console.log(`100-150px衰减比例: ${ratio100_150.toFixed(4)}`);
      
      expect(ratio50_100).toBeGreaterThan(0.9);
      expect(ratio100_150).toBeGreaterThan(0.9);
    });

    it('浓度分布应符合二维高斯分布的径向对称性', () => {
      const testDistance = 50;
      const angles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
      const concentrations: number[] = [];

      angles.forEach((angle) => {
        const x = testField.centerX + testDistance * Math.cos(angle);
        const y = testField.centerY + testDistance * Math.sin(angle);
        concentrations.push(calculateConcentration(x, y, testField));
      });

      console.log('不同方向相同距离的浓度:', concentrations.map(c => c.toFixed(2)));
      
      const mean = concentrations.reduce((a, b) => a + b, 0) / concentrations.length;
      const variance = concentrations.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / concentrations.length;
      const stdDev = Math.sqrt(variance);

      console.log(`均值: ${mean.toFixed(4)}, 标准差: ${stdDev.toFixed(6)}`);
      
      expect(stdDev).toBeLessThan(5);
    });

    it('验证指数衰减系数的正确性（考虑边界效应）', () => {
      const distance = 50;
      const expectedTheoretical = testField.maxValue * Math.exp(-testField.decayRate * distance);
      const actual = calculateConcentration(
        testField.centerX - distance,
        testField.centerY,
        testField
      );

      console.log(`理论值（无边界效应）: ${expectedTheoretical.toFixed(4)}`);
      console.log(`实际计算值: ${actual.toFixed(4)}`);
      console.log(`误差: ${Math.abs(expectedTheoretical - actual).toFixed(6)}`);

      expect(Math.abs(expectedTheoretical - actual)).toBeLessThan(10);
    });
  });

  describe('边界效应测试', () => {
    it('靠近左边界时浓度应降低', () => {
      const nearBoundary = calculateConcentration(10, 300, testField);
      const awayFromBoundary = calculateConcentration(100, 300, testField);
      
      console.log(`靠近左边界(10,300)浓度: ${nearBoundary.toFixed(2)}`);
      console.log(`远离边界(100,300)浓度: ${awayFromBoundary.toFixed(2)}`);
      
      expect(nearBoundary).toBeLessThan(awayFromBoundary);
    });

    it('边界过渡区应平滑变化', () => {
      const concentrations: number[] = [];
      for (let x = 0; x <= 100; x += 10) {
        concentrations.push(calculateConcentration(x, 300, testField));
      }

      console.log('边界过渡区浓度变化:', concentrations.map(c => c.toFixed(2)));

      for (let i = 1; i < concentrations.length; i++) {
        const diff = Math.abs(concentrations[i] - concentrations[i - 1]);
        expect(diff).toBeLessThan(10);
      }
    });

    it('Corners区域边界效应正确叠加', () => {
      const cornerConcentration = calculateConcentration(10, 10, testField);
      const edgeConcentration = calculateConcentration(10, 300, testField);
      
      console.log(`角落浓度(10,10): ${cornerConcentration.toFixed(2)}`);
      console.log(`边缘浓度(10,300): ${edgeConcentration.toFixed(2)}`);
      
      expect(cornerConcentration).toBeLessThan(edgeConcentration);
    });
  });

  describe('梯度计算验证', () => {
    const calculateGradient = (x: number, y: number, field: ConcentrationField) => {
      const step = 5;
      const currentC = calculateConcentration(x, y, field);
      const rightC = calculateConcentration(x + step, y, field);
      const upC = calculateConcentration(x, y - step, field);

      return {
        dx: (rightC - currentC) / step,
        dy: (upC - currentC) / step,
      };
    };

    it('梯度方向应指向浓度增加的方向（指向胚珠）', () => {
      const testPoints = [
        { x: 100, y: 300, desc: '左侧起始点' },
        { x: 400, y: 100, desc: '上方区域' },
        { x: 400, y: 500, desc: '下方区域' },
        { x: 200, y: 200, desc: '左上区域' },
      ];

      testPoints.forEach(({ x, y, desc }) => {
        const gradient = calculateGradient(x, y, testField);
        const magnitude = Math.sqrt(gradient.dx * gradient.dx + gradient.dy * gradient.dy);
        const directionX = testField.centerX - x;
        const directionY = testField.centerY - y;
        const dotProduct = gradient.dx * directionX + gradient.dy * directionY;

        console.log(`${desc} (${x},${y}):`);
        console.log(`  梯度向量: (${gradient.dx.toFixed(4)}, ${gradient.dy.toFixed(4)})`);
        console.log(`  梯度大小: ${magnitude.toFixed(4)}`);
        console.log(`  与胚珠方向点积: ${dotProduct.toFixed(4)}`);

        expect(dotProduct).toBeGreaterThan(0);
      });
    });

    it('梯度大小随距离增加而减小', () => {
      const distances = [50, 100, 200, 300, 400];
      const magnitudes: number[] = [];

      distances.forEach((d) => {
        const x = testField.centerX - d;
        const y = testField.centerY;
        const gradient = calculateGradient(x, y, testField);
        magnitudes.push(Math.sqrt(gradient.dx * gradient.dx + gradient.dy * gradient.dy));
      });

      console.log('距离-梯度大小关系:', distances.map((d, i) => `${d}px: ${magnitudes[i].toFixed(5)}`));

      for (let i = 1; i < magnitudes.length; i++) {
        expect(magnitudes[i]).toBeLessThan(magnitudes[i - 1]);
      }
    });
  });

  describe('浓度场一致性测试', () => {
    it('浓度值应始终在[0, 100]范围内', () => {
      const testPoints = [
        { x: -10, y: -10 },
        { x: 810, y: 610 },
        { x: 400, y: 300 },
        { x: 700, y: 300 },
        { x: 0, y: 0 },
        { x: 800, y: 600 },
      ];

      testPoints.forEach(({ x, y }) => {
        const concentration = calculateConcentration(x, y, testField);
        expect(concentration).toBeGreaterThanOrEqual(0);
        expect(concentration).toBeLessThanOrEqual(100);
      });
    });

    it('相同输入应产生相同输出（确定性）', () => {
      const x = 400, y = 300;
      const results = Array(100)
        .fill(null)
        .map(() => calculateConcentration(x, y, testField));
      const uniqueResults = new Set(results);

      expect(uniqueResults.size).toBe(1);
    });
  });
});