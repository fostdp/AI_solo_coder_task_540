import { describe, it, expect } from 'vitest';
import type { PathPoint } from '../shared/types';

const PRECISION_MULTIPLIER = 1000;
const T_PRECISION = 10;

const zigZagEncode = (n: number): number => {
  return (n << 1) ^ (n >> 31);
};

const zigZagDecode = (n: number): number => {
  return (n >>> 1) ^ -(n & 1);
};

const encodeVarInt = (value: number): number[] => {
  const bytes: number[] = [];
  let n = value;
  
  while (true) {
    let byte = n & 0x7F;
    n >>>= 7;
    if (n !== 0) {
      byte |= 0x80;
    }
    bytes.push(byte);
    if (n === 0) break;
  }
  
  return bytes;
};

const decodeVarInt = (bytes: number[], offset: number): { value: number; newOffset: number } => {
  let result = 0;
  let shift = 0;
  let i = offset;
  
  while (i < bytes.length) {
    const byte = bytes[i];
    result |= (byte & 0x7F) << shift;
    i++;
    if ((byte & 0x80) === 0) break;
    shift += 7;
  }
  
  return { value: result, newOffset: i };
};

const encodeQuantizedPath = (path: PathPoint[]): string => {
  if (path.length === 0) return '';

  const allBytes: number[] = [];
  let prevX = 0;
  let prevY = 0;
  let prevT = 0;
  let prevC = 0;

  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const xInt = Math.round(p.x * PRECISION_MULTIPLIER);
    const yInt = Math.round(p.y * PRECISION_MULTIPLIER);
    const tInt = Math.round(p.timestamp / T_PRECISION);
    const cInt = Math.round(p.concentration * PRECISION_MULTIPLIER);

    const dx = zigZagEncode(xInt - prevX);
    const dy = zigZagEncode(yInt - prevY);
    const dt = zigZagEncode(tInt - prevT);
    const dc = zigZagEncode(cInt - prevC);

    allBytes.push(...encodeVarInt(dx));
    allBytes.push(...encodeVarInt(dy));
    allBytes.push(...encodeVarInt(dt));
    allBytes.push(...encodeVarInt(dc));

    prevX = xInt;
    prevY = yInt;
    prevT = tInt;
    prevC = cInt;
  }

  return btoa(String.fromCharCode(...allBytes));
};

const decodeQuantizedPath = (encodedData: string): PathPoint[] => {
  if (!encodedData) return [];

  try {
    const bytes = Uint8Array.from(atob(encodedData), c => c.charCodeAt(0));
    const path: PathPoint[] = [];
    let x = 0;
    let y = 0;
    let t = 0;
    let c = 0;
    let offset = 0;

    while (offset < bytes.length) {
      const dxResult = decodeVarInt(Array.from(bytes), offset);
      offset = dxResult.newOffset;
      x += zigZagDecode(dxResult.value);

      const dyResult = decodeVarInt(Array.from(bytes), offset);
      offset = dyResult.newOffset;
      y += zigZagDecode(dyResult.value);

      const dtResult = decodeVarInt(Array.from(bytes), offset);
      offset = dtResult.newOffset;
      t += zigZagDecode(dtResult.value);

      const dcResult = decodeVarInt(Array.from(bytes), offset);
      offset = dcResult.newOffset;
      c += zigZagDecode(dcResult.value);

      path.push({
        x: x / PRECISION_MULTIPLIER,
        y: y / PRECISION_MULTIPLIER,
        timestamp: t * T_PRECISION,
        concentration: c / PRECISION_MULTIPLIER,
      });
    }

    return path;
  } catch (error) {
    console.error('Error decoding path:', error);
    return [];
  }
};

describe('ZigZag Encoding', () => {
  it('should encode and decode positive numbers correctly', () => {
    expect(zigZagDecode(zigZagEncode(0))).toBe(0);
    expect(zigZagDecode(zigZagEncode(1))).toBe(1);
    expect(zigZagDecode(zigZagEncode(100))).toBe(100);
    expect(zigZagDecode(zigZagEncode(1000))).toBe(1000);
  });

  it('should encode and decode negative numbers correctly', () => {
    expect(zigZagDecode(zigZagEncode(-1))).toBe(-1);
    expect(zigZagDecode(zigZagEncode(-100))).toBe(-100);
    expect(zigZagDecode(zigZagEncode(-1000))).toBe(-1000);
  });
});

describe('VarInt Encoding', () => {
  it('should encode small numbers in one byte', () => {
    expect(encodeVarInt(0).length).toBe(1);
    expect(encodeVarInt(64).length).toBe(1);
    expect(encodeVarInt(127).length).toBe(1);
  });

  it('should encode and decode numbers correctly', () => {
    const testValues = [0, 1, 100, 1000, 10000, 100000];
    for (const value of testValues) {
      const encoded = encodeVarInt(value);
      const decoded = decodeVarInt(encoded, 0);
      expect(decoded.value).toBe(value);
    }
  });

  it('should encode and decode negative numbers correctly', () => {
    const testValues = [-1, -100, -1000, -10000];
    for (const value of testValues) {
      const encoded = encodeVarInt(value);
      const decoded = decodeVarInt(encoded, 0);
      expect(decoded.value).toBe(value);
    }
  });
});

describe('Quantized Path Encoding', () => {
  it('should handle empty path', () => {
    const encoded = encodeQuantizedPath([]);
    expect(encoded).toBe('');
    const decoded = decodeQuantizedPath(encoded);
    expect(decoded).toEqual([]);
  });

  it('should encode and decode single point correctly', () => {
    const path: PathPoint[] = [
      { x: 100.5, y: 200.3, timestamp: 100, concentration: 50.5 }
    ];
    const encoded = encodeQuantizedPath(path);
    const decoded = decodeQuantizedPath(encoded);
    
    expect(decoded.length).toBe(1);
    expect(Math.abs(decoded[0].x - path[0].x)).toBeLessThan(0.001);
    expect(Math.abs(decoded[0].y - path[0].y)).toBeLessThan(0.001);
    expect(Math.abs(decoded[0].timestamp - path[0].timestamp)).toBeLessThan(T_PRECISION);
    expect(Math.abs(decoded[0].concentration - path[0].concentration)).toBeLessThan(0.001);
  });

  it('should encode and decode multiple points correctly', () => {
    const path: PathPoint[] = [
      { x: 100.5, y: 200.3, timestamp: 100, concentration: 50.5 },
      { x: 105.2, y: 205.7, timestamp: 200, concentration: 55.2 },
      { x: 110.8, y: 210.1, timestamp: 300, concentration: 60.8 },
    ];
    const encoded = encodeQuantizedPath(path);
    const decoded = decodeQuantizedPath(encoded);
    
    expect(decoded.length).toBe(3);
    for (let i = 0; i < path.length; i++) {
      expect(Math.abs(decoded[i].x - path[i].x)).toBeLessThan(0.001);
      expect(Math.abs(decoded[i].y - path[i].y)).toBeLessThan(0.001);
      expect(Math.abs(decoded[i].timestamp - path[i].timestamp)).toBeLessThan(T_PRECISION);
      expect(Math.abs(decoded[i].concentration - path[i].concentration)).toBeLessThan(0.001);
    }
  });

  it('should achieve significant compression ratio', () => {
    const path: PathPoint[] = [];
    for (let i = 0; i < 100; i++) {
      path.push({
        x: 100 + i * 2.5,
        y: 200 + i * 1.5,
        timestamp: i * 50,
        concentration: 50 + i * 0.5,
      });
    }

    const originalJson = JSON.stringify(path);
    const encoded = encodeQuantizedPath(path);
    
    const ratio = originalJson.length / encoded.length;
    console.log(`Original: ${originalJson.length} bytes, Encoded: ${encoded.length} bytes, Ratio: ${ratio.toFixed(2)}x`);
    
    expect(ratio).toBeGreaterThan(5);
  });

  it('should preserve precision within acceptable bounds', () => {
    const path: PathPoint[] = [];
    for (let i = 0; i < 50; i++) {
      path.push({
        x: 100.123456 + i * 2.123456,
        y: 200.654321 + i * 1.654321,
        timestamp: i * 50.123,
        concentration: 50.987654 + i * 0.987654,
      });
    }

    const encoded = encodeQuantizedPath(path);
    const decoded = decodeQuantizedPath(encoded);

    for (let i = 0; i < path.length; i++) {
      expect(Math.abs(decoded[i].x - path[i].x)).toBeLessThan(0.001);
      expect(Math.abs(decoded[i].y - path[i].y)).toBeLessThan(0.001);
      expect(Math.abs(decoded[i].timestamp - path[i].timestamp)).toBeLessThanOrEqual(T_PRECISION);
      expect(Math.abs(decoded[i].concentration - path[i].concentration)).toBeLessThan(0.001);
    }
  });
});

describe('Dirty Rect Math', () => {
  interface DirtyRect {
    x: number;
    y: number;
    width: number;
    height: number;
  }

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
      width: Math.min(800, maxX - minX),
      height: Math.min(600, maxY - minY),
    };
  };

  it('should merge single rect correctly', () => {
    const rect: DirtyRect = { x: 10, y: 20, width: 30, height: 40 };
    const merged = mergeDirtyRects([rect]);
    expect(merged).toEqual(rect);
  });

  it('should merge multiple rects correctly', () => {
    const rects: DirtyRect[] = [
      { x: 10, y: 20, width: 30, height: 40 },
      { x: 50, y: 60, width: 30, height: 40 },
    ];
    const merged = mergeDirtyRects(rects);
    expect(merged).toEqual({
      x: 10,
      y: 20,
      width: 70,
      height: 80,
    });
  });

  it('should handle empty rects array', () => {
    expect(mergeDirtyRects([])).toBeNull();
  });
});
