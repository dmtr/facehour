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

db.exec(`
    CREATE TABLE IF NOT EXISTS guest_sessions (
        id TEXT PRIMARY KEY,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL
    )
`);

db.exec(`CREATE INDEX IF NOT EXISTS idx_guest_sessions_expires ON guest_sessions(expires_at)`);

db.exec(`
    CREATE TABLE IF NOT EXISTS invite_links (
        id TEXT PRIMARY KEY,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL,
        used INTEGER DEFAULT 0,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    )
`);

db.exec(`CREATE INDEX IF NOT EXISTS idx_invite_links_expires ON invite_links(expires_at)`);

const cleanExpiredSessions = db.prepare(`
    DELETE FROM sessions WHERE expires_at < datetime('now')
`);

const cleanExpiredInviteLinks = db.prepare(`
    DELETE FROM invite_links WHERE expires_at < datetime('now')
`);

setInterval(() => {
    cleanExpiredSessions.run();
    cleanExpiredInviteLinks.run();
}, 60000);

module.exports = db;
