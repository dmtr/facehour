const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db');

const SESSION_DURATION_HOURS = 24;

const auth = {
    createUser(username, password, isAdmin = false) {
        const passwordHash = bcrypt.hashSync(password, 10);
        const stmt = db.prepare(`
            INSERT INTO users (username, password_hash, is_admin) 
            VALUES (?, ?, ?)
        `);
        
        try {
            const result = stmt.run(username, passwordHash, isAdmin ? 1 : 0);
            return { id: result.lastInsertRowid, username, isAdmin };
        } catch (error) {
            if (error.message && error.message.includes('UNIQUE constraint')) {
                throw new Error('Username already exists');
            }
            throw error;
        }
    },

    verifyUser(username, password) {
        const stmt = db.prepare(`
            SELECT id, username, password_hash, is_admin 
            FROM users 
            WHERE username = ?
        `);
        
        const user = stmt.get(username);
        if (!user) {
            return null;
        }
        
        const isValid = bcrypt.compareSync(password, user.password_hash);
        if (!isValid) {
            return null;
        }
        
        return {
            id: user.id,
            username: user.username,
            isAdmin: user.is_admin === 1
        };
    },

    createSession(userId) {
        const sessionId = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + SESSION_DURATION_HOURS);
        
        const stmt = db.prepare(`
            INSERT INTO sessions (id, user_id, expires_at) 
            VALUES (?, ?, ?)
        `);
        
        stmt.run(sessionId, userId, expiresAt.toISOString());
        return sessionId;
    },

    verifySession(sessionId) {
        const stmt = db.prepare(`
            SELECT s.id, s.user_id, u.username, u.is_admin
            FROM sessions s
            JOIN users u ON s.user_id = u.id
            WHERE s.id = ? AND s.expires_at > datetime('now')
        `);
        
        const session = stmt.get(sessionId);
        if (!session) {
            return null;
        }
        
        return {
            sessionId: session.id,
            userId: session.user_id,
            username: session.username,
            isAdmin: session.is_admin === 1
        };
    },

    deleteSession(sessionId) {
        const stmt = db.prepare(`DELETE FROM sessions WHERE id = ?`);
        stmt.run(sessionId);
    },

    hasAdminUsers() {
        const stmt = db.prepare(`SELECT COUNT(*) as count FROM users WHERE is_admin = 1`);
        const result = stmt.get();
        return result.count > 0;
    }
};

module.exports = auth;
