import { open } from 'sqlite';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '../data/game.db');

let db: any = null;

const initDatabase = async () => {
  db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS game_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_name VARCHAR(50) NOT NULL,
      level INTEGER NOT NULL,
      score INTEGER NOT NULL,
      accuracy REAL NOT NULL,
      speed REAL NOT NULL,
      time_used INTEGER NOT NULL,
      completed BOOLEAN NOT NULL DEFAULT 0,
      path_data TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS level_configs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name VARCHAR(50) NOT NULL,
      time_limit INTEGER NOT NULL,
      ovule_position TEXT NOT NULL,
      start_position TEXT NOT NULL,
      obstacles TEXT NOT NULL,
      concentration_field TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_game_records_score ON game_records(score DESC);
    CREATE INDEX IF NOT EXISTS idx_game_records_level ON game_records(level);
  `);

  const levelCount = await db.get('SELECT COUNT(*) as count FROM level_configs');

  if (levelCount.count === 0) {
    const insertLevel = `
      INSERT INTO level_configs (name, time_limit, ovule_position, start_position, obstacles, concentration_field)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    await db.run(insertLevel,
      '初级',
      60,
      JSON.stringify({ x: 700, y: 300 }),
      JSON.stringify({ x: 100, y: 300 }),
      JSON.stringify([]),
      JSON.stringify({ centerX: 700, centerY: 300, maxValue: 100, decayRate: 0.001 })
    );

    await db.run(insertLevel,
      '中级',
      45,
      JSON.stringify({ x: 700, y: 300 }),
      JSON.stringify({ x: 100, y: 300 }),
      JSON.stringify([{ type: 'circle', x: 400, y: 300, radius: 50 }]),
      JSON.stringify({ centerX: 700, centerY: 300, maxValue: 100, decayRate: 0.0015 })
    );

    await db.run(insertLevel,
      '高级',
      30,
      JSON.stringify({ x: 700, y: 300 }),
      JSON.stringify({ x: 100, y: 300 }),
      JSON.stringify([
        { type: 'circle', x: 300, y: 200, radius: 40 },
        { type: 'circle', x: 500, y: 400, radius: 45 }
      ]),
      JSON.stringify({ centerX: 700, centerY: 300, maxValue: 100, decayRate: 0.002 })
    );
  }
};

const getDb = () => db;

export { initDatabase, getDb };
