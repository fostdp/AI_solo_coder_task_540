import type { ConcentrationField, Obstacle } from '../../shared/types';

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const BOUNDARY_MARGIN = 50;

export const calculateConcentration = (
  x: number,
  y: number,
  field: ConcentrationField,
  enableExtrapolation: boolean = false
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
  
  const concentration = baseConcentration * boundaryFactor * extrapolationFactor;
  return Math.max(0, Math.min(100, concentration));
};

export const calculateConcentrationGradient = (
  x: number,
  y: number,
  field: ConcentrationField
): { dx: number; dy: number } => {
  const step = 5;
  const currentC = calculateConcentration(x, y, field);
  const rightC = calculateConcentration(x + step, y, field);
  const upC = calculateConcentration(x, y - step, field);
  
  return {
    dx: (rightC - currentC) / step,
    dy: (upC - currentC) / step,
  };
};

export const checkObstacleCollision = (
  x: number,
  y: number,
  radius: number,
  obstacles: Obstacle[]
): boolean => {
  for (const obstacle of obstacles) {
    if (obstacle.type === 'circle' && obstacle.radius) {
      const distance = Math.sqrt(
        Math.pow(x - obstacle.x, 2) + Math.pow(y - obstacle.y, 2)
      );
      if (distance <= radius + obstacle.radius) {
        return true;
      }
    } else if (obstacle.type === 'rectangle' && obstacle.width && obstacle.height) {
      const closestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.width));
      const closestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.height));
      const distance = Math.sqrt(
        Math.pow(x - closestX, 2) + Math.pow(y - closestY, 2)
      );
      if (distance <= radius) {
        return true;
      }
    }
  }
  return false;
};

export const checkOvuleReached = (
  x: number,
  y: number,
  ovuleX: number,
  ovuleY: number,
  threshold: number = 30
): boolean => {
  const distance = Math.sqrt(
    Math.pow(x - ovuleX, 2) + Math.pow(y - ovuleY, 2)
  );
  return distance < threshold;
};

export const calculateScore = (
  completed: boolean,
  timeUsed: number,
  timeLimit: number,
  avgConcentration: number,
  pathLength: number
): { score: number; accuracy: number; speed: number } => {
  const accuracy = avgConcentration;
  const speed = Math.max(0, Math.min(100, ((timeLimit - timeUsed) / timeLimit) * 100));
  
  let score = 0;
  if (completed) {
    score += 500;
    score += Math.round(speed * 5);
    score += Math.round(accuracy * 3);
  } else {
    score += Math.round(pathLength / 10);
    score += Math.round(accuracy * 2);
  }
  
  return { score, accuracy, speed };
};

export const calculatePathLength = (
  path: { x: number; y: number }[]
): number => {
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - path[i - 1].x;
    const dy = path[i].y - path[i - 1].y;
    length += Math.sqrt(dx * dx + dy * dy);
  }
  return length;
};
