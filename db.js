const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'facehour.db');
const db = new Database(dbPath);

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        is_admin INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
`);

db.exec(`CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)`);

const cleanExpiredSessions = db.prepare(`
    DELETE FROM sessions WHERE expires_at < datetime('now')
`);

setInterval(() => {
    cleanExpiredSessions.run();
}, 60000);

module.exports = db;
