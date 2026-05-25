import { Router } from 'express';
import { getDb } from '../db';
import type { LevelConfig } from '../../shared/types';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const db = getDb();
    const rows = await db.all('SELECT * FROM level_configs ORDER BY id');
    
    const levels: LevelConfig[] = rows.map((row: any) => ({
      id: row.id,
      name: row.name,
      timeLimit: row.time_limit,
      ovulePosition: JSON.parse(row.ovule_position),
      startPosition: JSON.parse(row.start_position),
      obstacles: JSON.parse(row.obstacles),
      concentrationField: JSON.parse(row.concentration_field)
    }));
    
    res.json({ levels });
  } catch (error) {
    console.error('Error fetching levels:', error);
    res.status(500).json({ error: 'Failed to fetch levels' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const row = await db.get('SELECT * FROM level_configs WHERE id = ?', id);
    
    if (!row) {
      return res.status(404).json({ error: 'Level not found' });
    }
    
    const level: LevelConfig = {
      id: row.id,
      name: row.name,
      timeLimit: row.time_limit,
      ovulePosition: JSON.parse(row.ovule_position),
      startPosition: JSON.parse(row.start_position),
      obstacles: JSON.parse(row.obstacles),
      concentrationField: JSON.parse(row.concentration_field)
    };
    
    res.json(level);
  } catch (error) {
    console.error('Error fetching level:', error);
    res.status(500).json({ error: 'Failed to fetch level' });
  }
});

export default router;
