import { Router } from 'express';
import { getDb } from '../db';
import type { GameRecord, PathPoint } from '../../shared/types';

const router = Router();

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
        concentration: c / PRECISION_MULTIPLIER
      });
    }

    return path;
  } catch (error) {
    console.error('Error decoding path:', error);
    return [];
  }
};

const getEncodingStats = (path: PathPoint[]): { originalSize: number; compressedSize: number; ratio: number } => {
  const original = JSON.stringify(path);
  const compressed = encodeQuantizedPath(path);
  return {
    originalSize: original.length,
    compressedSize: compressed.length,
    ratio: original.length / compressed.length
  };
};

router.get('/', async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const level = req.query.level ? Number(req.query.level) : null;
    
    let query = 'SELECT * FROM game_records';
    const params: any[] = [];
    
    if (level !== null) {
      query += ' WHERE level = ?';
      params.push(level);
    }
    
    query += ' ORDER BY score DESC LIMIT ?';
    params.push(limit);
    
    const db = getDb();
    const rows = await db.all(query, ...params);
    
    const records: GameRecord[] = rows.map((row: any) => ({
      id: row.id,
      playerName: row.player_name,
      level: row.level,
      score: row.score,
      accuracy: row.accuracy,
      speed: row.speed,
      timeUsed: row.time_used,
      completed: Boolean(row.completed),
      path: decodeQuantizedPath(row.path_data),
      createdAt: row.created_at
    }));
    
    res.json({ records, total: records.length });
  } catch (error) {
    console.error('Error fetching records:', error);
    res.status(500).json({ error: 'Failed to fetch records' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const row = await db.get('SELECT * FROM game_records WHERE id = ?', id);
    
    if (!row) {
      return res.status(404).json({ error: 'Record not found' });
    }
    
    const record: GameRecord = {
      id: row.id,
      playerName: row.player_name,
      level: row.level,
      score: row.score,
      accuracy: row.accuracy,
      speed: row.speed,
      timeUsed: row.time_used,
      completed: Boolean(row.completed),
      path: decodeQuantizedPath(row.path_data),
      createdAt: row.created_at
    };
    
    res.json(record);
  } catch (error) {
    console.error('Error fetching record:', error);
    res.status(500).json({ error: 'Failed to fetch record' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { playerName, level, score, accuracy, speed, timeUsed, completed, path } = req.body as GameRecord;
    
    const db = getDb();
    const result = await db.run(`
      INSERT INTO game_records (player_name, level, score, accuracy, speed, time_used, completed, path_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
      playerName,
      level,
      score,
      Math.round(accuracy * PRECISION_MULTIPLIER) / PRECISION_MULTIPLIER,
      Math.round(speed * PRECISION_MULTIPLIER) / PRECISION_MULTIPLIER,
      timeUsed,
      completed ? 1 : 0,
      encodeQuantizedPath(path)
    );
    
    res.json({
      success: true,
      recordId: result.lastID
    });
  } catch (error) {
    console.error('Error creating record:', error);
    res.status(500).json({ error: 'Failed to create record' });
  }
});

export default router;
