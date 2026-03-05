// utils/db.js — tracks seen properties so we only alert on NEW ones
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'properties.db');

let db;

function getDb() {
  if (!db) {
    const fs = require('fs');
    const dataDir = path.join(__dirname, '..', 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.exec(`
      CREATE TABLE IF NOT EXISTS properties (
        id TEXT PRIMARY KEY,
        address TEXT,
        auction_house TEXT,
        guide_price INTEGER,
        region TEXT,
        first_seen TEXT,
        last_seen TEXT,
        alerted INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS scan_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        scanned_at TEXT,
        houses_scanned INTEGER,
        new_found INTEGER,
        total_unsold INTEGER
      );
    `);
  }
  return db;
}

function isNewProperty(propertyId) {
  const row = getDb().prepare('SELECT id FROM properties WHERE id = ?').get(propertyId);
  return !row;
}

function upsertProperty(prop) {
  const now = new Date().toISOString();
  getDb().prepare(`
    INSERT INTO properties (id, address, auction_house, guide_price, region, first_seen, last_seen, alerted)
    VALUES (@id, @address, @auction_house, @guide_price, @region, @first_seen, @last_seen, 0)
    ON CONFLICT(id) DO UPDATE SET last_seen = @last_seen
  `).run({
    id: prop.id,
    address: prop.address,
    auction_house: prop.auctionHouse,
    guide_price: prop.guidPrice || 0,
    region: prop.region || '',
    first_seen: now,
    last_seen: now,
  });
}

function markAlerted(propertyIds) {
  const stmt = getDb().prepare('UPDATE properties SET alerted = 1 WHERE id = ?');
  for (const id of propertyIds) stmt.run(id);
}

function getUnalertedProperties() {
  return getDb().prepare('SELECT * FROM properties WHERE alerted = 0').all();
}

function logScan({ housesScanned, newFound, totalUnsold }) {
  getDb().prepare(`
    INSERT INTO scan_log (scanned_at, houses_scanned, new_found, total_unsold)
    VALUES (?, ?, ?, ?)
  `).run(new Date().toISOString(), housesScanned, newFound, totalUnsold);
}

function getRecentScans(limit = 10) {
  return getDb().prepare('SELECT * FROM scan_log ORDER BY id DESC LIMIT ?').all(limit);
}

module.exports = { isNewProperty, upsertProperty, markAlerted, getUnalertedProperties, logScan, getRecentScans };
