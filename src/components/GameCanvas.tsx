import { useEffect, useRef, useMemo, useCallback } from 'react';
import type { LevelConfig, PathPoint } from '../../shared/types';
import { calculateConcentration } from '../utils/gameUtils';

interface GameCanvasProps {
  level: LevelConfig;
  pollenPosition: { x: number; y: number };
  path: PathPoint[];
  showConcentration?: boolean;
}

interface DirtyRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const POLLEN_RADIUS = 25;
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

const mergeDirtyRects = (rects: DirtyRect[]): DirtyRect | null => {
  if (rects.length === 0) return null;
  if (rects.length === 1) return rects[0];

  let minX = Infinity, minY = Infinity;
  let maxX = -Infinity, maxY = -Infinity;

  for (const rect of rects) {
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
  }

  return {
    x: Math.max(0, minX),
    y: Math.max(0, minY),
    width: Math.min(CANVAS_WIDTH, maxX - minX),
    height: Math.min(CANVAS_HEIGHT, maxY - minY),
  };
};

const expandRect = (rect: DirtyRect, padding: number): DirtyRect => ({
  x: Math.max(0, rect.x - padding),
  y: Math.max(0, rect.y - padding),
  width: Math.min(CANVAS_WIDTH, rect.width + padding * 2),
  height: Math.min(CANVAS_HEIGHT, rect.height + padding * 2),
});

export const GameCanvas = ({
  level,
  pollenPosition,
  path,
  showConcentration = true,
}: GameCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pathCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastPathLengthRef = useRef(0);
  const lastPollenPositionRef = useRef<{ x: number; y: number } | null>(null);
  const isFirstRenderRef = useRef(true);
  const bgCacheValidRef = useRef(false);
  const animationFrameRef = useRef<number | null>(null);
  const pendingRenderRef = useRef(false);

  const backgroundElements = useMemo(() => {
    const particles: { x: number; y: number; size: number }[] = [];
    for (let i = 0; i < 50; i++) {
      particles.push({
        x: Math.random() * 800,
        y: Math.random() * 600,
        size: Math.random() * 3 + 1,
      });
    }
    return { particles };
  }, []);

  const drawPathSegment = useCallback((
    ctx: CanvasRenderingContext2D,
    from: PathPoint,
    to: PathPoint,
    withGlow: boolean = true
  ) => {
    if (withGlow) {
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.strokeStyle = 'rgba(129, 199, 132, 0.3)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = '#81C784';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }, []);

  const drawPollen = useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    concentration: number
  ) => {
    const pollenGlow = ctx.createRadialGradient(x, y, 0, x, y, 25);
    pollenGlow.addColorStop(0, 'rgba(76, 175, 80, 0.5)');
    pollenGlow.addColorStop(1, 'rgba(76, 175, 80, 0)');
    ctx.beginPath();
    ctx.arc(x, y, 25, 0, Math.PI * 2);
    ctx.fillStyle = pollenGlow;
    ctx.fill();

    const pollenGradient = ctx.createRadialGradient(x - 3, y - 3, 0, x, y, 12);
    pollenGradient.addColorStop(0, '#A5D6A7');
    pollenGradient.addColorStop(0.5, '#4CAF50');
    pollenGradient.addColorStop(1, '#2E7D32');
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fillStyle = pollenGradient;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x - 3, y - 3, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px Arial';
    ctx.fillText(`浓度: ${concentration.toFixed(1)}%`, x + 18, y - 5);
  }, []);

  const renderBackground = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#2D1B0E';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    if (showConcentration) {
      const gradient = ctx.createRadialGradient(
        level.concentrationField.centerX,
        level.concentrationField.centerY,
        0,
        level.concentrationField.centerX,
        level.concentrationField.centerY,
        400
      );
      gradient.addColorStop(0, 'rgba(255, 182, 193, 0.4)');
      gradient.addColorStop(0.3, 'rgba(255, 182, 193, 0.25)');
      gradient.addColorStop(0.6, 'rgba(255, 182, 193, 0.1)');
      gradient.addColorStop(1, 'rgba(255, 182, 193, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    for (const particle of backgroundElements.particles) {
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(139, 69, 19, 0.3)';
      ctx.fill();
    }

    for (const obstacle of level.obstacles) {
      if (obstacle.type === 'circle' && obstacle.radius) {
        const gradient = ctx.createRadialGradient(
          obstacle.x,
          obstacle.y,
          0,
          obstacle.x,
          obstacle.y,
          obstacle.radius
        );
        gradient.addColorStop(0, '#5D4037');
        gradient.addColorStop(1, '#3E2723');
        ctx.beginPath();
        ctx.arc(obstacle.x, obstacle.y, obstacle.radius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.strokeStyle = '#8D6E63';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    const ovuleX = level.ovulePosition.x;
    const ovuleY = level.ovulePosition.y;

    const ovuleGlow = ctx.createRadialGradient(ovuleX, ovuleY, 0, ovuleX, ovuleY, 45);
    ovuleGlow.addColorStop(0, 'rgba(233, 30, 99, 0.6)');
    ovuleGlow.addColorStop(0.5, 'rgba(233, 30, 99, 0.2)');
    ovuleGlow.addColorStop(1, 'rgba(233, 30, 99, 0)');
    ctx.beginPath();
    ctx.arc(ovuleX, ovuleY, 45, 0, Math.PI * 2);
    ctx.fillStyle = ovuleGlow;
    ctx.fill();

    const ovuleGradient = ctx.createRadialGradient(ovuleX - 5, ovuleY - 5, 0, ovuleX, ovuleY, 25);
    ovuleGradient.addColorStop(0, '#FF80AB');
    ovuleGradient.addColorStop(0.5, '#E91E63');
    ovuleGradient.addColorStop(1, '#AD1457');
    ctx.beginPath();
    ctx.arc(ovuleX, ovuleY, 25, 0, Math.PI * 2);
    ctx.fillStyle = ovuleGradient;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ovuleX - 5, ovuleY - 5, 8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fill();
  }, [level, showConcentration, backgroundElements]);

  useEffect(() => {
    if (!bgCanvasRef.current) {
      bgCanvasRef.current = document.createElement('canvas');
      bgCanvasRef.current.width = CANVAS_WIDTH;
      bgCanvasRef.current.height = CANVAS_HEIGHT;
    }

    if (!pathCanvasRef.current) {
      pathCanvasRef.current = document.createElement('canvas');
      pathCanvasRef.current.width = CANVAS_WIDTH;
      pathCanvasRef.current.height = CANVAS_HEIGHT;
    }

    if (!compositeCanvasRef.current) {
      compositeCanvasRef.current = document.createElement('canvas');
      compositeCanvasRef.current.width = CANVAS_WIDTH;
      compositeCanvasRef.current.height = CANVAS_HEIGHT;
    }

    const bgCanvas = bgCanvasRef.current;
    const bgCtx = bgCanvas.getContext('2d');
    if (!bgCtx) return;

    if (!bgCacheValidRef.current) {
      renderBackground(bgCtx);
      bgCacheValidRef.current = true;
    }

    lastPathLengthRef.current = 0;
    lastPollenPositionRef.current = null;
    isFirstRenderRef.current = true;

    const pathCanvas = pathCanvasRef.current;
    const pathCtx = pathCanvas.getContext('2d');
    if (pathCtx) {
      pathCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
  }, [level, renderBackground]);

  const renderIncremental = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bgCanvasRef.current || !pathCanvasRef.current || !compositeCanvasRef.current) return;

    const ctx = canvas.getContext('2d');
    const pathCtx = pathCanvasRef.current.getContext('2d');
    const compositeCtx = compositeCanvasRef.current.getContext('2d');
    if (!ctx || !pathCtx || !compositeCtx) return;

    const pollenX = pollenPosition.x;
    const pollenY = pollenPosition.y;
    const dirtyRects: DirtyRect[] = [];

    const pathLengthChanged = path.length !== lastPathLengthRef.current;
    const positionChanged = !lastPollenPositionRef.current ||
      Math.abs(pollenX - lastPollenPositionRef.current.x) > 0.1 ||
      Math.abs(pollenY - lastPollenPositionRef.current.y) > 0.1;

    const needFullPathRedraw = path.length === 0 ||
      isFirstRenderRef.current ||
      path.length < lastPathLengthRef.current;

    if (needFullPathRedraw) {
      pathCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      if (path.length > 1) {
        pathCtx.beginPath();
        pathCtx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i < path.length; i++) {
          pathCtx.lineTo(path[i].x, path[i].y);
        }
        pathCtx.strokeStyle = 'rgba(129, 199, 132, 0.3)';
        pathCtx.lineWidth = 8;
        pathCtx.lineCap = 'round';
        pathCtx.lineJoin = 'round';
        pathCtx.stroke();

        pathCtx.beginPath();
        pathCtx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i < path.length; i++) {
          pathCtx.lineTo(path[i].x, path[i].y);
        }
        pathCtx.strokeStyle = '#81C784';
        pathCtx.lineWidth = 4;
        pathCtx.stroke();
      }

      isFirstRenderRef.current = false;
      dirtyRects.push({ x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT });
    } else if (pathLengthChanged && path.length >= 2) {
      const startIndex = Math.max(1, lastPathLengthRef.current);
      for (let i = startIndex; i < path.length; i++) {
        const prevPoint = path[i - 1];
        const currPoint = path[i];
        drawPathSegment(pathCtx, prevPoint, currPoint);

        const minX = Math.min(prevPoint.x, currPoint.x) - 10;
        const minY = Math.min(prevPoint.y, currPoint.y) - 10;
        const maxX = Math.max(prevPoint.x, currPoint.x) + 10;
        const maxY = Math.max(prevPoint.y, currPoint.y) + 10;
        dirtyRects.push({
          x: Math.max(0, minX),
          y: Math.max(0, minY),
          width: Math.min(CANVAS_WIDTH, maxX - minX),
          height: Math.min(CANVAS_HEIGHT, maxY - minY),
        });
      }
    }

    if (positionChanged && lastPollenPositionRef.current) {
      const lastX = lastPollenPositionRef.current.x;
      const lastY = lastPollenPositionRef.current.y;

      dirtyRects.push(expandRect({
        x: lastX - POLLEN_RADIUS,
        y: lastY - POLLEN_RADIUS,
        width: POLLEN_RADIUS * 2,
        height: POLLEN_RADIUS * 2,
      }, 10));
    }

    dirtyRects.push(expandRect({
      x: pollenX - POLLEN_RADIUS,
      y: pollenY - POLLEN_RADIUS,
      width: POLLEN_RADIUS * 2,
      height: POLLEN_RADIUS * 2,
    }, 10));

    const dirtyRect = mergeDirtyRects(dirtyRects);

    if (dirtyRect && dirtyRect.width > 0 && dirtyRect.height > 0) {
      compositeCtx.clearRect(dirtyRect.x, dirtyRect.y, dirtyRect.width, dirtyRect.height);

      compositeCtx.drawImage(
        bgCanvasRef.current,
        dirtyRect.x, dirtyRect.y, dirtyRect.width, dirtyRect.height,
        dirtyRect.x, dirtyRect.y, dirtyRect.width, dirtyRect.height
      );

      compositeCtx.drawImage(
        pathCanvasRef.current,
        dirtyRect.x, dirtyRect.y, dirtyRect.width, dirtyRect.height,
        dirtyRect.x, dirtyRect.y, dirtyRect.width, dirtyRect.height
      );

      if (dirtyRect.x <= pollenX && pollenX <= dirtyRect.x + dirtyRect.width &&
          dirtyRect.y <= pollenY && pollenY <= dirtyRect.y + dirtyRect.height) {
        const concentration = calculateConcentration(pollenX, pollenY, level.concentrationField);
        drawPollen(compositeCtx, pollenX, pollenY, concentration);
      }

      ctx.drawImage(
        compositeCanvasRef.current,
        dirtyRect.x, dirtyRect.y, dirtyRect.width, dirtyRect.height,
        dirtyRect.x, dirtyRect.y, dirtyRect.width, dirtyRect.height
      );
    } else if (isFirstRenderRef.current || path.length === 0) {
      compositeCtx.drawImage(bgCanvasRef.current, 0, 0);
      compositeCtx.drawImage(pathCanvasRef.current, 0, 0);
      const concentration = calculateConcentration(pollenX, pollenY, level.concentrationField);
      drawPollen(compositeCtx, pollenX, pollenY, concentration);
      ctx.drawImage(compositeCanvasRef.current, 0, 0);
    }

    lastPathLengthRef.current = path.length;
    lastPollenPositionRef.current = { x: pollenX, y: pollenY };
    pendingRenderRef.current = false;
  }, [level, pollenPosition, path, drawPathSegment, drawPollen]);

  useEffect(() => {
    if (!pendingRenderRef.current) {
      pendingRenderRef.current = true;
      animationFrameRef.current = requestAnimationFrame(renderIncremental);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [renderIncremental]);

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
      className="rounded-xl shadow-2xl border-4 border-amber-900"
    />
  );
};
