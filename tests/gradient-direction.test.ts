import { describe, it, expect } from 'vitest';
import type { ConcentrationField } from '../shared/types';

describe('梯度方向偏差算法测试', () => {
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

  const calculateGradient = (x: number, y: number, field: ConcentrationField) => {
    const step = 5;
    const currentC = calculateConcentration(x, y, field);
    const rightC = calculateConcentration(x + step, y, field);
    const leftC = calculateConcentration(x - step, y, field);
    const upC = calculateConcentration(x, y - step, field);
    const downC = calculateConcentration(x, y + step, field);

    return {
      dx: (rightC - leftC) / (2 * step),
      dy: (upC - downC) / (2 * step),
    };
  };

  const getDirectionFromGradient = (dx: number, dy: number) => {
    const angle = Math.atan2(dy, dx);
    return (angle * 180) / Math.PI;
  };

  const getIdealDirection = (x: number, y: number, targetX: number, targetY: number) => {
    const angle = Math.atan2(targetY - y, targetX - x);
    return (angle * 180) / Math.PI;
  };

  const normalizeAngle = (angle: number): number => {
    while (angle > 180) angle -= 360;
    while (angle < -180) angle += 360;
    return angle;
  };

  describe('梯度方向计算准确性', () => {
    it('梯度方向应指向浓度增加方向（与理想方向趋势一致', () => {
      const testPoints = [
        { x: 100, y: 300, desc: '起始点正左方' },
        { x: 400, y: 300, desc: '中间点' },
      ];

      const deviations: number[] = [];

      testPoints.forEach(({ x, y, desc }) => {
        const gradient = calculateGradient(x, y, testField);
        const gradientDirection = getDirectionFromGradient(gradient.dx, gradient.dy);
        const idealDirection = getIdealDirection(x, y, testField.centerX, testField.centerY);
        const deviation = Math.abs(normalizeAngle(gradientDirection - idealDirection));
        deviations.push(deviation);

        console.log(`${desc} (${x}, ${y}):`);
        console.log(`  梯度方向: ${gradientDirection.toFixed(2)}°`);
        console.log(`  理想方向: ${idealDirection.toFixed(2)}°`);
        console.log(`  方向偏差: ${deviation.toFixed(2)}°`);

        expect(deviation).toBeLessThan(10);
      });

      const avgDeviation = deviations.reduce((a, b) => a + b, 0) / deviations.length;
      console.log(`\n平均方向偏差: ${avgDeviation.toFixed(2)}°`);
      expect(avgDeviation).toBeLessThan(10);
    });

    it('接近胚珠时梯度方向应保持准确', () => {
      const distances = [50, 30, 20, 10, 5];
      const deviations: number[] = [];

      distances.forEach((d) => {
        const x = testField.centerX - d;
        const y = testField.centerY;
        const gradient = calculateGradient(x, y, testField);
        const gradientDirection = getDirectionFromGradient(gradient.dx, gradient.dy);
        const idealDirection = getIdealDirection(x, y, testField.centerX, testField.centerY);
        const deviation = Math.abs(normalizeAngle(gradientDirection - idealDirection));
        deviations.push(deviation);

        console.log(`距离胚珠 ${d}px:`);
        console.log(`  梯度方向: ${gradientDirection.toFixed(2)}°`);
        console.log(`  理想方向: ${idealDirection.toFixed(2)}°`);
        console.log(`  方向偏差: ${deviation.toFixed(2)}°`);

        expect(deviation).toBeLessThan(10);
      });
    });

    it('梯度方向应连续变化，无突变', () => {
      let prevDirection: number | null = null;
      const directionChanges: number[] = [];

      for (let x = 100; x <= 650; x += 10) {
        const gradient = calculateGradient(x, 300, testField);
        const direction = getDirectionFromGradient(gradient.dx, gradient.dy);

        if (prevDirection !== null) {
          const change = Math.abs(normalizeAngle(direction - prevDirection));
          directionChanges.push(change);
          expect(change).toBeLessThan(5);
        }

        prevDirection = direction;
      }

      const maxChange = Math.max(...directionChanges);
      const avgChange = directionChanges.reduce((a, b) => a + b, 0) / directionChanges.length;

      console.log(`最大方向变化: ${maxChange.toFixed(4)}°`);
      console.log(`平均方向变化: ${avgChange.toFixed(4)}°`);
    });
  });

  describe('梯度幅度特性', () => {
    it('梯度幅度应随距离增加而减小', () => {
      const magnitudes: { distance: number; magnitude: number }[] = [];

      for (let d = 50; d <= 500; d += 50) {
        const x = testField.centerX - d;
        const y = testField.centerY;
        const gradient = calculateGradient(x, y, testField);
        const magnitude = Math.sqrt(gradient.dx * gradient.dx + gradient.dy * gradient.dy);
        magnitudes.push({ distance: d, magnitude });
      }

      console.log('距离-梯度幅度关系:');
      magnitudes.forEach(({ distance, magnitude }) => {
        console.log(`  ${distance}px: ${magnitude.toFixed(6)}`);
      });

      for (let i = 1; i < magnitudes.length; i++) {
        expect(magnitudes[i].magnitude).toBeLessThan(magnitudes[i - 1].magnitude);
      }
    });

    it('梯度幅度变化率应符合高斯函数的导数特性', () => {
      const magnitudes: number[] = [];
      const distances: number[] = [];

      for (let d = 50; d <= 300; d += 50) {
        const x = testField.centerX - d;
        const y = testField.centerY;
        const gradient = calculateGradient(x, y, testField);
        magnitudes.push(Math.sqrt(gradient.dx * gradient.dx + gradient.dy * gradient.dy));
        distances.push(d);
      }

      const decayRatios = [];
      for (let i = 1; i < magnitudes.length; i++) {
        decayRatios.push(magnitudes[i] / magnitudes[i - 1]);
      }

      console.log('梯度幅度衰减比率:', decayRatios.map(r => r.toFixed(4)));

      const ratioStdDev = Math.sqrt(
        decayRatios.reduce((acc, r) => acc + Math.pow(r - decayRatios[0], 2), 0) / decayRatios.length
      );

      console.log(`衰减比率标准差: ${ratioStdDev.toFixed(6)}`);
      expect(ratioStdDev).toBeLessThan(0.1);
    });
  });

  describe('方向决策算法测试', () => {
    const getPossibleDirections = () => {
      return [
        { dx: 1, dy: 0, name: '右' },
        { dx: 1, dy: -1, name: '右上' },
        { dx: 0, dy: -1, name: '上' },
        { dx: -1, dy: -1, name: '左上' },
        { dx: -1, dy: 0, name: '左' },
        { dx: -1, dy: 1, name: '左下' },
        { dx: 0, dy: 1, name: '下' },
        { dx: 1, dy: 1, name: '右下' },
      ];
    };

    const chooseBestDirection = (x: number, y: number, field: ConcentrationField) => {
      const directions = getPossibleDirections();
      const stepSize = 10;
      let bestDirection = directions[0];
      let bestConcentration = -Infinity;

      directions.forEach((dir) => {
        const newX = x + dir.dx * stepSize;
        const newY = y + dir.dy * stepSize;
        const concentration = calculateConcentration(newX, newY, field);

        if (concentration > bestConcentration) {
          bestConcentration = concentration;
          bestDirection = dir;
        }
      });

      return bestDirection;
    };

    it('方向选择应倾向于指向胚珠的方向', () => {
      const testCases = [
        { x: 100, y: 300, expectedDirs: ['右', '右上', '右下'] },
        { x: 400, y: 150, expectedDirs: ['右', '右下', '下'] },
        { x: 400, y: 450, expectedDirs: ['右', '右上', '上'] },
        { x: 600, y: 200, expectedDirs: ['右', '右下', '下'] },
      ];

      testCases.forEach(({ x, y, expectedDirs }) => {
        const bestDir = chooseBestDirection(x, y, testField);
        console.log(`位置 (${x}, ${y}) 最佳方向: ${bestDir.name}`);
        expect(expectedDirs).toContain(bestDir.name);
      });
    });

    it('连续方向选择应形成平滑路径', () => {
      let currentX = 100;
      let currentY = 300;
      const path: { x: number; y: number; dir: string }[] = [];
      let prevAngle: number | null = null;
      const angleChanges: number[] = [];

      for (let i = 0; i < 30; i++) {
        const bestDir = chooseBestDirection(currentX, currentY, testField);
        const currentAngle = Math.atan2(bestDir.dy, bestDir.dx);

        if (prevAngle !== null) {
          let angleChange = Math.abs(currentAngle - prevAngle);
          if (angleChange > Math.PI) angleChange = 2 * Math.PI - angleChange;
          angleChanges.push((angleChange * 180) / Math.PI);
        }

        path.push({ x: currentX, y: currentY, dir: bestDir.name });
        currentX += bestDir.dx * 10;
        currentY += bestDir.dy * 10;
        prevAngle = currentAngle;
      }

      console.log('生成的路径方向序列:', path.map((p, i) => `Step ${i}: ${p.dir} (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`).slice(0, 10));

      if (angleChanges.length > 0) {
        const maxAngleChange = Math.max(...angleChanges);
        const avgAngleChange = angleChanges.reduce((a, b) => a + b, 0) / angleChanges.length;
        console.log(`最大方向变化: ${maxAngleChange.toFixed(2)}°`);
        console.log(`平均方向变化: ${avgAngleChange.toFixed(2)}°`);
        expect(maxAngleChange).toBeLessThan(90);
      }

      expect(currentX).toBeGreaterThan(100);
    });

    it('方向选择算法应具有确定性', () => {
      const x = 400, y = 300;
      const results = Array(100)
        .fill(null)
        .map(() => chooseBestDirection(x, y, testField).name);
      const uniqueResults = new Set(results);

      expect(uniqueResults.size).toBe(1);
    });
  });

  describe('噪声鲁棒性测试', () => {
    it('小幅度位置扰动不应导致方向突变', () => {
      const baseX = 400;
      const baseY = 300;
      const baseGradient = calculateGradient(baseX, baseY, testField);
      const baseDirection = getDirectionFromGradient(baseGradient.dx, baseGradient.dy);

      const perturbations = [-2, -1, 0, 1, 2];
      const directionDeviations: number[] = [];

      perturbations.forEach((dx) => {
        perturbations.forEach((dy) => {
          if (dx === 0 && dy === 0) return;
          const gradient = calculateGradient(baseX + dx, baseY + dy, testField);
          const direction = getDirectionFromGradient(gradient.dx, gradient.dy);
          const deviation = Math.abs(normalizeAngle(direction - baseDirection));
          directionDeviations.push(deviation);
        });
      });

      const maxDeviation = Math.max(...directionDeviations);
      console.log(`最大方向偏差（±2px扰动）: ${maxDeviation.toFixed(4)}°`);
      expect(maxDeviation).toBeLessThan(5);
    });
  });
});